/**
 * 统一多 App 去广告与界面精简脚本（豆瓣 / 酷安 / 知乎 / 小红书 / X）
 * 托管仓库：id4meta/surge-scripts/scripts/app-adblock-custom.js
 */
const url = $request.url;

function isPromotedEntry(entry) {
    if (!entry || typeof entry !== 'object') return false;
    const id = typeof entry.entryId === 'string' ? entry.entryId : '';
    if (id.startsWith('promoted-tweet-') || id.startsWith('promotedTweet-') || id.startsWith('promoted-')) {
        return true;
    }
    const content = entry.content || entry.item;
    if (content && typeof content === 'object') {
        if (content.itemContent && content.itemContent.promotedMetadata) return true;
        if (content.content && content.content.itemContent && content.content.itemContent.promotedMetadata) return true;
    }
    return false;
}

function cleanXObject(obj, stats) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) {
            cleanXObject(obj[i], stats);
        }
        return;
    }

    // 清除视频贴片广告触发标志与 VMAP 地址
    if (obj.additional_media_info && obj.additional_media_info.monetizable === true) {
        obj.additional_media_info.monetizable = false;
        stats.preroll++;
    }
    if (typeof obj.vmapUrl === 'string' && obj.vmapUrl.length > 0) {
        obj.vmapUrl = '';
        stats.preroll++;
    }

    // 过滤 Timeline entries 中的推广推文
    if (Array.isArray(obj.entries)) {
        const before = obj.entries.length;
        obj.entries = obj.entries.filter(e => !isPromotedEntry(e));
        stats.promoted += before - obj.entries.length;
    }

    // 过滤模块内嵌推广项
    if (Array.isArray(obj.items)) {
        const before = obj.items.length;
        obj.items = obj.items.filter(item => {
            if (!item || typeof item !== 'object') return true;
            const entryId = typeof item.entryId === 'string' ? item.entryId : '';
            if (entryId.includes('promoted')) return false;
            if (item.item && item.item.itemContent && item.item.itemContent.promotedMetadata) return false;
            return true;
        });
        stats.promoted += before - obj.items.length;
    }

    for (const k of Object.keys(obj)) {
        const v = obj[k];
        if (v && typeof v === 'object') {
            cleanXObject(v, stats);
        }
    }
}

try {
    const body = JSON.parse($response.body);
    if (!body || typeof body !== 'object') {
        $done({});
    } else {
        let modified = false;

        // 1. 豆瓣：去掉「我的」页里的「每日福利」
        if (url.includes('frodo.douban.com/api/v2/users/grid')) {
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
        else if (url.includes('api.coolapk.com/v6/main/init')) {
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
        } else if (url.includes('api.coolapk.com/v6/main/indexV8') || url.includes('api.coolapk.com/v6/page/dataList')) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                body.data = body.data.filter(item => item && item.entityTemplate !== 'sponsorCard');
                if (body.data.length !== before) {
                    modified = true;
                    console.log(`[酷安] 已过滤信息流广告:${before - body.data.length}`);
                }
            }
        } else if (url.includes('api.coolapk.com/v6/feed/detail')) {
            if (body.data && body.data.detailSponsorCard) {
                body.data.detailSponsorCard = null;
                modified = true;
                console.log('[酷安] 已移除帖子详情底部推广卡');
            }
        } else if (url.includes('api.coolapk.com/v6/feed/replyList')) {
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
        else if (url.includes('api.zhihu.com/root/tab/v2')) {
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
        else if (url.includes('xiaohongshu.com/api/sns/v6/homefeed/categories')) {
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
        } else if (url.includes('xiaohongshu.com/api/sns/v6/homefeed') || url.includes('xiaohongshu.com/api/sns/v1/localfeed')) {
            if (Array.isArray(body.data)) {
                const before = body.data.length;
                body.data = body.data.filter(item => item && !item.is_ads && !item.ads_info);
                if (body.data.length !== before) {
                    modified = true;
                    console.log(`[小红书] 已过滤信息流广告:${before - body.data.length}`);
                }
            }
        } else if (url.includes('xiaohongshu.com/api/sns/v2/system_service/splash_config')) {
            if (body.data && ((Array.isArray(body.data.ads_groups) && body.data.ads_groups.length > 0) || (Array.isArray(body.data.bidding_ads) && body.data.bidding_ads.length > 0))) {
                body.data.ads_groups = [];
                body.data.bidding_ads = [];
                modified = true;
                console.log('[小红书] 已清空开屏广告配置');
            }
        }

        // 5. X (Twitter)：去信息流推广推文 + 去 Amplify 视频前贴片广告
        else if (url.includes('api.twitter.com/') || url.includes('api.x.com/')) {
            const stats = { promoted: 0, preroll: 0 };
            cleanXObject(body, stats);
            if (stats.promoted > 0 || stats.preroll > 0) {
                modified = true;
                console.log(`[X] 已过滤推广:${stats.promoted}, 视频贴片:${stats.preroll}`);
            }
        }

        $done(modified ? { body: JSON.stringify(body) } : {});
    }
} catch (e) {
    console.log(`[app-adblock] skipped: ${e.message || e} (${url})`);
    $done({});
}