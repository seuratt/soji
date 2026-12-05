import { describe, expect, it } from "vitest";
import { CV_SESSION_KEY, forgetSessionCv, loadSessionCv, saveSessionCv } from "./cv-session";
import { CV } from "./fixtures";
import { MAX_TEXT_CHARS } from "@/lib/cv/constants";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

describe("session CV", () => {
  it("keeps a usable CV in the tab and gives it back", () => {
    const s = mem();
    saveSessionCv(`  ${CV}  `, s);
    expect(loadSessionCv(s)).toBe(CV.trim());
    expect([...s.m.keys()]).toEqual([CV_SESSION_KEY]);
  });
  it("ignores text too short to check and caps long text", () => {
    const s = mem();
    saveSessionCv("hello", s);
    expect(loadSessionCv(s)).toBe("");
    saveSessionCv("a".repeat(MAX_TEXT_CHARS + 500), s);
    expect(loadSessionCv(s)).toHaveLength(MAX_TEXT_CHARS);
  });
  it("forget removes it", () => {
    const s = mem();
    saveSessionCv(CV, s);
    forgetSessionCv(s);
    expect(loadSessionCv(s)).toBe("");
  });
  it("blocked or missing storage never throws", () => {
    const bad = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
    expect(() => saveSessionCv(CV, bad)).not.toThrow();
    expect(loadSessionCv(bad)).toBe("");
    expect(() => forgetSessionCv(bad)).not.toThrow();
    expect(loadSessionCv(null)).toBe("");
  });
});

describe("jobs checked in this tab", () => {
  it("remembers job references only, and answers per job", async () => {
    const { markJobMatched, wasJobMatched, MATCHED_JOBS_KEY } = await import("./client-store");
    const s = mem();
    expect(wasJobMatched("ai:a", s)).toBe(false);
    markJobMatched("ai:a", s);
    markJobMatched("ai:a", s);
    expect(wasJobMatched("ai:a", s)).toBe(true);
    expect(wasJobMatched("ai:b", s)).toBe(false);
    expect(JSON.parse(s.m.get(MATCHED_JOBS_KEY)!)).toEqual(["ai:a"]);
    expect(wasJobMatched("ai:a", null)).toBe(false);
  });
  it("picked country: only real country codes", async () => {
    const { setPickedCountry, getPickedCountry } = await import("./client-store");
    setPickedCountry("PT");
    expect(getPickedCountry()).toBe("PT");
    setPickedCountry("WW");
    expect(getPickedCountry()).toBe("");
    setPickedCountry("");
    expect(getPickedCountry()).toBe("");
  });
});
