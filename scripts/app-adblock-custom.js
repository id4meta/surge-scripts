/**
 * 统一多 App 去广告与界面精简脚本（豆瓣 / 酷安 / 知乎 / 小红书）
 * 托管仓库：id4meta/surge-scripts/scripts/app-adblock-custom.js
 * 说明：部分 App（如小红书）直连 IP 时 $request.url 为 https://<IP>/path，不含域名，
 * 因此统一按接口路径匹配，域名边界由 Surge [Script] pattern 负责约束。
 */
const url = $request.url;

try {
    const body = JSON.parse($response.body);
    if (!body || typeof body !== 'object') {
        $done({});
    } else {
        let modified = false;

        // 1. 豆瓣：去掉「我的」页里的「每日福利」
        if (url.includes('/api/v2/users/grid')) {
            if (Array.isArray(body.items)) {
                const before = body.items.length;
                body.items = body.items.filter(x => x && x.id !== 'cps_page' && x.title !== '每日福利');
                if (body.items.length !== before) {
                    modified = true;
                    console.log('[豆瓣] 已移除每日福利');
                }
            }
        }

        // 2. 酷安：纯去广告（开屏 / 信息流 / 帖子详情 / 评论区）
        else if (url.includes('/v6/main/init')) {
            if (Array.isArray(body.data)) {
                for (const item of body.data) {
                    if (item && item.entityId === 6390 && item.extraDataArr) {
                        const ed = item.extraDataArr;
                        ed['SplashAd.Type'] = '';
                        ed['SplashAd.resumeType'] = '';
                        ed['SplashAd.hType'] = '';
                        ed['SplashAd.onResume'] = '0';
                        ed['SplashAd.Expires'] = '9999999';
                        ed['SplashAd.resumeExpires'] = '9999999';
                        ed['Ad.PRELOAD'] = '0';
                        ed['Ad.DOWNLOAD_POPUP'] = '0';
                        ed['Ad.SPLASH_DOWNLOAD_POPUP'] = '0';
                        ed['Ad.SHOW_DOWNLOAD_BAR'] = '0';
                        for (const k of Object.keys(ed)) {
                            if (/^Ad\.(TT|GM|GDT|KS|BZ|TO|TANX)_APP_(ID|KEY)$/.test(k)) {
                                ed[k] = '';
                            }
                        }
                        modified = true;
                        console.log('[酷安] 已关闭开屏与广告预加载');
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
        } else if (url.includes('/v6/feed/detail')) {
            if (body.data && body.data.detailSponsorCard) {
                body.data.detailSponsorCard = null;
                modified = true;
                console.log('[酷安] 已移除帖子详情底部推广卡');
            }
        } else if (url.includes('/v6/feed/replyList')) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                body.data = body.data.filter(item => item && item.entityTemplate !== 'feedDetailReplySponsorCard');
                if (body.data.length !== before) {
                    modified = true;
                    console.log(`[酷安] 已过滤评论区广告:${before - body.data.length}`);
                }
            }
        }

        // 3. 知乎：精简首页顶部多余 Tab（活动 / 会员 / 直播 / 同城）
        else if (url.includes('/root/tab/v2')) {
            if (Array.isArray(body.tab_list)) {
                const dropTabs = ['activity', 'vip', 'live'];
                const before = body.tab_list.length;
                body.tab_list = body.tab_list.filter(
                    t => t && !dropTabs.includes(t.tab_type) && !(t.tab_type && t.tab_type.startsWith('section_local_'))
                );
                if (body.tab_list.length !== before) {
                    modified = true;
                    console.log(`[知乎] 已精简顶部Tab:${before - body.tab_list.length}`);
                }
            }
        }

        // 4. 小红书：去「RED视频 / 直播 / 热点 / 短剧」强制频道 + 去开屏广告 + 去发现/同城推广笔记
        else if (url.includes('/api/sns/v6/homefeed/categories')) {
            if (body.data && Array.isArray(body.data.categories)) {
                const dropOids = ['homefeed.video_v3', 'homefeed.live', 'homefeed.hot', 'homefeed.sketch'];
                const dropNames = ['RED视频', '直播', '热点', '短剧'];
                const before = body.data.categories.length;
                body.data.categories = body.data.categories.filter(
                    c => c && !dropOids.includes(c.oid) && !dropNames.includes(c.name)
                );
                if (body.data.categories.length !== before) {
                    modified = true;
                    console.log(`[小红书] 已移除强制频道:${before - body.data.categories.length}`);
                }
            }
        } else if (url.includes('/api/sns/v6/homefeed') || url.includes('/api/sns/v1/localfeed')) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                body.data = body.data.filter(item => item && !item.is_ads && !item.ads_info);
                if (body.data.length !== before) {
                    modified = true;
                    console.log(`[小红书] 已过滤信息流广告:${before - body.data.length}`);
                }
            }
        } else if (url.includes('/api/sns/v2/system_service/splash_config')) {
            if (body.data && ((Array.isArray(body.data.ads_groups) && body.data.ads_groups.length > 0) || (Array.isArray(body.data.bidding_ads) && body.data.bidding_ads.length > 0))) {
                body.data.ads_groups = [];
                body.data.bidding_ads = [];
                modified = true;
                console.log('[小红书] 已清空开屏广告配置');
            }
        }

        $done(modified ? { body: JSON.stringify(body) } : {});
    }
} catch (e) {
    console.log(`[app-adblock] skipped: ${e.message || e} (${url})`);
    $done({});
}