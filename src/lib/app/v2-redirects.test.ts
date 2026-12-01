import { describe, expect, it } from "vitest";
import { englishAppPath, toSearchParams, v2RedirectTarget, V2_REDIRECTS, withQuery } from "./v2-redirects";
import { screenReady, V2_SCREENS } from "./v2-screens";

describe("old-route redirects (APP-512, everyone since APP-539)", () => {
  it("maps every route to its new home, per locale (English has no prefix)", () => {
    expect(v2RedirectTarget("platforms", { locale: "pt" })).toBe("/pt/app/finance?tab=platforms");
    expect(v2RedirectTarget("work", { locale: "es" })).toBe("/es/app/finance?tab=platforms");
    expect(v2RedirectTarget("cv", { locale: "en" })).toBe("/app/profile#cvs");
    expect(v2RedirectTarget("cv-check", { locale: "pt" })).toBe("/pt/app/profile?check=1");
    for (const route of Object.keys(V2_REDIRECTS) as (keyof typeof V2_REDIRECTS)[]) expect(v2RedirectTarget(route, { locale: "pt" })).toMatch(/^\/pt\/app\//);
  });

  it("keeps the query (an old ?ui=v2 included) and lets the target's own parameter win", () => {
    expect(v2RedirectTarget("platforms", { locale: "pt", search: "?from=email&tab=old" })).toBe("/pt/app/finance?from=email&tab=platforms");
    expect(v2RedirectTarget("cv", { locale: "pt", search: { utm_source: "x", tag: ["a", "b"] } })).toBe("/pt/app/profile?utm_source=x&tag=a&tag=b#cvs");
    expect(v2RedirectTarget("cv-check", { locale: "en", search: "ui=v2" })).toBe("/app/profile?ui=v2&check=1");
  });

  it("normalises Next searchParams", () => {
    expect(toSearchParams({ a: "1", b: ["2", "3"], c: undefined }).toString()).toBe("a=1&b=2&b=3");
    expect(toSearchParams("?x=1").get("x")).toBe("1");
    expect(toSearchParams(null).toString()).toBe("");
  });
});

describe("v2 screen readiness (APP-512)", () => {
  it("every destination is live and screenReady is false for null (account pages) and unknown", () => {
    expect(Object.values(V2_SCREENS).every((v) => v === true)).toBe(true);
    expect(screenReady(null)).toBe(false);
    expect(screenReady("money", { money: true })).toBe(true);
    expect(screenReady("money", {})).toBe(false);
  });
});

describe("withQuery (APP-515)", () => {
  it("keeps every parameter, drops and sets", () => {
    expect(withQuery("/pt/app/jobs", "utm_source=mail&view=all", { view: "foryou" })).toBe("/pt/app/jobs?utm_source=mail&view=foryou");
    expect(withQuery("/pt/app/jobs", { job: "bad slug", ref: "x" }, { job: "good" }, ["job"])).toBe("/pt/app/jobs?ref=x&job=good");
    expect(withQuery("/app/jobs", { job: "x" }, {}, ["job"])).toBe("/app/jobs");
    expect(withQuery("/app/jobs", null)).toBe("/app/jobs");
  });
});

describe("other site languages land on the same App page in English (APP-539 QA M2)", () => {
  it("keeps the path and the query", () => {
    expect(englishAppPath("/fr/app/platforms?utm_source=x")).toBe("/app/platforms?utm_source=x");
    expect(englishAppPath("/de/app")).toBe("/app");
    expect(englishAppPath("/hi/app?ui=v2")).toBe("/app?ui=v2");
    expect(englishAppPath("/it/app/jobs?job=a:b")).toBe("/app/jobs?job=a:b");
  });
  it("falls back to /app for anything else", () => {
    for (const p of [null, "", "/fr/apple", "//evil.com/app", "/fr/app//evil.com", "https://evil.com/fr/app"]) expect(englishAppPath(p)).toBe("/app");
  });
});
