/**
 * WeatherKit 降水地图 coverage 修复脚本（Surge http-response, requires-body=true）
 * 托管仓库：id4meta/surge-scripts/scripts/weather-map-metadata.js
 * 仅处理 /v1/mapOverlay/coverage/radar：追加中国范围多边形，
 * 消除斜纹遮罩与无预报提示；metadata 保持原版。
 */
try {
    if (!$request.url.includes("/coverage/radar")) {
        $done({});
    } else {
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
            const headers = {};
            for (const key of Object.keys($response.headers || {})) {
                const lower = key.toLowerCase();
                if (lower === "etag" || lower === "expires" || lower === "content-length" || lower === "cache-control") continue;
                headers[key] = $response.headers[key];
            }
            headers["Cache-Control"] = "max-age=86400, public";
            console.log(`[weather-map] coverage/radar features=${data.features.length}`);
            $done({ body: JSON.stringify(data), headers });
        }
    }
} catch (e) {
    console.log(`[weather-map] skipped: ${e.message || e}`);
    $done({});
}
