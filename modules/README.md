# Omni_Proxy Surge 6.1 模块清单

将本仓库的 `modules/` 目录推送至 `id4meta/surge-scripts` 的 `main` 分支后，可在 Surge iOS / iPadOS 的「模块 -> 安装新模块」中直接粘贴下方 Raw 链接订阅。

> **安全提醒**：`local_only/WeatherKit.sgmodule` 包含你的自建 Workers 真实 `X-Proxy-Auth` 鉴权头，**请勿推送至公开 GitHub 仓库**，建议直接本地导入（或放入私有仓库）。

## 功能增强模块

| 模块名称 | 文件 | 订阅链接（推送至 `id4meta/surge-scripts` 后可用） |
| :--- | :--- | :--- |
| WeatherKit 自建重写 | `local_only/WeatherKit.sgmodule` | **仅本地导入**（含私密 `X-Proxy-Auth`） |
| 微信外部链接解锁 | `modules/WeChat_Link_Unlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/WeChat_Link_Unlock.sgmodule` |
| QQ 外部链接解锁 | `modules/QQ_Link_Unlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/QQ_Link_Unlock.sgmodule` |
| Google & Bing 国际版重定向 | `modules/Google_Bing_Redirect.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Google_Bing_Redirect.sgmodule` |

## App 独立去广告模块（30 个）

| App / 模块名称 | 文件 | 订阅链接（推送至 `id4meta/surge-scripts` 后可用） |
| :--- | :--- | :--- |
| 高德地图去广告 | `modules/Amap_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Amap_AdBlock.sgmodule` |
| 知乎去广告 | `modules/Zhihu_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Zhihu_AdBlock.sgmodule` |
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
| 哔哩哔哩去广告 | `modules/Bilibili_AdBlock.sgmodule` | `https://raw.githubusercontent.com/id4meta/surge-scripts/main/modules/Bilibili_AdBlock.sgmodule` |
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
