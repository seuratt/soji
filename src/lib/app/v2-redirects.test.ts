import { describe, expect, it } from "vitest";
import { toSearchParams, v2RedirectTarget, V2_REDIRECTS, withQuery } from "./v2-redirects";
import { readyOverride, screenReady, V2_SCREENS } from "./v2-screens";

const allReady = { today: true, jobs: true, applications: true, money: true, profile: true };

describe("v2 redirects (APP-512)", () => {
  it("never redirects v1 accounts", () => {
    for (const route of Object.keys(V2_REDIRECTS) as (keyof typeof V2_REDIRECTS)[]) {
      expect(v2RedirectTarget(route, { locale: "pt", ui: "v1", ready: allReady })).toBeNull();
    }
  });

  it("does not redirect v2 accounts while the destination's v2 screen is not live", () => {
    expect(v2RedirectTarget("platforms", { locale: "pt", ui: "v2", ready: { ...allReady, money: false } })).toBeNull();
    expect(v2RedirectTarget("cv", { locale: "pt", ui: "v2", ready: { ...allReady, profile: false } })).toBeNull();
  });

  it("follows V2_SCREENS by default (Vagas APP-518, Candidaturas APP-520, Hoje APP-523 and Dinheiro APP-528 are live)", () => {
    expect(V2_SCREENS.jobs).toBe(true);
    expect(V2_SCREENS.applications).toBe(true);
    expect(V2_SCREENS.today).toBe(true);
    expect(V2_SCREENS.money).toBe(true);
    expect(Object.entries(V2_SCREENS).filter(([k]) => !["jobs", "applications", "today", "money"].includes(k)).every(([, v]) => v === false)).toBe(true);
    // Dinheiro is live: Plataformas and Trabalhos move into its Plataformas tab; Perfil (CV, CV check) is not yet.
    expect(v2RedirectTarget("platforms", { locale: "pt", ui: "v2" })).toBe("/pt/app/finance?tab=platforms");
    expect(v2RedirectTarget("work", { locale: "pt", ui: "v2" })).toBe("/pt/app/finance?tab=platforms");
    expect(v2RedirectTarget("cv", { locale: "pt", ui: "v2" })).toBeNull();
    expect(v2RedirectTarget("platforms", { locale: "pt", ui: "v1" })).toBeNull();
  });

  it("maps every route to its new home, per locale (English has no prefix)", () => {
    expect(v2RedirectTarget("platforms", { locale: "pt", ui: "v2", ready: allReady })).toBe("/pt/app/finance?tab=platforms");
    expect(v2RedirectTarget("work", { locale: "es", ui: "v2", ready: allReady })).toBe("/es/app/finance?tab=platforms");
    expect(v2RedirectTarget("cv", { locale: "en", ui: "v2", ready: allReady })).toBe("/app/profile#cvs");
    expect(v2RedirectTarget("cv-check", { locale: "pt", ui: "v2", ready: allReady })).toBe("/pt/app/profile?check=1");
  });

  it("keeps the query and lets the target's own parameter win", () => {
    expect(v2RedirectTarget("platforms", { locale: "pt", ui: "v2", ready: allReady, search: "?from=email&tab=old" })).toBe(
      "/pt/app/finance?from=email&tab=platforms",
    );
    expect(v2RedirectTarget("cv", { locale: "pt", ui: "v2", ready: allReady, search: { utm_source: "x", tag: ["a", "b"] } })).toBe(
      "/pt/app/profile?utm_source=x&tag=a&tag=b#cvs",
    );
  });

  it("normalises Next searchParams", () => {
    expect(toSearchParams({ a: "1", b: ["2", "3"], c: undefined }).toString()).toBe("a=1&b=2&b=3");
    expect(toSearchParams("?x=1").get("x")).toBe("1");
    expect(toSearchParams(null).toString()).toBe("");
  });
});

describe("v2 screen readiness (APP-512)", () => {
  it("screenReady is false for null (account pages) and unknown", () => {
    expect(screenReady(null)).toBe(false);
    expect(screenReady("money", { money: true })).toBe(true);
    expect(screenReady("money", {})).toBe(false);
  });

  it("the ?v2ready override only works in development", () => {
    expect(readyOverride("v2ready=all", "production")).toBeUndefined();
    expect(readyOverride("v2ready=all", "test")).toBeUndefined();
    expect(readyOverride("x=1", "development")).toBeUndefined();
    expect(readyOverride("v2ready=all", "development")).toEqual(allReady);
    expect(readyOverride("v2ready=money,nope", "development")).toEqual({ ...V2_SCREENS, money: true });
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
