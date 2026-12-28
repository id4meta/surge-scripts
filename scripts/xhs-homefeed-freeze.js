// 小红书冷启动自动刷新冻结：缓存手动下拉（refresh_type=1）的首页推荐响应，
// 冷启动自动刷新（refresh_type=2）时短路返回缓存，同一脚本供 http-request 与 http-response 调用。
const CACHE_KEY = "xhs_homefeed_recommend_v1";

try {
    const url = $request.url || "";
    const query = url.includes("?") ? url.slice(url.indexOf("?") + 1) : "";
    const params = {};
    for (const pair of query.split("&")) {
        if (!pair) continue;
        const eq = pair.indexOf("=");
        const k = eq >= 0 ? pair.slice(0, eq) : pair;
        const v = eq >= 0 ? pair.slice(eq + 1) : "";
        try { params[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e) { params[k] = v; }
    }
    const refreshType = params.refresh_type;
    const oid = params.oid;

    if (oid !== undefined && oid !== "homefeed_recommend") {
        $done({});
    } else if (typeof $response !== "undefined") {
        // http-response：仅缓存手动下拉的成功非空响应，原样放行
        if (refreshType === "1" && $response.status === 200 && $response.body) {
            try {
                const obj = JSON.parse($response.body);
                if (obj && Array.isArray(obj.data) && obj.data.length > 0) {
                    $persistentStore.write($response.body, CACHE_KEY);
                }
            } catch (e) {}
        }
        $done({});
    } else {
        // http-request：仅冷启动自动刷新时短路返回缓存，无缓存放行
        if (refreshType === "2") {
            const cached = $persistentStore.read(CACHE_KEY);
            if (cached) {
                $done({
                    response: {
                        status: 200,
                        headers: { "Content-Type": "application/json; charset=utf-8" },
                        body: cached
                    }
                });
            } else {
                $done({});
            }
        } else {
            $done({});
        }
    }
} catch (e) {
    $done({});
}
