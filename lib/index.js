import { homedir } from "node:os";
import { join } from "node:path";

// 国内版 AMD Radeon Cloud（Token Factory）：有免费的 GET /v1/usage 查询端点。
const CN_USAGE_URL = "https://developer.amd.com.cn/radeon/api/v1/usage";

// 国际版 AMD Token Lab：没有 /v1/usage 这类查询端点，余额只在每次推理响应的
// x-ratelimit-*-user-budget-usd 头里返回。因此这里发一个 max_tokens=1 的
// 最小探针请求，从响应头读额度；实测单次成本约 0.000001 pt（额度的百万分之一）。
const INTL_CHAT_URL = "https://api.tokenlab.amd.com/v1/chat/completions";
/** 默认值：都能被行配置或 DSH_AMD_QUOTA_* 环境变量覆盖。 */
const DEFAULTS = {
  probeModel: "Gemma-4-31B-IT",
  cnKeyRef: "AMD_API_KEY",
  intlKeyRef: "AMDLAB_API_KEY",
  cnTimeoutMs: 15000,
  intlTimeoutMs: 30000
};

const CREDENTIALS_FILE_NAME = ".credentials.yaml";
const CACHE_FILE_NAME = ".amd-quota-intl-cache.json";

/** DSH 家目录：$DSH_HOME 优先，否则 ~/.dsh（与 @deepseek-ai/dsh-home-paths 同一规则）。 */
function dshHome() {
  const fromEnv = process.env.DSH_HOME;
  if (typeof fromEnv === "string" && fromEnv.trim() !== "") return fromEnv.trim();
  return join(homedir(), ".dsh");
}

function pickString(value, envName, fallback) {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  const fromEnv = process.env[envName];
  if (typeof fromEnv === "string" && fromEnv.trim() !== "") return fromEnv.trim();
  return fallback;
}

function pickNumber(value, envName, fallback) {
  if (typeof value === "number" && isFinite(value) && value > 0) return value;
  const fromEnv = Number(process.env[envName]);
  if (isFinite(fromEnv) && fromEnv > 0) return fromEnv;
  return fallback;
}

/** 行配置 > DSH_AMD_QUOTA_* 环境变量 > DEFAULTS。 */
function resolveOptions(config) {
  const opts = config && typeof config === "object" ? config : {};
  return {
    probeModel: pickString(opts.probeModel, "DSH_AMD_QUOTA_PROBE_MODEL", DEFAULTS.probeModel),
    cnKeyRef: pickString(opts.cnKeyRef, "DSH_AMD_QUOTA_CN_KEY_REF", DEFAULTS.cnKeyRef),
    intlKeyRef: pickString(opts.intlKeyRef, "DSH_AMD_QUOTA_INTL_KEY_REF", DEFAULTS.intlKeyRef),
    cnTimeoutMs: pickNumber(opts.cnTimeoutMs, "DSH_AMD_QUOTA_CN_TIMEOUT_MS", DEFAULTS.cnTimeoutMs),
    intlTimeoutMs: pickNumber(opts.intlTimeoutMs, "DSH_AMD_QUOTA_INTL_TIMEOUT_MS", DEFAULTS.intlTimeoutMs)
  };
}

function writeJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(JSON.stringify(body));
}

// 极简兜底解析：只认 refs: 下的 `KEY: value` 行，避免引入额外依赖。
function parseRefs(text) {
  const refs = {};
  const lines = text.split(/\r?\n/);
  let inRefs = false;
  for (const line of lines) {
    if (/^refs:\s*$/.test(line)) {
      inRefs = true;
      continue;
    }
    if (/^\S/.test(line)) {
      inRefs = false;
      continue;
    }
    if (!inRefs) continue;
    const hit = line.match(/^\s+([A-Za-z0-9_]+):\s*(.*)$/);
    if (!hit) continue;
    const value = hit[2].trim().replace(/^["']|["']$/g, "");
    if (value) refs[hit[1]] = value;
  }
  return refs;
}

async function readRefs() {
  const fs = await import("node:fs");
  try {
    const text = fs.readFileSync(join(dshHome(), CREDENTIALS_FILE_NAME), "utf8");
    return parseRefs(text);
  } catch (error) {
    // 没有凭据文件不算致命：环境变量也可能是 key 的来源，交由 needKey 判定。
    return {};
  }
}

function needKey(refs, name) {
  const fromEnv = process.env[name];
  if (typeof fromEnv === "string" && fromEnv.trim() !== "") return fromEnv.trim();
  const value = refs[name];
  if (!value) throw new Error(name + " not found in credentials");
  return value;
}

async function fetchWithTimeout(url, options, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

// —— 国内版：直接 GET /v1/usage，免费、实时、不消耗额度 ——
async function fetchCnUsage(key, timeoutMs) {
  const response = await fetchWithTimeout(
    CN_USAGE_URL,
    { headers: { Authorization: "Bearer " + key } },
    timeoutMs
  );
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error("upstream HTTP " + response.status + (text ? ": " + text.slice(0, 200) : ""));
  }
  return await response.json();
}

// —— 国际版 Token Lab：发最小探针，从响应头解析额度 ——
function parseIntlUsage(headers, probeModel) {
  const num = (name) => {
    const raw = headers.get(name);
    if (raw === null || raw === "") return null;
    const value = Number(raw);
    return isFinite(value) ? value : null;
  };
  const limit = num("x-ratelimit-limit-user-budget-usd");
  const used = num("x-ratelimit-used-user-budget-usd");
  const remaining = num("x-ratelimit-remaining-user-budget-usd");
  if (limit === null && used === null && remaining === null) return null;
  const resetEpoch = num("x-ratelimit-reset-user-budget-usd");
  return {
    points_limit: limit,
    points_used: used,
    points_remaining: remaining,
    expires_at: resetEpoch && resetEpoch > 0 ? new Date(resetEpoch * 1000).toISOString() : null,
    rpm_limit: num("x-ratelimit-limit-user-rpm"),
    rpm_remaining: num("x-ratelimit-remaining-user-rpm"),
    probe_model: probeModel,
    fetched_at: new Date().toISOString()
  };
}

async function probeIntlUsage(key, probeModel, timeoutMs) {
  const response = await fetchWithTimeout(
    INTL_CHAT_URL,
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: probeModel,
        messages: [{ role: "user", content: "1" }],
        max_tokens: 1,
        stream: false
      })
    },
    timeoutMs
  );
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error("upstream HTTP " + response.status + (text ? ": " + text.slice(0, 200) : ""));
  }
  // 读掉响应体，避免未消费 body 导致连接无法复用；额度数据只在响应头上。
  await response.text().catch(() => "");
  const usage = parseIntlUsage(response.headers, probeModel);
  if (!usage) throw new Error("response has no x-ratelimit budget headers");
  return usage;
}

async function readCache() {
  const fs = await import("node:fs");
  try {
    const parsed = JSON.parse(fs.readFileSync(join(dshHome(), CACHE_FILE_NAME), "utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.fetched_at !== "string") return null;
    return parsed;
  } catch (error) {
    return null;
  }
}

async function writeCache(value) {
  const fs = await import("node:fs");
  try {
    fs.writeFileSync(join(dshHome(), CACHE_FILE_NAME), JSON.stringify(value, null, 2), "utf8");
  } catch (error) {
    // 缓存写失败不影响本次返回，下次刷新会重试。
  }
}

export const name = "dsh-amd-quota";
export const inject = ["webServer"];

export function apply(ctx, config) {
  const options = resolveOptions(config);
  ctx.inject(["webServer"], (routeCtx) => {
    const webserver = routeCtx.get("webServer");
    if (!webserver || typeof webserver.register !== "function") return;

    routeCtx.effect(() => {
      const dispose = webserver.register({
        kind: "prefix",
        path: "/amd-quota",
        handler: async (req, res) => {
          const pathname = new URL(req.url || "/", "http://x").pathname;

          // 国内版：免费实时查询；国际版：先回缓存，不自动花钱。
          if (req.method === "GET" && pathname === "/amd-quota/usage") {
            const intl = await readCache();
            let refs;
            try {
              refs = await readRefs();
            } catch (error) {
              writeJson(res, 200, {
                ok: false,
                error: { code: "credentials", message: String((error && error.message) || error) }
              });
              return;
            }
            let cn;
            try {
              const key = needKey(refs, options.cnKeyRef);
              cn = { ok: true, usage: await fetchCnUsage(key, options.cnTimeoutMs) };
            } catch (error) {
              cn = { ok: false, message: String((error && error.message) || error) };
            }
            writeJson(res, 200, { ok: true, cn: cn, intl: intl });
            return;
          }

          // 国际版：只在用户点了「刷新」时调用，花一次探针。
          if (req.method === "POST" && pathname === "/amd-quota/usage/intl") {
            let refs;
            try {
              refs = await readRefs();
            } catch (error) {
              writeJson(res, 502, {
                ok: false,
                error: { code: "credentials", message: String((error && error.message) || error) }
              });
              return;
            }
            try {
              const key = needKey(refs, options.intlKeyRef);
              const usage = await probeIntlUsage(key, options.probeModel, options.intlTimeoutMs);
              await writeCache(usage);
              writeJson(res, 200, { ok: true, intl: usage });
            } catch (error) {
              writeJson(res, 502, {
                ok: false,
                error: { code: "upstream", message: String((error && error.message) || error) }
              });
            }
            return;
          }

          writeJson(res, 404, {
            ok: false,
            error: { code: "not-found", message: "GET /amd-quota/usage, POST /amd-quota/usage/intl" }
          });
        }
      });
      return typeof dispose === "function" ? dispose : undefined;
    }, "dsh-amd-quota: usage route");
  });
}
