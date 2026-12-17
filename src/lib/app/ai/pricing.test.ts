import { describe, expect, it } from "vitest";
import { costMicroUsd, eurPerUsd, microUsdToEur, priceFor } from "./pricing";

describe("AI prices (APP-559)", () => {
  it("Opus 5.5 and Sonnet 5.5 list prices, cache write at 1.25× input", () => {
    expect(priceFor("claude-opus-5-5", {})).toEqual({ input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 });
    expect(priceFor("claude-sonnet-5-5", {})).toEqual({ input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 });
  });
  it("one Opus call: 1 000 uncached in, 2 000 out, 3 000 cache read, 4 000 cache write", () => {
    // 1000×4 + 2000×20 + 3000×0.2 + 4000×5 = 4000 + 40000 + 600 + 20000 µ$
    expect(costMicroUsd({ model: "claude-opus-5-5", inputTokens: 1000, outputTokens: 2000, cacheReadTokens: 3000, cacheWriteTokens: 4000 }, {})).toBe(64_600);
  });
  it("unknown models are priced high (never under-counted); prices can be overridden by env", () => {
    expect(priceFor("claude-x", {}).output).toBe(25);
    expect(priceFor("claude-sonnet-5-5", { AI_PRICE_CLAUDE_SONNET_5_5_CACHE_WRITE: "4" }).cacheWrite).toBe(4);
    expect(priceFor("claude-sonnet-5-5", { AI_PRICE_CLAUDE_SONNET_5_5_OUTPUT: "-1" }).output).toBe(10);
  });
  it("euros: default rate, env override, nonsense ignored", () => {
    expect(eurPerUsd({})).toBe(0.92);
    expect(eurPerUsd({ AI_EUR_PER_USD: "0.9" })).toBe(0.9);
    expect(eurPerUsd({ AI_EUR_PER_USD: "abc" })).toBe(0.92);
    expect(microUsdToEur(1_000_000, {})).toBeCloseTo(0.92);
  });
  it("Codex runs (subscription) are recorded at 0 €; an unknown Claude model is still priced high", () => {
    expect(priceFor("codex-gpt-5.5-codex", {})).toEqual({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
    expect(costMicroUsd({ model: "codex-default", inputTokens: 50_000, outputTokens: 9_000, cacheReadTokens: 10_000, cacheWriteTokens: 0 }, {})).toBe(0);
    expect(priceFor("codexy", {}).output).toBe(25);
  });

  it("adds $0.01 per web search (Avi agent), never for Codex runs", () => {
    expect(costMicroUsd({ model: "claude-sonnet-5-5", inputTokens: 1000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 5 }, {})).toBe(2_000 + 50_000);
    expect(costMicroUsd({ model: "claude-sonnet-5-5", inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 2 }, { AI_PRICE_WEB_SEARCH: "0.02" })).toBe(40_000);
    expect(costMicroUsd({ model: "codex-default", inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 9 }, {})).toBe(0);
  });
});
