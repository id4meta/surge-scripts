// 小红书冷启动自动刷新冻结：缓存手动下拉（refresh_type=1）与下滑加载更多（refresh_type=3）的首页推荐，
// 冷启动自动刷新（refresh_type=2）时在 http-request 阶段零延迟本地短路返回缓存；
// 用户点「不喜欢」时同步剔除缓存中对应帖子。同一脚本供 http-request 与 http-response 调用。
const CACHE_KEY = "xhs_homefeed_recommend_v1";
const MAX_ITEMS = 30;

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

try {
    const url = $request.url || "";
    const params = parseQuery(url);
    const refreshType = params.refresh_type;
    const oid = params.oid;
    const isHomefeed = /\/api\/sns\/v\d+\/homefeed\?/.test(url) &&
        (oid === undefined || oid === "homefeed_recommend");

    if (typeof $response !== "undefined") {
        if (isHomefeed && $response.status === 200 && $response.body) {
            // 手动下拉重置缓存，下滑加载更多去重追加（锁头截断），原样放行
            try {
                const obj = JSON.parse($response.body);
                if (obj && Array.isArray(obj.data) && obj.data.length > 0) {
                    if (refreshType === "1") {
                        $persistentStore.write($response.body, CACHE_KEY);
                    } else if (refreshType === "2") {
                        // 仅无缓存首次放行走到这里：建初始缓存
                        if (!$persistentStore.read(CACHE_KEY)) {
                            $persistentStore.write($response.body, CACHE_KEY);
                        }
                    } else if (refreshType === "3") {
                        const cached = $persistentStore.read(CACHE_KEY);
                        let cachedObj = null;
                        if (cached) {
                            try { cachedObj = JSON.parse(cached); } catch (e) {}
                        }
                        if (cachedObj && Array.isArray(cachedObj.data)) {
                            const seen = new Set(cachedObj.data.map((item) => item && item.id));
                            for (const item of obj.data) {
                                if (item && !seen.has(item.id)) {
                                    cachedObj.data.push(item);
                                    seen.add(item.id);
                                }
                            }
                            if (cachedObj.data.length > MAX_ITEMS) {
                                cachedObj.data = cachedObj.data.slice(0, MAX_ITEMS);
                            }
                            cachedObj.data.forEach((item, index) => {
                                if (item && "generate_item_index" in item) {
                                    item.generate_item_index = index;
                                }
                            });
                            $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                        } else {
                            $persistentStore.write($response.body, CACHE_KEY);
                        }
                    }
                }
            } catch (e) {}
            $done({});
        } else {
            $done({});
        }
    } else if (isHomefeed && refreshType === "2") {
        // 冷启动瞬间回放：零延迟本地短路，无缓存放行交给 http-response 建初始缓存
        const cached = $persistentStore.read(CACHE_KEY);
        if (cached) {
            $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" }, body: cached } });
        } else {
            $done({});
        }
    } else if (/\/api\/sns\/v\d+\/content\/dislike\/report(?:_reason)?(?:\?|$)/.test(url)) {
        // 不喜欢同步剔除缓存，原请求绝不拦截
        try {
            const body = $request.body || "";
            let noteId = "";
            let authorId = "";
            let dislikeAuthor = false;
            if (body.trimStart().startsWith("{")) {
                const payload = JSON.parse(body);
                noteId = payload.note_id || payload.object_id || "";
                authorId = payload.note_author_id || "";
                dislikeAuthor = Array.isArray(payload.feedback_reason) &&
                    payload.feedback_reason.includes("dislike_author");
            } else {
                const form = parseForm(body);
                noteId = form.note_id || form.object_id || "";
            }
            const cached = $persistentStore.read(CACHE_KEY);
            if (cached && (noteId || (dislikeAuthor && authorId))) {
                const obj = JSON.parse(cached);
                if (obj && Array.isArray(obj.data)) {
                    obj.data = obj.data.filter((item) => {
                        if (!item || typeof item !== "object") return true;
                        if (noteId && item.id === noteId) return false;
                        if (dislikeAuthor && authorId && item.user && item.user.userid === authorId) return false;
                        return true;
                    });
                    if (obj.data.length > 0) {
                        $persistentStore.write(JSON.stringify(obj), CACHE_KEY);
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
