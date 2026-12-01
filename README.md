# dsh-amd-quota

一个 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件：在对话输入框右侧放一个 💰 按钮，一键查看 **AMD API 额度**。

![输入框上的 💰 按钮](docs/composer-row.png)

同时覆盖两套 API：

| 区块 | 服务 | 查询方式 | 是否消耗额度 |
| --- | --- | --- | --- |
| 国内版 · 今日 | Radeon Cloud（Token Factory） | `GET /v1/usage` | 否，免费且实时 |
| 国际版 · 余额 | Token Lab（`api.tokenlab.amd.com`） | 读推理响应的 `x-ratelimit-*` 头，缓存 + 手动刷新 | 是，每次刷新约 `1e-6 pt` |

## 两个版本为什么不一样

国内版 Token Factory 有一个正经的用量端点，直接 GET 就能拿到今日已用、剩余、限额、请求数、token 数、重置时间，**不消耗额度**，所以面板每次打开都是实时数字。

国际版 Token Lab 没有余额端点。`/v1/usage`、`/v1/credits`、`/v1/balance`、`/v1/quota`、`/v1/me`、
`/v1/key` 全部 404，服务端只实现了推理相关的路径。额度唯一出现的地方，是一次**成功推理**的响应头：

```
x-ratelimit-limit-user-budget-usd: 5.000000
x-ratelimit-used-user-budget-usd: 0.122051
x-ratelimit-remaining-user-budget-usd: 4.877949
x-ratelimit-reset-user-budget-usd: 1798586941
x-ratelimit-limit-user-rpm: 20
x-ratelimit-remaining-user-rpm: 15
```

要读数就得真的发一次请求。所以这里把「免费」和「计费」拆成两条路由——**是结构上的保证，不是文案上的承诺**：

- `GET /amd-quota/usage` → 只读缓存 + 免费查国内版，永不产生国际版费用。
- `POST /amd-quota/usage/intl` → 只有面板里那个「刷新」按钮会调，发一次
  `max_tokens=1` 探针（默认模型 `Gemma-4-31B-IT`，最便宜的那个），从响应头解析额度并写回缓存。

实测单次探针约 `1e-6 pt`：5 pt 额度大约能刷 100 万次，成本可忽略，但仍然只在你想知道的时候才花。

点 💰 后的额度面板：

![AMD 额度面板](docs/panel.png)

## 安装

插件是标准的 DSH bundle，包内有 `cordis.patch.yml`，`dsh.bundle.patch` 指向它。

### 图形界面

DSH 的 **Plugins** 页（侧栏 **设置** → **Plugins**）有 **Add plugin**，填包目录的绝对路径或 Git 地址即可。装完重启 DSH，再刷新 Web 页面。

### 命令行

`dsh plugin` 只是把参数转发给 profile 目录里的 pnpm，所以语法是 `pnpm add` 的语法：

```bash
dsh plugin --profile <profile> add <path-or-git-url>
```

例如从本机 checkout 装：

```bash
dsh plugin --profile web add D:/path/to/dsh-amd-quota
```

从 Git 仓库装（pnpm 直连仓库，不经过 npm registry）：

```bash
dsh plugin --profile web add https://github.com/weiplwei/dsh-amd-quota
```

**注意** `desktop` profile 被 Electron 应用独占：`dsh plugin --profile desktop` 会被拒绝（`profile "desktop" is managed exclusively by the Electron application`），那条路只走上面的图形界面。

## 凭据

插件从 DSH 的凭据文件读两个引用名，**默认**：

- `AMD_API_KEY` —— 国内版 Radeon Cloud 的 key
- `AMDLAB_API_KEY` —— 国际版 Token Lab 的 key

文件位置按 `@deepseek-ai/dsh-home-paths` 的规则解析：`$DSH_HOME/.credentials.yaml`，没有 `DSH_HOME` 就是 `~/.dsh/.credentials.yaml`。

格式就是 DSH 平时用的那种：

```yaml
refs:
  AMD_API_KEY: "sk-..."
  AMDLAB_API_KEY: "tl-..."
```

也可以在 DSH 的设置界面里填，插件不关心你走哪条路进来的——两个引用环境变量的名字不变，`process.env` 里能拿到就不读文件。

## 配置

全部可选，不写就用默认值。三种覆盖方式优先级从高到低：行配置 → 环境变量 → 默认值。

| 行配置字段 | 环境变量 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `probeModel` | `DSH_AMD_QUOTA_PROBE_MODEL` | `Gemma-4-31B-IT` | 探针用的模型，越便宜越好 |
| `cnKeyRef` | `DSH_AMD_QUOTA_CN_KEY_REF` | `AMD_API_KEY` | 国内版凭据名 |
| `intlKeyRef` | `DSH_AMD_QUOTA_INTL_KEY_REF` | `AMDLAB_API_KEY` | 国际版凭据名 |
| `cnTimeoutMs` | `DSH_AMD_QUOTA_CN_TIMEOUT_MS` | `15000` | 国内版请求超时（毫秒） |
| `intlTimeoutMs` | `DSH_AMD_QUOTA_INTL_TIMEOUT_MS` | `30000` | 国际版探针超时（毫秒） |

行配置写在你 profile 的 `cordis.patch.yml` 里，插件自己**不读也不改**那个文件：

```yaml
- insert:
    - id: amd-quota
      name: dsh-amd-quota
      config:
        probeModel: Gemma-4-31B-IT
        intlTimeoutMs: 30000
```

想换更便宜的探针模型（比如某个小 flash 模型），改 `probeModel` 就行——探针只要求模型能正常回一个 token。

## 面板显示什么

国内版：

- 今日剩余（大字，按使用率三档变色：< 60% 绿、60–85% 琥珀、> 85% 红）
- 剩余比例条 + 「N% 可用」
- 今日已用 / 限额
- 今日请求数 · 限速
- 今日 tokens
- 重置于（北京时间，当天显示「今天 09:00」）

国际版：

- 剩余 pt（同上三档色）
- 剩余比例条
- 已用 / 总额度
- 额度到期日与剩余天数
- 本分钟剩余 RPM
- 更新于（相对时间，面板开着时每 30 秒自己走字）

交互：点 💰 打开、点遮罩或 ✕ 关闭、按 `Esc` 关闭且焦点回到按钮、刷新中保留旧数字只压暗（不会把读数藏起来换成转圈）、失败给重试。

样式只用宿主的 `--dsw-alias-*` 主题 token，深浅色跟随 DSH 设置，不自己判断系统主题；不 import 任何 `@deepseek-ai/dsh-client-*` 包。

## 数据流向

```
浏览器面板  --GET /amd-quota/usage-------->  DSH Host  --GET /v1/usage----------->  developer.amd.com.cn
           <----{ cn, intl(缓存) }----------            <----JSON------------------

浏览器面板  --POST /amd-quota/usage/intl-->  DSH Host  --POST /v1/chat/completions->  api.tokenlab.amd.com
           <----{ intl }--------------------            <----响应头 + 一个 token---
```

- 两个 key 都只在 Host 侧使用，不经过浏览器、不写进页面、不进日志。
- 国际版的读数缓存在 `$DSH_HOME/.amd-quota-intl-cache.json`，内容是额度数字和时间戳，不含 key。
- 除了上面两个 AMD 官方域名，插件不发任何其它网络请求，不 telemetry。

## 已知限制

- 国际版数字是**上次刷新时**的，不是你此刻的真实余额。想知道当前值就点刷新，会花一次探针。
- 探针走的是 `chat/completions`，所以它同时也算一次 RPM 配额。限速很紧时刷新可能先撞 429。
- 失败请求（401/404/429）的响应里**没有**额度头，所以这些情况插件会报错而不是显示 0——这是有意的，502 表示「不知道」，不是「用完了」。
- 到期时间来自 `x-ratelimit-reset-user-budget-usd`（Unix 秒），按北京时间渲染。key 创建即开始计时，不会因为不用而延后。
- 只有中文和英文两套文案；面板跟随 DSH 的语言设置重渲染。

## 许可

MIT，见 [LICENSE](LICENSE)。

English version below / 英文版在下面

---

# dsh-amd-quota (English)

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin: a 💰 button on the right side of the chat composer — one click to check your **AMD API quota**.

![The 💰 button on the composer](docs/composer-row.png)

Covers two APIs at once:

| Section | Service | How it queries | Costs quota? |
| --- | --- | --- | --- |
| China · today | Radeon Cloud (Token Factory) | `GET /v1/usage` | No — free and live |
| International · balance | Token Lab (`api.tokenlab.amd.com`) | Reads `x-ratelimit-*` headers from an inference response, cached + manual refresh | Yes, ~`1e-6 pt` per refresh |

## Why the two editions differ

The China Token Factory has a proper usage endpoint: one GET returns today's used, remaining, limit, request count, token count and reset time — **no quota consumed**, so the panel always shows live numbers.

The international Token Lab has no balance endpoint at all. `/v1/usage`, `/v1/credits`, `/v1/balance`, `/v1/quota`, `/v1/me`, `/v1/key` are all 404; the server only implements inference paths. The only place your balance appears is in the headers of a **successful inference** (see the sample headers above).

Reading the number requires actually sending a request. So "free" and "billed" are split into two routes — **a structural guarantee, not a wording promise**:

- `GET /amd-quota/usage` → cache read + free China lookup. Never costs international quota.
- `POST /amd-quota/usage/intl` → only called by the panel's Refresh button. Sends one `max_tokens=1` probe (default model `Gemma-4-31B-IT`, the cheapest), parses the headers and writes the cache.

Measured probe cost: about `1e-6 pt`. A 5 pt budget is roughly a million refreshes — negligible, but still spent only when you ask.

The quota panel after clicking 💰:

![AMD quota panel](docs/panel.png)

## Install

Open **Plugins** in DSH (sidebar **Settings** → **Plugins**), click **Add plugin**, paste the repo URL or a local path, restart DSH, refresh the web page. Or from the command line:

```bash
dsh plugin --profile <profile> add https://github.com/weiplwei/dsh-amd-quota
```

Note: the `desktop` profile is owned exclusively by the Electron app; use the GUI for it.

## Credentials

Two credential refs, by default `AMD_API_KEY` (China) and `AMDLAB_API_KEY` (international), resolved from `$DSH_HOME/.credentials.yaml` (or `~/.dsh/.credentials.yaml`):

```yaml
refs:
  AMD_API_KEY: "sk-..."
  AMDLAB_API_KEY: "tl-..."
```

Environment variables with the same names also work. Keys are used only on the Host side — never sent to the browser, never logged.

## Configuration

Everything is optional. Priority: inline config → `DSH_AMD_QUOTA_*` env vars → defaults.

| Inline field | Env var | Default | Meaning |
| --- | --- | --- | --- |
| `probeModel` | `DSH_AMD_QUOTA_PROBE_MODEL` | `Gemma-4-31B-IT` | Probe model, cheaper is better |
| `cnKeyRef` | `DSH_AMD_QUOTA_CN_KEY_REF` | `AMD_API_KEY` | China credential ref |
| `intlKeyRef` | `DSH_AMD_QUOTA_INTL_KEY_REF` | `AMDLAB_API_KEY` | International credential ref |
| `cnTimeoutMs` | `DSH_AMD_QUOTA_CN_TIMEOUT_MS` | `15000` | China request timeout (ms) |
| `intlTimeoutMs` | `DSH_AMD_QUOTA_INTL_TIMEOUT_MS` | `30000` | International probe timeout (ms) |

## What the panel shows

China: remaining today (large, color-coded by usage: < 60% green / 60–85% amber / > 85% red), a remaining-percentage bar, used/limit, requests & RPM, tokens, reset time (Beijing time).

International: remaining pt (same color coding), a bar, used/total, expiry date & days left, RPM left this minute, "updated …" relative time that ticks every 30 s while open.

Interaction: click 💰 to open; click the overlay or ✕ to close; `Esc` closes and returns focus to the button; while refreshing, old numbers stay visible but dimmed (never replaced by a spinner); failures offer retry.

Styling uses only the host's `--dsw-alias-*` theme tokens — dark/light follows DSH settings. No `@deepseek-ai/dsh-client-*` imports.

## Data flow

- Both keys are used only on the Host side; the browser never sees them.
- The international reading is cached at `$DSH_HOME/.amd-quota-intl-cache.json` (numbers and timestamps only, no key).
- Apart from the two official AMD domains, the plugin makes no other network requests. No telemetry.

## Known limitations

- The international number is from the **last refresh**, not this second. Refresh to update (costs one probe).
- The probe goes through `chat/completions`, so it also counts against RPM; tight rate limits may hit 429 first.
- Failed requests (401/404/429) carry **no** quota headers, so the plugin reports an error instead of showing 0 — deliberate: unknown, not empty.
- Expiry comes from `x-ratelimit-reset-user-budget-usd` (Unix seconds), rendered in Beijing time. The clock starts when the key is created and does not pause.

## License

MIT, see [LICENSE](LICENSE).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
