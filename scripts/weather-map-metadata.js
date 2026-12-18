/**
 * WeatherKit 降水地图 metadata 修复测试脚本（Surge http-response, requires-body=true）
 * 托管仓库：id4meta/surge-scripts/scripts/weather-map-metadata.js
 * 参数：mode=delete（默认）删除 radar overlay 与 RADAR region；
 *       mode=empty 保留结构但清空 supportedRegions 与 RADAR geometry。
 */
const mode = (() => {
    try {
        const m = String($argument || "").match(/(?:^|&)mode=([^&]+)/);
        return m ? decodeURIComponent(m[1]) : "delete";
    } catch (e) {
        return "delete";
    }
})();

try {
    const data = JSON.parse($response.body);
    if (!data || typeof data !== "object") {
        $done({});
    } else {
        if (mode === "empty") {
            if (data.overlays && data.overlays.radar) {
                data.overlays.radar.supportedRegions = [];
            }
            if (data.regions && Array.isArray(data.regions.features)) {
                for (const feature of data.regions.features) {
                    if (feature && feature.id === "RADAR" && feature.geometry) {
                        feature.geometry.coordinates = [];
                    }
                }
            }
        } else {
            if (data.overlays && "radar" in data.overlays) {
                delete data.overlays.radar;
            }
            if (data.regions && Array.isArray(data.regions.features)) {
                data.regions.features = data.regions.features.filter(
                    feature => !(feature && feature.id === "RADAR")
                );
            }
        }

        const headers = {};
        for (const key of Object.keys($response.headers || {})) {
            const lower = key.toLowerCase();
            if (lower === "etag" || lower === "expires" || lower === "content-length") continue;
            headers[key] = $response.headers[key];
        }
        headers["Cache-Control"] = "no-cache";

        console.log(`[weather-map] mode=${mode} overlays=${data.overlays ? Object.keys(data.overlays).join(",") : ""}`);
        $done({ body: JSON.stringify(data), headers });
    }
} catch (e) {
    console.log(`[weather-map] skipped: ${e.message || e}`);
    $done({});
}
