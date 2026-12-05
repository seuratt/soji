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
