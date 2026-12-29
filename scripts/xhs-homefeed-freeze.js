// 小红书冷启动自动刷新冻结：冷启动自动刷新（refresh_type=2）时在 http-request 阶段零延迟本地短路返回缓存；
// 用户点「不喜欢」时同步剔除缓存中对应帖子。写缓存配合小红书去广告由 app-adblock-custom.js 完成，
// 本脚本保留兼容的 http-response 写缓存逻辑（使用伴生计数键 xhs_homefeed_count_v1 保障 O(1) 早退）。
const CACHE_KEY = "xhs_homefeed_recommend_v1";
const COUNT_KEY = "xhs_homefeed_count_v1";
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
        const rawK = eq >= 0 ? pair.slice(0, eq) : pair;
        const rawV = eq >= 0 ? pair.slice(eq + 1) : "";
        let k = rawK;
        let v = rawV;
        try {
            k = decodeURIComponent(rawK.replace(/\+/g, " "));
            v = decodeURIComponent(rawV.replace(/\+/g, " "));
        } catch (e) {}
        if (Object.prototype.hasOwnProperty.call(form, k)) {
            form[k] = Array.isArray(form[k]) ? [...form[k], v] : [form[k], v];
        } else {
            form[k] = v;
        }
    }
    return form;
}

function firstVal(val) {
    if (Array.isArray(val)) return val.length > 0 ? String(val[0] || "") : "";
    return val != null ? String(val) : "";
}

function hasDislikeAuthor(reason) {
    if (Array.isArray(reason)) return reason.some((r) => hasDislikeAuthor(r));
    if (typeof reason === "string") {
        const trimmed = reason.trim();
        if (!trimmed) return false;
        if (trimmed.startsWith("[")) {
            try {
                const arr = JSON.parse(trimmed);
                if (Array.isArray(arr)) return arr.some((r) => String(r) === "dislike_author");
            } catch (e) {}
        }
        return trimmed.split(",").map((s) => s.trim()).includes("dislike_author");
    }
    return false;
}

try {
    const url = ($request && $request.url) || "";
    const params = parseQuery(url);
    const refreshType = params.refresh_type;
    const oid = params.oid;
    const isHomefeed = /\/api\/sns\/v\d+\/homefeed\?/.test(url) &&
        (!oid || oid === "homefeed_recommend");

    if (typeof $response !== "undefined") {
        if (isHomefeed && $response.status === 200 && $response.body) {
            // 手动下拉重置缓存，下滑加载更多去重追加（锁头截断），原样放行
            try {
                if (refreshType === "3" && Number($persistentStore.read(COUNT_KEY) || 0) >= MAX_ITEMS) {
                    $done({});
                } else {
                    const obj = JSON.parse($response.body);
                    const writeValidated = (targetObj, fallbackBody) => {
                        if (!targetObj || typeof targetObj !== "object" || !Array.isArray(targetObj.data) || targetObj.data.length === 0) return false;
                        if (targetObj.data.length > MAX_ITEMS) {
                            const capped = { ...targetObj, data: targetObj.data.slice(0, MAX_ITEMS) };
                            $persistentStore.write(JSON.stringify(capped), CACHE_KEY);
                            $persistentStore.write(String(capped.data.length), COUNT_KEY);
                        } else {
                            $persistentStore.write(fallbackBody || JSON.stringify(targetObj), CACHE_KEY);
                            $persistentStore.write(String(targetObj.data.length), COUNT_KEY);
                        }
                        return true;
                    };
                    if (obj && typeof obj === "object" && Array.isArray(obj.data) && obj.data.length > 0) {
                        if (refreshType === "1") {
                            writeValidated(obj, $response.body);
                        } else if (refreshType === "2") {
                            const existing = $persistentStore.read(CACHE_KEY);
                            let hasValidExisting = false;
                            if (existing) {
                                try {
                                    const exObj = JSON.parse(existing);
                                    hasValidExisting = Boolean(exObj && typeof exObj === "object" && Array.isArray(exObj.data) && exObj.data.length > 0);
                                } catch (e) {}
                            }
                            if (!hasValidExisting) writeValidated(obj, $response.body);
                        } else if (refreshType === "3") {
                            const cached = $persistentStore.read(CACHE_KEY);
                            let cachedObj = null;
                            if (cached) {
                                try { cachedObj = JSON.parse(cached); } catch (e) {}
                            }
                            if (cachedObj && typeof cachedObj === "object" && Array.isArray(cachedObj.data) && cachedObj.data.length > 0) {
                                if (cachedObj.data.length >= MAX_ITEMS) {
                                    $persistentStore.write(String(cachedObj.data.length), COUNT_KEY);
                                } else {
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
                                    if (obj.cursor_score != null) {
                                        cachedObj.cursor_score = obj.cursor_score;
                                    }
                                    $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                                    $persistentStore.write(String(cachedObj.data.length), COUNT_KEY);
                                }
                            } else {
                                writeValidated(obj, $response.body);
                            }
                        }
                    }
                    $done({});
                }
            } catch (e) {
                $done({});
            }
        } else {
            $done({});
        }
    } else if (isHomefeed && refreshType === "2") {
        // 冷启动瞬间回放：校验有效 JSON 后零延迟本地短路，损坏缓存自动自愈清空并放行
        const cached = $persistentStore.read(CACHE_KEY);
        let validCache = false;
        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                validCache = Boolean(parsed && typeof parsed === "object" && Array.isArray(parsed.data) && parsed.data.length > 0);
            } catch (e) {}
        }
        if (validCache) {
            $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" }, body: cached } });
        } else {
            if (cached) {
                $persistentStore.write("", CACHE_KEY);
                $persistentStore.write("0", COUNT_KEY);
            }
            $done({});
        }
    } else if (/\/api\/sns\/v\d+\/content\/dislike\/report(?:_reason)?(?:\?|$)/.test(url)) {
        // 不喜欢同步剔除缓存，原请求绝不拦截
        try {
            const body = ($request && $request.body) || "";
            let noteId = "";
            let authorId = "";
            let dislikeAuthor = false;
            if (String(body).trimStart().startsWith("{")) {
                const payload = JSON.parse(body);
                if (payload && typeof payload === "object") {
                    noteId = firstVal(payload.note_id || payload.object_id || params.note_id || params.object_id);
                    authorId = firstVal(payload.note_author_id || params.note_author_id);
                    dislikeAuthor = hasDislikeAuthor(payload.feedback_reason) || hasDislikeAuthor(params.feedback_reason);
                }
            } else {
                const form = parseForm(body);
                noteId = firstVal(form.note_id || form.object_id || params.note_id || params.object_id);
                authorId = firstVal(form.note_author_id || params.note_author_id);
                dislikeAuthor = hasDislikeAuthor(form.feedback_reason)
                    || hasDislikeAuthor(form["feedback_reason[]"])
                    || hasDislikeAuthor(params.feedback_reason);
            }
            const cached = $persistentStore.read(CACHE_KEY);
            if (cached && (noteId || (dislikeAuthor && authorId))) {
                const obj = JSON.parse(cached);
                if (obj && Array.isArray(obj.data)) {
                    const before = obj.data.length;
                    obj.data = obj.data.filter((item) => {
                        if (!item || typeof item !== "object") return true;
                        if (noteId && String(item.id || "") === noteId) return false;
                        if (dislikeAuthor && authorId && item.user && typeof item.user === "object") {
                            const uid = item.user.userid ?? item.user.user_id;
                            if (uid != null && String(uid) === authorId) return false;
                        }
                        return true;
                    });
                    if (obj.data.length !== before) {
                        if (obj.data.length > 0) {
                            $persistentStore.write(JSON.stringify(obj), CACHE_KEY);
                            $persistentStore.write(String(obj.data.length), COUNT_KEY);
                        } else {
                            $persistentStore.write("", CACHE_KEY);
                            $persistentStore.write("0", COUNT_KEY);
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
