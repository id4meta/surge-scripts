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
// 20 格细线进度条: ratio 0..1, 用量>0 至少 1 格
const bar = (ratio) => {
  const r = Math.max(0, Math.min(1, ratio || 0));
  let filled = Math.round(r * 20);
  if (r > 0 && filled < 1) filled = 1;
  return "━".repeat(filled) + "─".repeat(20 - filled);
};

function get(opts) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    setTimeout(() => finish({ error: "超时" }), (opts.timeout || 5) * 1000 + 500);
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
    const why = r.error || ("HTTP " + (r.resp && r.resp.status));
    return $done({ title: "云服务用量", content: "用量数据: " + why, icon: "cloud.fill", "icon-color": GRAY });
  }
  let d;
  try { d = JSON.parse(r.data); } catch (e) {
    return $done({ title: "云服务用量", content: "用量数据: 异常", icon: "cloud.fill", "icon-color": GRAY });
  }
  const g = d.gcp || {}, c = d.cloady || {}, f = d.cloudflare || {};
  const lines = [
    `GCP: ${Number(g.sentGB || 0).toFixed(2)} / ${g.limitGB || 200} GB (1号重置)`,
    bar((g.sentGB || 0) / (g.limitGB || 200)),
    `Cloady: ${fmt(c.trafficOutMB || 0)} MB / ${Math.round((c.limitMB || 10240) / 1024)} GB (1号重置)`,
    bar((c.trafficOutMB || 0) / (c.limitMB || 10240)),
    `Cloudflare: ${fmt(f.requestsToday || 0)} / 10万次 (8点重置)`,
    bar((f.requestsToday || 0) / (f.limit || 100000)),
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
  return out.total ? out : null;
}

// 正文回退: 提取剩余流量/已用/总量/重置天数/到期
function parseBody(data) {
  if (!data) return null;
  let text = String(data);
  try { text = decodeURIComponent(escape(atob(text.replace(/\s/g, "")))); } catch (e) {}
  const num = (re) => { const m = text.match(re); return m ? parseFloat(m[1]) : null; };
  const toGB = (v, unit) => v == null ? null : (unit && /TB/i.test(unit) ? v * 1024 : /MB/i.test(unit || "") ? v / 1024 : v);
  const grab = (re) => { const m = text.match(re); return m ? toGB(parseFloat(m[1]), m[2]) : null; };
  const remain = grab(/剩余流量[:：]?\s*([\d.]+)\s*(TB|GB|MB)/i);
  const used = grab(/已用(?:流量)?[:：]?\s*([\d.]+)\s*(TB|GB|MB)/i);
  const total = grab(/(?:总流量|套餐流量|流量上限)[:：]?\s*([\d.]+)\s*(TB|GB|MB)/i);
  const resetDays = num(/距离下次重置[:：]?\s*(\d+)\s*天/);
  let expireDays = num(/套餐到期[:：]?\s*(\d+)\s*天/);
  if (expireDays == null) {
    const m = text.match(/套餐到期[:：]?\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (m) expireDays = Math.max(0, Math.ceil((new Date(+m[1], +m[2] - 1, +m[3]) - Date.now()) / 86400000));
  }
  if (remain == null && used == null) return null;
  return { remain, used, total, resetDays, expireDays };
}

async function subLine(name, url) {
  if (!url) return { lines: [`${name}: 未配置`], remain: null };
  const r = await get({ url, headers: { "User-Agent": "Surge/2670" }, timeout: 5 });
  if (r.error) return { lines: [`${name}: ${r.error}`], remain: null };
  const status = r.resp && r.resp.status;
  const info = parseUserinfo(r.resp && r.resp.headers);
  if (info) {
    const usedGB = ((info.upload || 0) + (info.download || 0)) / 1073741824;
    const totalGB = info.total / 1073741824;
    let text = `${name}: ${usedGB.toFixed(1)} / ${totalGB.toFixed(0)} GB`;
    if (info.expire) {
      const days = Math.max(0, Math.ceil((info.expire * 1000 - Date.now()) / 86400000));
      text += ` (余${days}天)`;
    }
    return { lines: [text, bar(usedGB / totalGB)], remain: Math.max(0, 1 - usedGB / totalGB) };
  }
  const body = parseBody(r.data);
  if (body) {
    const total = body.total != null ? body.total
      : (body.used != null && body.remain != null ? body.used + body.remain : null);
    if (total && body.used != null) {
      let text = `${name}: ${body.used.toFixed(1)} / ${total.toFixed(0)} GB`;
      const days = body.expireDays != null ? body.expireDays : body.resetDays;
      if (days != null) text += ` (余${days}天)`;
      return { lines: [text, bar(body.used / total)], remain: Math.max(0, 1 - body.used / total) };
    }
    if (body.remain != null) {
      let text = `${name}: 余 ${body.remain.toFixed(0)} GB`;
      if (body.resetDays != null) text += ` (${body.resetDays}天重置)`;
      else if (body.expireDays != null) text += ` (余${body.expireDays}天)`;
      return { lines: [text], remain: null };
    }
  }
  const why = status && status !== 200 ? "HTTP " + status : "无流量头";
  return { lines: [`${name}: ${why}`], remain: null };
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
    content: [...a.lines, ...b.lines, `更新于 ${nowHHMM()}`].join("\n"),
    icon: "arrow.up.arrow.down.circle.fill",
    "icon-color": color,
  });
}

(args.mode === "sub" ? subPanel() : cloudPanel()).catch(() =>
  $done({ title: args.mode === "sub" ? "订阅流量" : "云服务用量", content: "异常", icon: "cloud.fill", "icon-color": GRAY })
);
