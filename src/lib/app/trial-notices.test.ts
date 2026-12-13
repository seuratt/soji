import { describe, expect, it } from "vitest";
import { buildTrialEmail } from "./trial-notices";

const END = new Date("2026-12-01T10:00:00Z");

describe("buildTrialEmail", () => {
  it("fills prices and dates in the person's language; no placeholder left", () => {
    for (const kind of ["trial_ends_soon", "trial_ended", "window_day1", "window_day2", "window_day3", "window_forfeit"] as const) {
      for (const locale of ["en", "pt", "es", ""]) {
        const m = buildTrialEmail(kind, { locale, timezone: "Europe/Lisbon", trialEndsAt: END, groupWave: 1, openMonth: 2400, onList: false });
        expect(m.subject + m.text).not.toMatch(/\{\w+\}/);
      }
    }
    const pt = buildTrialEmail("window_day1", { locale: "pt", timezone: "Europe/Lisbon", trialEndsAt: END, groupWave: 1, openMonth: 2400, onList: true });
    expect(pt.subject).toContain("19");
    expect(pt.text).toContain("/pt/app/billing");
    const inv = buildTrialEmail("trial_ended", { locale: "en", timezone: "Nowhere/Bad", trialEndsAt: END, groupWave: null, openMonth: 2400, onList: false });
    expect(inv.text).toContain("€24");
    expect(buildTrialEmail("trial_ended", { locale: "en", timezone: null, trialEndsAt: END, groupWave: null, openMonth: null, onList: false }).text).not.toContain("Founder seats");
  });
});

describe("Onda B prices in the trial e-mails", () => {
  const base = { locale: "pt", timezone: "Europe/Lisbon", trialEndsAt: new Date("2026-12-20T10:00:00Z"), groupWave: 2, openMonth: 2400, onList: false };
  it("the normal price is 19 € with the old 29 € beside it; founders see 19 €", () => {
    const ended = buildTrialEmail("trial_ended", { ...base, groupWave: null, ondaB: { anchor: true } });
    expect(ended.text).toMatch(/19\s?€ \(antes 29\s?€\)/);
    const founder = buildTrialEmail("window_day1", { ...base, ondaB: { anchor: true } });
    expect(founder.subject).toMatch(/19\s?€/);
    expect(founder.subject).not.toMatch(/24/);
  });
  it("without the anchor no old price; without Onda B nothing changes", () => {
    expect(buildTrialEmail("trial_ended", { ...base, groupWave: null, ondaB: { anchor: false } }).text).not.toMatch(/29/);
    expect(buildTrialEmail("trial_ended", { ...base, groupWave: null }).text).toMatch(/29\s?€/);
  });
});
