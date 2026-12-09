import { describe, expect, it } from "vitest";
import { PRO_MEMBER_KEY, applyGateMode, applyRegisterHref, dailyCents, eurFromCents, lisbonDay, skipProGate, syncProMember } from "./gate-storage";

describe("apply popup price", () => {
  it("shows each founder price per day on a 30-day month", () => {
    expect(dailyCents(1900)).toBe(63);
    expect(dailyCents(2400)).toBe(80);
    expect(dailyCents(2900)).toBe(97);
  });
  it("formats euros the European Portuguese way", () => {
    expect(eurFromCents(63, "pt", 2).replace(/\s/g, " ")).toBe("0,63 €");
    expect(eurFromCents(1900, "pt", 0).replace(/\s/g, " ")).toBe("19 €");
    expect(eurFromCents(63, "en", 2)).toBe("€0.63");
  });
  it("falls back to English for an unknown locale tag", () => {
    expect(eurFromCents(1900, "not a locale!!", 0)).toBe("€19");
  });
});

describe("lisbonDay", () => {
  it("uses the Lisbon calendar day", () => {
    expect(lisbonDay(new Date("2026-11-26T23:30:00Z"))).toBe("2026-11-26");
    expect(lisbonDay(new Date("2026-07-01T23:30:00Z"))).toBe("2026-07-02"); // summer time, UTC+1
  });
});

describe("applyGateMode", () => {
  const on = { enabled: true, billingEnabled: true, signupOpen: true, appAdmissionsOpen: true };
  it("offers the free week once the App, billing and sign-ups are all on", () => expect(applyGateMode(on)).toBe("open"));
  it("keeps the founder seat while any of them is off", () => {
    expect(applyGateMode({ ...on, enabled: false })).toBe("seat");
    expect(applyGateMode({ ...on, billingEnabled: false })).toBe("seat");
    expect(applyGateMode({ ...on, signupOpen: false })).toBe("seat");
    expect(applyGateMode({ ...on, appAdmissionsOpen: false })).toBe("seat");
  });
});

describe("applyRegisterHref", () => {
  it("carries a SOJI job slug to the sign-up", () => {
    expect(applyRegisterHref("pt", "mercor-ai-trainer")).toBe("/pt/app/register?src=apply&job=mercor-ai-trainer");
    expect(applyRegisterHref("en", "mercor-ai-trainer")).toBe("/app/register?src=apply&job=mercor-ai-trainer");
  });
  it("site languages without an App (fr, de, it, hi) go straight to the English App sign-up", () => {
    for (const l of ["fr", "de", "it", "hi"]) expect(applyRegisterHref(l, "mercor-ai-trainer")).toBe("/app/register?src=apply&job=mercor-ai-trainer");
    expect(applyRegisterHref("es", "x")).toBe("/es/app/register?src=apply&job=x");
  });
  it("leaves Tech refs out (the sign-up only knows SOJI jobs)", () => {
    expect(applyRegisterHref("pt", "tech:acme-engineer")).toBe("/pt/app/register?src=apply");
  });
});

describe("syncProMember (App shell → site popup)", () => {
  function withStorage(run: (store: Map<string, string>) => void) {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const g = globalThis as unknown as { window?: unknown };
    const prev = g.window;
    g.window = { localStorage: ls };
    try {
      run(store);
    } finally {
      g.window = prev;
    }
  }
  it("marks a paid account and hides the popup", () =>
    withStorage((store) => {
      syncProMember(true);
      expect(store.get(PRO_MEMBER_KEY)).toBe("1");
      expect(skipProGate("open")).toBe(true);
    }));
  it("clears an old mark when the account is not paid, so the popup shows again", () =>
    withStorage((store) => {
      store.set(PRO_MEMBER_KEY, "1");
      syncProMember(false);
      expect(store.has(PRO_MEMBER_KEY)).toBe(false);
      expect(skipProGate("open")).toBe(false);
    }));
});
