import { describe, expect, it } from "vitest";
import { claimOnce, ONCE_STORE_KEY } from "./once-per-session";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe("claimOnce (motion M9/M15)", () => {
  it("plays the first time only", () => {
    const s = memory();
    expect(claimOnce(s, "fit:a")).toBe(true);
    expect(claimOnce(s, "fit:a")).toBe(false);
    expect(claimOnce(s, "fit:b")).toBe(true);
  });

  it("plays nothing without storage or when storage throws", () => {
    expect(claimOnce(null, "x")).toBe(false);
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => {} };
    expect(claimOnce(broken, "x")).toBe(false);
  });

  it("ignores a corrupt entry instead of replaying", () => {
    const s = memory();
    s.setItem(ONCE_STORE_KEY, "{not json");
    expect(claimOnce(s, "x")).toBe(false);
    s.setItem(ONCE_STORE_KEY, JSON.stringify({ a: 1 }));
    expect(claimOnce(s, "x")).toBe(false);
  });

  it("keeps the list bounded", () => {
    const s = memory();
    for (let i = 0; i < 600; i++) claimOnce(s, `k${i}`);
    expect(JSON.parse(s.m.get(ONCE_STORE_KEY)!)).toHaveLength(500);
  });
});
