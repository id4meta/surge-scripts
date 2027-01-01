/**
 * 统一多 App 去广告与界面精简脚本（12306 / QQ外链 / 酷安 / 知乎 / 小红书 / 美团 / Reddit / 高德 / 滴滴 / 微信 / 京东 / 淘宝 / 拼多多 / 夸克 / 值得买）
 * 托管仓库：id4meta/surge-scripts/scripts/app-adblock-custom.js
 * 说明：部分 App（如小红书）直连 IP 时 $request.url 为 https://<IP>/path，不含域名，
 * 因此统一按接口路径或 Host 头匹配，域名边界由 Surge [Script] pattern 负责约束。
 */
const url = ($request && $request.url) || '';
const reqHost = String($request?.headers?.Host || $request?.headers?.host || '').toLowerCase();
const ZHIHU_ETAG_TAG = 'nr8';
const ZHIHU_ETAG_SUFFIX = '_' + ZHIHU_ETAG_TAG;
const ZHIHU_ETAG_QUERY_RE = new RegExp(`(?:_|%5[fF])${ZHIHU_ETAG_TAG}$`);
const ZHIHU_ETAG_HEADER_RE = new RegExp(`^(.*)${ZHIHU_ETAG_SUFFIX}("?)$`);
const safeLogUrl = (u) => {
    const s = String(u || '');
    const m = s.match(/^(https?:\/\/[^/?#]+[^?#]*)/i);
    return m ? m[1] : s.split(/[?#]/)[0];
};
const safeJsString = (str) => JSON.stringify(String(str)).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const hasObjectKey = (obj, targetKey, depth = 0) => {
    if (!obj || typeof obj !== 'object' || depth > 8) return false;
    if (Array.isArray(obj)) {
        for (const item of obj) if (hasObjectKey(item, targetKey, depth + 1)) return true;
        return false;
    }
    if (Object.prototype.hasOwnProperty.call(obj, targetKey)) return true;
    for (const k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k) && hasObjectKey(obj[k], targetKey, depth + 1)) return true;
    }
    return false;
};

// 高德 AI SSE 通用处理：解析 data: JSON 块；剔除后 seq（及可选 card_pos）连续重排，避免客户端等跳号卡骨架屏
const parseSseData = (chunk) => {
    const dataText = chunk.split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n');
    if (!dataText) return null;
    try {
        const obj = JSON.parse(dataText);
        return obj && typeof obj === 'object' ? obj : null;
    } catch (e) {
        return null;
    }
};
const rebuildSse = (chunks, renumberCardPos) => {
    let seq = 1;
    let cardPos = 1;
    return chunks.map((chunk) => {
        const obj = parseSseData(chunk);
        if (!obj) return chunk;
        let changed = false;
        if ('seq' in obj) {
            obj.seq = typeof obj.seq === 'string' ? String(seq) : seq;
            seq++;
            changed = true;
        }
        if (renumberCardPos && typeof obj?.component?.extra_info?.card_pos === 'number') {
            obj.component.extra_info.card_pos = cardPos++;
            changed = true;
        }
        if (!changed) return chunk;
        let dataWritten = false;
        return chunk.split(/\r?\n/).map((line) => {
            if (!line.startsWith('data:')) return line;
            if (dataWritten) return null;
            dataWritten = true;
            return 'data: ' + JSON.stringify(obj);
        }).filter((line) => line !== null).join('\n');
    }).join('\n\n');
};

// 请求阶段处理：淘宝 NewDetail 预加载短路 + 12306 去广告 + QQ 外链安全解码 302 直跳
if (typeof $response === 'undefined' && url.includes('mtop.relationrecommend.newfacerecommend.recommend/')) {
    try {
        let reqBody = (typeof $request !== 'undefined' && typeof $request.body === 'string') ? $request.body : '';
        try { if (reqBody.includes('%')) reqBody = decodeURIComponent(reqBody); } catch (_) {}
        const matches = reqBody.match(/recommend_(?:orderlist|orderdetail|pay_success|collection|cart|my_taobao|waitpay)[a-z0-9_]*/gi);
        if (matches && matches.length > 0) {
            const containers = {};
            const seen = new Set();
            for (const cid of matches) {
                if (seen.has(cid)) continue;
                seen.add(cid);
                containers[cid] = {
                    base: {
                        containerId: cid,
                        containerDataType: cid + '_base',
                        dataType: 'base',
                        dataChange: 'true',
                        success: 'true',
                        expTimeInterval: '86400000',
                        sections: [],
                        ext: {},
                        pageParams: { pageNum: '0', pageTotal: '0', itemLastCount: '0', isLastPage: 'y' }
                    }
                };
            }
            $done({
                response: {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        "api": 'mtop.relationrecommend.newfacerecommend.recommend',
                        "v": '1.0',
                        "ret": ['SUCCESS::调用成功'],
                        "data": { containers }
                    })
                }
            });
            return;
        }
    } catch (_) {}
    $done({});
    return;
}
if (typeof $response === 'undefined' && url.includes('mtop.relationrecommend.wirelessrecommend.recommend/2.0/')) {
    try {
        const rawBody = typeof $request?.body === 'string' ? $request.body : '';
        if (rawBody) {
            let decBody = rawBody;
            try { decBody = decodeURIComponent(rawBody); } catch (_) {}
            if (/"appId"\s*:\s*"?3175"?/.test(decBody) && /ndPreLoad/i.test(decBody)) {
                $done({
                    response: {
                        status: 200,
                        headers: { 'Content-Type': 'application/json; charset=utf-8' },
                        body: JSON.stringify({
                            api: 'mtop.relationrecommend.wirelessrecommend.recommend',
                            v: '2.0',
                            ret: ['SUCCESS::调用成功'],
                            data: { preloadSectionList: {}, result: [] }
                        })
                    }
                });
            } else {
                $done({});
            }
        } else {
            $done({});
        }
    } catch (_) {
        $done({});
    }
} else if (typeof $response === 'undefined' && url.includes('/ad/ser/getAdList')) {
    try {
        const parsed = typeof $request?.body === 'string' && $request.body ? JSON.parse($request.body) : {};
        const reqObj = parsed && typeof parsed === 'object' ? parsed : {};
        let respBody;
        if (reqObj.placementNo === '0007') {
            respBody = {
                materialsList: [{ billMaterialsId: '6491', filePath: 'adblock', creativeType: 1 }],
                advertParam: { skipTime: 1 },
                code: '00'
            };
        } else if (reqObj.placementNo === 'G0054') {
            respBody = { code: '00', materialsList: [{}] };
        } else {
            respBody = { code: '00', message: '无广告返回' };
        }
        $done({ response: { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(respBody) } });
    } catch (e) {
        console.log(`[12306] skipped: ${e.message || e}`);
        $done({});
    }
} else if (typeof $response === 'undefined' && (url.includes('c.pc.qq.com/') || url.includes('cgi.connect.qq.com/') || /^(c\.pc|cgi\.connect)\.qq\.com$/.test(reqHost))) {
    try {
        const qIdx = url.indexOf('?');
        let target = '';
        if (qIdx >= 0) {
            const params = url.slice(qIdx + 1).split('&');
            for (const pair of params) {
                const eq = pair.indexOf('=');
                if (eq < 0) continue;
                const k = pair.slice(0, eq);
                if (k === 'pfurl' || k === 'url') {
                    let v = pair.slice(eq + 1);
                    for (let i = 0; i < 2; i++) {
                        try {
                            const dec = decodeURIComponent(v);
                            if (dec === v) break;
                            v = dec;
                        } catch (e) { break; }
                    }
                    v = v.replace(/[\r\n\x00-\x1f]/g, '').trim();
                    if (/^https?:\/\//i.test(v) && !/^https?:\/\/(c\.pc|cgi\.connect)\.qq\.com(\/|$)/i.test(v)) { target = v; break; }
                }
            }
        }
        if (target) {
            console.log('[QQ] 外链直跳:' + safeLogUrl(target));
            $done({ response: { status: 302, headers: { Location: target }, body: '' } });
        } else {
            $done({});
        }
    } catch (e) {
        $done({});
    }
} else if (typeof $response === 'undefined' && url.includes('/api/cloud/') && url.includes('config/all')) {
    // 知乎云控防 304 缓存：未打标(_nr8)旧 ETag 强制清参数拉全量 200；已打标 ETag 去后缀保留 304 缓存零开销
    try {
        let nextUrl = url;
        let urlChanged = false;
        const qIdx = url.indexOf('?');
        if (qIdx >= 0) {
            const base = url.slice(0, qIdx);
            const parts = url.slice(qIdx + 1).split('&');
            const out = [];
            for (const pair of parts) {
                const eq = pair.indexOf('=');
                const k = eq >= 0 ? pair.slice(0, eq) : pair;
                if (k === 'ifNotMatch') {
                    const v = eq >= 0 ? pair.slice(eq + 1) : '';
                    let dec = v;
                    try { dec = decodeURIComponent(v); } catch (e) {}
                    if (dec.endsWith(ZHIHU_ETAG_SUFFIX)) {
                        const stripped = v.replace(ZHIHU_ETAG_QUERY_RE, '');
                        out.push(`${k}=${stripped}`);
                        urlChanged = true;
                    } else if (v) {
                        urlChanged = true;
                        console.log('[知乎] 清除未打标云控 ETag，触发全量刷新');
                    }
                } else if (pair) {
                    out.push(pair);
                }
            }
            if (urlChanged) nextUrl = out.length ? `${base}?${out.join('&')}` : base;
        }
        let nextHeaders = null;
        if ($request?.headers && typeof $request.headers === 'object') {
            for (const hk of Object.keys($request.headers)) {
                if (hk.toLowerCase() === 'if-none-match') {
                    const hv = String($request.headers[hk] || '');
                    if (!nextHeaders) nextHeaders = { ...$request.headers };
                    const m = hv.match(ZHIHU_ETAG_HEADER_RE);
                    if (m) nextHeaders[hk] = m[1] + m[2];
                    else delete nextHeaders[hk];
                }
            }
        }
        if (urlChanged || nextHeaders) {
            const res = {};
            if (urlChanged) res.url = nextUrl;
            if (nextHeaders) res.headers = nextHeaders;
            $done(res);
        } else {
            $done({});
        }
    } catch (e) {
        $done({});
    }
} else if (typeof $response === 'undefined' && (url.includes('appcloud2.zhihu.com/') || reqHost.includes('appcloud2.zhihu.com')) && /\/v\d+\/config/.test(url)) {
    // 知乎 appcloud2 云控防 304 缓存：冷启动单次请求，清除 If-None-Match 确保新版改写即时生效
    try {
        let nextHeaders = null;
        if ($request?.headers && typeof $request.headers === 'object') {
            for (const hk of Object.keys($request.headers)) {
                if (hk.toLowerCase() === 'if-none-match') {
                    if (!nextHeaders) nextHeaders = { ...$request.headers };
                    delete nextHeaders[hk];
                }
            }
        }
        $done(nextHeaders ? { headers: nextHeaders } : {});
    } catch (e) {
        $done({});
    }
} else if (typeof $response === 'undefined') {
    $done({});
} else if (url.includes('/v1/ai_rec/home_explore')) {
    // 高德探索页 SSE：剔除按摩/足浴等推荐楼层 chunk（响应为 text/event-stream，须在 JSON.parse 之前处理）
    try {
        const raw = typeof $response.body === 'string' ? $response.body : '';
        const badRe = /按摩|足浴|足道|足疗|洗浴|养生馆|瑶浴|采耳|推拿|理疗/;
        const chunks = raw.split(/\r?\n\r?\n/);
        let removed = 0;
        const kept = chunks.filter((chunk) => {
            if (!chunk.includes('MdCard_Explore_0') && !chunk.includes('AiMapPoints')) return true;
            try {
                const obj = parseSseData(chunk);
                if (!obj) return true;
                const modules = obj?.component?.data?.data?.modules;
                if (!modules || typeof modules !== 'object') return true;
                const title = modules.MdCard_Explore_0?.data?.title?.text;
                if (typeof title === 'string' && badRe.test(title)) { removed++; return false; }
                const list = modules.AiMapPoints?.data?.list;
                if (Array.isArray(list) && list.length > 0) {
                    const hitCount = list.filter((item) => {
                        const lp = item?.log_param;
                        return lp && [lp.ttag, lp.tab_title].some((v) => v != null && badRe.test(typeof v === 'string' ? v : JSON.stringify(v)));
                    }).length;
                    if (hitCount >= list.length / 2) { removed++; return false; }
                }
                return true;
            } catch (e) {
                return true;
            }
        });
        if (removed > 0) {
            console.log(`[高德] 探索页 SSE 已剔除推荐楼层:${removed}`);
            $done({ body: rebuildSse(kept, false) });
        } else {
            $done({});
        }
    } catch (e) {
        $done({});
    }
} else if (url.includes('/v1/ai_rec/home_qs')) {
    // 高德首页 AI QS SSE：剔除推广卡片（响应为 text/event-stream，须在 JSON.parse 之前处理）
    try {
        const raw = typeof $response.body === 'string' ? $response.body : '';
        const badToolIds = new Set(['ceb5909a9d934bcf870a2270200fece4', '3f8a62c9d7144be6a059e23c81f47d90']);
        const promoRe = /超划算|红包工具|会场红包|低价抢先囤|扫街券|为你发现隐藏的好价/;
        let removed = 0;
        const kept = raw.split(/\r?\n\r?\n/).filter((chunk) => {
            const obj = parseSseData(chunk);
            const ei = obj?.component?.extra_info;
            if (!ei || typeof ei !== 'object') return true;
            if (badToolIds.has(String(ei.toolId || ''))) { removed++; return false; }
            if (!ei.cardName) {
                let meta = '';
                try { meta = typeof ei.meta_info === 'string' ? decodeURIComponent(ei.meta_info) : ''; } catch (e) { meta = String(ei.meta_info || ''); }
                if (promoRe.test([ei.topic, ei.intent, meta].map((v) => String(v || '')).join(' '))) { removed++; return false; }
            }
            return true;
        });
        if (removed > 0) {
            console.log(`[高德] 首页 QS SSE 已剔除推广卡片:${removed}`);
            $done({ body: rebuildSse(kept, true) });
        } else {
            $done({});
        }
    } catch (e) {
        $done({});
    }
} else if (url.includes('/cgi-bin/mmspamsupport-bin/newredirectconfirmcgi')) {
    // 微信外部链接解锁：拦截页 HTML 提取真实目标（须在 JSON.parse 之前处理）
    try {
        const html = typeof $response.body === 'string' ? $response.body : '';
        const safeFromCodePoint = (cp, fallback) => (Number.isInteger(cp) && cp >= 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : fallback);
        const decodeEntities = (str) => String(str)
            .replace(/&#x([0-9a-fA-F]+);/g, (m, hex) => safeFromCodePoint(parseInt(hex, 16), m))
            .replace(/&#(\d+);/g, (m, dec) => safeFromCodePoint(parseInt(dec, 10), m))
            .replace(/&amp;/gi, '&')
            .replace(/&quot;/gi, '"')
            .replace(/&apos;/gi, "'")
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>');
        const unescapeUrl = (str) => decodeEntities(String(str)
            .replace(/\\u([0-9a-fA-F]{4})/g, (m, hex) => String.fromCharCode(parseInt(hex, 16)))
            .replace(/\\\//g, '/')
            .replace(/\\x26/gi, '&'))
            .trim();
        const isExternalUrl = (u) => /^https?:\/\//.test(u) && !/^https?:\/\/(weixin110\.qq\.com|security\.wechat\.com)(\/|$)/.test(u);
        const isStaticAssetUrl = (u) => {
            if (/^https?:\/\/(?:res\.wx\.qq\.com|res2\.wx\.qq\.com|wx\.gtimg\.com|imgcache\.qq\.com|mmbiz\.qpic\.cn)(?:\/|$)/i.test(u)) return true;
            const clean = u.split(/[?#]/)[0];
            return /\.(?:css|js|mjs|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|otf|map)$/i.test(clean);
        };
        const extractFromText = (text, skipStatic = false) => {
            if (!text) return '';
            const decoded = unescapeUrl(text);
            if (isExternalUrl(decoded) && (!skipStatic || !isStaticAssetUrl(decoded))) return decoded;
            const urls = decoded.match(/https?:\/\/[^\s"'<>\\]+/g) || [];
            for (const u of urls) {
                if (isExternalUrl(u) && (!skipStatic || !isStaticAssetUrl(u))) return u;
            }
            return '';
        };
        // 解析 var cgiData = {...};
        let cgiData = null;
        const cgiMatch = html.match(/var\s+cgiData\s*=\s*(\{[\s\S]*?\})\s*;/);
        if (cgiMatch) {
            try { cgiData = JSON.parse(cgiMatch[1]); } catch (e) { cgiData = null; }
        }
        let targetUrl = '';
        let appealUrl = '';
        if (cgiData && typeof cgiData === 'object') {
            targetUrl = extractFromText(cgiData.url) || extractFromText(cgiData.desc);
            const links = Array.isArray(cgiData.links) ? cgiData.links : [];
            for (const link of links) {
                const linkUrl = unescapeUrl(link?.url || '');
                if (/^https?:\/\/(weixin110\.qq\.com|security\.wechat\.com)(\/|$)/.test(linkUrl) && !appealUrl) appealUrl = linkUrl;
                if (!targetUrl) {
                    const paramMatch = linkUrl.match(/[?&]url=([^&]+)/);
                    if (paramMatch) {
                        try {
                            let b64 = decodeURIComponent(paramMatch[1]).replace(/-/g, '+').replace(/_/g, '/');
                            while (b64.length % 4) b64 += '=';
                            const b64chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
                            const rawBytes = [];
                            for (let i = 0; i < b64.length; i += 4) {
                                const c0 = b64chars.indexOf(b64[i]);
                                const c1 = b64chars.indexOf(b64[i + 1]);
                                const c2 = b64[i + 2] === '=' ? 0 : b64chars.indexOf(b64[i + 2]);
                                const c3 = b64[i + 3] === '=' ? 0 : b64chars.indexOf(b64[i + 3]);
                                if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) break;
                                const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
                                rawBytes.push((n >> 16) & 255);
                                if (b64[i + 2] !== '=') rawBytes.push((n >> 8) & 255);
                                if (b64[i + 3] !== '=') rawBytes.push(n & 255);
                            }
                            let bin = '';
                            if (typeof TextDecoder !== 'undefined') {
                                bin = new TextDecoder('utf-8').decode(new Uint8Array(rawBytes));
                            } else {
                                for (const b of rawBytes) bin += String.fromCharCode(b);
                                try { bin = decodeURIComponent(escape(bin)); } catch (e) { /* fallback latin1 */ }
                            }
                            const decoded = unescapeUrl(bin);
                            if (isExternalUrl(decoded)) targetUrl = decoded;
                        } catch (e) { /* ignore */ }
                    }
                }
            }
        }
        if (!targetUrl) {
            // 正则兜底：先 cgiData 风格字段，再全文非风控域名非静态资源链接
            const fieldMatch = html.match(/"url"\s*:\s*"([^"]+)"/) || html.match(/url\s*:\s*['"]([^'"]+)['"]/);
            if (fieldMatch) targetUrl = extractFromText(fieldMatch[1]);
            if (!targetUrl) targetUrl = extractFromText(html, true);
        }
        if (!targetUrl) {
            $done({});
        } else {
            const hardBlocked = cgiData?.type === 'empty'
                || html.includes('block_type=') || appealUrl.includes('block_type=')
                || /生成违规内容|谨慎识别及访问|已停止访问该网页|如需浏览，请长按网址复制/.test(String(cgiData?.title || '') + html);
            const escHtml = (str) => String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
            const escaped = escHtml(targetUrl);
            console.log('[微信] 外链解锁' + (hardBlocked ? '(硬封禁)' : '') + ':' + safeLogUrl(targetUrl));
            if (!hardBlocked) {
                const htmlOut = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=' + escaped + '"><title>正在跳转</title></head><body><script>window.location.replace(' + safeJsString(targetUrl) + ');</script><p>正在跳转，如未自动打开请<a href="' + escaped + '">点击这里</a></p></body></html>';
                $done({ status: 200, headers: { "Content-Type": "text/html; charset=utf-8" }, body: htmlOut });
            } else {
                const appealHtml = appealUrl ? '<p><a class="secondary" href="' + escHtml(appealUrl) + '">打开原申诉页</a></p>' : '';
                const fallbackHtml = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>微信外链解锁</title><style>'
                    + 'body{font-family:-apple-system,sans-serif;margin:0;padding:24px;background:#fff;color:#111;word-break:break-all}'
                    + 'a{color:#576b95}.url{font-size:16px;line-height:1.5;padding:12px;border:1px solid #ddd;border-radius:8px}'
                    + 'button{display:block;width:100%;padding:12px;margin:16px 0;font-size:16px;border:0;border-radius:8px;background:#07c160;color:#fff}'
                    + '.secondary{font-size:14px}'
                    + '@media (prefers-color-scheme: dark){body{background:#111;color:#eee}.url{border-color:#444}a{color:#7d90a9}}'
                    + '</style></head><body>'
                    + '<h2>已解锁外部链接</h2><p class="url">' + escaped + '</p>'
                    + '<p>已发送通知，点击顶部横幅可直接用 Safari 打开</p>'
                    + '<button id="copyBtn">复制链接</button>'
                    + '<p><a href="' + escaped + '">在微信内尝试打开</a></p>'
                    + appealHtml
                    + '<script>var targetUrl=' + safeJsString(targetUrl) + ';'
                    + 'document.getElementById("copyBtn").addEventListener("click",function(){var btn=this;'
                    + 'function done(){btn.textContent="已复制";}'
                    + 'if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(targetUrl).then(done).catch(function(){fallback();});}else{fallback();}'
                    + 'function fallback(){var ta=document.createElement("textarea");ta.value=targetUrl;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");}catch(e){}document.body.removeChild(ta);done();}'
                    + '});</script></body></html>';
                let doneCalled = false;
                let notified = false;
                const finish = (body, isFallback) => {
                    if (doneCalled) return;
                    doneCalled = true;
                    if (isFallback && !notified && typeof $notification !== 'undefined' && $notification?.post) {
                        notified = true;
                        $notification.post('微信外链解锁', '点击用系统浏览器打开', targetUrl, { url: targetUrl });
                    }
                    $done({
                        status: 200,
                        headers: {
                            'Content-Type': 'text/html; charset=utf-8',
                            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
                        },
                        body,
                    });
                };
                // 硬拦截链接不通过 $httpClient.get 拉取第三方 HTML 回注 weixin110.qq.com 同源，
                // 彻底消除同源 XSS 与本机/局域网 SSRF，直接展示安全中转页并推送系统浏览器通知。
                finish(fallbackHtml, true);
            }
        }
    } catch (e) {
        $done({});
    }
} else try {
    const rawBody = typeof $response.body === 'string' ? $response.body : '';
    // 小红书首页推荐缓存维护（与 xhs-homefeed-freeze.js 同键同上限；Surge 同 URL 仅执行一个 http-response 脚本，故合并于此）
    const maintainXhsHomefeedCache = (finalBody, parsedObj) => {
        try {
            if (!/\/api\/sns\/v\d+\/homefeed\?/.test(url) || $response.status !== 200 || (!finalBody && !parsedObj)) return;
            const q = {};
            const qi = url.indexOf('?');
            if (qi >= 0) {
                for (const pair of url.slice(qi + 1).split('&')) {
                    const eq = pair.indexOf('=');
                    if (eq > 0) {
                        try { q[decodeURIComponent(pair.slice(0, eq))] = decodeURIComponent(pair.slice(eq + 1)); }
                        catch (e) { q[pair.slice(0, eq)] = pair.slice(eq + 1); }
                    }
                }
            }
            if (q.oid && q.oid !== 'homefeed_recommend') return;
            const CACHE_KEY = "xhs_homefeed_recommend_v1";
            const COUNT_KEY = "xhs_homefeed_count_v1";
            const MAX_ITEMS = 30;
            const writeValidated = (obj, fallbackBody) => {
                if (!obj || typeof obj !== 'object' || !Array.isArray(obj.data) || obj.data.length === 0) return false;
                if (obj.data.length > MAX_ITEMS) {
                    const capped = { ...obj, data: obj.data.slice(0, MAX_ITEMS) };
                    $persistentStore.write(JSON.stringify(capped), CACHE_KEY);
                    $persistentStore.write(String(capped.data.length), COUNT_KEY);
                } else {
                    $persistentStore.write(fallbackBody || JSON.stringify(obj), CACHE_KEY);
                    $persistentStore.write(String(obj.data.length), COUNT_KEY);
                }
                return true;
            };
            if (q.refresh_type === "1") {
                const obj = parsedObj || JSON.parse(finalBody);
                writeValidated(obj, finalBody);
            } else if (q.refresh_type === "2") {
                const existing = $persistentStore.read(CACHE_KEY);
                let hasValidExisting = false;
                if (existing) {
                    try {
                        const exObj = JSON.parse(existing);
                        hasValidExisting = Boolean(exObj && typeof exObj === 'object' && Array.isArray(exObj.data) && exObj.data.length > 0);
                    } catch (e) {}
                }
                if (!hasValidExisting) {
                    const obj = parsedObj || JSON.parse(finalBody);
                    if (!writeValidated(obj, finalBody) && existing) {
                        $persistentStore.write("", CACHE_KEY);
                        $persistentStore.write("0", COUNT_KEY);
                    }
                }
            } else if (q.refresh_type === "3") {
                if (Number($persistentStore.read(COUNT_KEY) || 0) >= MAX_ITEMS) return;
                const obj = parsedObj || JSON.parse(finalBody);
                if (!obj || typeof obj !== 'object' || !Array.isArray(obj.data) || obj.data.length === 0) return;
                const cached = $persistentStore.read(CACHE_KEY);
                let cachedObj = null;
                if (cached) {
                    try { cachedObj = JSON.parse(cached); } catch (e) {}
                }
                if (cachedObj && typeof cachedObj === 'object' && Array.isArray(cachedObj.data) && cachedObj.data.length > 0) {
                    if (cachedObj.data.length >= MAX_ITEMS) {
                        $persistentStore.write(String(cachedObj.data.length), COUNT_KEY);
                        return;
                    }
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
                        if (item && "generate_item_index" in item) item.generate_item_index = index;
                    });
                    if (obj.cursor_score != null) {
                        cachedObj.cursor_score = obj.cursor_score;
                    }
                    $persistentStore.write(JSON.stringify(cachedObj), CACHE_KEY);
                    $persistentStore.write(String(cachedObj.data.length), COUNT_KEY);
                } else {
                    writeValidated(obj, finalBody);
                }
            }
        } catch (e) {}
    };
    const isXhsFeed = /\/api\/sns\/v\d+\/(homefeed|localfeed)/.test(url) && !/\/homefeed\/categories/.test(url);
    const xhsBlockedAuthorRe = isXhsFeed ? /(?:^|[^a-zA-Z])ai(?![a-zA-Z])|(?:^|[^a-zA-Z])byd(?![a-zA-Z])|(?:^|[^a-zA-Z])xiaomi(?![a-zA-Z])|(?:^|[^a-zA-Z])huawei(?![a-zA-Z])|(?:^|[^a-zA-Z])oppo(?![a-zA-Z])|(?:^|[^a-zA-Z])vivo(?![a-zA-Z])|(?:^|[^a-zA-Z])iqoo(?![a-zA-Z])|(?:^|[^a-zA-Z])redmi(?![a-zA-Z])|(?:^|[^a-zA-Z])realme(?![a-zA-Z])|(?:^|[^a-zA-Z])su7(?![a-zA-Z0-9])|(?:^|[^a-zA-Z])yu7(?![a-zA-Z0-9])|(?:^|[^a-zA-Z])hyperos(?![a-zA-Z])|(?:^|[^a-zA-Z])xring(?![a-zA-Z])|(?:^|[^a-zA-Z])deep\s?seek|(?:^|[^a-zA-Z])ds[-\s]?[rv]\d|明星|网红|热点|热搜|新闻|头条|速报|播报|快讯|娱乐|八卦|吃瓜|星闻|娱记|娱评|追星|饭圈|狗仔|内娱|爱豆|顶流|搞钱|副业|变现|种草|好物|爱读书|爱看书|爱学习|爱思考|爱成长|书单|读书会|认知|觉醒|财商|疗愈|语录|文案|鸡汤|大女主|人间清醒|自律|逆袭|个人成长|自我提升|成长日记|向上生长|重启人生|破局|蜕变|精进|显化|内耗|思维|塔罗|占卜|玄学|算命|风水|星座|运势|养生|秘方|国学|八字|命理|化灾|严选|甄选|优选|薅羊毛|福利|红包|抽奖|铺子|小铺|可合作|助农|扶贫|情感|脱单|相亲|恋爱|婚姻|两性|挽回|街拍|搭讪|偷拍|性感|诱惑|私密|医美|瘦身|减脂|减肥|变美|抗老|护肤|敏感肌|油皮|柜姐|穿搭|独居女孩|剧荒|短剧|追剧|切片|搬运|爽剧|网文|推文|书荒|小说|听书|爽文|霸总|传言|传闻|爆料|内幕|网传|小道消息|刚刚|比亚迪|销售|4S店|购车顾问|卖车|二手车|车商|车贩|交付专员|房地产|房产|置业|买房|卖房|租房|楼市|楼盘|售楼|中介|看房|选房|法拍房|雷军|华为|小米|余承东|荣耀|鸿蒙智行|问界|智界|享界|尊界|遥遥领先|红米|真我|仰望|方程豹|腾势|王传福|蔚来|小鹏|理想汽车|零跑|李斌|李想|澎程|玄戒|深度求索|梁文锋|幻方量化|罗福莉|热心网友|热心市民|热心群众|爱折腾|不愿透露姓名|信息差|冷知识|涨知识|奇闻|学习笔记|读书笔记|成长笔记|干货笔记|干货铺|学习日记|学习资料|学习搭子|资料库|知识库|每日一学|每天学点|学姐|学长|搬砖|科技观察|看世界|留学中|读懂世界|留学日记|(?:^|[^a-zA-Z])ti[bp]o(?![a-zA-Z])|(?:^|[^a-zA-Z])muse(?![a-zA-Z])|分享|青椒/i : null;
    const xhsBlockedContentRe = isXhsFeed ? /(?:^|[^a-zA-Z])byd(?![a-zA-Z])|(?:^|[^a-zA-Z])xiaomi(?![a-zA-Z])|(?:^|[^a-zA-Z])huawei(?![a-zA-Z])|(?:^|[^a-zA-Z])oppo(?![a-zA-Z])|(?:^|[^a-zA-Z])vivo(?![a-zA-Z])|(?:^|[^a-zA-Z])iqoo(?![a-zA-Z])|(?:^|[^a-zA-Z])redmi(?![a-zA-Z])|(?:^|[^a-zA-Z])realme(?![a-zA-Z])|(?:^|[^a-zA-Z])su7(?![a-zA-Z0-9])|(?:^|[^a-zA-Z])yu7(?![a-zA-Z0-9])|(?:^|[^a-zA-Z])hyperos(?![a-zA-Z])|(?:^|[^a-zA-Z])xring(?![a-zA-Z])|(?:^|[^a-zA-Z])mimo(?![a-zA-Z])|(?:^|[^a-zA-Z])deep\s?seek|(?:^|[^a-zA-Z])ds[-\s]?[rv]\d|(?:^|[^a-zA-Z])yyds(?![a-zA-Z])|(?:^|[^a-zA-Z])harmonyos(?![a-zA-Z])|明星|网红|热点|热搜|八卦|吃瓜|内娱|爱豆|顶流|饭圈|塌房|恋情曝光|狗仔|综艺|红毯|路透|私生饭|月入过万|日入过百|副业搞钱|在家副业|普通人逆袭|搞钱女孩|搞钱思维|信息差|零成本创业|人间清醒|大女主|顶级思维|认知觉醒|重启人生|戒掉内耗|告别内耗|精神内耗|向上社交|高能量|显化成功|读完这几本书|负债翻身|一夜暴富|塔罗占卜|塔罗测试|星盘|水逆|接好运|八字合婚|紫微斗数|正缘|财运爆棚|祖传秘方|偏方治|八字命理|化灾|镇邪|聚财|男女对立|性别对立|婆媳矛盾|恶婆婆|恐婚恐育|催婚催育|V我|加V|评论区扣1|扣1领取|主页自取|进群领取|电报群|空投|币圈|街拍偶遇|搭讪美女|深夜福利|私密福利|容貌焦虑|身材焦虑|水光针|热玛吉|瘦脸针|月瘦十斤|暴瘦|减肥药|全网最低价|闭眼冲|助农滞销|帮帮果农|短剧|爽剧|剧荒|网文|推文|书荒|爽文|霸总|甜宠|虐文|追妻火葬场|重生复仇|真假千金|闪婚|替嫁|穿书|无脑爽|一口气看完|全集解说|救命|家人们谁懂|被问爆|挖到宝|按头安利|后悔没早买|无限回购|绝绝子|传言|传闻|网传|小道消息|内部爆料|疑似曝光|比亚迪|汽车销售|4S店销售|买车被坑|退定金|房地产|房产|置业顾问|售楼处|法拍房|二手房|房价暴跌|楼市崩盘|断供|买房避坑|烂尾楼|雷军|华为|小米|余承东|荣耀|问界|智界|享界|尊界|遥遥领先|红米|真我|仰望|方程豹|腾势|王传福|蔚来|小鹏|理想汽车|零跑|李斌|李想|澎程|澎湃|玄戒|深度求索|梁文锋|幻方量化|罗福莉|避雷|踩雷|下头|大无语|千万别买|经济上行的美|草台班子|松弛感|情绪价值|配得感|班味|活人感|老钱风|精神离职|主体性|鸿蒙|麒麟芯片|花粉|反差|纯欲|御姐|钓系|魅魔|黑丝|白丝|私房照|甜妹|辣妹|极品身材|氛围感美女|认知差|高认知|冷门暴利|暴利行业|轻资产创业|普通人翻身|冷知识|冷门知识|涨知识|长知识|奇闻|未解之谜|细思极恐|颠覆认知|毁三观|鲜为人知|笑死|教师招|教师编|招教师|导师|实验室|导儿|论文|期刊|学术|课题组|组会|读研|读博|答辩|笑不活了|笑发财了|笑拥了|给我整笑了|两眼一黑|离大谱|离谱日常|社死现场|奇葩|读懂世界|留学日记|姐妹|教招|马斯克|谁懂啊|塔斯汀/i : null;
    const skipJsonParse = !rawBody || rawBody.length < 2
        // 高频大体积信息流 JSON 快速短路（排除 false/0/null/""/{}/[]，无广告特征时跳过 500KB–2MB JSON.parse，小红书干净信息流耗时由 ~260ms 降至 <5ms）
        || (isXhsFeed
            && !/"is_ads"\s*:\s*(?!\s|false\b|0(?![.\deE])|null\b|"")/.test(rawBody)
            && !/"ads_info"\s*:\s*(?!\s|false\b|0(?![.\deE])|null\b|""|\{\s*\}|\[\s*\])/.test(rawBody)
            && !xhsBlockedAuthorRe.test(rawBody)
            && !xhsBlockedContentRe.test(rawBody)
            && !/"model_type"\s*:\s*"(?!note")/.test(rawBody)
            && !rawBody.includes('"hot_query"')
            && !rawBody.includes('"rec_query"')
            && !/flash_news|hot_event|hot_spot|breaking_news|hotEventId/i.test(rawBody))
        || ((url.includes('/v6/main/indexV8') || url.includes('/v6/page/dataList'))
            && !rawBody.includes('sponsorCard'))
        || (url.includes('/group/v2/recommend/homepage/')
            && !rawBody.includes('adDoubleFeedStyle') && !rawBody.includes('CPM_AD') && !rawBody.includes('"cpm"') && !rawBody.includes('adCard')
            && !rawBody.includes('LIVE_FEED') && !rawBody.includes('VIDEO_FEED') && !rawBody.includes('HomepageMaterialViewModel') && !rawBody.includes('"liveData"'))
        || (url.includes('/mtapi/v6/home/feeds/tabs')
            && !rawBody.includes('creative_ad_card_') && !rawBody.includes('waimai-ad-') && !rawBody.includes('platinum_rocks'))
        || ((url.includes('gql-fed.reddit.com/') || url.includes('gql.reddit.com/') || reqHost.includes('gql-fed.reddit.com') || reqHost.includes('gql.reddit.com'))
            && !rawBody.includes('adPayload') && !rawBody.includes('AdPost') && !rawBody.includes('PromotedPost')
            && !rawBody.includes('AdMetadataCell') && !rawBody.includes('isAdPost') && !rawBody.includes('ELIGIBLE') && !rawBody.includes('commentsPageAds'));
    if (skipJsonParse) {
        maintainXhsHomefeedCache(rawBody);
        $done({});
    } else {
    const body = JSON.parse(rawBody);
    if (!body || typeof body !== 'object') {
        $done({});
    } else {
        let modified = false;
        let preSerializedBody = null;

        // 1. 酷安：纯去广告（开屏 / 信息流；帖子详情与评论区已迁至原生 Body Rewrite）
        if (url.includes('/v6/main/init')) {
            if (Array.isArray(body.data)) {
                for (const item of body.data) {
                    if (item && item.entityId === 6390 && item.extraDataArr && typeof item.extraDataArr === 'object') {
                        const ed = item.extraDataArr;
                        const setIf = (k, v) => { if (ed[k] !== v) { ed[k] = v; modified = true; } };
                        setIf('SplashAd.Type', '');
                        setIf('SplashAd.resumeType', '');
                        setIf('SplashAd.hType', '');
                        setIf('SplashAd.onResume', '0');
                        setIf('SplashAd.Expires', '9999999');
                        setIf('SplashAd.resumeExpires', '9999999');
                        setIf('Ad.PRELOAD', '0');
                        setIf('Ad.DOWNLOAD_POPUP', '0');
                        setIf('Ad.SPLASH_DOWNLOAD_POPUP', '0');
                        setIf('Ad.SHOW_DOWNLOAD_BAR', '0');
                        for (const k of Object.keys(ed)) {
                            if (/^Ad\.(TT|GM|GDT|KS|BZ|TO|TANX)_APP_(ID|KEY)$/.test(k)) setIf(k, '');
                        }
                        if (modified) console.log('[酷安] 已关闭开屏与广告预加载');
                    }
                }
            }
        } else if (url.includes('/v6/main/indexV8') || url.includes('/v6/page/dataList')) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                body.data = body.data.filter(item => item && item.entityTemplate !== 'sponsorCard');
                if (body.data.length !== before) {
                    modified = true;
                    console.log(`[酷安] 已过滤信息流广告:${before - body.data.length}`);
                }
            }
        }

        // 2. 知乎：拉长热启动自动刷新至 1440min+ 关闭热启动开屏云控 + 关闭云控 HTTPDNS（ETag 打 _nr8 标触发旧缓存重拉）
        else if (url.includes('/api/cloud/') && url.includes('config/all')) {
            const REFRESH_MINUTES = 1440; // 24h 正数阈值，避免 -1 落回客户端 30 分钟默认兜底
            const LAUNCH_AFTER_TIME = 28800; // 秒制=8h、分钟制=20d，两种单位转 ms 均不溢出 32 位整型
            if (Array.isArray(body?.data?.configs)) {
                let refreshPatched = false;
                let launchPatched = false;
                let httpdnsPatched = false;
                let preloadPatched = false;
                for (const item of body.data.configs) {
                    if (!item || typeof item !== 'object') continue;
                    if (item.configKey === 'topstory_in_fu_AutoRefresh') {
                        if (item.status !== true) { item.status = true; refreshPatched = true; }
                        if (item.configValue && typeof item.configValue === 'object') {
                            for (const key of ['backgroundTime', 'detailPageTime', 'otherPageTime']) {
                                const sub = item.configValue[key];
                                if (sub && typeof sub === 'object') {
                                    for (const k of Object.keys(sub)) {
                                        if (sub[k] !== REFRESH_MINUTES) { sub[k] = REFRESH_MINUTES; refreshPatched = true; }
                                    }
                                }
                            }
                        }
                    } else if (item.configKey === 'feed_load_timer_threshhold_one' || item.configKey === 'feed_load_timer_threshhold_two') {
                        if (item.status !== true) { item.status = true; refreshPatched = true; }
                        if (item.configValue !== REFRESH_MINUTES) { item.configValue = REFRESH_MINUTES; refreshPatched = true; }
                    } else if (item.configKey === 'iOS_launchStart_config') {
                        if (item.configValue && typeof item.configValue === 'object' && item.configValue.afterTime !== LAUNCH_AFTER_TIME) {
                            item.configValue.afterTime = LAUNCH_AFTER_TIME;
                            launchPatched = true;
                        }
                    } else if (item.configKey === 'is_enable_hot_launch_retry' || item.configKey === 'check_preload_ad') {
                        if (item.status !== false) { item.status = false; launchPatched = true; }
                    } else if (item.configKey === 'ad_launch_sdk_new_plugin_off') {
                        if (item.status !== true) { item.status = true; launchPatched = true; }
                    } else if (item.configKey === 'httpdns_new_config_tars' || item.configKey === 'km_httpdns_new_config_tars' || item.configKey === 'tarsMixAb') {
                        if (item.status !== false) { item.status = false; httpdnsPatched = true; }
                        if (item.configValue && typeof item.configValue === 'object') {
                            const cv = item.configValue;
                            if (cv.isDetectorClosed !== 1) { cv.isDetectorClosed = 1; httpdnsPatched = true; }
                            if (cv.isBackupIPClosed !== 1) { cv.isBackupIPClosed = 1; httpdnsPatched = true; }
                            if (cv.isDowngradeClosed !== 1) { cv.isDowngradeClosed = 1; httpdnsPatched = true; }
                            if ('ipv6Enabled' in cv && cv.ipv6Enabled !== 0) { cv.ipv6Enabled = 0; httpdnsPatched = true; }
                            if (Array.isArray(cv.whiteHosts) && cv.whiteHosts.length > 0) { cv.whiteHosts = []; httpdnsPatched = true; }
                        }
                    } else if (['is_enable_video_preload', 'is_enable_follow_video_preload', 'sc_video_preload_enable', 'videoentity_preload', 'ad_optimize_Preload', 'home_story_rn_preload', 'is_search_preload_rn', 'shortpin_preload', 'mix_short_card_preload', 'answer_preload', 'question_preload', 'article_preload'].includes(item.configKey)) {
                        if (item.status !== false) { item.status = false; preloadPatched = true; }
                    }
                }
                if (refreshPatched) { modified = true; console.log('[知乎] 已拉长云控热启动自动刷新阈值至 1440min (topstory_in_fu_AutoRefresh/feed_load_timer_threshhold)'); }
                if (launchPatched) { modified = true; console.log('[知乎] 已关闭云控热启动开屏与预载广告开关'); }
                if (httpdnsPatched) { modified = true; console.log('[知乎] 已关闭云控 HTTPDNS 与 IPv6 调度'); }
                if (preloadPatched) { modified = true; console.log('[知乎] 已关闭云控视频/图文/RN预加载以降低内存占用'); }
            }
            if (typeof body?.data?.etag === 'string' && body.data.etag && !body.data.etag.endsWith(ZHIHU_ETAG_SUFFIX)
                && ((Array.isArray(body.data.configs) && body.data.configs.length > 0) || url.includes('ifNotMatch='))) {
                body.data.etag = body.data.etag.replace(/_nr\d*$/, '') + ZHIHU_ETAG_SUFFIX;
                modified = true;
            }
        } else if ((url.includes('appcloud2.zhihu.com/') || reqHost.includes('appcloud2.zhihu.com')) && /\/v\d+\/config/.test(url)) {
            const REFRESH_MINUTES = 1440;
            if (body?.config && typeof body.config === 'object') {
                const cfg = body.config;
                for (const tk of ['feed_load_timer_threshhold_one', 'feed_load_timer_threshhold_two']) {
                    if (tk in cfg && cfg[tk] !== REFRESH_MINUTES) {
                        cfg[tk] = REFRESH_MINUTES;
                        modified = true;
                    }
                }
                for (const ak of ['launchad', 'adpreloa', 'wait_ad']) {
                    if (ak in cfg && cfg[ak] !== 0) {
                        cfg[ak] = 0;
                        modified = true;
                    }
                }
                for (const pk of ['videoentity_preload', 'video_appcloud_preload', 'video_ABTest_preload', 'answer_preload', 'question_preload', 'article_preload', 'shortpin_preload']) {
                    if (pk in cfg && cfg[pk] !== false) {
                        cfg[pk] = false;
                        modified = true;
                    }
                }
                for (const pk of ['video_entity_html_preload_switch', 'book_preload']) {
                    if (pk in cfg && cfg[pk] !== 0) {
                        cfg[pk] = 0;
                        modified = true;
                    }
                }
                const timer214 = cfg.ios_feed_refresh_214_timer;
                const timer214Ok = timer214 && typeof timer214 === 'object' && Object.keys(timer214).length === 1 && timer214['604800'] === 0;
                if ('ios_feed_refresh_214_timer' in cfg && !timer214Ok) {
                    cfg.ios_feed_refresh_214_timer = { '604800': 0 };
                    modified = true;
                }
                if (modified) console.log('[知乎] 已更新 appcloud2 刷新阈值(1440min)、开屏广告开关(launchad=0)与 ios_feed_refresh_214_timer(604800)');
            }
        }

        // 4. 小红书：去「RED视频 / 直播 / 热点 / 短剧」强制频道 + 去开屏广告 + 去发现/同城推广笔记
        else if (/\/api\/sns\/v\d+\/homefeed\/categories/.test(url)) {
            if (body.data && typeof body.data === 'object') {
                const dropOids = ['homefeed.video_v3', 'homefeed.live', 'homefeed.hot', 'homefeed.sketch'];
                const dropNames = ['RED视频', '直播', '热点', '短剧'];
                let removed = 0;
                for (const key of ['categories', 'rec_categories']) {
                    if (Array.isArray(body.data[key])) {
                        const before = body.data[key].length;
                        body.data[key] = body.data[key].filter(
                            c => c && !dropOids.includes(c.oid) && !dropNames.includes(c.name)
                        );
                        removed += before - body.data[key].length;
                    }
                }
                if (removed > 0) {
                    modified = true;
                    console.log(`[小红书] 已移除强制频道:${removed}`);
                }
            }
        } else if (/\/api\/sns\/v\d+\/(homefeed|localfeed)/.test(url)) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                const hasNonEmptyAdsInfo = v => { if (!v) return false; if (typeof v !== 'object') return true; if (Array.isArray(v)) return v.length > 0; for (const _ in v) return true; return false; };
                const noAdsData = body.data.filter(item => item && !item.is_ads && !hasNonEmptyAdsInfo(item.ads_info));
                const removedAds = before - noAdsData.length;
                const filteredData = noAdsData.filter(item => {
                    if ((item.model_type && item.model_type !== 'note') || Boolean(item.hot_query || item.rec_query)) return false;
                    const recDesc = String(item?.recommend?.desc || '');
                    const recType = String(item?.recommend?.type || '');
                    if (/快讯|热点/.test(recDesc) || /flash_news|hot_event|hot_spot|breaking_news/i.test(recType)) return false;
                    if (/"breaking_news"\s*:\s*true/.test(String(item?.widgets_context || ''))) return false;
                    if (/"hotEventId"\s*:\s*"[1-9]\d*"/.test(String(item?.rec_extra_info || ''))) return false;
                    const nick = String(item?.user?.nickname || item?.user?.nick_name || item?.user_info?.nickname || '');
                    if (!/澎湃新闻|界面新闻|中国新闻周刊|蓝鲸新闻/.test(nick) && xhsBlockedAuthorRe.test(nick)) return false;
                    const contentText = [item?.display_title, item?.title, item?.desc].filter(Boolean).join(' ');
                    return !xhsBlockedContentRe.test(contentText);
                });
                let removedNoise = 0;
                if (filteredData.length > 0) {
                    removedNoise = noAdsData.length - filteredData.length;
                    body.data = filteredData;
                } else {
                    body.data = noAdsData;
                }
                if (removedAds > 0 || removedNoise > 0) {
                    modified = true;
                    body.data.forEach((item, index) => {
                        if (item && "generate_item_index" in item) item.generate_item_index = index;
                    });
                    console.log(`[小红书] 已过滤广告:${removedAds} 营销/泛娱乐:${removedNoise}`);
                    preSerializedBody = JSON.stringify(body);
                }
                maintainXhsHomefeedCache(modified ? preSerializedBody : rawBody, body);
            }
        }


        // 5. 美团：去首页猜你喜欢 CPM 广告卡 + 外卖首页铂金展位/点金推广/KA品牌广告（保留领券与正常门店）
        else if (url.includes('/group/v2/recommend/homepage/')) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                body.data = body.data.filter(item => {
                    if (!item) return false;
                    const style = String(item.apiStyleMappingId || '');
                    if (style === 'adDoubleFeedStyle' || item._from === 'CPM_AD' || item._type === 'cpm' || item.adCard) return false;
                    if (item.liveData || /^(HomepageLiveViewModel|HomepageVideoViewModel|HomepageMaterialViewModel)#/.test(style) || /#(?:LIVE_FEED|VIDEO_FEED)#/.test(style)) return false;
                    if (item.mediaType === 'singleLive' || item.mediaType === 'singleVideo') return false;
                    return true;
                });
                if (body.data.length !== before) {
                    modified = true;
                    console.log(`[美团] 已过滤首页猜你喜欢广告:${before - body.data.length}`);
                }
            }
        } else if (url.includes('/mtapi/v6/home/feeds/tabs')) {
            if (body.data && Array.isArray(body.data.module_list)) {
                const before = body.data.module_list.length;
                body.data.module_list = body.data.module_list.filter(mod => {
                    if (!mod) return false;
                    const mid = mod.module_id || '';
                    const tid = mod.template_id || '';
                    if (mid.startsWith('creative_ad_card_')) return false;
                    if (tid.includes('waimai-ad-') || tid.includes('platinum_rocks')) return false;
                    return true;
                });
                if (body.data.module_list.length !== before) {
                    modified = true;
                    console.log(`[美团外卖] 已过滤信息流广告:${before - body.data.module_list.length}`);
                }
            }
        }


        // 6. Reddit：去首页/版块/推荐信息流推广贴（Promoted）+ 关闭帖子与评论区广告投放资格
        else if (url.includes('gql-fed.reddit.com/') || reqHost.includes('gql-fed.reddit.com') || (/^https?:\/\/[^\/]+\/(?:\?.*)?$/.test(url) && (!reqHost || reqHost.includes('reddit.com')))) {
            if (body.data && typeof body.data === 'object') {
                let removedAds = 0;
                const isRedditAdNode = node => {
                    if (!node || typeof node !== 'object') return false;
                    if (node.adPayload) return true;
                    if (node.__typename === 'AdPost' || node.__typename === 'PromotedPost') return true;
                    if (Array.isArray(node.cells) && node.cells.some(c => c && (c.__typename === 'AdMetadataCell' || c.isAdPost === true))) return true;
                    return false;
                };
                const stripFeedEdges = obj => {
                    if (!obj || typeof obj !== 'object') return;
                    if (Array.isArray(obj.edges)) {
                        const before = obj.edges.length;
                        obj.edges = obj.edges.filter(e => !e || !isRedditAdNode(e.node));
                        if (obj.edges.length !== before) {
                            removedAds += (before - obj.edges.length);
                        }
                    }
                    for (const k of Object.keys(obj)) {
                        const v = obj[k];
                        if (v && typeof v === 'object' && !Array.isArray(v)) {
                            stripFeedEdges(v);
                        }
                    }
                };
                stripFeedEdges(body.data);
                if (removedAds > 0) {
                    modified = true;
                    console.log(`[Reddit] 已过滤信息流推广广告:${removedAds}`);
                }
                if (body.data.adEligibility && body.data.adEligibility.userAdEligibility === 'ELIGIBLE') {
                    body.data.adEligibility.userAdEligibility = 'INELIGIBLE';
                    modified = true;
                    console.log('[Reddit] 已关闭全局广告投放资格');
                }
                if (body.data.postInfoById && body.data.postInfoById.commentForest && body.data.postInfoById.commentForest.adEligibility && body.data.postInfoById.commentForest.adEligibility.adEligibility === 'ELIGIBLE') {
                    body.data.postInfoById.commentForest.adEligibility.adEligibility = 'INELIGIBLE';
                    modified = true;
                    console.log('[Reddit] 已关闭评论区广告投放资格');
                }
                if (Array.isArray(body.data.commentsPageAds) && body.data.commentsPageAds.length > 0) {
                    body.data.commentsPageAds = [];
                    modified = true;
                    console.log('[Reddit] 已清空评论页广告');
                }
                if (body.data.children && Array.isArray(body.data.children.commentsPageAds) && body.data.children.commentsPageAds.length > 0) {
                    body.data.children.commentsPageAds = [];
                    modified = true;
                    console.log('[Reddit] 已清空嵌套评论页广告');
                }
            }
        }


        // 8. 高德地图：全部工具页移除「服务」整栏、献血/加油/油耗（电车）与金融/推广入口
        else if (url.includes('/ws/opc/tools/list')) {
            if (body.data) {
                const blockedNames = new Set([
                    '超划算', '高德代泊', '我的店铺', '号卡充值', '新车底价', '秒送',
                    '高德车市', '买房租房', '洗牙', '高德快报', '电影', '丽人',
                    '家电维修', '医美', '二手车', '超市', '附近工作', 'ETC办理',
                    '高德问店', '借钱', '回收', '地图管门店', '地图找客户',
                    '领水果', '送药上门', '达人中心', '车险报价', '拍图赚赏金',
                    '合成烟花', '养车必囤', '游戏中心', '天天领福利', '长征星火',
                    '懂鸟', '真探中心', '献血', '油耗记录', '优惠加油', '加油站',
                    '景点游玩', '租车', '地图小程序', '做旅游攻略', '货车', '摩托车',
                    '助老打车', '企业用车', '包时用车', '顺风车', '火车票机票', '高德运动',
                    '跑步运动', '骑行运动', '地图共建', '写地点评价', '通行费助手', '高德扫街榜',
                    '驾驶成就', '语音助手', '3D车标', '商户标注', '反馈上报', '交通号',
                    '我的反馈', '我的问答', '我的相册', '发热门诊', '高德公益',
                    '钱包卡券', '乘车码', '打车', '查公交'
                ]);
                const blockedRe = /借钱|借款|贷款|金融|白条|花呗|话费|号卡|充值|领水果|赚赏金|领福利|游戏中心|合成烟花|医美|洗牙|买房|租房|二手车|新车底价|车险|养车必囤|超划算|秒送|回收|附近工作|ETC办理|高德车市|高德快报|高德代泊|高德问店|我的店铺|管门店|找客户|献血|油耗|加油/;
                const isJunkTool = t => {
                    if (!t || typeof t !== 'object') return false;
                    const n = String(t.name || '').trim();
                    return blockedNames.has(n) || blockedRe.test(n);
                };
                let removed = 0;
                if (Array.isArray(body.data.category)) {
                    const beforeCats = body.data.category.length;
                    body.data.category = body.data.category.filter(cat => {
                        if (!cat || typeof cat !== 'object') return false;
                        if (String(cat.name || '').trim() === '服务') {
                            removed += Array.isArray(cat.tools) ? cat.tools.length : 1;
                            return false;
                        }
                        if (Array.isArray(cat.tools)) {
                            const before = cat.tools.length;
                            cat.tools = cat.tools.filter(t => !isJunkTool(t));
                            removed += (before - cat.tools.length);
                        }
                        return true;
                    });
                    if (body.data.category.length !== beforeCats) modified = true;
                    const mergeCatNames = new Set(['高德精选', '小程序']);
                    const smallToolsCat = body.data.category.find(c => String(c?.name || '').trim() === '小工具');
                    if (smallToolsCat) {
                        if (!Array.isArray(smallToolsCat.tools)) smallToolsCat.tools = [];
                        const seenKeys = new Set(
                            smallToolsCat.tools.map(t => t?.id != null ? `id:${t.id}` : `name:${String(t?.name || '').trim()}`)
                        );
                        let mergedCount = 0;
                        const keptCats = [];
                        for (const cat of body.data.category) {
                            const catName = String(cat?.name || '').trim();
                            if (mergeCatNames.has(catName)) {
                                if (Array.isArray(cat.tools)) {
                                    for (const tool of cat.tools) {
                                        if (!tool || typeof tool !== 'object') continue;
                                        const key = tool.id != null ? `id:${tool.id}` : `name:${String(tool.name || '').trim()}`;
                                        if (!seenKeys.has(key)) {
                                            seenKeys.add(key);
                                            const moved = smallToolsCat.cid !== undefined ? { ...tool, cid: smallToolsCat.cid } : tool;
                                            smallToolsCat.tools.push(moved);
                                            mergedCount++;
                                        }
                                    }
                                }
                                continue;
                            }
                            keptCats.push(cat);
                        }
                        if (keptCats.length !== body.data.category.length) {
                            body.data.category = keptCats;
                            modified = true;
                            console.log(`[高德] 工具页已将「高德精选/小程序」共${mergedCount}项合并入「小工具」`);
                        }
                    }
                }
                if (Array.isArray(body.data.default)) {
                    const beforeDef = body.data.default;
                    const preferredOrder = [102, 103, 127, 115];
                    const filteredDef = beforeDef.filter(t => !isJunkTool(t) && Number(t?.id) !== 106 && String(t?.name || '').trim() !== '打车');
                    const picked = [];
                    const usedIds = new Set();
                    for (const pid of preferredOrder) {
                        const hit = filteredDef.find(t => Number(t?.id) === pid);
                        if (hit && !usedIds.has(pid)) {
                            picked.push(hit);
                            usedIds.add(pid);
                        }
                    }
                    for (const t of filteredDef) {
                        if (picked.length >= 4) break;
                        const tid = Number(t?.id);
                        if (!usedIds.has(tid)) {
                            picked.push(t);
                            usedIds.add(tid);
                        }
                    }
                    const nextDef = picked.slice(0, 4);
                    const sameOrder = nextDef.length === beforeDef.length && nextDef.every((t, idx) => t === beforeDef[idx]);
                    if (!sameOrder) {
                        body.data.default = nextDef;
                        modified = true;
                        removed += Math.max(0, beforeDef.length - nextDef.length);
                    }
                }
                if (Array.isArray(body.data.recommend)) {
                    const before = body.data.recommend.length;
                    body.data.recommend = body.data.recommend.filter(t => !isJunkTool(t));
                    removed += (before - body.data.recommend.length);
                }
                if (removed > 0) {
                    modified = true;
                    console.log(`[高德] 工具页已精简「服务」整栏及推广/加油/献血入口:${removed}`);
                }
            }
        }

        // 8c. 高德地图：探索页快捷分类栏精简重排（美食 / 酒店 / 旅游 / 公园 / 商场）
        else if (url.includes('/ws/c3frontend/af-ai-search/search')) {
            const list = body?.data?.modules?.quickLink?.data?.list;
            if (Array.isArray(list)) {
                const keepOrder = ['美食', '酒店', '旅游', '公园', '商场'];
                const byTitle = new Map();
                for (const item of list) {
                    if (item?.title && !byTitle.has(item.title)) byTitle.set(item.title, item);
                }
                const ordered = keepOrder.map((t) => byTitle.get(t)).filter(Boolean);
                const changed = ordered.length !== list.length || ordered.some((item, i) => item !== list[i]);
                if (ordered.length > 0 && changed) {
                    body.data.modules.quickLink.data.list = ordered;
                    modified = true;
                    console.log(`[高德] 探索页快捷分类已精简:${list.length}->${ordered.length}`);
                }
            }
        }

        // 8d. 高德地图：搜索框快捷分类栏保长度置顶重排（客户端校验最小长度，不能裁剪）
        else if (url.includes('/ws/c3frontend/af-search/search')) {
            const list = body?.data?.modules?.quickLink?.data?.list;
            if (Array.isArray(list) && list.length > 0) {
                const desiredOrder = ['停车场', '充电站', '厕所', '商场', '火车站', '扫街榜'];
                const byTitle = new Map();
                const rest = [];
                let badgeCleared = false;
                for (const item of list) {
                    if (item?.badge && typeof item.badge === 'object' && item.badge.text) {
                        item.badge.text = '';
                        badgeCleared = true;
                    }
                    const title = String(item?.title || '').trim();
                    if (desiredOrder.includes(title) && !byTitle.has(title)) byTitle.set(title, item);
                    else rest.push(item);
                }
                const top = desiredOrder.map((t) => byTitle.get(t)).filter(Boolean);
                const reordered = [...top, ...rest];
                const orderChanged = reordered.some((item, i) => item !== list[i]);
                if (orderChanged || badgeCleared) {
                    body.data.modules.quickLink.data.list = reordered;
                    modified = true;
                    console.log(`[高德] 搜索框快捷栏已置顶前${top.length}项(总长${reordered.length}): ${top.map(x => x.title).join('/')}`);
                }
            }
        }

        // 8b. 高德地图：首页金刚区精简（固定单行 4+1：驾车 / 公交 / 收藏夹 / 离线地图 / 更多工具）
        else if (url.includes('/ws/shield/scene/recommend')) {
            const toolsData = body?.data?.toolsRecommend?.data;
            if (toolsData) {
                const favoriteTool = {
                    id: 127,
                    name: '收藏夹',
                    schema: 'amapuri://ajx_favorites/index',
                    icon: 'https://img.alicdn.com/imgextra/i4/O1CN01AJ6mtf1Lzxg4bYqJS_!!6000000001371-2-tps-180-180.png,https://gw.alicdn.com/imgextra/i4/O1CN01AJ6mtf1Lzxg4bYqJS_!!6000000001371-2-tps-180-180.png',
                    iconLegacy: 'http://aos-cdn-image.amap.com/opc/file/tools/20250711/127/19d108bc-5e05-11f0-a2c0-0605c4c6912b.png?ver=1752203644974',
                    iconV2: 'https://gw.alicdn.com/imgextra/i2/O1CN01yX3gy4zxcsL0Gzew_!!6000000007770-2-tps-135-135.png',
                    image: 'http://aos-cdn-image.amap.com/opc/file/d13eb9748ea24f7a986daf0ffd4aa10c.png?ver=1617348547',
                    imageLegacy: 'http://aos-cdn-image.amap.com/opc/file/tools/127/f4461efa-555f-11f0-b781-0605c4c6912b.png?ver=1751253105735',
                    imageV2: 'https://faas-image-er.amap.com/acornCompressImageProd/tokenImg/%25E6%2594%25B6%25E8%2597%258F_image-49fdb63e-b10a-488a-9b90-9f3f399340f2.png',
                    red_dot_key: 'home_entrance_tool_127',
                    size: 45,
                    tips: '',
                    tips_type: 0,
                    label: '',
                    lottie: '',
                    lottieV2_1: '',
                    lottieV2_2: '',
                    lottie_limit: 0,
                    lottie_duration: 0,
                    recommend_type: 2,
                    weight: 820,
                };
                const offlineMapTool = {
                    id: 115,
                    name: '离线地图',
                    schema: 'amapuri://offlinemap/home',
                    icon: 'http://aos-cdn-image.amap.com/opc/file/14aed7323840492b9b59d3da8a425c5f.png?ver=1617938664',
                    iconLegacy: 'http://aos-cdn-image.amap.com/opc/file/tools/20250711/115/1416588c-5e05-11f0-a2c0-0605c4c6912b.png?ver=1752203635418',
                    iconV2: 'https://gw.alicdn.com/imgextra/i1/O1CN01bwhS0nbvPII0Gzew_!!6000000005844-2-tps-135-135.png',
                    image: 'http://aos-cdn-image.amap.com/opc/file/9a8be798986f4f96aba1364bfea8c715.png?ver=1617367027',
                    imageLegacy: 'http://aos-cdn-image.amap.com/opc/file/tools/115/f945d076-555f-11f0-b781-0605c4c6912b.png?ver=1751253114113',
                    imageV2: 'https://faas-image-er.amap.com/acornCompressImageProd/tokenImg/%25E7%25A6%25BB%25E7%25BA%25BF%25E5%259C%25B0%25E5%259B%25BE_image-c0e8ff7f-3538-445b-a72f-166cdcd9e32d.png',
                    red_dot_key: 'home_entrance_tool_115',
                    size: 45,
                    tips: '',
                    tips_type: 0,
                    label: '',
                    lottie: '',
                    lottieV2_1: '',
                    lottieV2_2: '',
                    lottie_limit: 0,
                    lottie_duration: 0,
                    recommend_type: 2,
                    weight: 901,
                };
                const buildHomeTool = (base, sourceItem) => {
                    const recommendType = sourceItem?.recommend_type ?? 2;
                    const tool = {
                        ...base,
                        weight: Number.isFinite(sourceItem?.weight) ? sourceItem.weight : base.weight,
                        recommend_type: recommendType,
                        log_param: { itemId: String(base.id), recommend_type: recommendType },
                    };
                    if (sourceItem?.__trackInfo__ && typeof sourceItem.__trackInfo__ === 'object') {
                        const ti = { ...sourceItem.__trackInfo__ };
                        if (typeof ti.module === 'string') {
                            ti.module = ti.module.replace(/##\d+$/, `##${base.id}`);
                        }
                        tool.__trackInfo__ = ti;
                    }
                    return tool;
                };
                const blockedToolNames = new Set(['打车', '火车票机票', '代驾', '超划算', '秒送', '旅游度假', '通行费助手', '订酒店', '顺风车', '高德扫街榜', '景点游玩']);
                const blockedToolIds = new Set([106, 327, 362, 544, 418, 380, 283, 317, 469, 483, 113]);
                const isTaxiTool = item => item && typeof item === 'object' &&
                    (Number(item.id) === 106 || String(item.name || '').trim() === '打车');
                const isRealtimeBusTool = item => item && typeof item === 'object' &&
                    (Number(item.id) === 151 || String(item.name || '').trim() === '实时公交');
                const isBlockedTool = item => item && typeof item === 'object' &&
                    (blockedToolNames.has(String(item.name || '').trim()) || blockedToolIds.has(Number(item.id)));
                if (Array.isArray(toolsData.default)) {
                    const origDefault = toolsData.default;
                    const templateItem = origDefault.find(item => item && typeof item === 'object');
                    let hasFavorite = origDefault.some(item => item && typeof item === 'object' && (Number(item.id) === 127 || String(item.name || '').trim() === '收藏夹'));
                    let hasOfflineMap = origDefault.some(item => item && typeof item === 'object' && (Number(item.id) === 115 || String(item.name || '').trim() === '离线地图'));
                    let changedDefault = false;
                    let nextDefault = [];
                    for (const item of origDefault) {
                        if (isTaxiTool(item)) {
                            if (!hasFavorite) {
                                nextDefault.push(buildHomeTool(favoriteTool, item));
                                hasFavorite = true;
                            }
                            changedDefault = true;
                            continue;
                        }
                        if (isRealtimeBusTool(item)) {
                            if (!hasOfflineMap) {
                                nextDefault.push(buildHomeTool(offlineMapTool, item));
                                hasOfflineMap = true;
                            }
                            changedDefault = true;
                            continue;
                        }
                        if (isBlockedTool(item)) {
                            changedDefault = true;
                            continue;
                        }
                        nextDefault.push(item);
                    }
                    if (!hasFavorite && nextDefault.length < 4) {
                        nextDefault.push(buildHomeTool(favoriteTool, templateItem));
                        changedDefault = true;
                    }
                    if (!hasOfflineMap && nextDefault.length < 4) {
                        nextDefault.push(buildHomeTool(offlineMapTool, templateItem));
                        changedDefault = true;
                    }
                    if (nextDefault.length > 4) {
                        nextDefault = nextDefault.slice(0, 4);
                        changedDefault = true;
                    }
                    if (changedDefault) {
                        toolsData.default = nextDefault;
                        modified = true;
                    }
                }
                if (Array.isArray(toolsData.choiceTools) && toolsData.choiceTools.length > 0) {
                    toolsData.choiceTools = [];
                    modified = true;
                }
                if (Array.isArray(toolsData.promotion) && toolsData.promotion.length > 0) {
                    toolsData.promotion = [];
                    modified = true;
                }
            }
        }

        // 9. 高德地图：「我的」页面去借钱按钮、达人任务、热门活动与猜你喜欢（安全保留足迹/我的车/语音包/订单收藏）
        else if (url.includes('/ws/shield/dsp/profile/index/nodefaas')) {
            if (body.data) {
                if (body.data.tipData) {
                    delete body.data.tipData;
                    modified = true;
                }
                if (Array.isArray(body.data.cardList)) {
                    const blockedCardRe = /PopularActivities|ContentCenterFeed|RecommendTask|banner|(?:^|[^a-zA-Z])ad(?![a-z])|advert|promo|activity|activities|loan|finance|credit|game|gold|coin|fruit|(?:^|[^a-zA-Z])sign(?![a-z])|checkin|vip|member|mall|shop|insurance|welfare|recommend|feed(?!back)|square|daren|expert|(?:^|[^a-zA-Z])tip(?![a-z])|float|popup|commercial|marketing|借钱|贷款|金融|话费|充值|领水果|赚赏金|领福利|领现金|游戏|医美|车险/i;
                    const blockedCardCaseRe = /Ad(?=[A-Z0-9_]|$)|Sign(?=[A-Z0-9_]|$)|Tip(?=[A-Z0-9_]|$)/;
                    const safeCardRe = /MinePageConf|Footprint|CarOwner|NewBEntrance|RowSlide|order|fav|collect|vehicle|tool|setting|history|commute|home|company|address|family|offline|navi|drive|trip|track|asset|wallet|coupon/i;
                    const blockedBtnRe = /借钱|借款|贷款|loan|金融|信用贷|分期|理财|花呗|白条|车险|号卡|充值|油耗|加油|店铺入驻/i;
                    const before = body.data.cardList.length;
                    let removedBtns = 0;
                    body.data.cardList = body.data.cardList.filter(card => {
                        if (!card || typeof card !== 'object') return false;
                        const dt = String(card.dataType || card.type || card.cardId || '');
                        const title = String(card.title || card.name || (card.data && (card.data.title || card.data.name)) || '');
                        // 过滤「我的」快捷入口栏内的「借钱」等金融按钮
                        if (dt.includes('Entrance') && card.content && typeof card.content === 'object') {
                            for (const k of Object.keys(card.content)) {
                                if (Array.isArray(card.content[k])) {
                                    const bLen = card.content[k].length;
                                    card.content[k] = card.content[k].filter(item => {
                                        if (!item || typeof item !== 'object') return true;
                                        const text = `${item.title || ''} ${item.name || ''} ${item.schema || ''}`;
                                        return !blockedBtnRe.test(text);
                                    });
                                    removedBtns += (bLen - card.content[k].length);
                                }
                            }
                            return true;
                        }
                        if (safeCardRe.test(dt)) return true;
                        if (blockedCardRe.test(dt) || blockedCardRe.test(title) || blockedCardCaseRe.test(dt) || blockedCardCaseRe.test(title)) return false;
                        return true;
                    });
                    const removedCards = before - body.data.cardList.length;
                    if (removedCards > 0 || removedBtns > 0) {
                        modified = true;
                        console.log(`[高德] 我的页已过滤推广卡片:${removedCards}，借钱/金融按钮:${removedBtns}`);
                    }
                }
            }
        }

        // 10. 滴滴出行：钱包首页去贷款/车抵贷/滴水花/信用卡/保险/营销 Banner 与全屏弹窗，并精简额度/返现/活动卡
        else if (url.includes('/passenger-wallet/api/') && url.includes('/wallet/homepage')) {
            if (body.data) {
                if (body.data.popData && Object.keys(body.data.popData).length > 0) {
                    body.data.popData = {};
                    modified = true;
                    console.log('[滴滴] 已清空钱包贷款/营销弹窗');
                }
                if (Array.isArray(body.data.cardList)) {
                    const blockedCardRe = /loan|flower|creditcard|insure|market_banner|finance/i;
                    const blockedIconRe = /借钱|借款|贷款|车抵贷|滴水贷|滴水花|信用购|信用卡|保险|车险|月结|新司机|分期|金融|理财|滴滴支付|天天领券|^全部$/;
                    const blockedLimitRe = /信贷|月付|借钱|贷款|额度/;
                    const blockedDiscountRe = /福利金|单单返/;
                    const beforeCards = body.data.cardList.length;
                    let removedIcons = 0;
                    let prunedWalletItems = 0;
                    body.data.cardList = body.data.cardList.filter(card => {
                        if (!card || typeof card !== 'object') return false;
                        const cid = String(card.cardId || card.mcode || '');
                        if (blockedCardRe.test(cid)) return false;
                        if (cid === 'jgw_v6' && card.detailData && typeof card.detailData === 'object') {
                            for (const k of Object.keys(card.detailData)) {
                                if (Array.isArray(card.detailData[k])) {
                                    const before = card.detailData[k].length;
                                    card.detailData[k] = card.detailData[k].filter(item => {
                                        if (!item || typeof item !== 'object') return true;
                                        return !blockedIconRe.test(String(item.name || ''));
                                    });
                                    removedIcons += (before - card.detailData[k].length);
                                }
                            }
                        } else if (cid === 'index_assets_v6' && card.detailData && typeof card.detailData === 'object') {
                            if (card.detailData.myCreditLimit && Array.isArray(card.detailData.myCreditLimit.creditLimitList)) {
                                const before = card.detailData.myCreditLimit.creditLimitList.length;
                                card.detailData.myCreditLimit.creditLimitList = card.detailData.myCreditLimit.creditLimitList.filter(item => {
                                    if (!item || typeof item !== 'object') return true;
                                    return !blockedLimitRe.test(String(item.mname || item.title || ''));
                                });
                                prunedWalletItems += (before - card.detailData.myCreditLimit.creditLimitList.length);
                            }
                            if (Array.isArray(card.detailData.discountList)) {
                                const before = card.detailData.discountList.length;
                                card.detailData.discountList = card.detailData.discountList.filter(item => {
                                    if (!item || typeof item !== 'object') return true;
                                    return !blockedDiscountRe.test(String(item.mname || item.title || ''));
                                });
                                prunedWalletItems += (before - card.detailData.discountList.length);
                            }
                        } else if (cid === 'coupon_v6' && card.detailData && typeof card.detailData === 'object') {
                            if (card.detailData.perOrderRebate) { delete card.detailData.perOrderRebate; prunedWalletItems++; }
                            if (card.detailData.discountReminder) { delete card.detailData.discountReminder; prunedWalletItems++; }
                        } else if (cid === 'bizcard_payment_v6' && card.detailData && typeof card.detailData === 'object') {
                            if (card.detailData.activityCard) { delete card.detailData.activityCard; prunedWalletItems++; }
                        }
                        return true;
                    });
                    const removedCards = beforeCards - body.data.cardList.length;
                    if (removedCards > 0 || removedIcons > 0 || prunedWalletItems > 0) {
                        modified = true;
                        console.log(`[滴滴] 钱包已过滤卡片:${removedCards}，金刚位:${removedIcons}，内部项:${prunedWalletItems}`);
                    }
                }
            }
        }
        // 什么值得买：首页全屏弹窗与悬浮球（兼容直连 IP；开屏与粉笔已迁至原生 Body Rewrite）
        else if ((url.includes('smzdm.com') || reqHost.includes('smzdm.com')) && url.includes('/util/update')) {
            if (body?.data && typeof body.data === 'object') {
                let changed = false;
                if (Array.isArray(body.data.operation_float) && body.data.operation_float.length > 0) {
                    body.data.operation_float = [];
                    changed = true;
                }
                if (body.data.aizhi_switch_home_float && body.data.aizhi_switch_home_float !== '0') {
                    body.data.aizhi_switch_home_float = '0';
                    changed = true;
                }
                if (body.data.tuisong_pop_windows && typeof body.data.tuisong_pop_windows === 'object' && Object.keys(body.data.tuisong_pop_windows).length > 0) {
                    body.data.tuisong_pop_windows = {};
                    changed = true;
                }
                if (changed) {
                    modified = true;
                    console.log('[值得买] 已清理全屏弹窗与浮窗');
                }
            }
        }

        // 什么值得买：首页信息流与横幅硬广（兼容直连 IP）
        else if ((url.includes('smzdm.com') || reqHost.includes('smzdm.com')) && url.includes('/v3/home')) {
            if (Array.isArray(body?.data?.component)) {
                const isSmzdmAd = (item) => Boolean(item && typeof item === 'object'
                    && (item.model_type === 'ads' || item.ad_campaign_id || item.ad_banner_id));
                let removed = 0;
                body.data.component = body.data.component.filter((comp) => {
                    if ((comp?.zz_type === 'list' || comp?.zz_type === 'banner') && Array.isArray(comp.zz_content)) {
                        const before = comp.zz_content.length;
                        comp.zz_content = comp.zz_content.filter((item) => !isSmzdmAd(item));
                        removed += before - comp.zz_content.length;
                        if (comp.zz_type === 'banner' && comp.zz_content.length === 0) return false;
                    }
                    return true;
                });
                if (removed > 0) {
                    modified = true;
                    console.log(`[值得买] 首页已过滤广告卡片:${removed}`);
                }
            }
        }

        // 拼多多_去广告精简
        else if (/(?:api\.(?:pinduoduo|yangkeduo)\.com|(?:mobile\.yangkeduo\.com|m\.pinduoduo\.net)\/proxy\/api)/.test(url) || /(?:api\.(?:pinduoduo|yangkeduo)\.com|mobile\.yangkeduo\.com|m\.pinduoduo\.net)/.test(reqHost)) {
            const del = (obj, key) => {
                if (obj && typeof obj === 'object' && key in obj) { delete obj[key]; modified = true; }
            };
            if (url.includes('/api/alexa/homepage/hub')) {
                const result = body?.result || body;
                if (result && typeof result === 'object') {
                    del(result.dy_module, 'irregular_banner_dy');
                    const allowedPages = new Set(['index.html', 'chat_list.html', 'personal.html']);
                    const cleanPage = (link) => String(link || '').split('?')[0].split('#')[0].replace(/^\/+/, '');
                    for (const key of ['bottom_tabs', 'buffer_bottom_tabs']) {
                        if (Array.isArray(result[key])) {
                            const nextTabs = result[key]
                                .filter((item) => item && allowedPages.has(cleanPage(item.link)))
                                .map((item) => {
                                    const copy = Object.assign({}, item);
                                    copy.gif_image = '';
                                    copy.gif_image_selected = '';
                                    delete copy.badge;
                                    delete copy.red_spot;
                                    delete copy.corner_flag;
                                    return copy;
                                });
                            if (nextTabs.length >= 2) {
                                result[key] = nextTabs;
                                modified = true;
                            }
                        }
                    }
                    for (const skinKey of ['bottom_skin', 'selected_bottom_skin', 'top_skin', 'icon_set_skin', 'home_screen_skin']) {
                        del(result, skinKey);
                    }
                    if (result.is_default_skin !== true) {
                        result.is_default_skin = true;
                        modified = true;
                    }
                }
            } else if (url.includes('/search?')) {
                del(body, 'expansion');
            } else if (url.includes('/api/philo/personal/hub')) {
                del(body, 'monthly_card_entrance');
                del(body, 'personal_center_style_v2_vo');
                del(body, 'personal_banner');
                del(body?.icon_set, 'icons');
                del(body?.icon_set, 'top_personal_icons');
            } else if (url.includes('/api/oak/integration/render')) {
                del(body, 'bottom_section_list');
                del(body?.ui, 'bottom_section');
                del(body?.ui?.live_section, 'float_info');
            } else if (url.includes('/api/caterham/v3/query/order_detail_group')) {
                del(body?.data, 'goods_list');
            } else if (url.includes('/api/aristotle/order_list_v4')) {
                const orders = Array.isArray(body?.orders) ? body.orders : (Array.isArray(body?.data?.orders) ? body.data.orders : []);
                for (const order of orders) {
                    if (Array.isArray(order?.order_buttons)) {
                        const before = order.order_buttons.length;
                        order.order_buttons = order.order_buttons.filter((btn) => {
                            if (btn && typeof btn === 'object' && 'order_growth_tip' in btn) {
                                delete btn.order_growth_tip;
                                modified = true;
                                return true;
                            }
                            return !hasObjectKey(btn, 'order_growth_tip');
                        });
                        if (order.order_buttons.length !== before) modified = true;
                    } else if (order?.order_buttons && typeof order.order_buttons === 'object') {
                        del(order.order_buttons, 'order_growth_tip');
                    }
                }
            } else if (url.includes('/order/')) {
                del(body, 'marketing_banner_vo');
                del(body?.shipping, 'banner_above_recommend');
            }
            if (modified) console.log('[拼多多] 已去广告精简');
        }

        // 夸克_去广告弹窗（兼容直连 IP）
        else if ((url.includes('quark.cn') || reqHost.includes('quark.cn')) && url.includes('/open-cms?')) {
            if (body?.result && typeof body.result === 'object' && !Array.isArray(body.result)) {
                const adKeyRe = /(?:^|_)ad(?:s|_|$)|(?:splash|popup|pop_|banner|float|retain|welfare|lottery|activity|novel|book_ad|promo|recommend_ad|vip_pop|guide_pop)/i;
                const coreKeyRe = /(play|share|transfer|upload|download|file|drive|cloud|player|video|audio|subtitle|speed|quality)/i;
                for (const key of Object.keys(body.result)) {
                    if (!adKeyRe.test(key)) continue;
                    if (coreKeyRe.test(key) && !/(?:^|_)ad(?:s|_|$)|(?:splash|popup|pop_|banner|float|promo)/i.test(key)) continue;
                    delete body.result[key];
                    modified = true;
                }
                if (modified) console.log('[夸克] 已清理广告弹窗配置');
            }
        }

        // 京东_逛页精简
        else if (url.includes('api.m.jd.com') || reqHost.includes('api.m.jd.com')) {
            if (url.includes('functionId=jdDiscoveryFloorWithList')) {
                if (Array.isArray(body?.indexBanner) && body.indexBanner.length > 0) {
                    const ALLOW_TABS = ['关注', '推荐'];
                    const kept = body.indexBanner
                        .filter((b) => ALLOW_TABS.includes(String(b?.title || '').trim()))
                        .sort((a, b) => ALLOW_TABS.indexOf(String(a?.title || '').trim()) - ALLOW_TABS.indexOf(String(b?.title || '').trim()));
                    if (kept.length > 0) {
                        const changed = kept.length !== body.indexBanner.length
                            || kept.some((b, i) => b !== body.indexBanner[i] || b.redPointStatus !== 0);
                        if (changed) {
                            for (const tab of kept) tab.redPointStatus = 0;
                            body.indexBanner = kept;
                            const defaultTab = kept.find((b) => String(b?.title || '').trim() === '关注') || kept[0];
                            if (defaultTab?.id != null && defaultTab.id !== '') body.defaultTabId = String(defaultTab.id);
                            body.redShowTabId = '';
                            modified = true;
                            console.log('[京东] 逛页顶部Tab白名单保留:' + kept.length);
                        }
                    }
                }
            } else if (url.includes('functionId=videoHb_newCustomerHbLayer')) {
                if (body?.data && typeof body.data === 'object') {
                    let changed = false;
                    for (const key of ['popAlertInfo', 'popSignInfo', 'flipDownInfo', 'layerConfigInfo', 'layerGoldCoinCapsuleInfo', 'newCustomerSignPopInfo', 'popTipInfo', 'guideDto', 'interactiveInfoParam']) {
                        if (Object.prototype.hasOwnProperty.call(body.data, key)) {
                            delete body.data[key];
                            changed = true;
                        }
                    }
                    if (body.data.isShow !== 0) { body.data.isShow = 0; changed = true; }
                    if (body.data.popHb !== '0') { body.data.popHb = '0'; changed = true; }
                    if (body.data.floatType !== 0) { body.data.floatType = 0; changed = true; }
                    if (body.data.desktopWidgetFlag !== false) { body.data.desktopWidgetFlag = false; changed = true; }
                    if (changed) {
                        modified = true;
                        console.log('[京东] 已清理新人红包弹窗');
                    }
                }
            } else if (url.includes('functionId=queryMessagesV1326')) {
                if (body?.recommendShopData) {
                    body.recommendShopData = null;
                    modified = true;
                }
                if (body?.activityCard) {
                    body.activityCard = null;
                    modified = true;
                }
                if (body?.benefitFloor) {
                    body.benefitFloor = null;
                    modified = true;
                }
                if (modified) console.log('[京东] 已清理消息页推荐店铺会话');
            } else if (url.includes('functionId=asyncWare')) {
                if (Array.isArray(body?.mergePatches)) {
                    for (const patch of body.mergePatches) {
                        if (patch?.data && Object.prototype.hasOwnProperty.call(patch.data, 'liveInfo')) {
                            delete patch.data.liveInfo;
                            modified = true;
                        }
                        if (patch?.data && Object.prototype.hasOwnProperty.call(patch.data, 'compactVideo')) {
                            delete patch.data.compactVideo;
                            modified = true;
                        }
                    }
                }
                if (modified) console.log('[京东] 已清理商详直播与小窗视频浮窗');
            }
        }

        // 淘宝_视频页精简
        else if (url.includes('acs.m.taobao.com/gw/') || url.includes('guide-acs.m.taobao.com/gw/')
            || reqHost.includes('acs.m.taobao.com') || reqHost.includes('guide-acs.m.taobao.com')) {
            if (url.includes('mtop.cogman.container.nologin') || url.includes('mtop.guge.guangguang.redpoint')) {
                let kept = [];
                if (body?.data && Array.isArray(body.data.topTabConfigs)) {
                    const orig = body.data.topTabConfigs;
                    kept = orig.filter((item) => item?.id === 'newFollow');
                    if (kept.length > 0) {
                        const tabChanged = kept.length !== orig.length || kept.some((item) => item.selected !== 'true');
                        if (tabChanged) {
                            for (const item of kept) item.selected = 'true';
                            body.data.topTabConfigs = kept;
                            modified = true;
                        }
                    }
                }
                if (body?.data?.tabIcon && typeof body.data.tabIcon === 'object' && body.data.tabIcon.redPoint !== 'false') {
                    body.data.tabIcon.redPoint = 'false';
                    modified = true;
                }
                if (Array.isArray(body?.data?.popups) && body.data.popups.length > 0) {
                    body.data.popups = [];
                    modified = true;
                }
                if (modified) console.log('[淘宝] 视频页顶部Tab白名单保留:' + kept.length);
            } else if (url.includes('mtop.cogman.container.center.login')) {
                if (body?.data && Array.isArray(body.data.entranceList)) {
                    let changed = false;
                    if (body.data.entranceList.length > 0) { body.data.entranceList = []; changed = true; }
                    if (body.data.hidden !== 'true') { body.data.hidden = 'true'; changed = true; }
                    if (Array.isArray(body.data.timingRuleList) && body.data.timingRuleList.length > 0) { body.data.timingRuleList = []; changed = true; }
                    if (changed) {
                        modified = true;
                        console.log('[淘宝] 已清理视频页攒红包挂件');
                    }
                }
            } else if (url.includes('mtop.taobao.wireless.home.newface.awesome.')) {
                const containers = body?.data?.containers;
                if (containers && typeof containers === 'object') {
                    const keepIconTitles = new Set([
                        '天猫超市', '88VIP', '盒马', '淘票票',
                        '闲鱼', '聚划算', '天猫国际', '分类', '充值中心', '全部频道'
                    ]);
                    const keepTopTabIds = new Set(['subscribe', 'recommend', 'eleme', 'zhengfubutie', 'fliggy']);
                    const keepTopTabTexts = new Set(['关注', '推荐', '闪购', '国补', '飞猪']);
                    let prunedIcons = 0, prunedTabs = 0, removedAds = 0, rewrittenUrls = 0;
                    for (const ck of Object.keys(containers)) {
                        const cv = containers[ck];
                        if (!cv || typeof cv !== 'object') continue;
                        for (const part of ['base', 'delta']) {
                            const partObj = cv[part];
                            if (!partObj || typeof partObj !== 'object') continue;
                            if (Array.isArray(partObj.topViewSplashSection?.sections) && partObj.topViewSplashSection.sections.length > 0) {
                                partObj.topViewSplashSection.sections = [];
                                modified = true;
                            }
                            if (partObj.ext?.homeGlobalABTest && partObj.ext.homeGlobalABTest.enablePreLoadNewDetail !== 'false') {
                                partObj.ext.homeGlobalABTest.enablePreLoadNewDetail = 'false';
                                modified = true;
                            }
                            const secs = partObj.sections;
                            if (!Array.isArray(secs)) continue;
                            const nextSecs = [];
                            for (const sec of secs) {
                                if (!sec || typeof sec !== 'object') { nextSecs.push(sec); continue; }
                                if (/tx_feed_ad/i.test(String(sec.template?.name || ''))) {
                                    removedAds++;
                                    modified = true;
                                    continue;
                                }
                                if (sec.sectionBizCode === 'categoryTab' && sec.content?.tabs && typeof sec.content.tabs === 'object' && !Array.isArray(sec.content.tabs)) {
                                    const tabKeys = Object.keys(sec.content.tabs).sort((a, b) => Number(a) - Number(b));
                                    const keptTabs = [];
                                    for (const tk of tabKeys) {
                                        const tv = sec.content.tabs[tk];
                                        if (!tv || typeof tv !== 'object') continue;
                                        const tid = String(tv.tabId || '').trim();
                                        const txt = String(tv.text || '').trim();
                                        const isCoreRec = tv.isRecommendTab === 'true' || tv.isDefaultSelected === 'true' || tid === 'recommend';
                                        if (isCoreRec || keepTopTabIds.has(tid) || keepTopTabTexts.has(txt)) {
                                            keptTabs.push(tv);
                                        } else {
                                            prunedTabs++;
                                            modified = true;
                                        }
                                    }
                                    if (prunedTabs > 0 && keptTabs.length > 0) {
                                        const rebuiltTabs = {};
                                        keptTabs.forEach((t, idx) => { rebuiltTabs[String(idx)] = t; });
                                        sec.content.tabs = rebuiltTabs;
                                    }
                                }
                                if (sec.sectionBizCode === 'icon_and_miniapp_nomore_2019_v1' && sec.subSection && typeof sec.subSection === 'object') {
                                    const pageKeys = Object.keys(sec.subSection)
                                        .filter(k => sec.subSection[k]?.subSection && typeof sec.subSection[k].subSection === 'object')
                                        .sort((a, b) => Number(a) - Number(b));
                                    if (pageKeys.length > 0) {
                                        const allKept = [];
                                        let localPruned = 0;
                                        for (const pk of pageKeys) {
                                            const sub = sec.subSection[pk].subSection;
                                            for (const ik of Object.keys(sub).sort((a, b) => Number(a) - Number(b))) {
                                                const entry = sub[ik];
                                                const title = String(entry?.item?.['0']?.content?.title || '').trim();
                                                if (!title || keepIconTitles.has(title)) {
                                                    allKept.push(entry);
                                                } else {
                                                    localPruned++;
                                                    prunedIcons++;
                                                    modified = true;
                                                }
                                            }
                                        }
                                        const page0Count = Object.keys(sec.subSection[pageKeys[0]].subSection).length;
                                        // 全部保留淘宝原生 183x144 图标（10 项正好 5+5 两页满排，图标尺寸 100% 统一）
                                        const iconOrder = [
                                            '天猫超市', '88VIP', '淘票票', '盒马', '闲鱼',
                                            '聚划算', '天猫国际', '分类', '充值中心', '全部频道'
                                        ];
                                        const orderMap = new Map(iconOrder.map((t, i) => [t, i]));
                                        allKept.sort((a, b) => {
                                            const ta = String(a?.item?.['0']?.content?.title || '').trim();
                                            const tb = String(b?.item?.['0']?.content?.title || '').trim();
                                            const ia = orderMap.has(ta) ? orderMap.get(ta) : 999;
                                            const ib = orderMap.has(tb) ? orderMap.get(tb) : 999;
                                            return ia - ib;
                                        });
                                        if (localPruned > 0 || (pageKeys.length > 1 && page0Count !== 5 && allKept.length >= 5)) {
                                            const PAGE0_SIZE = 5;
                                            const pages = allKept.length > PAGE0_SIZE
                                                ? [allKept.slice(0, PAGE0_SIZE), allKept.slice(PAGE0_SIZE)]
                                                : [allKept];
                                            pageKeys.forEach((pk, idx) => {
                                                if (idx < pages.length) {
                                                    const rebuilt = {};
                                                    pages[idx].forEach((e, i) => { rebuilt[String(i)] = e; });
                                                    sec.subSection[pk].subSection = rebuilt;
                                                } else {
                                                    delete sec.subSection[pk];
                                                }
                                            });
                                            if (sec.ext && typeof sec.ext === 'object') {
                                                if (pages.length <= 1) sec.ext.enableIndicator = 'false';
                                                if (sec.ext.firstScreenCntEqual6 === 'true') sec.ext.firstScreenCntEqual6 = 'false';
                                            }
                                            modified = true;
                                        }
                                    }
                                }
                                if (sec.item && typeof sec.item === 'object') {
                                    for (const ik of Object.keys(sec.item)) {
                                        const iv = sec.item[ik];
                                        if (!iv || typeof iv !== 'object' || typeof iv.targetUrl !== 'string') continue;
                                        if (iv.targetUrl.includes('newdetail.taobao.com')) {
                                            const idMatch = iv.targetUrl.match(/[?&](?:id|itemid|item_id)=(\d+)/i);
                                            if (idMatch) {
                                                const skuMatch = iv.targetUrl.match(/[?&]skuId=(\d+)/i);
                                                iv.targetUrl = `https://item.taobao.com/item.htm?id=${idMatch[1]}${skuMatch ? '&skuId=' + skuMatch[1] : ''}`;
                                                if (iv.ext && typeof iv.ext === 'object') {
                                                    delete iv.ext.targetType;
                                                    delete iv.ext.targetContainer;
                                                    delete iv.ext.targetParams;
                                                    if ('enableTransition' in iv.ext) iv.ext.enableTransition = 'false';
                                                    if ('enableSimpleDeliver' in iv.ext) iv.ext.enableSimpleDeliver = 'false';
                                                }
                                                rewrittenUrls++;
                                                modified = true;
                                            }
                                        }
                                    }
                                }
                                nextSecs.push(sec);
                            }
                            partObj.sections = nextSecs;
                            if (Array.isArray(partObj.ext?.homePageScrollPosition?.positions)) {
                                const alive = new Set(nextSecs.map(s => s?.sectionBizCode));
                                const posBefore = partObj.ext.homePageScrollPosition.positions.length;
                                partObj.ext.homePageScrollPosition.positions = partObj.ext.homePageScrollPosition.positions.filter(
                                    p => !p?.sectionBizCode || alive.has(p.sectionBizCode)
                                );
                                if (partObj.ext.homePageScrollPosition.positions.length !== posBefore) modified = true;
                            }
                        }
                    }
                    if (prunedIcons || prunedTabs || removedAds || rewrittenUrls) {
                        console.log(`[淘宝] 首页精简 顶栏:-${prunedTabs} 金刚区:-${prunedIcons} 广告卡:-${removedAds} 防劫持:${rewrittenUrls}`);
                    }
                }
            } else if (url.includes('mtop.fliggy.traveldetail.ultron.detail.firstscreen.get')) {
                const stack = body?.data?.apiStack;
                if (Array.isArray(stack)) {
                    for (const item of stack) {
                        if (typeof item?.value !== 'string' || !item.value.includes('liveTransparentBroadcast')) continue;
                        try {
                            const parsed = JSON.parse(item.value);
                            if (parsed?.global?.data?.live?.liveTransparentBroadcast) {
                                delete parsed.global.data.live.liveTransparentBroadcast;
                                item.value = JSON.stringify(parsed);
                                modified = true;
                                console.log('[飞猪] 已移除商详页直播浮窗（保留主图直播中入口）');
                            }
                        } catch (_) {}
                    }
                }
            } else if (url.includes('mtop.relationrecommend.wirelessrecommend.recommend/1.0/')) {
                if (Array.isArray(body?.data?.data?.DetailItemPit) && body.data.data.DetailItemPit.length > 0) {
                    body.data.data.DetailItemPit = [];
                    if (Array.isArray(body.data.result) && body.data.result[0]) {
                        body.data.result[0].hasNextPage = 'false';
                        body.data.result[0].totalCount = '0';
                    }
                    modified = true;
                    console.log('[淘宝] 已清空商详底部「看了又看」');
                }
                if (Array.isArray(body?.data?.result) && Array.isArray(body.data.result[0]?.searchdoor)) {
                    const before = body.data.result[0].searchdoor.length;
                    body.data.result[0].searchdoor = body.data.result[0].searchdoor.filter(item => {
                        const t = String(item?.tItemType || '');
                        return !/guess_discovery|trending_nine_square|hot_search|hotsearch/i.test(t);
                    });
                    if (body.data.result[0].searchdoor.length !== before) {
                        modified = true;
                        console.log('[淘宝] 已清空搜索页猜你想搜与热榜，保留历史搜索');
                    }
                }
            } else if (url.includes('mtop.taobao.homepage.miniapp.getnewsubchannels')) {
                const res = body?.data?.result;
                if (res && typeof res === 'object') {
                    let changed = false;
                    if (Array.isArray(res.orderModuleList)) {
                        const before = res.orderModuleList.length;
                        res.orderModuleList = res.orderModuleList.filter(x => x !== 'todayRecommend');
                        if (res.orderModuleList.length !== before) changed = true;
                    }
                    const rdata = res.data;
                    if (rdata && typeof rdata === 'object') {
                        if (rdata.todayRecommend) { delete rdata.todayRecommend; changed = true; }
                        const classify = rdata.classifyPages;
                        if (classify && Array.isArray(classify.subModules)) {
                            const dropFirst = new Set(['xiuxianyule']);
                            const dropSecond = new Set([
                                'xinpinjianhuo', 'chaoliufushi', 'meishiguangchang', 'gongyijuanzeng', 'gongzuozhaopin', 'ershouxianzhi'
                            ]);
                            // 严格白名单保留福利中心与低价折扣的有效项（防止原分组内签到/金币/秒杀等营销入口回流）
                            const keepBySecond = {
                                fulizhongxin: new Set(['领券中心']),
                                dijiazhekou: new Set(['百亿补贴', '淘工厂'])
                            };
                            // 全部频道全局去掉与首页 10 个原生金刚区 + 5 个顶栏重复的入口，以及不需要的入口
                            const dropItems = new Set([
                                '天猫超市', '88VIP', '会员中心', '盒马', '淘票票',
                                '闲鱼', '聚划算', '天猫国际', '分类', '充值中心', '全部频道',
                                '国家补贴', '淘宝闪购', '飞猪旅行',
                                '我的萌宠', '淘宝农场', '借钱', '新疆包邮'
                            ]);
                            const setGroupMeta = (item, code) => {
                                if (item?.data && typeof item.data === 'object') {
                                    item.data.secondGroupName = code;
                                    item.data.secondGroupCode = code;
                                }
                                return item;
                            };
                            const nextFirst = [];
                            for (const sm of classify.subModules) {
                                if (!sm || typeof sm !== 'object') { nextFirst.push(sm); continue; }
                                if (dropFirst.has(sm.moduleCode)) { changed = true; continue; }
                                const sgs = sm.data?.secondGroup;
                                if (Array.isArray(sgs)) {
                                    // 先收集当前大类下过滤后的所有子组
                                    const filteredByCode = new Map();
                                    const orderedCodes = [];
                                    for (const sg of sgs) {
                                        if (!sg || typeof sg !== 'object') continue;
                                        const scode = sg.secondGroupName;
                                        if (dropSecond.has(scode)) { changed = true; continue; }
                                        if (Array.isArray(sg.groupData)) {
                                            const keepSet = keepBySecond[scode];
                                            const before = sg.groupData.length;
                                            sg.groupData = sg.groupData.filter(item => {
                                                const name = String(item?.data?.appName || item?.data?.title || '').trim();
                                                if (!name) return true;
                                                if (dropItems.has(name)) return false;
                                                if (keepSet) return keepSet.has(name);
                                                return true;
                                            });
                                            if (sg.groupData.length !== before) changed = true;
                                        }
                                        if (Array.isArray(sg.groupData) && sg.groupData.length > 0) {
                                            filteredByCode.set(scode, sg);
                                            orderedCodes.push(scode);
                                        } else {
                                            changed = true;
                                        }
                                    }
                                    let nextSg = orderedCodes.map(c => filteredByCode.get(c));
                                    // 重新分类整理（零单卡、按语义清晰分组）
                                    if (sm.moduleCode === 'chaozhiyouhui') {
                                        // 福利中心[领券中心] + 低价折扣[百亿补贴/淘工厂] → 合并为「领券与折扣」
                                        const fl = filteredByCode.get('fulizhongxin');
                                        const dj = filteredByCode.get('dijiazhekou');
                                        if (dj) {
                                            dj.title = '领券与折扣';
                                            if (fl && Array.isArray(fl.groupData)) {
                                                for (let k = fl.groupData.length - 1; k >= 0; k--) {
                                                    dj.groupData.unshift(setGroupMeta(fl.groupData[k], 'dijiazhekou'));
                                                }
                                                nextSg = nextSg.filter(g => g.secondGroupName !== 'fulizhongxin');
                                                changed = true;
                                            }
                                        }
                                    } else if (sm.moduleCode === 'faxianhaowu') {
                                        // 车房家居删去萌宠后改名为更贴切的「车房数码」
                                        const cf = filteredByCode.get('chefangjiaju');
                                        if (cf) { cf.title = '车房数码'; changed = true; }
                                    } else if (sm.moduleCode === 'shenghuofuwu') {
                                        // 1) 快递商超拆分为「快递物流」+「商超药房」
                                        const kd = filteredByCode.get('kuaidishangchao');
                                        const cx = filteredByCode.get('chuxingwanle');
                                        const cz = filteredByCode.get('xianshangchongzhi');
                                        const rebuiltLife = [];
                                        if (kd && Array.isArray(kd.groupData)) {
                                            const expressRe = /菜鸟|丰巢|快递|速递|速运|物流|驿站|寄件|顺丰|邮政|EMS|德邦|极兔|韵达|申通|圆通|中通/i;
                                            const expressItems = [];
                                            const marketItems = [];
                                            for (const it of kd.groupData) {
                                                const name = String(it?.data?.appName || it?.data?.title || '').trim();
                                                if (expressRe.test(name)) {
                                                    expressItems.push(setGroupMeta(it, 'kuaidishangchao'));
                                                } else {
                                                    marketItems.push(setGroupMeta(it, 'shangchaoyaofang'));
                                                }
                                            }
                                            if (expressItems.length > 0) {
                                                kd.title = '快递物流';
                                                kd.groupData = expressItems;
                                                rebuiltLife.push(kd);
                                            }
                                            if (marketItems.length > 0) {
                                                const marketGroup = JSON.parse(JSON.stringify(kd));
                                                marketGroup.secondGroupName = 'shangchaoyaofang';
                                                marketGroup.title = '商超药房';
                                                marketGroup.groupData = marketItems;
                                                rebuiltLife.push(marketGroup);
                                            }
                                            changed = true;
                                        }
                                        // 2) 出行玩乐[电影票务/火车机票] + 线上充值[各种充值] → 合并为「票务充值」
                                        const ticketGroup = cx || cz;
                                        if (ticketGroup) {
                                            const merged = [];
                                            if (cx && Array.isArray(cx.groupData)) {
                                                cx.groupData.forEach(it => merged.push(setGroupMeta(it, ticketGroup.secondGroupName)));
                                            }
                                            if (cz && cz !== cx && Array.isArray(cz.groupData)) {
                                                cz.groupData.forEach(it => merged.push(setGroupMeta(it, ticketGroup.secondGroupName)));
                                            }
                                            if (merged.length > 0) {
                                                ticketGroup.title = '票务充值';
                                                ticketGroup.groupData = merged;
                                                rebuiltLife.push(ticketGroup);
                                                changed = true;
                                            }
                                        }
                                        // 保留其他未枚举子组
                                        for (const g of nextSg) {
                                            if (!['kuaidishangchao', 'chuxingwanle', 'xianshangchongzhi'].includes(g.secondGroupName)) {
                                                rebuiltLife.push(g);
                                            }
                                        }
                                        nextSg = rebuiltLife;
                                    }
                                    // 兜底：避免任何未预料到的单卡分类
                                    for (let i = nextSg.length - 1; i >= 0; i--) {
                                        if (nextSg.length <= 1) break;
                                        const cur = nextSg[i];
                                        if (Array.isArray(cur?.groupData) && cur.groupData.length === 1) {
                                            const targetIdx = nextSg.findIndex((g, idx) => idx !== i && Array.isArray(g?.groupData) && g.groupData.length > 0);
                                            if (targetIdx !== -1) {
                                                const target = nextSg[targetIdx];
                                                target.groupData.push(setGroupMeta(cur.groupData[0], target.secondGroupName));
                                                nextSg.splice(i, 1);
                                                changed = true;
                                            }
                                        }
                                    }
                                    sm.data.secondGroup = nextSg;
                                    if (nextSg.length === 0) { changed = true; continue; }
                                }
                                nextFirst.push(sm);
                            }
                            classify.subModules = nextFirst;
                        }
                    }
                    if (changed) {
                        modified = true;
                        console.log('[淘宝] 已精简全部频道列表');
                    }
                }
            }
        }

        $done(modified ? { body: preSerializedBody !== null ? preSerializedBody : JSON.stringify(body) } : {});
    }
    }
} catch (e) {
    console.log(`[app-adblock] skipped: ${e.message || e} (${safeLogUrl(url)})`);
    $done({});
}
