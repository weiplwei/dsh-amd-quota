# Changelog

本插件遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 风格，版本遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [1.0.0] - 2026-11-30

首个公开发布。

### 新增

- 💰 按钮：注册在对话输入框右侧（`conversation.input.right` 槽位），点开额度面板。
- 国内版 · 今日（Radeon Cloud / Token Factory）：走免费端点 `GET /v1/usage`，实时显示今日已用、剩余、限额、请求数、token 数与重置时间，**不消耗任何额度**。
- 国际版 · 余额（Token Lab）：读一次成功推理响应的 `x-ratelimit-*` 头解析额度，结果缓存；面板里只有手动点「刷新」才会发一次 `max_tokens=1` 探针（默认模型 `Gemma-4-31B-IT`，实测约 `1e-6 pt`/次）。
- 免费与计费拆成两条路由：`GET /amd-quota/usage`（只读缓存 + 免费查国内版，永不产生国际版费用）、`POST /amd-quota/usage/intl`（只有「刷新」按钮会调）。
- 中英双语，面板跟随 DSH 语言设置。
- 样式只用宿主 `--dsw-alias-*` 主题 token，深浅色跟随 DSH 设置。
- 两个 key 全部留在 Host 侧使用，不经过浏览器、不写日志；除两个 AMD 官方域名外不发出任何其它网络请求。
- 探针模型、超时、凭据引用名均可配置（行配置 > 环境变量 `DSH_AMD_QUOTA_*` > 默认值）。

[1.0.0]: https://github.com/weiplwei/dsh-amd-quota/releases/tag/v1.0.0
