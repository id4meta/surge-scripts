/**
 * WeatherKit 降水地图 metadata 借壳替换脚本（Surge http-response, requires-body=true）
 * 托管仓库：id4meta/surge-scripts/scripts/weather-map-metadata.js
 * 将 overlays.radar 替换为 overlays.precipitation 的 12 小时预报配置，
 * 配合 Surge URL Rewrite 将 precipitationRadarMap 重写到 precipitationForecastByFrameTime。
 */
try {
    const data = JSON.parse($response.body);
    if (!data || typeof data !== "object" || !data.overlays || !data.overlays.precipitation || !data.overlays.radar) {
        console.log("[weather-map] skipped: missing overlays.precipitation/radar");
        $done({});
    } else {
        const radar = JSON.parse(JSON.stringify(data.overlays.precipitation));
        if (data.overlays.radar.supportedRegions !== undefined) {
            radar.supportedRegions = data.overlays.radar.supportedRegions;
        }
        if (data.overlays.radar.availabilityPath !== undefined) {
            radar.availabilityPath = data.overlays.radar.availabilityPath;
        }
        data.overlays.radar = radar;

        const headers = {};
        for (const key of Object.keys($response.headers || {})) {
            const lower = key.toLowerCase();
            if (lower === "etag" || lower === "expires" || lower === "content-length" || lower === "cache-control") continue;
            headers[key] = $response.headers[key];
        }
        headers["Cache-Control"] = "no-cache";

        console.log(`[weather-map] radar baseZoom=${radar.baseZoom} frameInterval=${radar.frameInterval} scales.ALL.id=${radar.scales && radar.scales.ALL ? radar.scales.ALL.id : ""}`);
        $done({ body: JSON.stringify(data), headers });
    }
} catch (e) {
    console.log(`[weather-map] skipped: ${e.message || e}`);
    $done({});
}
