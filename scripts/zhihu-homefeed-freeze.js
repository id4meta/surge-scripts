// 知乎冷/热启动首页自动刷新冻结：缓存手动下拉（action=pull, refresh_scene=0）与点底栏刷新的推荐响应，
// 冷/热启动自动刷新（start_type=cold、refresh_scene>=1 或 action=auto）时在 http-request 阶段零延迟本地短路返回缓存；
// 用户点「不感兴趣」时同步剔除缓存中对应卡片。同一脚本供 http-request 与 http-response 调用。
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

function filterAds(arr) {
    if (!Array.isArray(arr)) return { list: arr, removed: 0 };
    const filtered = arr.filter((item) => {
        if (!item || typeof item !== "object") return true;
        if (item.ad || item.ad_json || item.ad_info || item.advert || item.promotion_extra) return false;
        if (item.extra && (item.extra.ad_json || item.extra.ad_info || item.extra.promotion_extra)) return false;
        if (item.common_card && item.common_card.ad_info) return false;
        if (item.type === "feed_advert" || item.type === "market_card") return false;
        if (item.card_type === "slot_event_card") return false;
        if (item.biz_type === "ad" || item.biz_type === "commercial") return false;
        return true;
    });
    return { list: filtered, removed: arr.length - filtered.length };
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
        || /^[1-9]\d*$/.test(params.refresh_scene || "")
        || params.action === "auto";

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
                        if (params.action !== "down" && Array.isArray(liveObj.data) && liveObj.data.length > 0) {
                            $persistentStore.write(capFeedForCache(liveObj, serializeLive()), CACHE_KEY);
                        }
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
