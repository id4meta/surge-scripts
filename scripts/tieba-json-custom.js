const url = $request.url;
const method = $request.method;
const postMethod = "POST";
const notifyTitle = "贴吧json脚本错误";
console.log(`贴吧json-2025.08.28`);

try {
let modified = false;
const trackCache = new WeakMap();
const rawCache = new WeakMap();
const track = (obj) => {
    if (!obj || typeof obj !== "object") return obj;
    if (trackCache.has(obj)) return trackCache.get(obj);
    const proxy = new Proxy(obj, {
        get(t, k, r) { return track(Reflect.get(t, k, r)); },
        set(t, k, v) { const rawV = rawCache.get(v) || v; if (t[k] !== rawV) modified = true; return Reflect.set(t, k, rawV); },
        deleteProperty(t, k) { if (k in t) modified = true; return Reflect.deleteProperty(t, k); }
    });
    trackCache.set(obj, proxy);
    rawCache.set(proxy, obj);
    return proxy;
};
const rawBody = JSON.parse($response.body);
let body = track(rawBody);
const setIfDiff = (obj, key, val) => { if (obj && obj[key] !== val) obj[key] = val; };
const clearArr = (obj, key) => { if (obj && Array.isArray(obj[key]) && obj[key].length > 0) obj[key] = []; };
if (!body || typeof body !== "object") {
    $done({});
} else {
// 直接全局搜索 @Modify(
if (url.includes("c/f/ad/getSplashAd")) {
    if (body.error_code === 0) {
        console.log(`去除开屏广告:${body.error_code}`);
        body.error_code = 2230209;
        body.data = null;
    } else {
        console.log(`无需处理开屏广告:${body.error_code}`);
    }
} else if (url.includes("tiebaads/commonbatch") && method === postMethod) {
    // 看图模式下的广告
    let adCmd = getUrlParamValue(url, "adcmd");
    if (!adCmd) {
        console.log(`url:${url}`);
        console.log('[tieba-json] tiebaads/commonbatch 缺少 adcmd 参数');
    } else {
        console.log(`commonbatch:${adCmd}`);
        if (body.error_code === 0) {
            if (!body.res?.ad?.length) {
                console.log('ad字段为空');
            } else {
                body.res.ad = [];
                // 即使ad有内容 也不一定显示广告
                // 因为如果服务器下发的数据少了一些字段同样是无广告的
                console.log('成功');
            }
        } else {
            console.log('error_code不为0:' + body.error_code);
        }
    }
} else if (url.includes('c/u/user/profile')) {
    console.log('贴吧-我的页精简');
    if (Array.isArray(body.zone_info)) {
        const dropTypes = ['commerce', 'banner', 'game'];
        const keptZones = body.zone_info.filter(z => !dropTypes.includes(z?.type));
        if (keptZones.length !== body.zone_info.length) body.zone_info = keptZones;
        for (const z of body.zone_info) {
            if (z?.type === 'common_func' && z.common_func) {
                if (Array.isArray(z.common_func.common_func_noraml)) {
                    const keptFuncs = z.common_func.common_func_noraml.filter(
                        x => !['装扮中心', '小应用'].includes(x?.name)
                    );
                    if (keptFuncs.length !== z.common_func.common_func_noraml.length) z.common_func.common_func_noraml = keptFuncs;
                }
                if (Array.isArray(z.common_func.common_func_other_new) && z.common_func.common_func_other_new.length) {
                    z.common_func.common_func_other_new = [];
                }
                if (Array.isArray(z.common_func.common_func_other) && z.common_func.common_func_other.length) {
                    z.common_func.common_func_other = [];
                }
            }
            if (z?.type === 'auxiliary_func' && z.auxiliary_func && Array.isArray(z.auxiliary_func.outside_tools)) {
                const keptTools = z.auxiliary_func.outside_tools.filter(
                    x => !['会员中心', '我的订单', '查看全部', '创建吧', '社区公约'].includes(x?.name)
                );
                if (keptTools.length !== z.auxiliary_func.outside_tools.length) z.auxiliary_func.outside_tools = keptTools;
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
                }
            }
        }
    }
    if (body.bubble_info != null) body.bubble_info = null;
} else if (url.includes('c/f/sidebar/home')) {
    console.log('贴吧-侧边栏精简');
    if (body.vip_banner != null) body.vip_banner = null;
    if (body.game_center != null) body.game_center = null;
    if (Array.isArray(body.aiapps) && body.aiapps.length) body.aiapps = [];
    if (Array.isArray(body.task_list) && body.task_list.length) body.task_list = [];
} else if (url.includes('c/f/pb/picpage')) {
    console.log(`picpage`);
    const liveLength = body.recom_live_list?.length;
    if (liveLength) {
        console.log(`去除直播:${liveLength}`);
        body.recom_live_list = [];
    }
} else if (url.includes('c/s/sync')) {
    // get post(贴吧使用了post)均可访问
    console.log('贴吧-sync');
    if ('floating_icon' in body) {
        console.log('右下角悬浮icon');
        if (body.floating_icon) {
            if (body.floating_icon.homepage?.icon_url) {
                console.log('homepage悬浮去除');
            } else {
                console.log('无需去除homepage悬浮');
            }
            if (body.floating_icon.pb?.icon_url) {
                console.log('pb悬浮去除');
            } else {
                console.log('无需去除pb悬浮');
            }
            body.floating_icon = null;
        } else {
            console.log('无需修改floating_icon字段值');
        }
    } else {
        console.log(`贴吧-sync 无floating_icon字段`);
    }

    // 回帖栏的广告
    if ('advertisement_config' in body) {
        if (!body.advertisement_config?.advertisement_str) {
            console.log('无需处理advertisement_config');
        } else {
            console.log(`advertisement_str:${body.advertisement_config.advertisement_str}`);
            body.advertisement_config = null;
        }
    } else {
        console.log(`贴吧-sync 无advertisement_config字段`);
    }

    // 部分广告配置在abtest中
    if (body.cloud_control_data_info?.common_config?.external_abtest_switch) {
        console.log(`去除external_abtest_switch:${body.cloud_control_data_info.common_config.external_abtest_switch}`);
        body.cloud_control_data_info.common_config.external_abtest_switch = null;
    }
    if ('config' in body) {
        if (Array.isArray(body.config?.switch)) {
            for (const item of body.config.switch) {
                // 穿山甲/广点通/快手/Ubix/百青藤/
                if (['platform_csj_init', 'platform_ks_init', 'platform_gdt_init',
                    'platform_baidu_bqt_init', 'platform_jy_init', 'platform_ubix_init', 'platform_hw_init'].includes(item?.name)) {
                    if (item && item.type !== '0') {
                        item.type = '0';
                        console.log(`禁止初始化${item.name}`);
                    }
                }
                if ('ad_baichuan_open' === item?.name) {
                    if (item && item.type !== '0') {
                        item.type = '0';
                        console.log(`关闭开屏广告`);
                    }
                }
            }
        }
    } else {
        console.log(`贴吧-sync 无config字段`);
    }

    if (body.screen_fill_data_result && typeof body.screen_fill_data_result === 'object') {
        if (body.screen_fill_data_result.screen_fill_advertisement_bear_switch === "1") {
            body.screen_fill_data_result.screen_fill_advertisement_bear_switch = '0';
            console.log('开屏不展示小熊广告');
        } else {
            console.log('无需修改screen_fill_advertisement_bear_switch');
        }
        if (body.screen_fill_data_result.screen_fill_advertisement_plj_cpc_switch === "1") {
            body.screen_fill_data_result.screen_fill_advertisement_plj_cpc_switch = '0';
            console.log('开屏不展示序章CPC');
        } else {
            console.log('无需修改screen_fill_advertisement_plj_cpc_switch');
        }
        if (body.screen_fill_data_result.screen_fill_advertisement_plj_switch === "1") {
            body.screen_fill_data_result.screen_fill_advertisement_plj_switch = '0';
            console.log('开屏不展示序章');
        } else {
            console.log('无需修改screen_fill_advertisement_plj_switch');
        }
    } else {
        console.log(`贴吧-sync 无screen_fill_data_result字段`);
    }

    if ('ad_stlog_switch' in body) {
        if (body.ad_stlog_switch === '1') {
            body.ad_stlog_switch = '0';
            console.log('修改ad_stlog_switch');
        } else {
            console.log('无需修改ad_stlog_switch');
        }
    } else {
        console.log(`贴吧-sync 无ad_stlog_switch字段`);
    }

    // 自定义精简：仅清除「周年庆」等临时活动主 Tab，保留客户端写死兜底的「有料 / 推荐 / 直播」避免滑过去空白
    const keepMainTabs = ['recommend', 'material', 'live'];
    if (Array.isArray(body.new_index_tab_info)) {
        const kept = body.new_index_tab_info.filter(t => keepMainTabs.includes(t?.tab_code));
        if (kept.length > 0 && kept.length !== body.new_index_tab_info.length) {
            body.new_index_tab_info = kept;
            console.log('精简new_index_tab_info，清除临时活动Tab');
        }
    }
    if (Array.isArray(body.index_tab_info)) {
        const keptIndexTabs = body.index_tab_info.filter(t => !(t?.is_main_tab === '1' && !keepMainTabs.includes(t?.tab_code)));
        if (keptIndexTabs.length !== body.index_tab_info.length) {
            body.index_tab_info = keptIndexTabs;
            console.log('精简index_tab_info，清除临时活动主Tab');
        }
    }
    if (Array.isArray(body.h5_pop_ups) && body.h5_pop_ups.length > 0) {
        body.h5_pop_ups = [];
        console.log('清除h5_pop_ups活动弹窗');
    }
    if (body.push_strategy_new && typeof body.push_strategy_new === 'object' && Object.keys(body.push_strategy_new).length > 0) {
        body.push_strategy_new = {};
        console.log('清除push_strategy_new催开通知弹窗');
    }
    if (body.push_strategy && typeof body.push_strategy === 'object' && Object.keys(body.push_strategy).length > 0) {
        body.push_strategy = {};
    }

    if (body.lcs_strategy && typeof body.lcs_strategy === 'object') {
        // 控制长连接开关 开启时帖子会走socket
        if (body.lcs_strategy.conn_conf === '0') {
            // 关闭
            body.lcs_strategy.conn_conf = '1';
            console.log('修改conn_conf');
        } else {
            console.log('无需修改conn_conf');
        }
    } else {
        console.log(`贴吧-sync 无lcs_strategy字段`);
    }
    if (body.adload_config && typeof body.adload_config === 'object') {
        setIfDiff(body.adload_config, 'ad_feed_ad_home_blocked', '1');
        setIfDiff(body.adload_config, 'ad_feed_ad_frs_blocked', '1');
        setIfDiff(body.adload_config, 'ad_feed_ad_pb_blocked', '1');
    }
    if (body.ad_adsense && typeof body.ad_adsense === 'object') {
        delete body.ad_adsense.afd_sync_config;
        delete body.ad_adsense.ssp_ad_conf;
        delete body.ad_adsense.splash;
        delete body.ad_adsense.iadex_sniff_list_url;
        setIfDiff(body.ad_adsense, 'ad_collect_switch', '0');
    }
    if (body.home_screen_ad != null) body.home_screen_ad = null;
    if (body.screen_fill_data_result && typeof body.screen_fill_data_result === 'object') {
        setIfDiff(body.screen_fill_data_result, 'screen_fill_advertisement_first_switch', '0');
        setIfDiff(body.screen_fill_data_result, 'screen_fill_advertisement_second_switch', '0');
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
        delete body.wl_config.ad_slide_guide;
        delete body.wl_config.download_edge_float;
        delete body.wl_config.default_funad_cache_strategy;
        delete body.wl_config.pb_banner_funad_cache_strategy;
        delete body.wl_config.pb_banner_asyncafd_cache_strategy;
        delete body.wl_config.pb_banner_asynccsj_cache_strategy;
        delete body.wl_config.pb_comment_funad_cache_strategy;
    }
} else if (url.includes("c/f/frs/page")) {
    console.log('贴吧-FrsPage');
    if (body.live_fuse_forum?.length) {
        body.live_fuse_forum = [];
        console.log(`去除吧头直播`);
    } else {
        console.log(`无需处理吧头直播`);
    }

    if (body.activityhead?.is_ad) {
        body.activityhead = {};
        console.log('去除吧内header图片广告');
    } else {
        console.log('无需处理activityhead');
    }
    body.thread_list = removeLive(body.thread_list);
    removeGoodsInfo(body.forum?.banner_list?.app);
} else if (url.includes("c/f/frs/threadlist")) {
    console.log('贴吧-threadlist');
    removeGoodsInfo(body.banner_list?.app);
} else if (url.includes("c/f/pb/page")) {
    console.log('贴吧-PbPage');
    if (body.recom_ala_info?.live_id) {
        console.log('帖子详情页推荐的直播广告去除');
        body.recom_ala_info = null;
    } else {
        console.log('帖子详情页无直播广告');
    }

    if (body.post_list?.length) {
        for (const post of body.post_list) {
            if (post?.outer_item) {
                console.log('outer_item去除');
                post.outer_item = null;
            }
        }
    } else {
        console.log('无需处理postList中的outer_item');
    }
    removeGoodsInfo(body.banner_list?.app);
    const bannerGoodsInfoLength = body.banner_list?.pb_banner_ad?.goods_info?.length;
    if (bannerGoodsInfoLength) {
        console.log(`去除pb_banner_ad的goods_info:${bannerGoodsInfoLength}`)
        body.banner_list.pb_banner_ad.goods_info = []
    }
} else if (url.includes("c/f/excellent/personalized")) {
    console.log('贴吧-personalized');
    removeGoodsInfo(body.banner_list?.app);
    body.thread_list = removeBlockedForums(removeLive(body.thread_list));
    if (body.live_answer) {
        console.log('去除推荐页上方的banner广告');
        body.live_answer = null;
    } else {
        console.log('推荐页无banner广告');
    }
} else if (url.includes("c/f/frs/generalTabList")) {
    console.log('贴吧-generalTabList');
    removeGoodsInfo(body.app_list);
} else {
    console.log(`[tieba-json] 路径/请求方法未匹配: ${method}, ${url}`);
}

if (!modified) {
    $done({});
} else {
    $done({ body: JSON.stringify(rawBody) });
}
}
} catch (e) {
    console.log(`[tieba-json] skipped: ${e.message || e} (${url})`);
    $done({});
}


function getUrlParamValue(url, queryName) {
    const qIndex = url.indexOf("?");
    if (qIndex < 0) return undefined;
    for (const pair of url.substring(qIndex + 1).split("&")) {
        const eqIndex = pair.indexOf("=");
        const key = eqIndex < 0 ? pair : pair.substring(0, eqIndex);
        if (key === queryName) return eqIndex < 0 ? "" : pair.substring(eqIndex + 1);
    }
    return undefined;
}

function removeGoodsInfo(app) {
    if (app?.length) {
        let goodsInfoSize = 0;
        app.forEach(item => {
            if (item?.goods_info?.length) {
                goodsInfoSize++;
                item.goods_info = [];
            }
        })
        if (goodsInfoSize) {
            console.log(`去除goods_info:${goodsInfoSize}`);
        } else {
            console.log(`app内无goods_info`)
        }

    } else {
        console.log(`app为空,无需处理`);
    }
}

function removeLive(threadList) {
    let newThreadList = threadList;
    const beforeLength = threadList?.length;
    if (beforeLength) {
        newThreadList = threadList.filter(item => {
            if (item?.ala_info) {
                console.log('去除推荐的直播帖子');
                return false;
            }
            return true;
        });
        if (beforeLength === newThreadList.length) {
            console.log("无推荐的直播帖子");
            return threadList;
        }
    } else {
        console.log('无需处理threadList');
    }
    return newThreadList;
}

function removeBlockedForums(threadList) {
    const BLOCKED_FORUM_KEYWORDS = [
        '大学', '学院',
        '米哈游', 'mihoyo', 'hoyoverse', '米游社',
        '原神', 'genshin', '提瓦特',
        '崩坏', 'honkai', '崩铁', '星铁', '星穹铁道', '崩三',
        '绝区零', 'zenless',
        '未定事件簿', '星布谷地', 'varsapura'
    ];
    if (!threadList?.length) return threadList;
    let blockedCount = 0;
    const newThreadList = threadList.filter(item => {
        const fname = item?.fname || item?.forum_name;
        if (fname && BLOCKED_FORUM_KEYWORDS.some(kw => String(fname).toLowerCase().includes(kw))) {
            blockedCount++;
            return false;
        }
        return true;
    });
    if (blockedCount) console.log(`去除推荐流屏蔽吧帖子:${blockedCount}`);
    return blockedCount ? newThreadList : threadList;
}
