// 知乎冷/热启动首页自动刷新冻结：缓存手动下拉（action=pull, refresh_scene=0）的推荐响应并随上滑补齐至 18 条，
// 冷/热启动自动刷新（start_type=cold、refresh_scene=1 后台切回、refresh_scene=2 详情页返回）时在 http-request 阶段零延迟本地短路返回缓存；
// is_click_recommend_request=true 仅做去广告不覆写主缓存；用户点「不感兴趣」时同步剔除缓存中对应卡片。同一脚本供 http-request 与 http-response 调用。
const CACHE_KEY = "zhihu_topstory_recommend_v1";
const MAX_ITEMS = 18;

function isValidFeedCache(raw) {
    if (!raw || typeof raw !== "string") return false;
    try {
        const obj = JSON.parse(raw);
        return Boolean(obj && typeof obj === "object" && Array.isArray(obj.data) && obj.data.length > 0);
    } catch (e) {
        return false;
    }
}

function capFeedForCache(liveObj, fallbackSerialized) {
    const needCapData = Array.isArray(liveObj.data) && liveObj.data.length > MAX_ITEMS;
    const needCapV1 = Array.isArray(liveObj.dataV1) && liveObj.dataV1.length > MAX_ITEMS;
    if (!needCapData && !needCapV1) return fallbackSerialized;
    const capped = { ...liveObj };
    if (needCapData) capped.data = liveObj.data.slice(0, MAX_ITEMS);
    if (needCapV1) capped.dataV1 = liveObj.dataV1.slice(0, MAX_ITEMS);
    return JSON.stringify(capped);
}

function parseQuery(url) {
    const params = {};
    const qIndex = url.indexOf("?");
    if (qIndex < 0) return params;
    for (const pair of url.slice(qIndex + 1).split("&")) {
        if (!pair) continue;
        const eq = pair.indexOf("=");
        const k = eq >= 0 ? pair.slice(0, eq) : pair;
        const v = eq >= 0 ? pair.slice(eq + 1) : "";
        try { params[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e) { params[k] = v; }
    }
    return params;
}

function parseForm(body) {
    const form = {};
    for (const pair of String(body).split("&")) {
        if (!pair) continue;
        const eq = pair.indexOf("=");
        const k = eq >= 0 ? pair.slice(0, eq) : pair;
        const v = eq >= 0 ? pair.slice(eq + 1) : "";
        try {
            form[decodeURIComponent(k.replace(/\+/g, " "))] = decodeURIComponent(v.replace(/\+/g, " "));
        } catch (e) {
            form[k] = v;
        }
    }
    return form;
}

function getCardKey(item) {
    // 不能用 item.id：知乎 ComponentCard 模板的 item.id 全相同
    if (!item || typeof item !== "object") return "";
    const ci = item.unify_content && item.unify_content.content_info;
    if (ci && ci.content_token) return "tok:" + ci.content_token;
    if (ci && ci.content_id) return "cid:" + ci.content_id;
    if (item.target && item.target.id != null && item.target.id !== "") return "tid:" + item.target.id;
    if (item.action && item.action.parameter) return "act:" + item.action.parameter;
    if (item.extra && item.extra.attachinfo) return "att:" + item.extra.attachinfo;
    try { return JSON.stringify(item).slice(0, 200); } catch (e) { return ""; }
}

const ZHIHU_BLOCKED_RE = /(?:^|[^a-zA-Z])deep\s?seek|(?:^|[^a-zA-Z])ds[-\s]?[rv]\d|(?:^|[^a-zA-Z])huawei(?![a-zA-Z])|(?:^|[^a-zA-Z])harmonyos(?![a-zA-Z])|(?:^|[^a-zA-Z])doubao(?![a-zA-Z])|(?:^|[^a-zA-Z])douyin(?![a-zA-Z])|(?:^|[^a-zA-Z])tiktok(?![a-zA-Z])|深度求索|梁文锋|梁文峰|幻方量化|罗福莉|华为|余承东|鸿蒙|问界|智界|享界|尊界|遥遥领先|麒麟芯片|花粉|豆包|抖音|即梦|顶级思维|强者思维|富人思维|穷人思维|底层思维|社会底层|底层人|底层互害|认知觉醒|认知差|高认知|信息差|冷门暴利|暴利行业|轻资产创业|普通人翻身|降维打击|阶层跨越|阶级跃迁|向上社交|普通人逆袭|人性的恶|人性的弱点|乌合之众|冷知识|冷门知识|涨知识|长知识|奇闻|未解之谜|细思极恐|颠覆认知|毁三观|鲜为人知|时代红利/i;
const ZHIHU_PAID_TYPE_RE = /^(?:paid_column|paid_column_chapter|paid_magazine|paid_story|publication|publication_chapter|ebook|remix_album|km_paid|yanxuan|salt_story|svipactivity|edu[-_]card)$/i;
const ZHIHU_PAID_URL_RE = /\/(?:xen\/)?market\/|\/paid_column\/|\/pub\/|\/fiore\/h5\/vip-web|\/education\/learning|(?:^|\/\/)(?:d|xg)\.zhihu\.com(?:\/|$)/i;
const ZHIHU_PAID_BRIEF_RE = /盐选|盐言故事|paid_column|paid_story|km_paid/i;
const ZHIHU_YANXUAN_TAG_CODE_RE = /yanxuan|salt_story|paid_column|vip_story/i;
const ZHIHU_YANXUAN_TAG_VAL_RE = /^(?:盐选|盐言故事)/;
const ZHIHU_YANXUAN_AUTHORS = new Set([
    "故事档案局", "盐选推荐", "盐选科普", "盐选成长计划", "知乎盐选会员", "知乎盐选创作者",
    "盐选心理", "盐选健康必修课", "盐选奇妙物语", "盐选生活馆", "盐选职场", "盐选文学甄选",
    "盐选作者小管家", "盐选博物馆", "盐选点金", "盐选测评室", "盐选科技前沿", "盐选会员精品",
]);

function hasNonEmptyObj(v) {
    if (!v || typeof v !== "object") return false;
    for (const _ in v) return true;
    return false;
}

function hasPromotionPayload(v) {
    if (!v) return false;
    if (typeof v === "string") {
        const t = v.trim();
        return t.length > 0 && t !== "{}" && t !== "null";
    }
    return hasNonEmptyObj(v);
}

function isPaidFlagObj(obj) {
    if (!obj || typeof obj !== "object") return false;
    if (hasNonEmptyObj(obj.paid_info) || hasNonEmptyObj(obj.paidInfo)) return true;
    if (obj.is_paid === true || obj.isPaid === true || obj.content_need_truncated === true) return true;
    const at = obj.answer_type || obj.answerType;
    if (typeof at === "string" && at.toLowerCase().indexOf("paid") >= 0) return true;
    const vi = obj.video_info || obj.videoInfo;
    if (vi && (vi.is_paid === true || vi.isPaid === true || vi.is_trial === true || vi.isTrial === true)) return true;
    return false;
}

function matchPaidUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl) return false;
    let u = rawUrl;
    if (rawUrl.indexOf("%") >= 0) {
        try { u = decodeURIComponent(rawUrl); } catch (e) {}
    }
    return ZHIHU_PAID_URL_RE.test(u);
}

function isYanxuanAuthorName(name) {
    return typeof name === "string" && name.length > 0 && ZHIHU_YANXUAN_AUTHORS.has(name.trim());
}

function hasYanxuanAuthor(item) {
    // 1. 新版 ComponentCard (data[])
    if (Array.isArray(item.children)) {
        for (let i = 0; i < item.children.length; i++) {
            const ch = item.children[i];
            if (!ch || ch.type !== "Line" || !Array.isArray(ch.elements)) continue;
            const st = ch.style;
            const isAuthorLine = typeof st === "string" && (st.indexOf("Author") >= 0 || st.indexOf("author") >= 0);
            for (let j = 0; j < ch.elements.length; j++) {
                const el = ch.elements[j];
                if (!el || el.type !== "Text" || typeof el.text !== "string") continue;
                if ((el.style === "text_recommend_author" || isAuthorLine) && isYanxuanAuthorName(el.text)) return true;
            }
        }
    }
    const ptAuthor = item.extra && item.extra.business_ext_map && item.extra.business_ext_map.passthrough_info && item.extra.business_ext_map.passthrough_info.author;
    if (ptAuthor && isYanxuanAuthorName(ptAuthor.name)) return true;
    // 2. 新版 SDUI (dataV1[])
    const uc = item.unify_content;
    if (uc) {
        if (uc.author && isYanxuanAuthorName(uc.author.name)) return true;
        const ci = uc.content_info;
        if (ci && ci.author && isYanxuanAuthorName(ci.author.name)) return true;
        if (ci && ci.detail && isYanxuanAuthorName(ci.detail.author_name)) return true;
    }
    // 3. 旧版模板
    if (item.target && item.target.author && isYanxuanAuthorName(item.target.author.name)) return true;
    const slEls = item.common_card && item.common_card.feed_content && item.common_card.feed_content.source_line && item.common_card.feed_content.source_line.elements;
    if (Array.isArray(slEls)) {
        for (let i = 0; i < slEls.length; i++) {
            const pt = slEls[i] && slEls[i].text && slEls[i].text.panel_text;
            if (isYanxuanAuthorName(pt)) return true;
        }
    }
    return false;
}

function isPaidOrSaltStory(item) {
    if (!item || typeof item !== "object") return false;
    const uc = item.unify_content;
    const ci = uc && uc.content_info;
    const bm = item.extra && item.extra.business_ext_map;
    if (isPaidFlagObj(item) || isPaidFlagObj(item.target) || isPaidFlagObj(ci)) return true;
    if ((typeof item.type === "string" && ZHIHU_PAID_TYPE_RE.test(item.type)) ||
        (typeof item.biz_type === "string" && ZHIHU_PAID_TYPE_RE.test(item.biz_type)) ||
        (item.extra && typeof item.extra.type === "string" && ZHIHU_PAID_TYPE_RE.test(item.extra.type)) ||
        (item.extra && typeof item.extra.content_type === "string" && ZHIHU_PAID_TYPE_RE.test(item.extra.content_type)) ||
        (bm && typeof bm.contentType === "string" && ZHIHU_PAID_TYPE_RE.test(bm.contentType)) ||
        (item.target && typeof item.target.type === "string" && ZHIHU_PAID_TYPE_RE.test(item.target.type)) ||
        (ci && typeof ci.content_type === "string" && ZHIHU_PAID_TYPE_RE.test(ci.content_type))) {
        return true;
    }
    if ((item.action && (matchPaidUrl(item.action.intent_url) || matchPaidUrl(item.action.parameter))) ||
        (item.common_card && item.common_card.action && matchPaidUrl(item.common_card.action.intent_url)) ||
        (uc && matchPaidUrl(uc.router)) ||
        (item.target && matchPaidUrl(item.target.url))) {
        return true;
    }
    if (uc && Array.isArray(uc.tags)) {
        for (let i = 0; i < uc.tags.length; i++) {
            const t = uc.tags[i];
            if (!t) continue;
            if (typeof t.code === "string" && ZHIHU_YANXUAN_TAG_CODE_RE.test(t.code)) return true;
            if (typeof t.value === "string" && ZHIHU_YANXUAN_TAG_VAL_RE.test(t.value.trim())) return true;
        }
    }
    if (hasYanxuanAuthor(item)) return true;
    if (typeof item.brief === "string" && ZHIHU_PAID_BRIEF_RE.test(item.brief)) return true;
    return false;
}

function extractCardText(item) {
    if (!item || typeof item !== "object") return "";
    const parts = [];
    // 1. 新版 ComponentCard (data[])
    const ptContent = item.extra && item.extra.business_ext_map && item.extra.business_ext_map.passthrough_info && item.extra.business_ext_map.passthrough_info.content;
    if (ptContent) {
        if (typeof ptContent.title === "string") parts.push(ptContent.title);
        if (typeof ptContent.summary === "string") parts.push(ptContent.summary);
    } else if (Array.isArray(item.children)) {
        for (const ch of item.children) {
            if (ch && ch.type === "Text" && ch.style !== "text_recommend_author" && typeof ch.text === "string") {
                parts.push(ch.text);
            }
        }
    }
    // 2. 新版 SDUI (dataV1[])
    const detail = item.unify_content && item.unify_content.content_info && item.unify_content.content_info.detail;
    if (detail) {
        if (typeof detail.title === "string") parts.push(detail.title);
        if (typeof detail.summary === "string") parts.push(detail.summary);
    }
    // 3. 旧版模板兜底（仅标题与摘要，不匹配用户名）
    const fc = item.common_card && item.common_card.feed_content;
    if (fc) {
        if (fc.title && typeof fc.title.panel_text === "string") parts.push(fc.title.panel_text);
        if (fc.content && typeof fc.content.panel_text === "string") parts.push(fc.content.panel_text);
    }
    if (item.target) {
        if (typeof item.target.title === "string") parts.push(item.target.title);
        if (item.target.question && typeof item.target.question.title === "string") parts.push(item.target.question.title);
        if (typeof item.target.excerpt === "string") parts.push(item.target.excerpt);
    }
    if (item.extra && typeof item.extra.title === "string") parts.push(item.extra.title);
    return parts.join(" ");
}

function filterAds(arr) {
    if (!Array.isArray(arr)) return { list: arr, removed: 0 };
    const noAdsList = arr.filter((item) => {
        if (!item || typeof item !== "object") return true;
        if (item.ad || item.ad_json || item.ad_info || item.advert || item.promotion_extra) return false;
        if (item.extra && (item.extra.ad_json || item.extra.ad_info || item.extra.promotion_extra)) return false;
        if (item.common_card && item.common_card.ad_info) return false;
        if (item.type === "feed_advert" || item.type === "market_card") return false;
        if (item.card_type === "slot_event_card") return false;
        if (item.biz_type === "ad" || item.biz_type === "commercial") return false;
        const bm = item.extra && item.extra.business_ext_map;
        const uc = item.unify_content;
        const ucRec = uc && uc.rec;
        const ucBiz = uc && uc.biz_ext;
        if (item.extra && hasPromotionPayload(item.extra.promotion)) return false;
        if (ucBiz && hasPromotionPayload(ucBiz.promotion)) return false;
        if ((bm && bm.deliver_type === "ZPlus") || (ucRec && (ucRec.deliver_type === "ZPlus" || ucRec.source_type === "TS_SOURCE_EXTRA_PROMOTION"))) return false;
        if (uc && Array.isArray(uc.tags) && uc.tags.some((t) => t && (t.code === "zhiplus_commercial_label" || t.code === "new_zhiplus_commercial_label" || t.code === "commercial_content_plugin_ad_tag"))) return false;
        return true;
    });
    const filtered = noAdsList.filter((item) => {
        if (!item || typeof item !== "object") return true;
        if (isPaidOrSaltStory(item)) return false;
        const text = extractCardText(item);
        return !text || !ZHIHU_BLOCKED_RE.test(text);
    });
    const finalList = (filtered.length > 0 || noAdsList.length === 0) ? filtered : noAdsList;
    const removedAds = arr.length - noAdsList.length;
    const removedNoise = noAdsList.length - finalList.length;
    if (removedAds > 0 || removedNoise > 0) {
        console.log("[知乎] 已过滤广告:" + removedAds + " 盐选/关键词:" + removedNoise);
    }
    return { list: finalList, removed: arr.length - finalList.length };
}

function cardMatchesToken(item, token) {
    if (!item || typeof item !== "object" || !token) return false;
    const ci = item.unify_content && item.unify_content.content_info;
    const candidates = [
        ci && ci.content_token,
        ci && ci.content_id,
        item.content_token,
        item.content_id,
        item.target && item.target.id,
        item.target && item.target.token,
        item.target && item.target.content_token,
        item.extra && item.extra.id,
        item.extra && item.extra.content_token,
        item.extra && item.extra.content_id,
        item.extra && item.extra.token,
        item.common_card && item.common_card.feed_content && item.common_card.feed_content.content_token,
        item.uninterested_info && item.uninterested_info.content_token,
    ];
    for (const val of candidates) {
        if (val != null && val !== "" && String(val) === token) return true;
    }
    if (item.action && typeof item.action.parameter === "string" && item.action.parameter === token) {
        return true;
    }
    if (typeof item.brief === "string" && item.brief) {
        try {
            const briefObj = JSON.parse(item.brief);
            if (briefObj && typeof briefObj === "object") {
                for (const k of ["content_token", "content_id", "id", "token"]) {
                    if (briefObj[k] != null && String(briefObj[k]) === token) return true;
                }
            }
        } catch (e) {}
    }
    const checkFeedbackUrl = (u) => {
        if (typeof u !== "string" || !u) return false;
        const p = parseQuery(u);
        return p.content_token === token || p.content_id === token || p.token === token;
    };
    if (item.action && checkFeedbackUrl(item.action.intent_url)) return true;
    if (item.common_card && item.common_card.footline && checkFeedbackUrl(item.common_card.footline.url)) return true;
    return false;
}

try {
    const url = ($request && $request.url) || "";
    const params = parseQuery(url);
    const isAutoRefresh = params.start_type === "cold"
        || params.refresh_scene === "1"
        || params.refresh_scene === "2";

    if (typeof $response !== "undefined") {
        if (/\/topstory\/recommend/.test(url) && $response.status === 200 && $response.body) {
            try {
                const liveObj = JSON.parse($response.body);
                if (!liveObj || typeof liveObj !== "object") {
                    $done({});
                } else {
                    let adsRemoved = false;
                    if (liveObj.ad_info) { delete liveObj.ad_info; adsRemoved = true; }
                    if (liveObj.top_banner) { delete liveObj.top_banner; adsRemoved = true; }
                    if (Array.isArray(liveObj.data)) {
                        const res = filterAds(liveObj.data);
                        if (res.removed > 0) { liveObj.data = res.list; adsRemoved = true; }
                    }
                    if (Array.isArray(liveObj.dataV1)) {
                        const res = filterAds(liveObj.dataV1);
                        if (res.removed > 0) { liveObj.dataV1 = res.list; adsRemoved = true; }
                    }

                    let cachedSerialized = null;
                    const serializeLive = () => {
                        if (cachedSerialized === null) {
                            cachedSerialized = adsRemoved ? JSON.stringify(liveObj) : $response.body;
                        }
                        return cachedSerialized;
                    };

                    if (params.is_click_recommend_request === "true") {
                        // 抓包无样本验证其为完整首页流，防点击卡片触发的少量相关推荐插卡洗掉 18 条首页主缓存：仅去广告，不写缓存
                        $done(adsRemoved ? { body: serializeLive() } : {});
                    } else if (params.action === "pull" && params.refresh_scene === "0") {
                        if (Array.isArray(liveObj.data) && liveObj.data.length > 0) {
                            $persistentStore.write(capFeedForCache(liveObj, serializeLive()), CACHE_KEY);
                        }
                        $done(adsRemoved ? { body: serializeLive() } : {});
                    } else if (params.action === "down") {
                        const cached = $persistentStore.read(CACHE_KEY);
                        let cachedObj = null;
                        if (cached) {
                            try { cachedObj = JSON.parse(cached); } catch (e) {}
                        }
                        if (cachedObj && Array.isArray(cachedObj.data) && cachedObj.data.length < MAX_ITEMS &&
                            Array.isArray(liveObj.data) && liveObj.data.length > 0) {
                            const merge = (dst, src) => {
                                const seen = new Set(dst.map(getCardKey));
                                for (const item of src) {
                                    const k = getCardKey(item);
                                    if (!seen.has(k)) { dst.push(item); seen.add(k); }
                                }
                                return dst.slice(0, MAX_ITEMS);
                            };
                            cachedObj.data = merge(cachedObj.data, liveObj.data);
                            if (Array.isArray(cachedObj.dataV1) && Array.isArray(liveObj.dataV1)) {
                                cachedObj.dataV1 = merge(cachedObj.dataV1, liveObj.dataV1);
                            }
                            if (Array.isArray(liveObj.styles)) {
                                if (!Array.isArray(cachedObj.styles)) cachedObj.styles = [];
                                const seenStyles = new Set(cachedObj.styles.map((st) => st && st.id));
                                for (const st of liveObj.styles) {
                                    if (st && !seenStyles.has(st.id)) {
                                        cachedObj.styles.push(st);
                                        seenStyles.add(st.id);
                                    }
                                }
                            }
                            if (liveObj.paging && typeof liveObj.paging === "object") {
                                cachedObj.paging = liveObj.paging;
                            }
                            $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                        }
                        $done(adsRemoved ? { body: serializeLive() } : {});
                    } else if (isAutoRefresh) {
                        // 仅无有效缓存首次放行走到这里：建初始缓存
                        if (!isValidFeedCache($persistentStore.read(CACHE_KEY)) &&
                            Array.isArray(liveObj.data) && liveObj.data.length > 0) {
                            $persistentStore.write(capFeedForCache(liveObj, serializeLive()), CACHE_KEY);
                        }
                        $done(adsRemoved ? { body: serializeLive() } : {});
                    } else {
                        $done(adsRemoved ? { body: serializeLive() } : {});
                    }
                }
            } catch (e) {
                $done({});
            }
        } else {
            $done({});
        }
    } else if (/\/topstory\/recommend\?/.test(url) &&
        isAutoRefresh &&
        params.action !== "down" &&
        params.is_click_recommend_request !== "true") {
        // 冷/热启动瞬间回放：校验有效 JSON 后零延迟本地短路，损坏缓存自动自愈清空并放行
        const cached = $persistentStore.read(CACHE_KEY);
        if (isValidFeedCache(cached)) {
            $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" }, body: cached } });
        } else {
            if (cached) $persistentStore.write("", CACHE_KEY);
            $done({});
        }
    } else if (/\/zrec-feedback\/(?:uninterested|content\/sub\/agg\/feedback)/.test(url)) {
        // 不感兴趣同步剔除缓存，原请求绝不拦截
        try {
            let contentToken = params.content_token || params.content_id || params.token || "";
            if (!contentToken && $request.body) {
                const rawReqBody = String($request.body);
                if (rawReqBody.trimStart().startsWith("{")) {
                    try {
                        const payload = JSON.parse(rawReqBody);
                        if (payload && typeof payload === "object") {
                            contentToken = payload.content_token || payload.content_id || payload.token || "";
                        }
                    } catch (e) {}
                } else {
                    const form = parseForm(rawReqBody);
                    contentToken = form.content_token || form.content_id || form.token || "";
                }
            }
            contentToken = contentToken != null ? String(contentToken).trim() : "";
            const cached = $persistentStore.read(CACHE_KEY);
            if (cached && contentToken) {
                const cachedObj = JSON.parse(cached);
                if (cachedObj && Array.isArray(cachedObj.data)) {
                    const beforeData = cachedObj.data.length;
                    cachedObj.data = cachedObj.data.filter((item) => !cardMatchesToken(item, contentToken));
                    let changed = cachedObj.data.length !== beforeData;
                    if (Array.isArray(cachedObj.dataV1)) {
                        const beforeV1 = cachedObj.dataV1.length;
                        cachedObj.dataV1 = cachedObj.dataV1.filter((item) => !cardMatchesToken(item, contentToken));
                        if (cachedObj.dataV1.length !== beforeV1) changed = true;
                    }
                    if (changed) {
                        if (cachedObj.data.length > 0) {
                            $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                        } else {
                            $persistentStore.write("", CACHE_KEY);
                        }
                    }
                }
            }
        } catch (e) {}
        $done({});
    } else {
        $done({});
    }
} catch (e) {
    $done({});
}
