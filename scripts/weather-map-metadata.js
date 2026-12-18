/**
 * WeatherKit 降水地图 metadata/coverage 修复脚本（Surge http-response, requires-body=true）
 * 托管仓库：id4meta/surge-scripts/scripts/weather-map-metadata.js
 * /metadata：radar 借壳 precipitation 预报配置；
 * /coverage/radar：追加中国范围多边形，消除斜纹遮罩与无预报提示。
 */
try {
    const url = $request.url;
    const cleanHeaders = () => {
        const headers = {};
        for (const key of Object.keys($response.headers || {})) {
            const lower = key.toLowerCase();
            if (lower === "etag" || lower === "expires" || lower === "content-length" || lower === "cache-control") continue;
            headers[key] = $response.headers[key];
        }
        headers["Cache-Control"] = "no-cache";
        return headers;
    };

    if (url.includes("/coverage/radar")) {
        const data = JSON.parse($response.body);
        if (!data || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
            console.log("[weather-map] skipped: coverage/radar unexpected structure");
            $done({});
        } else {
            if (!data.features.some(feature => feature && feature.id === "cn")) {
                data.features.push({
                    id: "cn",
                    type: "Feature",
                    properties: { name: "China" },
                    geometry: {
                        type: "Polygon",
                        coordinates: [[[70, 56], [140, 56], [140, 14], [70, 14], [70, 56]]]
                    }
                });
            }
            console.log(`[weather-map] coverage/radar features=${data.features.length}`);
            $done({ body: JSON.stringify(data), headers: cleanHeaders() });
        }
    } else if (url.includes("/metadata")) {
        const data = JSON.parse($response.body);
        if (!data || typeof data !== "object" || !data.overlays || !data.overlays.precipitation || !data.overlays.radar) {
            console.log("[weather-map] skipped: missing overlays.precipitation/radar");
            $done({});
        } else {
            const radar = JSON.parse(JSON.stringify(data.overlays.precipitation));
            if (data.overlays.radar.availabilityPath !== undefined) {
                radar.availabilityPath = data.overlays.radar.availabilityPath;
            }
            data.overlays.radar = radar;
            console.log(`[weather-map] radar baseZoom=${radar.baseZoom} frameInterval=${radar.frameInterval} scales.ALL.id=${radar.scales && radar.scales.ALL ? radar.scales.ALL.id : ""}`);
            $done({ body: JSON.stringify(data), headers: cleanHeaders() });
        }
    } else {
        $done({});
    }
} catch (e) {
    console.log(`[weather-map] skipped: ${e.message || e}`);
    $done({});
}
