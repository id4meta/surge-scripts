// 知乎冷/热启动首页自动刷新冻结：缓存手动下拉（action=pull, refresh_scene=0）的推荐响应，
// 冷/热启动自动刷新（start_type=cold 或 refresh_scene=1）时在 http-request 阶段零延迟本地短路返回缓存；
// 用户点「不感兴趣」时同步剔除缓存中对应卡片。同一脚本供 http-request 与 http-response 调用。
const CACHE_KEY = "zhihu_topstory_recommend_v1";
const MAX_ITEMS = 18;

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

function getCardKey(item) {
    // 不能用 item.id：知乎 ComponentCard 模板的 item.id 全相同
    if (item && item.action && item.action.parameter) return item.action.parameter;
    if (item && item.extra && item.extra.attachinfo) return item.extra.attachinfo;
    try { return JSON.stringify(item).slice(0, 200); } catch (e) { return ""; }
}

function filterAds(arr) {
    if (!Array.isArray(arr)) return arr;
    return arr.filter((item) => {
        if (!item || typeof item !== "object") return true;
        if (item.ad || item.ad_json) return false;
        if (item.extra && item.extra.ad_json) return false;
        if (item.type === "feed_advert") return false;
        if (item.card_type === "slot_event_card") return false;
        return true;
    });
}

try {
    const url = $request.url || "";
    const params = parseQuery(url);

    if (typeof $response !== "undefined") {
        if (/\/topstory\/recommend/.test(url) && $response.status === 200 && $response.body) {
            if (params.is_click_recommend_request === "true") {
                $done({});
            } else {
                try {
                    const liveObj = JSON.parse($response.body);
                    if (liveObj && Array.isArray(liveObj.data)) liveObj.data = filterAds(liveObj.data);
                    if (liveObj && Array.isArray(liveObj.dataV1)) liveObj.dataV1 = filterAds(liveObj.dataV1);
                    const readCache = () => {
                        const cached = $persistentStore.read(CACHE_KEY);
                        if (!cached) return null;
                        try { return JSON.parse(cached); } catch (e) { return null; }
                    };
                    if (params.action === "pull" && params.refresh_scene === "0") {
                        if (liveObj && Array.isArray(liveObj.data) && liveObj.data.length > 0) {
                            $persistentStore.write(JSON.stringify(liveObj), CACHE_KEY);
                            $done({ body: JSON.stringify(liveObj) });
                        } else {
                            $done({});
                        }
                    } else if (params.start_type === "cold" || params.refresh_scene === "1") {
                        // 仅无缓存首次放行走到这里：建初始缓存
                        if (!$persistentStore.read(CACHE_KEY) &&
                            liveObj && Array.isArray(liveObj.data) && liveObj.data.length > 0) {
                            $persistentStore.write(JSON.stringify(liveObj), CACHE_KEY);
                        }
                        $done({ body: JSON.stringify(liveObj) });
                    } else if (params.action === "down") {
                        const cachedObj = readCache();
                        if (cachedObj && Array.isArray(cachedObj.data) && cachedObj.data.length < MAX_ITEMS &&
                            liveObj && Array.isArray(liveObj.data) && liveObj.data.length > 0) {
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
                            if (Array.isArray(cachedObj.styles) && Array.isArray(liveObj.styles)) {
                                const seenStyles = new Set(cachedObj.styles.map((st) => st && st.id));
                                for (const st of liveObj.styles) {
                                    if (st && !seenStyles.has(st.id)) {
                                        cachedObj.styles.push(st);
                                        seenStyles.add(st.id);
                                    }
                                }
                            }
                            $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                        }
                        $done({ body: JSON.stringify(liveObj) });
                    } else if (liveObj && Array.isArray(liveObj.data)) {
                        $done({ body: JSON.stringify(liveObj) });
                    } else {
                        $done({});
                    }
                } catch (e) {
                    $done({});
                }
            }
        } else {
            $done({});
        }
    } else if (/\/topstory\/recommend\?/.test(url) &&
        (params.start_type === "cold" || params.refresh_scene === "1") &&
        params.is_click_recommend_request !== "true") {
        // 冷/热启动瞬间回放：零延迟本地短路，无缓存放行交给 http-response 建初始缓存
        const cached = $persistentStore.read(CACHE_KEY);
        if (cached) {
            $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" }, body: cached } });
        } else {
            $done({});
        }
    } else if (/\/zrec-feedback\/(?:uninterested|content\/sub\/agg\/feedback)/.test(url)) {
        // 不感兴趣同步剔除缓存，原请求绝不拦截
        try {
            let contentToken = params.content_token || "";
            if (!contentToken && $request.body) {
                try {
                    const payload = JSON.parse($request.body);
                    contentToken = payload.content_token || "";
                } catch (e) {}
            }
            const cached = $persistentStore.read(CACHE_KEY);
            if (cached && contentToken) {
                const cachedObj = JSON.parse(cached);
                if (cachedObj && Array.isArray(cachedObj.data)) {
                    cachedObj.data = cachedObj.data.filter(
                        (item) => !JSON.stringify(item).includes(contentToken)
                    );
                    if (Array.isArray(cachedObj.dataV1)) {
                        cachedObj.dataV1 = cachedObj.dataV1.filter(
                            (item) => !JSON.stringify(item).includes(contentToken)
                        );
                    }
                    if (cachedObj.data.length > 0) {
                        $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                    } else {
                        $persistentStore.write("", CACHE_KEY);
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
