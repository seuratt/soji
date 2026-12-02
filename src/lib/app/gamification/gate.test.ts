import { describe, expect, it } from "vitest";
import { gameQueryFromPath, gamificationOn } from "./gate";
import { GAME_COPY } from "../copy-gamification";

const s = (gamification: "off" | "preview" | "on", gamificationPreview: string[] = []) => ({ gamification, gamificationPreview });

describe("gamification switch (APP-554)", () => {
  it("off by default: nobody sees it", () => {
    expect(gamificationOn(s("off"), { email: "a@x.com" }, { env: "production" })).toBe(false);
  });
  it("preview: only the listed e-mails (case-insensitive)", () => {
    expect(gamificationOn(s("preview", ["a@x.com"]), { email: " A@X.com " }, { env: "production" })).toBe(true);
    expect(gamificationOn(s("preview", ["a@x.com"]), { email: "b@x.com" }, { env: "production" })).toBe(false);
    expect(gamificationOn(s("preview", ["a@x.com"]), null, { env: "production" })).toBe(false);
  });
  it("on: everyone", () => {
    expect(gamificationOn(s("on"), { email: "b@x.com" }, { env: "production" })).toBe(true);
  });
  it("?game= only counts in development", () => {
    expect(gamificationOn(s("off"), null, { env: "development", query: "on" })).toBe(true);
    expect(gamificationOn(s("on"), null, { env: "development", query: "off" })).toBe(false);
    expect(gamificationOn(s("off"), null, { env: "production", query: "on" })).toBe(false);
    expect(gameQueryFromPath("/pt/app?ui=v2&game=on")).toBe("on");
    expect(gameQueryFromPath("/pt/app")).toBeNull();
  });
});

describe("gamification copy: no guilt, all locales complete", () => {
  const flat = (o: unknown): string[] => (typeof o === "string" ? [o] : Array.isArray(o) ? o.flatMap(flat) : o && typeof o === "object" ? Object.values(o).flatMap(flat) : []);
  it("never says 'vais perder', 'falhaste' or similar", () => {
    const all = flat(GAME_COPY).join(" \n ").toLowerCase();
    for (const bad of ["vais perder", "vas a perder", "you'll lose", "you will lose", "falhaste", "fallaste", "you failed", "não percas", "don't lose"]) expect(all).not.toContain(bad);
  });
  it("pt, en and es have the same keys", () => {
    const keys = (o: unknown, p = ""): string[] => (o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p]);
    expect(keys(GAME_COPY.en)).toEqual(keys(GAME_COPY.pt));
    expect(keys(GAME_COPY.es)).toEqual(keys(GAME_COPY.pt));
  });
});
