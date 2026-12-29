// Surge Panel: 云服务用量 / 订阅流量
// argument 示例（密钥与订阅链接只经 argument 传入，勿硬编码）：
//   mode=cloud&auth=<X-Usage-Auth 密钥>
//   mode=sub&crosswall=<URL 编码后的订阅链接>&niaodi=<URL 编码后的订阅链接>
const CLOUD = { icon: "server.rack", ok: "#5C8DC9", warn: "#DF8F44", bad: "#CD534C", gray: "#8E8E93" };
const SUB = { icon: "speedometer", ok: "#56B4E9", warn: "#DF8F44", bad: "#CD534C", gray: "#8E8E93" };

const args = {};
try {
  const rawArg = typeof $argument !== "undefined" && $argument != null ? String($argument) : "";
  for (const pair of rawArg.split("&")) {
    const i = pair.indexOf("=");
    if (i > 0) {
      const k = pair.slice(0, i);
      const rawV = pair.slice(i + 1);
      try { args[k] = decodeURIComponent(rawV); } catch (e) { args[k] = rawV; }
    }
  }
} catch (e) {}

const safeNum = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (n) => safeNum(n, 0).toLocaleString("en-US");
const hhmm = (iso) => {
  const m = String(iso || "").match(/T(\d{2}:\d{2})/);
  return m ? m[1] : "--:--";
};
const nowHHMM = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};
// 16 格细线进度条单独成行
const bar = (ratio) => {
  const r = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  let filled = Math.round(r * 16);
  if (r > 0 && filled < 1) filled = 1;
  return "━".repeat(filled) + "─".repeat(16 - filled);
};
// SF Pro 比例字体下按字符相对宽度 (em) 计算视觉宽, 补齐空白对齐
const CHAR_EM = { W:0.95, M:0.95, G:0.73, C:0.73, N:0.73, O:0.73, D:0.73,
  P:0.60, A:0.60, B:0.60, E:0.60, F:0.60, H:0.60, K:0.60, R:0.60, S:0.60, U:0.60, V:0.60, X:0.60, Y:0.60,
  f:0.35, r:0.35, t:0.35, i:0.24, j:0.24, l:0.24, "1":0.42, " ":0.27, "/":0.28, ".":0.28, ",":0.28, "\u2002":0.5 };
const emWidth = (str) => [...String(str)].reduce((n, ch) => {
  if (CHAR_EM[ch] != null) return n + CHAR_EM[ch];
  if (ch >= "0" && ch <= "9") return n + 0.56;
  if (ch.charCodeAt(0) > 255) return n + 1.0;
  return n + 0.56;
}, 0);
const padEm = (need) => {
  let pad = "";
  while (need >= 0.5) { pad += "\u2002"; need -= 0.5; }
  while (need >= 0.14) { pad += " "; need -= 0.27; }
  return pad;
};
// 名称列对齐到 5.4em, 数值后补空白使右侧时间右对齐到整行 16.5em
const padName = (name) => name + padEm(Math.max(0.54, 5.4 - emWidth(name)));
const row = (left, right) => {
  if (!right) return left;
  const gap = Math.max(0.54, 16.5 - emWidth(left) - emWidth(right));
  return left + padEm(gap) + right;
};
// 到期时间戳 -> YY-MM-DD, 超过 10 年写长期, 异常溢出时间戳忽略
const expireLabel = (ts) => {
  if (!Number.isFinite(ts) || ts <= 0) return "";
  const d = new Date(ts * 1000);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  if (y < 1970 || y > 2999) return "";
  if (d.getTime() - Date.now() > 10 * 365.25 * 86400000) return "长期";
  const p = (n) => String(n).padStart(2, "0");
  return String(y).slice(-2) + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
};

function decodeBase64Utf8(str) {
  const clean = String(str).replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!clean || clean.length % 4 === 1 || /[^A-Za-z0-9+/=]/.test(clean)) return null;
  const padded = clean.length % 4 ? clean + "=".repeat(4 - (clean.length % 4)) : clean;
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = chars.indexOf(padded[i]);
    const c1 = chars.indexOf(padded[i + 1]);
    const c2 = padded[i + 2] === "=" ? 0 : chars.indexOf(padded[i + 2]);
    const c3 = padded[i + 3] === "=" ? 0 : chars.indexOf(padded[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    bytes.push((n >> 16) & 255);
    if (padded[i + 2] !== "=") bytes.push((n >> 8) & 255);
    if (padded[i + 3] !== "=") bytes.push(n & 255);
  }
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
  }
  let pct = "";
  for (const b of bytes) pct += "%" + b.toString(16).padStart(2, "0");
  return decodeURIComponent(pct);
}

function get(opts) {
  return new Promise((resolve) => {
    let done = false;
    let timer = null;
    const finish = (v) => {
      if (!done) {
        done = true;
        if (timer !== null) { clearTimeout(timer); timer = null; }
        resolve(v);
      }
    };
    timer = setTimeout(() => finish({ error: "超时" }), (opts.timeout || 5) * 1000 + 500);
    try {
      $httpClient.get(opts, (err, resp, data) => {
        if (err) return finish({ error: "异常" });
        finish({ resp, data });
      });
    } catch (e) { finish({ error: "异常" }); }
  });
}

function isValidCloudData(v) {
  return Boolean(v && typeof v === "object" && !Array.isArray(v) && (v.gcp || v.cloady || v.cloudflare));
}

async function cloudPanel() {
  const r = await get({
    url: "https://usage.zyhereis.dpdns.org/",
    headers: { "X-Usage-Auth": args.auth || "" },
    timeout: 5,
  });
  let d = null;
  if (!r.error && r.resp && r.resp.status === 200) {
    try {
      const parsed = JSON.parse(r.data);
      if (isValidCloudData(parsed)) d = parsed;
    } catch (e) {}
  }
  if (!d) {
    // 拉取失败: 读上次缓存渲染, 末行注明
    let cached = null;
    try {
      const parsedCache = JSON.parse($persistentStore.read("usage-panel-cloud") || "null");
      if (isValidCloudData(parsedCache)) cached = parsedCache;
    } catch (e) {}
    if (cached) return renderCloud(cached, "刷新失败，显示 " + hhmm(cached.updatedAt) + " 缓存");
    const why = r.error === "超时" ? "请求超时" : r.error ? "异常" : "异常 (HTTP " + (r.resp && r.resp.status) + ")";
    return $done({ title: "云服务用量", content: "用量数据  " + why, icon: CLOUD.icon, "icon-color": CLOUD.bad });
  }
  try { $persistentStore.write(JSON.stringify(d), "usage-panel-cloud"); } catch (e) {}
  renderCloud(d, "同步于 " + hhmm(d.updatedAt));
}

function renderCloud(d, footer) {
  const g = (d.gcp && typeof d.gcp === "object") ? d.gcp : {};
  const c = (d.cloady && typeof d.cloady === "object") ? d.cloady : {};
  const f = (d.cloudflare && typeof d.cloudflare === "object") ? d.cloudflare : {};
  const gSent = safeNum(g.sentGB, 0);
  const gLim = safeNum(g.limitGB, 200) > 0 ? safeNum(g.limitGB, 200) : 200;
  const cOut = safeNum(c.trafficOutMB, 0);
  const cLim = safeNum(c.limitMB, 10240) > 0 ? safeNum(c.limitMB, 10240) : 10240;
  const cfReq = safeNum(f.requestsToday, 0);
  const cfLimit = safeNum(f.limit, 100000) > 0 ? safeNum(f.limit, 100000) : 100000;
  const cfLimitLabel = cfLimit >= 10000
    ? `${(cfLimit / 10000).toFixed(1).replace(/\.0$/, "")}万`
    : fmt(cfLimit);
  const lines = [
    row(padName("GCP") + `${gSent.toFixed(1)}/${gLim}GB`, "1号"),
    bar(gSent / gLim),
    row(padName("Cloady") + `${fmt(cOut)}MB/${Math.round(cLim / 1024)}GB`, "1号"),
    bar(cOut / cLim),
    row(padName("Cloudflare") + `${fmt(cfReq)}/${cfLimitLabel}`, "8点"),
    bar(cfReq / cfLimit),
    footer,
  ];
  const maxPct = Math.max(safeNum(g.pct, 0), safeNum(c.pct, 0), safeNum(f.pct, 0));
  const color = maxPct >= 90 ? CLOUD.bad : maxPct >= 70 ? CLOUD.warn : CLOUD.ok;
  $done({ title: "云服务用量", content: lines.join("\n"), icon: CLOUD.icon, "icon-color": color });
}

function parseUserinfo(headers) {
  if (!headers || typeof headers !== "object") return null;
  let raw = null;
  for (const k of Object.keys(headers)) {
    if (k.toLowerCase() === "subscription-userinfo") { raw = headers[k]; break; }
  }
  if (!raw) return null;
  const out = {};
  String(raw).split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > 0) out[p.slice(0, i).trim().toLowerCase()] = Number(p.slice(i + 1).trim());
  });
  return Number.isFinite(out.total) && out.total > 0 ? out : null;
}

// 正文回退: 节点名含剩余流量/天数时提取 (无总量则进度条留空)
function parseBody(data) {
  if (!data) return null;
  let text = String(data);
  try {
    const decoded = decodeBase64Utf8(text);
    if (decoded && /[^\x00-\x08\x0e-\x1f]/.test(decoded)) text = decoded;
  } catch (e) {}
  const grab = (re) => {
    const m = text.match(re);
    if (!m) return null;
    const v = parseFloat(m[1]);
    if (!Number.isFinite(v)) return null;
    return /TB/i.test(m[2]) ? v * 1024 : /MB/i.test(m[2]) ? v / 1024 : v;
  };
  const remain = grab(/剩余流量[:：]?\s*(\d+(?:\.\d+)?)\s*(TB|GB|MB)/i);
  const used = grab(/已用(?:流量)?[:：]?\s*(\d+(?:\.\d+)?)\s*(TB|GB|MB)/i);
  const total = grab(/(?:总流量|套餐流量|流量上限)[:：]?\s*(\d+(?:\.\d+)?)\s*(TB|GB|MB)/i);
  const daysM = text.match(/(?:距离下次重置|剩余天数|到期)[:：]?\s*(\d+)\s*天/);
  const dateM = text.match(/(?:套餐到期|到期日期)[:：]?\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  let expireTs = null;
  if (dateM) expireTs = Math.floor(new Date(+dateM[1], +dateM[2] - 1, +dateM[3]).getTime() / 1000);
  else if (daysM) expireTs = Math.floor(Date.now() / 1000) + Number(daysM[1]) * 86400;
  if (remain == null && used == null) return null;
  return { remain, used, total, expireTs };
}

async function subLine(name, url) {
  if (!url) return { lines: [`${name}  未配置`], remain: null };
  // 机场对 Surge UA 不下发流量头, 用 Clash UA 获取 Subscription-Userinfo
  const r = await get({ url, headers: { "User-Agent": "Clash/1.0" }, timeout: 8 });
  if (r.error) return { lines: [`${name}  ${r.error}`], remain: null };
  const status = r.resp && r.resp.status;
  const info = parseUserinfo(r.resp && r.resp.headers);
  if (info) {
    const up = Number.isFinite(info.upload) && info.upload > 0 ? info.upload : 0;
    const down = Number.isFinite(info.download) && info.download > 0 ? info.download : 0;
    const usedGB = (up + down) / 1073741824;
    const totalGB = info.total / 1073741824;
    return {
      lines: [row(padName(name) + `${totalGB >= 1000 ? usedGB.toFixed(0) : usedGB.toFixed(1)}/${totalGB.toFixed(0)}GB`, expireLabel(info.expire)), bar(usedGB / totalGB)],
      remain: Math.max(0, 1 - usedGB / totalGB),
    };
  }
  const body = parseBody(r.data);
  if (body) {
    const total = body.total != null && body.total > 0 ? body.total
      : (body.used != null && body.remain != null && (body.used + body.remain) > 0 ? body.used + body.remain : null);
    const used = body.used != null ? body.used
      : (total != null && body.remain != null ? Math.max(0, total - body.remain) : null);
    if (total && used != null) {
      return {
        lines: [row(padName(name) + `${total >= 1000 ? used.toFixed(0) : used.toFixed(1)}/${total.toFixed(0)}GB`, expireLabel(body.expireTs)), bar(used / total)],
        remain: Math.max(0, 1 - used / total),
      };
    }
    if (body.remain != null) {
      // 无总量: 进度条留空, 数值行显示剩余量, 右侧到期日
      return {
        lines: [row(padName(name) + `${body.remain.toFixed(0)}GB`, expireLabel(body.expireTs)), bar(0)],
        remain: null,
      };
    }
  }
  const why = status && status !== 200 ? "HTTP " + status : "无流量头";
  return { lines: [`${name}  ${why}`], remain: null };
}

async function subPanel() {
  const [a, b] = await Promise.all([
    subLine("CrossWall", args.crosswall),
    subLine("Niaodi", args.niaodi),
  ]);
  const remains = [a.remain, b.remain].filter((v) => v != null);
  const min = remains.length ? Math.min(...remains) : null;
  const color = min == null ? SUB.gray : min <= 0.1 ? SUB.bad : min <= 0.3 ? SUB.warn : SUB.ok;
  $done({
    title: "订阅流量",
    content: [...a.lines, ...b.lines, `同步于 ${nowHHMM()}`].join("\n"),
    icon: SUB.icon,
    "icon-color": color,
  });
}

const fallbackError = () =>
  $done({
    title: args.mode === "sub" ? "订阅流量" : "云服务用量",
    content: "异常",
    icon: args.mode === "sub" ? SUB.icon : CLOUD.icon,
    "icon-color": CLOUD.bad,
  });

try {
  Promise.resolve()
    .then(() => (args.mode === "sub" ? subPanel() : cloudPanel()))
    .catch(fallbackError);
} catch (e) {
  fallbackError();
}
