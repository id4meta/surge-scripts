# Omni_Proxy Surge 6.1 模块清单（共 35 个）

将本仓库的 `modules/` 目录推送至 `id4meta/surge-scripts` 的 `main` 分支后，可在 Surge iOS / iPadOS 的「模块 -> 安装新模块」中直接粘贴下方 Raw 链接订阅。

> **前置策略组说明**：
> - **`广告拦截`**：22 个去广告模块（共 79 条纯日志/遥测域名规则）依赖主配置中的 `广告拦截` 策略组；活跃网关/CDN/嵌入域已在模块内独立使用 `REJECT-NO-DROP`。
> - **`节点选择`**：`Google_Bing_Redirect.sgmodule`（`www.bing.com`、`bing.com` 共 2 条规则）依赖主配置中的 `节点选择` 策略组。
>
> **冻结模块配合说明**：
> - **知乎**：`Zhihu_AdBlock.sgmodule` 已内置首页冷/热启动刷新冻结与去广告，无需额外安装独立知乎冻结模块。
> - **小红书**：`Xiaohongshu_Homefeed_Freeze.sgmodule` 需配合 `Xiaohongshu_AdBlock.sgmodule` 使用。为避免 Surge 同 URL 仅执行一个 `http-response` 脚本导致冲突，冻结模块**不包含 `http-response` 脚本**，首页响应去广告与缓存写入统一由 `Xiaohongshu_AdBlock.sgmodule` 调用 `app-adblock-custom.js` 完成。

## 功能增强模块（4 个）

| 模块名称 | 文件 | 订阅链接 |
| :--- | :--- | :--- |
| 微信外部链接解锁 | `modules/WeChat_Link_Unlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/WeChat_Link_Unlock.sgmodule` |
| QQ 外部链接解锁 | `modules/QQ_Link_Unlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/QQ_Link_Unlock.sgmodule` |
| Google & Bing 国际版重定向 | `modules/Google_Bing_Redirect.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Google_Bing_Redirect.sgmodule` |
| 小红书禁止冷启动自动刷新 | `modules/Xiaohongshu_Homefeed_Freeze.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Xiaohongshu_Homefeed_Freeze.sgmodule` |

## App 独立去广告模块（31 个）

| App / 模块名称 | 文件 | 订阅链接 |
| :--- | :--- | :--- |
| 高德地图去广告 | `modules/Amap_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Amap_AdBlock.sgmodule` |
| 知乎去广告（含首页冷/热启冻结） | `modules/Zhihu_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Zhihu_AdBlock.sgmodule` |
| 百度贴吧去广告 | `modules/Tieba_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Tieba_AdBlock.sgmodule` |
| 拼多多去广告 | `modules/Pinduoduo_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Pinduoduo_AdBlock.sgmodule` |
| 京东去广告 | `modules/JD_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/JD_AdBlock.sgmodule` |
| 淘宝与飞猪去广告 | `modules/Taobao_Fliggy_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Taobao_Fliggy_AdBlock.sgmodule` |
| 美团与大众点评去广告 | `modules/Meituan_Dianping_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Meituan_Dianping_AdBlock.sgmodule` |
| 什么值得买去广告 | `modules/SMZDM_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/SMZDM_AdBlock.sgmodule` |
| 豆瓣去广告 | `modules/Douban_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Douban_AdBlock.sgmodule` |
| 微信公众号去广告 | `modules/WeChat_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/WeChat_AdBlock.sgmodule` |
| 铁路 12306 去广告 | `modules/12306_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/12306_AdBlock.sgmodule` |
| 小红书去广告 | `modules/Xiaohongshu_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Xiaohongshu_AdBlock.sgmodule` |
| 夸克去广告 | `modules/Quark_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Quark_AdBlock.sgmodule` |
| 酷安去广告 | `modules/Coolapk_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Coolapk_AdBlock.sgmodule` |
| 粉笔去广告 | `modules/Fenbi_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Fenbi_AdBlock.sgmodule` |
| 滴滴出行去广告 | `modules/Didi_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Didi_AdBlock.sgmodule` |
| NGA 去活动弹窗 | `modules/NGA_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/NGA_AdBlock.sgmodule` |
| Reddit 去广告 | `modules/Reddit_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Reddit_AdBlock.sgmodule` |
| Bilibili Global AdBlock | `modules/Bilibili_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Bilibili_AdBlock.sgmodule` |
| 抖音去广告与遥测 | `modules/Douyin_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Douyin_AdBlock.sgmodule` |
| 闲鱼去广告 | `modules/Goofish_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Goofish_AdBlock.sgmodule` |
| 苏宁易购去广告 | `modules/Suning_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Suning_AdBlock.sgmodule` |
| 省钱快报去广告 | `modules/Dealmoon_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Dealmoon_AdBlock.sgmodule` |
| 返利网去广告 | `modules/Fanli_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Fanli_AdBlock.sgmodule` |
| 网易严选去弹窗 | `modules/Yanxuan_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Yanxuan_AdBlock.sgmodule` |
| 浩瀚能源埋点拦截 | `modules/Haohan_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Haohan_AdBlock.sgmodule` |
| 两步路户外去广告 | `modules/2Bulu_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/2Bulu_AdBlock.sgmodule` |
| 51信用卡去弹窗 | `modules/51Credit_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/51Credit_AdBlock.sgmodule` |
| 飞客去广告 | `modules/Flyert_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Flyert_AdBlock.sgmodule` |
| X (Twitter) 零 MITM 去广告 | `modules/Twitter_X_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Twitter_X_AdBlock.sgmodule` |
| 爱奇艺去广告 | `modules/iQIYI_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/iQIYI_AdBlock.sgmodule` |

## 配套脚本（`scripts/`，共 6 个）

| 脚本文件 | 功能简介 |
| :--- | :--- |
| `scripts/app-adblock-custom.js` | 多 App 去广告精简、微信/QQ 外链解锁、知乎云控 304 ETag 改写、小红书首页响应去广告与冻结缓存维护 |
| `scripts/zhihu-homefeed-freeze.js` | 知乎首页冷/热启动刷新冻结、首页信息流去广告、`styles`/`paging` 合并与不感兴趣同步删缓存 |
| `scripts/xhs-homefeed-freeze.js` | 小红书首页冷启动缓存回放与不喜欢/不喜欢作者同步删缓存 |
| `scripts/tieba-json-custom.js` | 百度贴吧 JSON 接口去广告、云控净化与屏蔽吧过滤 |
| `scripts/tieba-proto-custom.js` | 百度贴吧 Protobuf 二进制接口去广告与屏蔽吧过滤 |
| `scripts/usage-panel.js` | Surge Panel 云服务用量 / 订阅流量展示面板 |
