import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { appSetting: { findUnique: (...a: unknown[]) => findUnique(...a) } } }));

import { APPLY_VIA_APP_KEY, appJobRef, appliesViaApp, applyAppLinks, applyViaAppOn, forgetApplyViaAppSetting, isApplyAppEvent, isApplyViaAppOn } from "./apply-via-app";
import { APPLY_VIA_APP_COPY } from "./apply-via-app-copy";
import { safeNext } from "./app/auth-helpers";
import { parseJobRef } from "./app/job-ref";
import { entryJobRef } from "./app/preparation";
import { signupSrc } from "./app/signup-src";
import { APPLY_APP_SIGNUP_SRC } from "./app/apply-app-entry";
import { codeLanding } from "./app/auth-otp";

describe("apply_via_app switch", () => {
  beforeEach(() => {
    forgetApplyViaAppSetting();
    findUnique.mockReset();
  });

  it("is off unless the row says true", async () => {
    expect(isApplyViaAppOn(undefined)).toBe(false);
    expect(isApplyViaAppOn("false")).toBe(false);
    expect(isApplyViaAppOn("TRUE")).toBe(false);
    expect(isApplyViaAppOn("true")).toBe(true);
    findUnique.mockResolvedValue(null);
    expect(await applyViaAppOn(1_000)).toBe(false);
    expect(findUnique).toHaveBeenCalledWith({ where: { key: APPLY_VIA_APP_KEY }, select: { value: true } });
  });

  it("reads the database at most once a minute, again after the admin flips it", async () => {
    findUnique.mockResolvedValue({ value: "true" });
    expect(await applyViaAppOn(1_000)).toBe(true);
    findUnique.mockResolvedValue({ value: "false" });
    expect(await applyViaAppOn(30_000)).toBe(true);
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(await applyViaAppOn(61_001)).toBe(false);
    forgetApplyViaAppSetting();
    findUnique.mockResolvedValue({ value: "true" });
    expect(await applyViaAppOn(61_002)).toBe(true);
    expect(findUnique).toHaveBeenCalledTimes(3);
  });

  it("a database error reads as off", async () => {
    findUnique.mockRejectedValue(new Error("down"));
    expect(await applyViaAppOn(5)).toBe(false);
  });
});

describe("which pages apply through the App", () => {
  it("only with the switch on, and never for USAJOBS", () => {
    expect(appliesViaApp(false, "greenhouse")).toBe(false);
    expect(appliesViaApp(true, "greenhouse")).toBe(true);
    expect(appliesViaApp(true, "workday")).toBe(true);
    expect(appliesViaApp(true, "usajobs")).toBe(false);
    expect(appliesViaApp(true, "USAJOBS")).toBe(false);
    expect(appliesViaApp(true, null)).toBe(true);
  });

  it("builds the App's own job reference and refuses odd slugs", () => {
    expect(appJobRef("tech", "senior-engineer-acme-1a2b")).toBe("tech:senior-engineer-acme-1a2b");
    expect(appJobRef("world", "nurse-lisbon-9f")).toBe("world:nurse-lisbon-9f");
    expect(appJobRef("world", "../etc")).toBeNull();
    expect(appJobRef("tech", "Upper")).toBeNull();
    // The App reads it back as the same row (job panel ?job=, entryJobSlug on sign-up).
    expect(parseJobRef(appJobRef("tech", "a-1"))).toEqual({ source: "tech", slug: "a-1", ref: "tech:a-1" });
    expect(entryJobRef(appJobRef("world", "b-2"))).toBe("world:b-2");
  });
});

describe("modal links", () => {
  it("stay on the App, in the App's language (en for the site-only languages)", () => {
    expect(applyAppLinks("pt", "tech:a-1")).toEqual({
      register: "/pt/app/register?src=apply-app&job=tech%3Aa-1",
      login: "/pt/app/login?next=%2Fpt%2Fapp%2Fjobs%3Fjob%3Dtech%253Aa-1",
      panel: "/pt/app/jobs?job=tech%3Aa-1",
    });
    for (const l of ["en", "fr", "de", "it", "hi"]) expect(applyAppLinks(l, "world:b").panel).toBe("/app/jobs?job=world%3Ab");
    expect(applyAppLinks("es", "world:b").register).toBe("/es/app/register?src=apply-app&job=world%3Ab");
  });

  it("the sign-in `next` passes the App's open-redirect check and keeps the job", () => {
    for (const l of ["en", "pt", "es", "de"]) {
      const { login, panel } = applyAppLinks(l, "tech:a-1");
      const next = new URL(login, "https://x.test").searchParams.get("next");
      expect(safeNext(next)).toBe(panel);
      expect(new URL(panel, "https://x.test").searchParams.get("job")).toBe("tech:a-1");
    }
  });

  it("a code sign-in of an existing account lands on the job's panel; a new one goes to the setup (then /prepare → wizard)", () => {
    const { login, panel } = applyAppLinks("pt", "world:nurse-1");
    const next = safeNext(new URL(login, "https://x.test").searchParams.get("next"));
    const base = { entryJobSlug: null, home: "/pt/app", onboarding: "/pt/app/onboarding", prepare: "/pt/app/prepare" };
    expect(codeLanding({ ...base, next, isNew: false, setupDone: true })).toBe(panel);
    expect(codeLanding({ ...base, next, isNew: false, setupDone: false })).toBe(panel);
    expect(codeLanding({ ...base, next: null, isNew: true, setupDone: false, entryJobSlug: "world:nurse-1" })).toBe("/pt/app/prepare");
  });

  it("the register link's job and src are what the sign-up keeps", () => {
    const u = new URL(applyAppLinks("en", "world:nurse-1").register, "https://x.test");
    expect(entryJobRef(u.searchParams.get("job"))).toBe("world:nurse-1");
    expect(signupSrc(u.searchParams.get("src"))).toBe(APPLY_APP_SIGNUP_SRC);
  });

  it("only known funnel events are counted", () => {
    expect(isApplyAppEvent("open-world")).toBe(true);
    expect(isApplyAppEvent("register-tech")).toBe(true);
    expect(isApplyAppEvent("open-ai")).toBe(false);
    expect(isApplyAppEvent("../x")).toBe(false);
  });
});

describe("copy", () => {
  it("has every key, non-empty, in the 7 site languages", () => {
    const keys = Object.keys(APPLY_VIA_APP_COPY.en).sort();
    expect(Object.keys(APPLY_VIA_APP_COPY).sort()).toEqual(["de", "en", "es", "fr", "hi", "it", "pt"]);
    for (const [l, c] of Object.entries(APPLY_VIA_APP_COPY)) {
      expect(Object.keys(c).sort(), l).toEqual(keys);
      for (const v of Object.values(c)) {
        for (const s of [v].flat()) expect(String(s).trim().length, l).toBeGreaterThan(0);
      }
      expect(c.points).toHaveLength(3);
    }
  });

  it("pt is European Portuguese", () => {
    const pt = JSON.stringify(APPLY_VIA_APP_COPY.pt);
    expect(pt).toContain("Candidata-te pela App SOJI");
    expect(pt).not.toMatch(/\bvocê\b|\bseu match\b|cadastr/i);
  });
});
