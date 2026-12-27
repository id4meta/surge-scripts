// Surge Panel: 云服务用量 / 订阅流量
// argument 示例（密钥与订阅链接只经 argument 传入，勿硬编码）：
//   mode=cloud&auth=<X-Usage-Auth 密钥>
//   mode=sub&crosswall=<URL 编码后的订阅链接>&niaodi=<URL 编码后的订阅链接>
const args = {};
String($argument || "").split("&").forEach((pair) => {
  const i = pair.indexOf("=");
  if (i > 0) args[pair.slice(0, i)] = decodeURIComponent(pair.slice(i + 1));
});

const GREEN = "#30D158", ORANGE = "#FF9F0A", RED = "#FF453A", GRAY = "#8E8E93";
const fmt = (n) => Number(n).toLocaleString("en-US");
const hhmm = (iso) => {
  const m = String(iso || "").match(/T(\d{2}:\d{2})/);
  return m ? m[1] : "--:--";
};
const nowHHMM = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};

function get(opts) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    setTimeout(() => finish({ error: "获取超时" }), (opts.timeout || 5) * 1000 + 500);
    try {
      $httpClient.get(opts, (err, resp, data) => {
        if (err) return finish({ error: "异常" });
        finish({ resp, data });
      });
    } catch (e) { finish({ error: "异常" }); }
  });
}

async function cloudPanel() {
  const r = await get({
    url: "https://usage.zyhereis.dpdns.org/",
    headers: { "X-Usage-Auth": args.auth || "" },
    timeout: 5,
  });
  if (r.error || !r.resp || r.resp.status !== 200) {
    return $done({ title: "云服务用量", content: "用量数据" + (r.error || "异常"), icon: "cloud.fill", "icon-color": GRAY });
  }
  let d;
  try { d = JSON.parse(r.data); } catch (e) {
    return $done({ title: "云服务用量", content: "用量数据异常", icon: "cloud.fill", "icon-color": GRAY });
  }
  const g = d.gcp || {}, c = d.cloady || {}, f = d.cloudflare || {};
  const lines = [
    `GCP 出站：${Number(g.sentGB || 0).toFixed(2)} / ${g.limitGB || 200} GB（${g.pct ?? 0}%）`,
    `Cloady：${fmt(c.trafficOutMB || 0)} MB / ${Math.round((c.limitMB || 10240) / 1024)} GB · WARP ${c.warpUp ? (c.warpMs != null ? c.warpMs + " ms" : "正常") : "异常"}`,
    `Cloudflare：${fmt(f.requestsToday || 0)} / ${fmt(f.limit || 100000)} 次`,
    `更新于 ${hhmm(d.updatedAt)}`,
  ];
  const maxPct = Math.max(g.pct || 0, c.pct || 0, f.pct || 0);
  const color = maxPct >= 90 ? RED : maxPct >= 70 ? ORANGE : GREEN;
  $done({ title: "云服务用量", content: lines.join("\n"), icon: "cloud.fill", "icon-color": color });
}

function parseUserinfo(headers) {
  if (!headers) return null;
  let raw = null;
  for (const k of Object.keys(headers)) {
    if (k.toLowerCase() === "subscription-userinfo") { raw = headers[k]; break; }
  }
  if (!raw) return null;
  const out = {};
  String(raw).split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > 0) out[p.slice(0, i).trim()] = Number(p.slice(i + 1).trim());
  });
  return out;
}

async function subLine(name, url) {
  if (!url) return { text: `${name}：未配置`, remain: null };
  const r = await get({ url, headers: { "User-Agent": "Surge iOS" }, timeout: 5 });
  if (r.error) return { text: `${name}：${r.error}`, remain: null };
  const info = parseUserinfo(r.resp && r.resp.headers);
  if (!info || !info.total) return { text: `${name}：异常`, remain: null };
  const usedGB = ((info.upload || 0) + (info.download || 0)) / 1073741824;
  const totalGB = info.total / 1073741824;
  let text = `${name}：已用 ${usedGB.toFixed(2)} / ${totalGB.toFixed(0)} GB`;
  if (info.expire) {
    const days = Math.max(0, Math.ceil((info.expire * 1000 - Date.now()) / 86400000));
    text += ` · 余 ${days} 天`;
  }
  return { text, remain: Math.max(0, 1 - usedGB / totalGB) };
}

async function subPanel() {
  const [a, b] = await Promise.all([
    subLine("CrossWall", args.crosswall),
    subLine("Niaodi", args.niaodi),
  ]);
  const remains = [a.remain, b.remain].filter((v) => v != null);
  const min = remains.length ? Math.min(...remains) : null;
  const color = min == null ? GRAY : min <= 0.1 ? RED : min <= 0.3 ? ORANGE : GREEN;
  $done({
    title: "订阅流量",
    content: [a.text, b.text, `更新于 ${nowHHMM()}`].join("\n"),
    icon: "arrow.up.arrow.down.circle.fill",
    "icon-color": color,
  });
}

(args.mode === "sub" ? subPanel() : cloudPanel()).catch(() =>
  $done({ title: args.mode === "sub" ? "订阅流量" : "云服务用量", content: "异常", icon: "cloud.fill", "icon-color": GRAY })
);
