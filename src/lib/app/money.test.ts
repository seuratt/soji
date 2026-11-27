import { describe, expect, it } from "vitest";
import { currencyFlag, formatMoney, share } from "./money";

describe("money helpers", () => {
  it("formats cents per locale, with an optional sign", () => {
    expect(formatMoney(81250, "USD", "en")).toBe("$812.50");
    expect(formatMoney(-960, "EUR", "en", { sign: true })).toBe("−€9.60");
    expect(formatMoney(27500, "USD", "en", { sign: true })).toBe("+$275.00");
    expect(formatMoney(96240, "EUR", "pt").replace(/\s/g, " ")).toBe("962,40 €");
  });
  it("share rounds and never divides by zero", () => {
    expect(share(962, 1380)).toBe(70);
    expect(share(5, 0)).toBe(0);
  });
  it("flags known currencies only", () => {
    expect(currencyFlag("USD")).toBe("🇺🇸");
    expect(currencyFlag("eur")).toBe("🇪🇺");
    expect(currencyFlag("XYZ")).toBe("");
  });
});

import { REAL_HOURLY_HELP, hourlyPlatform, realHourly } from "./money";

describe("realHourly (APP-524)", () => {
  // Local app.test data, November 2026 (audit §2.7: TELUS showed 17,83 € in Plataformas and 18,84 € in Finanças).
  const payments = [
    { platform: "TELUS Digital", status: "PAID", baseCents: 17832, hours: 10 },
    { platform: "TELUS Digital", status: "PENDING", baseCents: 24569, hours: 12.5 },
    { platform: "Mercor", status: "PAID", baseCents: 110952, hours: null },
    { platform: "Appen", status: "PAID", baseCents: 21496, hours: 8 },
  ];
  const sessions = [
    { platform: "TELUS Digital", minutes: 600 },
    { platform: "Mercor", minutes: 1680 },
    { platform: "appen ", minutes: 480 },
  ];

  it("reproduces the TELUS case with one number: paid only ÷ logged minutes", () => {
    const r = realHourly({ payments, sessions });
    expect(r.get("telus digital")?.perHourCents).toBe(1783);
    expect(r.get("telus digital")?.source).toBe("sessions");
    expect(r.get("mercor")?.perHourCents).toBe(3963); // was missing in Finanças (no hours on the entry)
    expect(r.get("appen")?.perHourCents).toBe(2687); // key ignores case and spaces
  });

  it("pending income never counts", () => {
    const r = realHourly({ payments: [{ platform: "X", status: "PENDING", baseCents: 5000 }], sessions: [{ platform: "X", minutes: 120 }] });
    expect(r.get("x")?.perHourCents).toBeNull();
    expect(r.get("x")?.paidCents).toBe(0);
  });

  it("0 h and < 30 min show nothing", () => {
    expect(realHourly({ payments: [{ platform: "X", status: "PAID", baseCents: 5000 }], sessions: [] }).get("x")?.perHourCents).toBeNull();
    expect(realHourly({ payments: [{ platform: "X", status: "PAID", baseCents: 5000 }], sessions: [{ platform: "X", minutes: 29 }] }).get("x")?.perHourCents).toBeNull();
    expect(realHourly({ payments: [{ platform: "X", status: "PAID", baseCents: 5000 }], sessions: [{ platform: "X", minutes: 30 }] }).get("x")?.perHourCents).toBe(10000);
  });

  it("hours only on the paid entry are the fallback, never added to logged minutes", () => {
    const only = realHourly({ payments: [{ platform: "Y", status: "PAID", baseCents: 4000, hours: 2 }], sessions: [] });
    expect(only.get("y")).toMatchObject({ minutes: 120, source: "entries", perHourCents: 2000 });
    const both = realHourly({ payments: [{ platform: "Y", status: "PAID", baseCents: 4000, hours: 2 }], sessions: [{ platform: "Y", minutes: 240 }] });
    expect(both.get("y")).toMatchObject({ minutes: 240, source: "sessions", perHourCents: 1000 });
  });

  it("uses the converted amount frozen when the entry was saved", () => {
    const r = realHourly({ payments: [{ platform: "Z", status: "PAID", baseCents: 9000 }], sessions: [{ platform: "Z", minutes: 60 }] });
    expect(r.get("z")?.perHourCents).toBe(9000);
  });

  it("a paid entry without a base value makes the rate unknown, never lower (QA I2)", () => {
    const r = realHourly({
      payments: [
        { platform: "Z", status: "PAID", baseCents: 10000 },
        { platform: "Z", status: "PAID", baseCents: null }, // no ECB rate that day, or another base currency
      ],
      sessions: [{ platform: "Z", minutes: 600 }],
    });
    expect(r.get("z")).toMatchObject({ perHourCents: null, reason: "missing_fx" });
    expect(realHourly({ payments: [{ platform: "Z", status: "PENDING", baseCents: null }, { platform: "Z", status: "PAID", baseCents: 6000 }], sessions: [{ platform: "Z", minutes: 60 }] }).get("z")?.reason).toBeNull();
  });

  it("gives a reason for every empty rate", () => {
    expect(realHourly({ payments: [{ platform: "X", status: "PAID", baseCents: 5000 }], sessions: [{ platform: "X", minutes: 10 }] }).get("x")?.reason).toBe("too_few_minutes");
    expect(realHourly({ payments: [], sessions: [{ platform: "X", minutes: 120 }] }).get("x")?.reason).toBe("nothing_paid");
  });

  it("resolves the platform from the linked work first (one resolver for every screen)", () => {
    const works = new Map([["w1", "TELUS Digital"]]);
    expect(hourlyPlatform({ platform: null, workId: "w1" }, works)).toBe("TELUS Digital");
    expect(hourlyPlatform({ platform: "TELUS", workId: "w1" }, works)).toBe("TELUS Digital");
    expect(hourlyPlatform({ platform: "Appen", workId: null }, works)).toBe("Appen");
    expect(hourlyPlatform({ platform: "Appen", workId: "gone" }, works)).toBe("Appen");
  });

  it("only pending, no paid → no rate even with hours", () => {
    expect(realHourly({ payments: [{ platform: "W", status: "PENDING", baseCents: 1, hours: 3 }], sessions: [] }).get("w")?.perHourCents ?? null).toBeNull();
  });

  it("has the shared help text in every app language", () => {
    expect(Object.keys(REAL_HOURLY_HELP).sort()).toEqual(["en", "es", "pt"]);
  });
});
