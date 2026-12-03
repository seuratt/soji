/**
 * APP-560 · PRODUCTION cost estimate per preparation (for the monthly cap and the price of Pro), from the eval cases'
 * real prompts — never from API calls (owner rule 02/12: the API is not used for testing; `count_tokens` is an API call
 * too). Input tokens are estimated from characters (≈3.6 characters per token for these mixed EN/PT/ES texts; the real
 * count can be 10–30 % different), output and thinking from assumptions per kind.
 *   npx tsx scripts/ai-eval/estimate.ts
 */
import { costMicroUsd } from "../../src/lib/app/ai/pricing";
import { systemPrompt, userPayload } from "../ai-worker/prompts";
import { buildCases, loadSnapshot, type EvalCase } from "./cases";

export const CHARS_PER_TOKEN = 3.6;
/** Visible answer + adaptive thinking at effort medium (assumption; production usage in the admin "AI spend" card will replace it). */
export const OUTPUT_TOKENS: Record<EvalCase["mode"], number> = { full: 6_000, message: 2_500, letter: 3_500 };
/** Share of attempts that need a second try after a 422 (assumption). */
export const RETRY_RATE = 0.25;

export function estimateCase(c: EvalCase, firstOfKind: boolean) {
  const kind = c.mode === "full" ? "JOB_PREP" : c.mode === "message" ? "MESSAGE" : "LETTER";
  const sys = Math.ceil(systemPrompt(kind, c.item.instructions.rules).length / CHARS_PER_TOKEN) + 900; // + the JSON schema
  const user = Math.ceil(userPayload(kind, c.item).length / CHARS_PER_TOKEN);
  const model = kind === "JOB_PREP" ? "claude-opus-5-5" : "claude-sonnet-5-5";
  const one = costMicroUsd({ model, inputTokens: user, outputTokens: OUTPUT_TOKENS[c.mode], cacheReadTokens: firstOfKind ? 0 : sys, cacheWriteTokens: firstOfKind ? sys : 0 });
  return { model, sys, user, out: OUTPUT_TOKENS[c.mode], micro: Math.round(one * (1 + RETRY_RATE)) };
}

export function estimateRun(cases: EvalCase[]) {
  const seen = new Set<string>();
  let micro = 0;
  const per: Record<string, { n: number; micro: number; user: number }> = {};
  for (const c of cases) {
    const e = estimateCase(c, !seen.has(c.mode));
    seen.add(c.mode);
    micro += e.micro;
    per[c.mode] ??= { n: 0, micro: 0, user: 0 };
    per[c.mode]!.n++;
    per[c.mode]!.micro += e.micro;
    per[c.mode]!.user += e.user;
  }
  return { cases: cases.length, usd: micro / 1e6, per };
}

if (process.argv[1]?.endsWith("estimate.ts")) {
  const cases = buildCases(loadSnapshot());
  const r = estimateRun(cases);
  console.log(JSON.stringify({ ...r, per: Object.fromEntries(Object.entries(r.per).map(([k, v]) => [k, { n: v.n, usd: +(v.micro / 1e6).toFixed(2), avgInputTokens: Math.round(v.user / v.n) }])) }, null, 1));
}
