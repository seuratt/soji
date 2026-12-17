/**
 * APP-559 · the ONE place with AI prices. US dollars per million tokens, Anthropic first-party API rates.
 *
 * Source: the claude-api skill (model table, cached 2026-11-03) and its prompt-caching guide:
 * - Claude Opus 5.5: input $4, output $20, cache read $0.20.
 * - Claude Sonnet 5.5: input $2, output $10, cache read $0.10.
 * - Cache writes: 1.25 × the input price for the 5-minute TTL (the only TTL the worker uses), 2 × for the 1-hour TTL.
 *   So Opus 5.5 $5 and Sonnet 5.5 $2.50 per MTok written. Every value can be overridden with AI_PRICE_<MODEL>_<FIELD>
 *   (e.g. AI_PRICE_CLAUDE_OPUS_5_5_CACHE_WRITE=5), so a price change never needs a code change.
 * - Claude Haiku 5.5 (verifier, round 9): input $0.10, output $0.50 (owner's figures). Cache read and write follow the
 *   same ratios as the other 5.5 models (read 0.05 × input = $0.005, write 1.25 × input = $0.125). CACHE PRICES "A
 *   CONFIRMAR" (the Lead confirms them before go-live); override with AI_PRICE_CLAUDE_HAIKU_5_5_CACHE_READ / _CACHE_WRITE
 *   without a code change.
 * Fallback re-runs (`fallbacks: "default"`) bill at the fallback model's own rates; the worker records the model that ran.
 */
export type ModelPrice = { input: number; output: number; cacheRead: number; cacheWrite: number };

export const AI_PRICES: Record<string, ModelPrice> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.005, cacheWrite: 0.125 }, // cache: a confirmar
  // Possible server-side fallback targets: recorded at their own list prices.
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  "claude-opus-4-8": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
};
/** Unknown model: price it as the most expensive one we use, so spend is never under-counted. */
const UNKNOWN: ModelPrice = { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 };

/** Dollars → euros for the cap and the alert (AppSettings are in euros). Override with AI_EUR_PER_USD. */
export const DEFAULT_EUR_PER_USD = 0.92;
export function eurPerUsd(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.AI_EUR_PER_USD);
  return Number.isFinite(n) && n > 0 && n < 5 ? n : DEFAULT_EUR_PER_USD;
}

const FIELDS: (keyof ModelPrice)[] = ["input", "output", "cacheRead", "cacheWrite"];
const envKey = (model: string, field: keyof ModelPrice) => `AI_PRICE_${model.replace(/[^a-z0-9]+/gi, "_").toUpperCase()}_${field.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`;

/**
 * Codex provider (2026-12-07) · runs through the owner's ChatGPT/Codex subscription are recorded as "codex-<model>": they
 * are real calls (counted, with their tokens) but cost 0 € in API money, so they never move the cap or the alert.
 */
export const FREE_MODEL_PREFIX = "codex-";
const FREE: ModelPrice = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

export function priceFor(model: string, env: Record<string, string | undefined> = process.env): ModelPrice {
  const base = AI_PRICES[model] ?? (model.startsWith(FREE_MODEL_PREFIX) ? FREE : UNKNOWN);
  const out = { ...base };
  for (const f of FIELDS) {
    const n = Number(env[envKey(model, f)]);
    if (env[envKey(model, f)] !== undefined && Number.isFinite(n) && n >= 0) out[f] = n;
  }
  return out;
}

/** `webSearches`: server-side web_search requests in the call (Avi agent), billed per search on top of the tokens. */
export type TokenUsage = { model: string; inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; webSearches?: number };

/** Claude API web_search: $10 per 1000 searches (Pedro's figures, 2026-12-17) = 10 000 micro-dollars each. Override with AI_PRICE_WEB_SEARCH (dollars per search). */
export function webSearchMicroUsd(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.AI_PRICE_WEB_SEARCH);
  return env.AI_PRICE_WEB_SEARCH !== undefined && Number.isFinite(n) && n >= 0 ? Math.round(n * 1_000_000) : 10_000;
}

/** Cost of one call in millionths of a dollar (integer, so sums never drift). `inputTokens` are the uncached ones. */
export function costMicroUsd(u: TokenUsage, env: Record<string, string | undefined> = process.env): number {
  const p = priceFor(u.model, env);
  const n = (x: number) => (Number.isFinite(x) && x > 0 ? x : 0);
  // $ per MTok × tokens = micro-dollars exactly.
  const searches = u.model.startsWith(FREE_MODEL_PREFIX) ? 0 : n(u.webSearches ?? 0) * webSearchMicroUsd(env);
  return Math.round(n(u.inputTokens) * p.input + n(u.outputTokens) * p.output + n(u.cacheReadTokens) * p.cacheRead + n(u.cacheWriteTokens) * p.cacheWrite + searches);
}

export const microUsdToEur = (micro: number, env: Record<string, string | undefined> = process.env) => (micro / 1_000_000) * eurPerUsd(env);
