/**
 * 百度贴吧 JSON 去广告与界面精简脚本（轻量无 Proxy 重构版）
 * 托管仓库：id4meta/surge-scripts/scripts/tieba-json-custom.js
 */
const url = ($request && $request.url) || '';
const method = ($request && $request.method) || '';
const safeLogUrl = (u) => {
    const s = String(u || '');
    const m = s.match(/^(https?:\/\/[^/?#]+[^?#]*)/i);
    return m ? m[1] : s.split(/[?#]/)[0];
};
const BLOCKED_FORUM_RE = /大学|学院|米哈游|mihoyo|hoyoverse|米游社|原神|genshin|提瓦特|崩坏|honkai|崩铁|星铁|星穹铁道|崩三|绝区零|zenless|未定事件簿|星布谷地|varsapura/i;

// 路由预判：非目标接口直接放行，避免无意义 JSON.parse
const getRoute = (u, m) => {
    if (u.includes('c/f/ad/getSplashAd')) return 'splash';
    if (u.includes('tiebaads/commonbatch') && m.toUpperCase() === 'POST') return 'commonbatch';
    if (u.includes('c/u/user/profile')) return 'profile';
    if (u.includes('c/f/sidebar/home')) return 'sidebar';
    if (u.includes('c/f/pb/picpage')) return 'picpage';
    if (u.includes('c/s/sync')) return 'sync';
    if (u.includes('c/f/frs/page')) return 'frs_page';
    if (u.includes('c/f/frs/threadlist')) return 'threadlist';
    if (u.includes('c/f/pb/page')) return 'pb_page';
    if (u.includes('c/f/excellent/personalized')) return 'personalized';
    if (u.includes('c/f/frs/generalTabList')) return 'generalTabList';
    return '';
};

const route = getRoute(url, method);
if (!route || typeof $response === 'undefined' || typeof $response.body !== 'string' || !$response.body) {
    $done({});
} else {
    try {
        const body = JSON.parse($response.body);
        if (!body || typeof body !== 'object') {
            $done({});
        } else {
            let modified = false;
            const setIfDiff = (obj, key, val) => {
                if (obj && typeof obj === 'object' && obj[key] !== val) {
                    obj[key] = val;
                    modified = true;
                }
            };
            const delIfPresent = (obj, key) => {
                if (obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key)) {
                    delete obj[key];
                    modified = true;
                }
            };
            const clearArr = (obj, key) => {
                if (obj && Array.isArray(obj[key]) && obj[key].length > 0) {
                    obj[key] = [];
                    modified = true;
                }
            };

            if (route === 'splash') {
                if (body.error_code === 0 || body.error_code === '0') {
                    body.error_code = 2230209;
                    body.data = null;
                    modified = true;
                    console.log('[贴吧JSON] 去除开屏广告');
                }
            } else if (route === 'commonbatch') {
                const adCmd = getUrlParamValue(url, 'adcmd');
                if (adCmd && (body.error_code === 0 || body.error_code === '0') && Array.isArray(body.res?.ad) && body.res.ad.length > 0) {
                    body.res.ad = [];
                    modified = true;
                    console.log(`[贴吧JSON] 清空commonbatch:${adCmd}`);
                }
            } else if (route === 'profile') {
                if (Array.isArray(body.zone_info)) {
                    const dropTypes = new Set(['commerce', 'banner', 'game']);
                    const keptZones = body.zone_info.filter(z => !dropTypes.has(z?.type));
                    if (keptZones.length !== body.zone_info.length) {
                        body.zone_info = keptZones;
                        modified = true;
                    }
                    const dropCommon = new Set(['装扮中心', '小应用']);
                    const dropTools = new Set(['会员中心', '我的订单', '查看全部', '创建吧', '社区公约']);
                    for (const z of body.zone_info) {
                        if (z?.type === 'common_func' && z.common_func) {
                            if (Array.isArray(z.common_func.common_func_noraml)) {
                                const keptFuncs = z.common_func.common_func_noraml.filter(x => !dropCommon.has(x?.name));
                                if (keptFuncs.length !== z.common_func.common_func_noraml.length) {
                                    z.common_func.common_func_noraml = keptFuncs;
                                    modified = true;
                                }
                            }
                            clearArr(z.common_func, 'common_func_other_new');
                            clearArr(z.common_func, 'common_func_other');
                        }
                        if (z?.type === 'auxiliary_func' && z.auxiliary_func && Array.isArray(z.auxiliary_func.outside_tools)) {
                            const keptTools = z.auxiliary_func.outside_tools.filter(x => !dropTools.has(x?.name));
                            if (keptTools.length !== z.auxiliary_func.outside_tools.length) {
                                z.auxiliary_func.outside_tools = keptTools;
                                modified = true;
                            }
                            if (!z.auxiliary_func.outside_tools.some(x => x?.name === '账号检测')) {
                                z.auxiliary_func.outside_tools.push({
                                    name: '账号检测',
                                    icon: 'https://tieba-ares.cdn.bcebos.com/mis/2024-6/1718955394339/7c99adc6a9b9.png',
                                    dark_icon: 'https://tieba-ares.cdn.bcebos.com/mis/2024-7/1721100522671/81990cb63de8.png',
                                    schema: 'https://wappass.baidu.com/v6/safetyInspection?adapter=3&fixtitle=1',
                                    theme_color_info: {
                                        day: { pattern_image: 'https://tieba-ares.cdn.bcebos.com/mis/2024-6/1718955394339/7c99adc6a9b9.png' },
                                        dark: { pattern_image: 'https://tieba-ares.cdn.bcebos.com/mis/2024-7/1721100522671/81990cb63de8.png' }
                                    }
                                });
                                modified = true;
                            }
                        }
                    }
                }
                if (body.bubble_info != null) {
                    body.bubble_info = null;
                    modified = true;
                }
                if (modified) console.log('[贴吧JSON] 我的页已精简');
            } else if (route === 'sidebar') {
                if (body.vip_banner != null) { body.vip_banner = null; modified = true; }
                if (body.game_center != null) { body.game_center = null; modified = true; }
                clearArr(body, 'aiapps');
                clearArr(body, 'task_list');
                if (modified) console.log('[贴吧JSON] 侧边栏已精简');
            } else if (route === 'picpage') {
                if (Array.isArray(body.recom_live_list) && body.recom_live_list.length > 0) {
                    const n = body.recom_live_list.length;
                    body.recom_live_list = [];
                    modified = true;
                    console.log(`[贴吧JSON] picpage去除直播:${n}`);
                }
            } else if (route === 'sync') {
                if (body.floating_icon) {
                    body.floating_icon = null;
                    modified = true;
                }
                if (body.advertisement_config?.advertisement_str) {
                    body.advertisement_config = null;
                    modified = true;
                }
                if (body.cloud_control_data_info?.common_config?.external_abtest_switch) {
                    body.cloud_control_data_info.common_config.external_abtest_switch = null;
                    modified = true;
                }
                if (Array.isArray(body.config?.switch)) {
                    const adSdkSwitches = new Set([
                        'platform_csj_init', 'platform_ks_init', 'platform_gdt_init',
                        'platform_baidu_bqt_init', 'platform_jy_init', 'platform_ubix_init',
                        'platform_hw_init', 'ad_baichuan_open'
                    ]);
                    for (const item of body.config.switch) {
                        if (item && adSdkSwitches.has(item.name) && item.type !== '0') {
                            item.type = '0';
                            modified = true;
                        }
                    }
                }
                if (body.screen_fill_data_result && typeof body.screen_fill_data_result === 'object') {
                    const sf = body.screen_fill_data_result;
                    if (sf.screen_fill_advertisement_bear_switch === '1') { sf.screen_fill_advertisement_bear_switch = '0'; modified = true; }
                    if (sf.screen_fill_advertisement_plj_cpc_switch === '1') { sf.screen_fill_advertisement_plj_cpc_switch = '0'; modified = true; }
                    if (sf.screen_fill_advertisement_plj_switch === '1') { sf.screen_fill_advertisement_plj_switch = '0'; modified = true; }
                    setIfDiff(sf, 'screen_fill_advertisement_first_switch', '0');
                    setIfDiff(sf, 'screen_fill_advertisement_second_switch', '0');
                }
                if (body.ad_stlog_switch === '1') {
                    body.ad_stlog_switch = '0';
                    modified = true;
                }
                // 仅清除临时活动主 Tab，保留客户端兜底的「有料 / 推荐 / 直播」避免滑过去空白
                const keepMainTabs = new Set(['recommend', 'material', 'live']);
                if (Array.isArray(body.new_index_tab_info)) {
                    const kept = body.new_index_tab_info.filter(t => keepMainTabs.has(t?.tab_code));
                    if (kept.length > 0 && kept.length !== body.new_index_tab_info.length) {
                        body.new_index_tab_info = kept;
                        modified = true;
                    }
                }
                if (Array.isArray(body.index_tab_info)) {
                    const keptIndexTabs = body.index_tab_info.filter(t => !(t?.is_main_tab === '1' && !keepMainTabs.has(t?.tab_code)));
                    if (keptIndexTabs.length !== body.index_tab_info.length) {
                        body.index_tab_info = keptIndexTabs;
                        modified = true;
                    }
                }
                clearArr(body, 'h5_pop_ups');
                if (body.push_strategy_new && typeof body.push_strategy_new === 'object' && Object.keys(body.push_strategy_new).length > 0) {
                    body.push_strategy_new = {};
                    modified = true;
                }
                if (body.push_strategy && typeof body.push_strategy === 'object' && Object.keys(body.push_strategy).length > 0) {
                    body.push_strategy = {};
                    modified = true;
                }
                if (body.lcs_strategy && typeof body.lcs_strategy === 'object' && body.lcs_strategy.conn_conf === '0') {
                    body.lcs_strategy.conn_conf = '1';
                    modified = true;
                }
                if (body.adload_config && typeof body.adload_config === 'object') {
                    setIfDiff(body.adload_config, 'ad_feed_ad_home_blocked', '1');
                    setIfDiff(body.adload_config, 'ad_feed_ad_frs_blocked', '1');
                    setIfDiff(body.adload_config, 'ad_feed_ad_pb_blocked', '1');
                }
                if (body.ad_adsense && typeof body.ad_adsense === 'object') {
                    delIfPresent(body.ad_adsense, 'afd_sync_config');
                    delIfPresent(body.ad_adsense, 'ssp_ad_conf');
                    delIfPresent(body.ad_adsense, 'splash');
                    delIfPresent(body.ad_adsense, 'iadex_sniff_list_url');
                    setIfDiff(body.ad_adsense, 'ad_collect_switch', '0');
                }
                if (body.home_screen_ad != null) {
                    body.home_screen_ad = null;
                    modified = true;
                }
                if (body.cloud_control_data_info?.common_config) {
                    setIfDiff(body.cloud_control_data_info.common_config, 'bear_ad_global_close_switch', '1');
                    setIfDiff(body.cloud_control_data_info.common_config, 'behavior_log_switch', '0');
                }
                if (body.user_growth_task_list && typeof body.user_growth_task_list === 'object') {
                    setIfDiff(body.user_growth_task_list, 'switch', '0');
                    clearArr(body.user_growth_task_list, 'icon_task');
                    clearArr(body.user_growth_task_list, 'daily_task');
                    clearArr(body.user_growth_task_list, 'game_task');
                    clearArr(body.user_growth_task_list, 'achievement_task');
                    clearArr(body.user_growth_task_list, 'exchange_flow_task');
                }
                if (body.wl_config && typeof body.wl_config === 'object') {
                    setIfDiff(body.wl_config, 'floating_ad_by_afd_switch', '0');
                    setIfDiff(body.wl_config, 'pb_banner_ad_num', '0');
                    setIfDiff(body.wl_config, 'pb_comment_ad_num', '0');
                    setIfDiff(body.wl_config, 'personalized_cache_seconds', '604800');
                    setIfDiff(body.wl_config, 'main_tab_hot_reload_interval', '604800');
                    setIfDiff(body.wl_config, 'hot_loading_req_interval', '604800');
                    for (const k of [
                        'ad_slide_guide', 'download_edge_float', 'default_funad_cache_strategy',
                        'pb_banner_funad_cache_strategy', 'pb_banner_asyncafd_cache_strategy',
                        'pb_banner_asynccsj_cache_strategy', 'pb_comment_funad_cache_strategy'
                    ]) {
                        delIfPresent(body.wl_config, k);
                    }
                }
                if (modified) console.log('[贴吧JSON] sync配置已净化');
            } else if (route === 'frs_page') {
                clearArr(body, 'live_fuse_forum');
                if (body.activityhead?.is_ad) {
                    body.activityhead = {};
                    modified = true;
                }
                const liveRes = removeLive(body.thread_list);
                if (liveRes.changed) { body.thread_list = liveRes.list; modified = true; }
                if (removeGoodsInfo(body.forum?.banner_list?.app)) modified = true;
                if (modified) console.log('[贴吧JSON] FrsPage已去广告');
            } else if (route === 'threadlist') {
                if (removeGoodsInfo(body.banner_list?.app)) {
                    modified = true;
                    console.log('[贴吧JSON] threadlist已去goods_info');
                }
            } else if (route === 'pb_page') {
                if (body.recom_ala_info?.live_id) {
                    body.recom_ala_info = null;
                    modified = true;
                }
                if (Array.isArray(body.post_list)) {
                    for (const post of body.post_list) {
                        if (post?.outer_item) {
                            post.outer_item = null;
                            modified = true;
                        }
                    }
                }
                if (removeGoodsInfo(body.banner_list?.app)) modified = true;
                if (Array.isArray(body.banner_list?.pb_banner_ad?.goods_info) && body.banner_list.pb_banner_ad.goods_info.length > 0) {
                    body.banner_list.pb_banner_ad.goods_info = [];
                    modified = true;
                }
                if (modified) console.log('[贴吧JSON] PbPage已去广告');
            } else if (route === 'personalized') {
                if (removeGoodsInfo(body.banner_list?.app)) modified = true;
                const liveRes = removeLive(body.thread_list);
                const forumRes = removeBlockedForums(liveRes.list);
                if (liveRes.changed || forumRes.changed) {
                    body.thread_list = forumRes.list;
                    modified = true;
                }
                if (body.live_answer) {
                    body.live_answer = null;
                    modified = true;
                }
                if (modified) console.log('[贴吧JSON] personalized已去广告');
            } else if (route === 'generalTabList') {
                if (removeGoodsInfo(body.app_list)) {
                    modified = true;
                    console.log('[贴吧JSON] generalTabList已去goods_info');
                }
            }

            $done(modified ? { body: JSON.stringify(body) } : {});
        }
    } catch (e) {
        console.log(`[tieba-json] skipped: ${e.message || e} (${safeLogUrl(url)})`);
        $done({});
    }
}

function getUrlParamValue(u, queryName) {
    const qIndex = u.indexOf('?');
    if (qIndex < 0) return undefined;
    for (const pair of u.substring(qIndex + 1).split('&')) {
        const eqIndex = pair.indexOf('=');
        const key = eqIndex < 0 ? pair : pair.substring(0, eqIndex);
        if (key === queryName) return eqIndex < 0 ? '' : pair.substring(eqIndex + 1);
    }
    return undefined;
}

function removeGoodsInfo(app) {
    if (!Array.isArray(app) || !app.length) return false;
    let changed = false;
    for (const item of app) {
        if (Array.isArray(item?.goods_info) && item.goods_info.length > 0) {
            item.goods_info = [];
            changed = true;
        }
    }
    return changed;
}

function removeLive(threadList) {
    if (!Array.isArray(threadList) || !threadList.length) return { list: threadList, changed: false };
    const filtered = threadList.filter(item => !item?.ala_info);
    return filtered.length !== threadList.length
        ? { list: filtered, changed: true }
        : { list: threadList, changed: false };
}

function removeBlockedForums(threadList) {
    if (!Array.isArray(threadList) || !threadList.length) return { list: threadList, changed: false };
    const filtered = threadList.filter(item => {
        const fname = item?.fname || item?.forum_name;
        return !fname || !BLOCKED_FORUM_RE.test(String(fname));
    });
    return filtered.length !== threadList.length
        ? { list: filtered, changed: true }
        : { list: threadList, changed: false };
}
