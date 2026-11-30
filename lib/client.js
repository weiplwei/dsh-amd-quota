window.__ModuleLoader__.load({
	id: "dsh-amd-quota",
	factory: (require) => {
		var React = require("react");
		var reactDom = require("react-dom");

		var NS = "amd-quota";
		var dictionaries = {
			zh: {
				"button.title": "AMD 余额查询",
				"button.busy": "正在查询…",
				"panel.title": "AMD 额度",
				"panel.error": "查询失败",
				"panel.close": "关闭",
				"panel.retry": "重试",
				"quota.used": "今日已用",
				"quota.requests": "今日请求",
				"quota.tokens": "今日 tokens",
				"quota.reset": "重置于 {time}",
				"quota.rpm": "限速 {rpm} 次/分钟",
				"panel.cn": "国内版 · 今日",
				"panel.intl": "国际版 · 余额",
				"quota.leftShare": "{pct}% 可用",
				"intl.empty": "尚未查询过。点右侧刷新，发一次最小探针请求即可读取。",
				"intl.used": "已用",
				"intl.expires": "额度到期",
				"intl.expiresAt": "{date}，剩 {days} 天",
				"intl.leftShare": "{pct}% 可用",
				"intl.rpm": "本分钟剩余 {remaining} / {limit} 次",
				"intl.updated": "更新于 {ago}",
				"intl.never": "从未更新",
				"intl.refresh": "刷新",
				"intl.refreshBusy": "刷新中…",
				"intl.refreshing": "正在刷新…",
				"intl.refreshTitle": "发一次 max_tokens=1 的探测请求读取余额，约消耗 0.000001 pt（约刷 100 万次用掉 1 pt）",
				"intl.refreshError": "刷新失败：{message}",
				"intl.probeNote": "打开面板不消耗额度；只有点「刷新」才会发一次 max_tokens=1 的探测请求，≈0.000001 pt。",
				"ago.justNow": "刚刚",
				"ago.minutes": "{n} 分钟前",
				"ago.hours": "{n} 小时前",
				"ago.days": "{n} 天前"
			},
			en: {
				"button.title": "AMD quota",
				"button.busy": "Checking…",
				"panel.title": "AMD quota",
				"panel.error": "Query failed",
				"panel.close": "Close",
				"panel.retry": "Retry",
				"quota.used": "Used today",
				"quota.requests": "Requests today",
				"quota.tokens": "Tokens today",
				"quota.reset": "Resets {time}",
				"quota.rpm": "rate limit {rpm}/min",
				"panel.cn": "China · today",
				"panel.intl": "International · balance",
				"quota.leftShare": "{pct}% left",
				"intl.empty": "Not queried yet. Press refresh on the right to send one minimal probe.",
				"intl.used": "Used",
				"intl.expires": "Expires",
				"intl.expiresAt": "{date}, {days} days left",
				"intl.leftShare": "{pct}% left",
				"intl.rpm": "{remaining} / {limit} left this minute",
				"intl.updated": "Updated {ago}",
				"intl.never": "never",
				"intl.refresh": "Refresh",
				"intl.refreshBusy": "Refreshing…",
				"intl.refreshing": "Refreshing…",
				"intl.refreshTitle": "Sends one max_tokens=1 probe to read the budget; costs about 0.000001 pt (a million refreshes ≈ 1 pt)",
				"intl.refreshError": "Refresh failed: {message}",
				"intl.probeNote": "Opening the panel costs nothing. Only Refresh sends one max_tokens=1 probe, ≈0.000001 pt.",
				"ago.justNow": "just now",
				"ago.minutes": "{n} min ago",
				"ago.hours": "{n} h ago",
				"ago.days": "{n} d ago"
			}
		};
		// 语言切换时 locale 服务会给出新的 t 引用；组件把它从 props 往下传，
		// 这里的 fallbackT 只兜底：没有 props.t 时按当前语言查内置字典。
		var currentLocale = "zh";
		function fallbackT(key, params) {
			var dict = dictionaries[currentLocale] || dictionaries.zh;
			var text = dict[key];
			if (text === void 0) text = dictionaries.zh[key];
			if (text === void 0) text = key;
			if (params) {
				for (var name in params) text = text.replace("{" + name + "}", String(params[name]));
			}
			return text;
		}

		var STYLE_ID = "dsh-amd-quota-styles";
		var CSS = [
			".dsh-aq-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: flex-end; justify-content: center; background: var(--dsw-alias-bg-mask-3, rgba(0,0,0,0.32)); padding: 24px 16px; }",
			".dsh-aq-panel { --aq-bg: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base, Canvas)); --aq-fg: var(--dsw-alias-label-primary, CanvasText); --aq-dim: var(--dsw-alias-label-tertiary, GrayText); --aq-border: var(--dsw-alias-border-l2, rgba(127,127,127,0.35)); --aq-sep: var(--dsw-alias-border-l1, rgba(127,127,127,0.25)); --aq-hover: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,0.18)); --aq-good: var(--dsw-alias-state-success-primary, #2e7d43); --aq-warn: var(--dsw-alias-state-warn-primary, #8a5a00); --aq-bad: var(--dsw-alias-state-error-primary, #c0392b); display: flex; flex-direction: column; width: min(420px, 100%); border-radius: 12px; border: 1px solid var(--aq-border); background: var(--aq-bg); color: var(--aq-fg); box-shadow: 0 12px 40px rgba(0,0,0,0.45); overflow: hidden; outline: none; }",
			// 配色全部走主题 token，深浅色由 DSH 自己切换；这里不再用 prefers-color-scheme 硬覆盖，
			// 否则 OS 主题与 DSH 主题不一致时面板会跟背景打架。
			".dsh-aq-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--aq-sep); font-size: 13px; font-weight: 600; }",
			".dsh-aq-close { border: none; background: transparent; color: inherit; opacity: 0.6; font-size: 15px; cursor: pointer; padding: 2px 6px; border-radius: 4px; margin-left: auto; }",
			".dsh-aq-close:hover { opacity: 1; background: var(--aq-hover); }",
			".dsh-aq-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; font-size: 13px; }",
			".dsh-aq-hero { display: flex; align-items: baseline; gap: 6px; font-size: 21px; font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1.15; }",
			".dsh-aq-hero .dsh-aq-share { margin-left: auto; font-size: 11px; font-weight: 400; opacity: 0.7; }",
			".dsh-aq-row { display: flex; align-items: baseline; gap: 8px; font-variant-numeric: tabular-nums; }",
			".dsh-aq-row .dsh-aq-label { color: var(--aq-dim); min-width: 68px; font-size: 12px; }",
			".dsh-aq-row .dsh-aq-value { font-variant-numeric: tabular-nums; }",
			".dsh-aq-bar { height: 8px; border-radius: 4px; background: var(--aq-hover); overflow: hidden; }",
			".dsh-aq-bar > div { height: 100%; background: var(--aq-good); transition: width 0.4s; }",
			".dsh-aq-bar.warn > div { background: var(--aq-warn); }",
			".dsh-aq-bar.bad > div { background: var(--aq-bad); }",
			".dsh-aq-btn { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border: none; border-radius: 6px; background: transparent; color: inherit; opacity: 0.75; font-size: 12px; line-height: 1; cursor: pointer; white-space: nowrap; }",
			".dsh-aq-btn:hover:not(:disabled) { opacity: 1; background: var(--aq-hover, rgba(127,127,127,0.18)); }",
			".dsh-aq-btn:disabled { opacity: 0.45; cursor: default; }",
			".dsh-aq-btn .dsh-aq-icon { font-size: 14px; }",
			".dsh-aq-sectionhead { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-top: 1px solid var(--aq-sep); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--aq-dim); }",
			".dsh-aq-sectionhead:first-of-type { border-top: none; }",
			".dsh-aq-push { margin-left: auto; text-transform: none; letter-spacing: 0; }",
			".dsh-aq-meta { font-size: 11px; color: var(--aq-dim); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }",
			".dsh-aq-error { color: var(--dsw-alias-state-error-primary, #c0392b); white-space: pre-wrap; }",
			".dsh-aq-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--aq-sep, rgba(127,127,127,0.25)); border-top-color: var(--dsw-alias-brand-primary, currentColor); animation: dsh-aq-spin 0.9s linear infinite; }",
			"@keyframes dsh-aq-spin { to { transform: rotate(360deg); } }"
		].join("\n");
		function ensureStyles() {
			var el = document.getElementById(STYLE_ID);
			if (el === null) {
				el = document.createElement("style");
				el.id = STYLE_ID;
				el.textContent = CSS;
				document.head.appendChild(el);
			}
			// 卸载时把样式摘掉：插件是客人，不该在宿主页面里留无主的 <style>。
			return function () {
				if (el.parentNode !== null) el.parentNode.removeChild(el);
			};
		}

		var money = function (v) {
			if (typeof v !== "number" || !isFinite(v)) return "-";
			if (v > 0 && v < 0.1) return "$" + v.toFixed(3);
			return "$" + v.toFixed(2);
		};
		var num = function (v) {
			if (typeof v !== "number" || !isFinite(v)) return "-";
			return v.toLocaleString();
		};
		var pts = function (v) {
			if (typeof v !== "number" || !isFinite(v)) return "-";
			if (v > 0 && v < 0.1) return v.toFixed(3) + " pt";
			return v.toFixed(2) + " pt";
		};
		// 使用率三档：<60% 正常 / 60–85% 注意 / >85% 告急。数字与进度条同色，
		// 否则「剩余 $0.09」会是绿的、而条已经是琥珀的，同一个事实两种说法。
		function tone(usedPct) {
			if (usedPct > 85) return "bad";
			if (usedPct >= 60) return "warn";
			return "good";
		}
		function toneColor(name) {
			if (name === "bad") return "var(--aq-bad)";
			if (name === "warn") return "var(--aq-warn)";
			return "var(--aq-good)";
		}
		function pctOf(used, limit) {
			if (typeof used !== "number" || typeof limit !== "number" || !isFinite(used) || !isFinite(limit) || limit <= 0) return 0;
			return Math.min(100, Math.max(0, (used / limit) * 100));
		}
		function agoText(iso, tf) {
			var t = tf || fallbackT;
			if (!iso) return t("intl.never");
			var then = new Date(iso).getTime();
			if (!isFinite(then)) return t("intl.never");
			var seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
			if (seconds < 60) return t("ago.justNow");
			if (seconds < 3600) return t("ago.minutes", { n: Math.floor(seconds / 60) });
			if (seconds < 86400) return t("ago.hours", { n: Math.floor(seconds / 3600) });
			return t("ago.days", { n: Math.floor(seconds / 86400) });
		}
		function daysLeft(iso) {
			if (!iso) return null;
			var then = new Date(iso).getTime();
			if (!isFinite(then)) return null;
			return Math.ceil((then - Date.now()) / 86400000);
		}
		// 后端给 ISO 时间 + 时区名，直接 toLocaleString 会得到「11/30/2026, 9:00:00 AM」。
		// 这里按指定时区渲染成「今天 09:00」或「11/30 09:00」，并标注时区。
		function resetText(iso, tz) {
			if (!iso) return "-";
			var at = new Date(iso).getTime();
			if (!isFinite(at)) return "-";
			var zone = tz || "Asia/Shanghai";
			var label = zone === "Asia/Shanghai" ? "\u5317\u4eac\u65f6\u95f4" : zone;
			try {
				var dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
				var sameDay = dayFmt.format(new Date(at)) === dayFmt.format(new Date());
				var timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false });
				var clock = timeFmt.format(new Date(at));
				if (sameDay) return "\u4eca\u5929 " + clock + "\uff08" + label + "\uff09";
				var dateFmt = new Intl.DateTimeFormat("zh-CN", { timeZone: zone, month: "2-digit", day: "2-digit" });
				return dateFmt.format(new Date(at)) + " " + clock + "\uff08" + label + "\uff09";
			} catch (error) {
				return new Date(at).toLocaleString() + "\uff08" + label + "\uff09";
			}
		}

		// 到期日与重置时间用同一套短格式（12/29），不要一个用 toLocaleDateString 的
		// 「2026/12/29」、另一个用「12/01 00:00」，同一列里两种日期风格最刺眼。
		function shortDate(iso) {
			if (!iso) return "-";
			var at = new Date(iso).getTime();
			if (!isFinite(at)) return "-";
			try {
				return new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", year: "numeric" }).format(new Date(at));
			} catch (error) {
				return new Date(at).toLocaleDateString();
			}
		}

		// 兼容旧版 Host：旧版 GET 只回 {ok, usage}，没有 cn/intl 分包。
		// 这样在 Host 尚未重启的窗口期里刷新页面，面板不会变成空白。
		function normalizeUsage(body) {
			if (body && (body.cn !== undefined || body.intl !== undefined)) return body;
			var usage = body && body.usage;
			return {
				ok: true,
				cn: usage ? { ok: true, usage: usage } : { ok: false, message: "\u56fd\u5185\u7248\u672a\u8fd4\u56de\u6570\u636e" },
				intl: null
			};
		}

		// 国内版 GET 免费实时；国际版缓存随 GET 一起返回，POST 才真正花一次探针。
		async function fetchUsage() {
			var response = await fetch("/amd-quota/usage", { headers: { accept: "application/json" } });
			var body = await response.json().catch(function () { return null; });
			if (!body) throw new Error("HTTP " + response.status);
			if (!body.ok) {
				throw new Error((body.error && body.error.message) || ("HTTP " + response.status));
			}
			return normalizeUsage(body);
		}

		async function refreshIntl() {
			var response = await fetch("/amd-quota/usage/intl", {
				method: "POST",
				headers: { accept: "application/json" }
			});
			var body = await response.json().catch(function () { return null; });
			if (!body || !body.ok || !body.intl) {
				if (response.status === 404) {
					throw new Error("\u63a5\u53e3\u5c1a\u672a\u751f\u6548\uff08\u9700\u91cd\u542f DSH\uff09");
				}
				throw new Error((body && body.error && body.error.message) || ("HTTP " + response.status));
			}
			return body.intl;
		}

		function CnSection(props) {
			var t = props.t || fallbackT;
			var state = props.state;
			var onRetry = props.onRetry;
			if (state.phase === "loading") {
				return React.createElement("div", { className: "dsh-aq-body" },
					React.createElement("div", { className: "dsh-aq-row" },
						React.createElement("span", { className: "dsh-aq-spin" }),
						React.createElement("span", null, t("button.busy"))));
			}
			if (state.phase === "error") {
				return React.createElement("div", { className: "dsh-aq-body" },
					React.createElement("div", { className: "dsh-aq-error" }, t("panel.error") + "\uff1a" + state.message),
					React.createElement("button", { type: "button", className: "dsh-aq-btn", onClick: onRetry, style: { alignSelf: "flex-start" } }, t("panel.retry")));
			}
			var cn = state.data && state.data.cn;
			if (cn && cn.ok === false) {
				return React.createElement("div", { className: "dsh-aq-body" },
					React.createElement("div", { className: "dsh-aq-error" }, t("panel.error") + "\uff1a" + (cn.message || "-")),
					React.createElement("button", { type: "button", className: "dsh-aq-btn", onClick: onRetry, style: { alignSelf: "flex-start" } }, t("panel.retry")));
			}
			if (!cn || !cn.usage) return null;

			var u = cn.usage;
			var limit = u.daily_cost_limit_usd;
			var used = typeof u.daily_cost_used_usd === "number" ? u.daily_cost_used_usd : (u.today && u.today.cost);
			var remaining = typeof u.daily_cost_remaining_usd === "number" ? u.daily_cost_remaining_usd : Math.max(0, limit - used);
			var usedPct = pctOf(used, limit);
			var leftPct = Math.max(0, 100 - usedPct);
			var grade = tone(usedPct);
			return React.createElement("div", { className: "dsh-aq-body" },
				React.createElement("div", { className: "dsh-aq-hero", style: { color: toneColor(grade) } },
					React.createElement("span", null, money(remaining)),
					React.createElement("span", { className: "dsh-aq-share" }, t("quota.leftShare", { pct: Math.round(leftPct) }))),
				React.createElement("div", { className: "dsh-aq-bar" + (grade === "good" ? "" : " " + grade) },
					React.createElement("div", { style: { width: leftPct + "%" } })),
				React.createElement("div", { className: "dsh-aq-row" },
					React.createElement("span", { className: "dsh-aq-label" }, t("quota.used")),
					React.createElement("span", { className: "dsh-aq-value" }, money(used) + " / " + money(limit))),
				React.createElement("div", { className: "dsh-aq-row" },
					React.createElement("span", { className: "dsh-aq-label" }, t("quota.requests")),
					React.createElement("span", { className: "dsh-aq-value" }, num(u.today && u.today.requests) + " \u00b7 " + t("quota.rpm", { rpm: u.rpm_limit }))),
				React.createElement("div", { className: "dsh-aq-row" },
					React.createElement("span", { className: "dsh-aq-label" }, t("quota.tokens")),
					React.createElement("span", { className: "dsh-aq-value" }, num(u.today && u.today.total_tokens))),
				React.createElement("div", { className: "dsh-aq-row", style: { fontSize: "11px", color: "var(--aq-dim)" } },
					React.createElement("span", null, t("quota.reset", { time: resetText(u.daily_reset_at, u.daily_reset_timezone), tz: u.daily_reset_timezone || "" }))));
		}

		function IntlSection(props) {
			var t = props.t || fallbackT;
			var intl = props.intl;
			var busy = props.busy;
			var error = props.error;
			var onRefresh = props.onRefresh;

			var head = React.createElement("div", { className: "dsh-aq-sectionhead" },
				React.createElement("span", null, t("panel.intl")),
				React.createElement("button", { type: "button", className: "dsh-aq-btn dsh-aq-push", "aria-label": t("intl.refresh"), title: t("intl.refreshTitle"), onClick: onRefresh, disabled: busy }, busy ? t("intl.refreshBusy") : t("intl.refresh")));

			var content;
			if (busy && !intl) {
				content = React.createElement("div", { className: "dsh-aq-body" },
					React.createElement("div", { className: "dsh-aq-row" },
						React.createElement("span", { className: "dsh-aq-spin" }),
						React.createElement("span", null, t("intl.refreshing"))));
			} else if (error && !intl) {
				content = React.createElement("div", { className: "dsh-aq-body" },
					React.createElement("div", { className: "dsh-aq-error" }, t("intl.refreshError", { message: error })));
			} else if (!intl) {
				content = React.createElement("div", { className: "dsh-aq-body" },
					React.createElement("div", { className: "dsh-aq-meta" }, t("intl.empty")));
			} else {
				var limit = intl.points_limit;
				var used = intl.points_used;
				var remaining = intl.points_remaining;
				var usedPct = pctOf(used, limit);
				var leftPct = Math.max(0, Math.min(100, 100 - usedPct));
				var grade = tone(usedPct);
				var left = daysLeft(intl.expires_at);
				var expiresText = intl.expires_at
					? t("intl.expiresAt", { date: shortDate(intl.expires_at), days: left === null ? "-" : left })
					: "-";
				// 刷新时保留旧数字，只压暗整块并置灰按钮：把值换成 spinner 等于在最不放心的时刻把数据藏起来。
				content = React.createElement("div", { className: "dsh-aq-body", style: busy ? { opacity: 0.55 } : null },
					React.createElement("div", { className: "dsh-aq-hero", style: { color: toneColor(grade) } },
						React.createElement("span", null, pts(remaining)),
						React.createElement("span", { className: "dsh-aq-share" }, t("intl.leftShare", { pct: Math.round(leftPct) }))),
					React.createElement("div", { className: "dsh-aq-bar" + (grade === "good" ? "" : " " + grade) },
						React.createElement("div", { style: { width: leftPct + "%" } })),
					React.createElement("div", { className: "dsh-aq-row" },
						React.createElement("span", { className: "dsh-aq-label" }, t("intl.used")),
						React.createElement("span", { className: "dsh-aq-value" }, pts(used) + " / " + pts(limit))),
					React.createElement("div", { className: "dsh-aq-row" },
						React.createElement("span", { className: "dsh-aq-label" }, t("intl.expires")),
						React.createElement("span", { className: "dsh-aq-value" }, expiresText)),
					typeof intl.rpm_limit === "number" ? React.createElement("div", { className: "dsh-aq-row" },
						React.createElement("span", { className: "dsh-aq-label" }, "RPM"),
						React.createElement("span", { className: "dsh-aq-value" }, t("intl.rpm", { limit: intl.rpm_limit, remaining: typeof intl.rpm_remaining === "number" ? intl.rpm_remaining : "-" }))) : null,
					React.createElement("div", { className: "dsh-aq-meta" },
						React.createElement("span", null, t("intl.updated", { ago: agoText(intl.fetched_at, t) })),
						React.createElement("span", null, t("intl.probeNote"))),
					error ? React.createElement("div", { className: "dsh-aq-error" },
						React.createElement("span", null, t("intl.refreshError", { message: error })),
						React.createElement("button", { type: "button", className: "dsh-aq-btn", onClick: onRefresh, style: { marginLeft: "6px" } }, t("panel.retry"))) : null);
			}
			return React.createElement("div", null, head, content);
		}

		function QuotaPanel(props) {
			var t = props.t || fallbackT;
			var state = props.state;
			var onClose = props.onClose;
			var onRetry = props.onRetry;
			var onRefreshIntl = props.onRefreshIntl;
			var cnSection = React.createElement(CnSection, { state: state, onRetry: onRetry, t: t });
			var intlSection = React.createElement(IntlSection, {
				t: t,
				intl: state.intl,
				busy: state.intlBusy,
				error: state.intlError,
				onRefresh: onRefreshIntl
			});
			return React.createElement("div", { className: "dsh-aq-overlay", onMouseDown: function (e) { if (e.target === e.currentTarget) onClose(); } },
				React.createElement("section", { className: "dsh-aq-panel", role: "dialog", "aria-modal": "true", "aria-label": t("panel.title") },
					React.createElement("header", { className: "dsh-aq-head" },
						React.createElement("span", null, "\ud83d\udcb0 " + t("panel.title")),
						React.createElement("button", { type: "button", className: "dsh-aq-close", "aria-label": t("panel.close"), onClick: onClose }, "\u2715")),
					React.createElement("div", { className: "dsh-aq-sectionhead" }, React.createElement("span", null, t("panel.cn"))),
					cnSection,
					intlSection));
		}

		function QuotaButton(props) {
			var t = props.t || fallbackT;
			var _state = React.useState({ phase: "closed", intl: null, intlBusy: false, intlError: null });
			var state = _state[0], setState = _state[1];
			var busy = state.phase === "loading";
			var btnRef = React.useRef(null);
			// 关闭时把焦点还给按钮：Esc 关掉之后焦点不能掉进 body，否则键盘用户要重走一遍。
			function close() {
				setState({ phase: "closed", intl: null, intlBusy: false, intlError: null });
				if (btnRef.current && typeof btnRef.current.focus === "function") btnRef.current.focus();
			}
			// Esc 关闭：面板是覆盖全屏的 overlay，不给键盘出口等于逼用户去找那个 ✕。
			React.useEffect(function () {
				if (state.phase === "closed") return undefined;
				function onKey(event) {
					if (event.key === "Escape") close();
				}
				document.addEventListener("keydown", onKey);
				return function () { document.removeEventListener("keydown", onKey); };
			}, [state.phase]);
			// 「更新于 N 分钟前」在渲染时算一次就冻住了。面板开着时每 30 秒重渲染一遍，
			// 让它自己走字，否则用户盯着一个永远停在 13 分钟前的读数。
			var tick = React.useState(0);
			React.useEffect(function () {
				if (state.phase === "closed") return undefined;
				var timer = setInterval(function () { tick[1](function (n) { return n + 1; }); }, 30000);
				return function () { clearInterval(timer); };
			}, [state.phase]);
			var start = React.useCallback(function () {
				setState(function (prev) {
					return Object.assign({}, prev, { phase: "loading", intlError: null });
				});
				fetchUsage().then(
					function (payload) {
						setState(function (prev) {
							return Object.assign({}, prev, {
								phase: "usage",
								data: payload,
								intl: payload.intl || prev.intl,
								intlError: null
							});
						});
					},
					function (error) {
						setState(function (prev) {
							return Object.assign({}, prev, { phase: "error", message: String((error && error.message) || error) });
						});
					});
			}, []);
			var doRefreshIntl = React.useCallback(function () {
				setState(function (prev) { return Object.assign({}, prev, { intlBusy: true, intlError: null }); });
				refreshIntl().then(
					function (intl) {
						setState(function (prev) { return Object.assign({}, prev, { intl: intl, intlBusy: false, intlError: null }); });
					},
					function (error) {
						setState(function (prev) { return Object.assign({}, prev, { intlBusy: false, intlError: String((error && error.message) || error) }); });
					});
			}, []);
			return React.createElement(React.Fragment, null,
				React.createElement("button", { type: "button", className: "dsh-aq-btn", ref: btnRef, title: t("button.title"), "aria-label": t("button.title"), onClick: start, disabled: busy },
					React.createElement("span", { className: "dsh-aq-icon" }, busy ? "\u25cc" : "\ud83d\udcb0")),
				state.phase !== "closed" && reactDom.createPortal(
					React.createElement(QuotaPanel, {
						state: state,
						t: t,
						onClose: close,
						onRetry: start,
						onRefreshIntl: doRefreshIntl
					}),
					document.body));
		}

		var inject = [];
		function apply(ctx) {
			// 样式也是插件拥有的资源：随 effect 装上，卸载时收回。
			ctx.effect(function () {
				return ensureStyles();
			}, "dsh-amd-quota: styles");
			ctx.inject(["locale"], function (localeCtx) {
				ctx.effect(function () {
					try {
						return localeCtx.locale.register(NS, dictionaries);
					} catch (error) {
						console.warn("[amd-quota] dictionary registration failed; built-in text stays in use.", error);
						return function () {};
					}
				}, "dsh-amd-quota: dictionaries");
			});
			ctx.inject(["slots"], function (slotsCtx) {
				var slots = slotsCtx.slots;
				if (!slots) return;
				slots.inject("conversation.input.right", function () {
					try {
						slots.register({ name: "conversation.input.right", id: "amd-quota", order: 70, locale: NS }, QuotaButton);
					} catch (error) {
						console.warn("[amd-quota] composer slot failed; button stays off.", error);
					}
				});
			});
		}

		return { NS: NS, apply: apply, inject: inject };
	}
});
