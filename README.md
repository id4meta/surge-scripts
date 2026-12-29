# surge-scripts

Surge iOS / iPadOS 去广告、首页刷新冻结与功能增强脚本与模块仓库（共 **35 个模块**、**6 个脚本**）。

## 目录结构

- `modules/`：35 个独立 `.sgmodule` 订阅模块（4 个功能增强 + 31 个 App 去广告），完整订阅清单见 [modules/README.md](modules/README.md)。
- `scripts/`：6 个供模块与 Surge Panel 调用的自托管 JavaScript 脚本。

## 脚本清单（`scripts/`，共 6 个）

| 脚本文件 | 用途 | 关联模块 / 调用方式 |
| :--- | :--- | :--- |
| `scripts/app-adblock-custom.js` | 多 App 统一去广告、界面精简、微信/QQ 外链解锁、知乎云控 304 ETag 改写，以及小红书首页推荐去广告并同步写入冻结缓存（`xhs_homefeed_recommend_v1` / `xhs_homefeed_count_v1`） | `12306` / `Amap` / `Coolapk` / `Didi` / `JD` / `Meituan_Dianping` / `Pinduoduo` / `QQ_Link_Unlock` / `Quark` / `Reddit` / `SMZDM` / `Taobao_Fliggy` / `WeChat_Link_Unlock` / `Xiaohongshu` / `Zhihu` |
| `scripts/zhihu-homefeed-freeze.js` | 知乎首页推荐冷/热启动自动刷新冻结（锁死顶部 18 条、合并 `styles` 与 `paging`）、首页广告过滤与「不感兴趣」同步剔除缓存 | `modules/Zhihu_AdBlock.sgmodule`（已与知乎去广告统一合并） |
| `scripts/xhs-homefeed-freeze.js` | 小红书首页冷启动（`refresh_type=2`）零延迟本地回放缓存，以及「不喜欢」/「不喜欢作者」同步剔除缓存并维护 `xhs_homefeed_count_v1` | `modules/Xiaohongshu_Homefeed_Freeze.sgmodule`（需配合 `Xiaohongshu_AdBlock.sgmodule` 使用） |
| `scripts/tieba-json-custom.js` | 百度贴吧 JSON 接口去广告、云控配置净化、侧边栏/我的页精简与自定义屏蔽吧过滤 | `modules/Tieba_AdBlock.sgmodule` |
| `scripts/tieba-proto-custom.js` | 百度贴吧 Protobuf 二进制接口去广告、去直播/视频/游戏推广卡与自定义屏蔽吧过滤 | `modules/Tieba_AdBlock.sgmodule` |
| `scripts/usage-panel.js` | Surge Panel 面板脚本，支持 `mode=cloud`（云服务用量）与 `mode=sub`（订阅流量），所有密钥与订阅链接仅通过 `$argument` 传入 | Surge `[Panel]` / `[Script]` 配置 |

## 关键模块架构与配合说明

### 1. 知乎统一模块（`modules/Zhihu_AdBlock.sgmodule`）

- `Zhihu_AdBlock.sgmodule` 已将「知乎去广告」与「知乎冷/热启动自动刷新冻结」合并为**单一模块**，同时包含 `/topstory/recommend` 的 `http-request` 瞬间回放、`http-response` 缓存与去广告、以及 `/zrec-feedback/` 不感兴趣同步删缓存。
- 请勿同时启用独立的本地知乎冻结模块（如旧版 `知乎禁止冷热启动自动刷新`），因为 Surge 对同一 URL 仅执行一个 `http-response` 脚本，重复启用会导致触发冲突。

### 2. 小红书冻结与去广告配合（`Xiaohongshu_Homefeed_Freeze.sgmodule` + `Xiaohongshu_AdBlock.sgmodule`）

- `Xiaohongshu_Homefeed_Freeze.sgmodule` 需与 `Xiaohongshu_AdBlock.sgmodule` **配套启用**。
- **为什么 `Xiaohongshu_Homefeed_Freeze.sgmodule` 不包含 `http-response` 脚本？**
  Surge 对同一 URL 仅执行一个 `http-response` 脚本。`/api/sns/v\d+/homefeed` 的响应处理已由 `Xiaohongshu_AdBlock.sgmodule` 中的 `app-adblock-custom.js` 独占，负责先过滤推广笔记再校验写入 `xhs_homefeed_recommend_v1`（及伴生计数键 `xhs_homefeed_count_v1`，满 30 条后 `refresh_type=3` O(1) 早退）。因此 `Xiaohongshu_Homefeed_Freeze.sgmodule` 严格仅注册 `http-request` 脚本（冷启动回放与不喜欢同步删缓存）和预加载 `[Map Local]`，确保零冲突。

## 前置自定义策略组要求

部分模块规则引用了主配置中的自定义策略组，订阅前请确认你的 Surge 主配置已定义以下策略组：

- **`广告拦截`**：22 个去广告模块中的 79 条纯日志/遥测域名规则使用该策略组（如主配置中设为 `REJECT-DROP`）；涉及前端静态资源、配置网关或第三方嵌入的活跃域名已在各模块内直接使用 `REJECT-NO-DROP` 避免阻塞页面加载。
- **`节点选择`**：`modules/Google_Bing_Redirect.sgmodule` 中的 2 条规则（`www.bing.com`、`bing.com`）使用该策略组，确保重定向后稳定访问 Bing 国际版而不会循环跳回国内版。
