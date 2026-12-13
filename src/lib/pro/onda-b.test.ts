import { describe, expect, it } from "vitest";
import { FROM_PRICE, ONDA_B_PRICE, detailAllowance, eur, momentOn, ondaBOn, ondaBSiteOn, packUnit, perMonth, savedPct, trialOffered, wasPrice } from "./onda-b";
import { ONDA_B_APP, ONDA_B_SITE, panelOndaBCopy, withPrices } from "./onda-b-copy";
import { ondaBBills, ondaBV3Copy, ondaBV3Html } from "@/components/pro/v3/onda-b-v3";
import { proV3Copy } from "@/components/pro/v3/build";
import { bfBonusMonth } from "./black-friday";
import { jobPrepAllowance } from "@/lib/app/job-prep/core";
import { pickPrices } from "@/lib/app/stripe-app";

const off = { ondaB: "off" as const, ondaBPreview: [] as string[] };

describe("Onda B switch", () => {
  it("off, preview by e-mail, on", () => {
    expect(ondaBOn(off, { email: "a@b.c" }, { env: "production" })).toBe(false);
    const preview = { ondaB: "preview" as const, ondaBPreview: ["a@b.c"] };
    expect(ondaBOn(preview, { email: "A@b.c " }, { env: "production" })).toBe(true);
    expect(ondaBOn(preview, { email: "x@b.c" }, { env: "production" })).toBe(false);
    expect(ondaBOn({ ondaB: "on", ondaBPreview: [] }, null, { env: "production" })).toBe(true);
  });
  it("the ?ondab override only works in development", () => {
    expect(ondaBOn(off, null, { env: "development", query: "on" })).toBe(true);
    expect(ondaBOn(off, null, { env: "production", query: "on" })).toBe(false);
  });
  it("the site follows only mode on (preview stays inside the App)", () => {
    expect(ondaBSiteOn({ ondaB: "preview", ondaBPreview: ["a@b.c"] }, { env: "production" })).toBe(false);
    expect(ondaBSiteOn({ ondaB: "on", ondaBPreview: [] }, { env: "production" })).toBe(true);
  });
  it("no free week for accounts created after the switch", () => {
    const since = new Date("2026-12-14T00:00:00Z");
    expect(trialOffered(false, since, new Date("2026-12-20"))).toBe(true);
    expect(trialOffered(true, since, new Date("2026-12-20"))).toBe(false);
    expect(trialOffered(true, since, new Date("2026-12-01"))).toBe(true);
  });
});

describe("Onda B prices", () => {
  it("struck prices: 29 → 19, 87 → 45, 290 → 190; the pass has none", () => {
    expect(wasPrice("month", true)).toBe(2900);
    expect(wasPrice("quarter", true)).toBe(8700);
    expect(wasPrice("year", true)).toBe(29000);
    expect(wasPrice("pass", true)).toBeNull();
    expect(wasPrice("month", false)).toBeNull();
    expect(savedPct("month")).toBe(34);
    expect(savedPct("quarter")).toBe(48);
    expect(savedPct("pass")).toBeNull();
    expect(perMonth("quarter")).toBe(1500);
    expect(FROM_PRICE).toBe(ONDA_B_PRICE.pass);
  });
  it("euros without decimals when whole", () => {
    expect(eur(1900, "pt-PT")).toMatch(/^19\s?€$/);
    expect(eur(690, "pt-PT")).toMatch(/^6,90\s?€$/);
  });
  it("packs: the price per preparation and the saving", () => {
    const u = packUnit({ prep3: 490, prep10: 1290 });
    expect(u.prep3).toBe(163);
    expect(u.prep10).toBe(129);
    expect(u.save10).toBeGreaterThan(0);
  });
  it("weekly job details", () => {
    expect(detailAllowance(14, 15)).toMatchObject({ left: 1, reached: false });
    expect(detailAllowance(15, 15)).toMatchObject({ left: 0, reached: true });
    expect(momentOn(true, ["pct"], "pct")).toBe(true);
    expect(momentOn(false, ["pct"], "pct")).toBe(false);
  });
});

describe("Onda B copy", () => {
  it("every site and App text has its price placeholders filled", () => {
    for (const l of Object.keys(ONDA_B_SITE)) {
      const b = ONDA_B_SITE[l];
      for (const t of [b.plain, b.popupTerms, b.entry.announce, b.entry.matchNote, b.entry.note, ...Object.values(b.v3), b.fqTrial[1]]) expect(withPrices(t, l, true)).not.toMatch(/\{(from|was|month|quarter|year|pass|price|pack3)\}/);
    }
    for (const l of ["en", "pt", "es"] as const) {
      const p = panelOndaBCopy(l, true, ["pct"]);
      expect(p.pct.body).not.toContain("{");
      expect(p.prep.body).not.toContain("{");
      expect(withPrices(ONDA_B_APP[l].lock.body, l, true)).not.toContain("{");
    }
  });
  it("the anchor switch removes every old price", () => {
    const t = withPrices(ONDA_B_SITE.pt.plain, "pt", false);
    expect(t).not.toMatch(/29|antes/i);
    expect(withPrices(ONDA_B_SITE.pt.plain, "pt", true)).toMatch(/antes 29\s?€/);
  });
});

describe("/pro v3 with Onda B", () => {
  const base = proV3Copy("pt");
  it("no free week in the copy, the 3-months tab and the struck price", () => {
    const c = ondaBV3Copy(base, "pt", true);
    expect(JSON.stringify(c["pc.fl"])).not.toMatch(/7 dias/);
    const bills = ondaBBills("pt", "pt-PT", true, c);
    expect(bills.m.was).toMatch(/29/);
    expect(bills.q.was).toMatch(/87/);
    expect(bills.y.was).toMatch(/290/);
    expect(bills.q.price).toMatch(/45/);
  });
  it("adds the quarter tab, the struck price and the pass card to the template", () => {
    const html = '<div class="seg" role="group"><button aria-pressed="true" data-bill="m"></button><button aria-pressed="false" data-bill="y"><span></span></button></div><div class="plans">\n<div class="plan in">free</div>\n<div class="plan pro in"><div class="pr"><b class="num" id="proP">19 €</b></div></div>\n  </div>\n  <p class="terms">x</p>';
    const out = ondaBV3Html(html, "pt", "pt-PT", true);
    expect(out).toContain('data-bill="q"');
    expect(out).toContain('id="proW"');
    expect(out).toContain('class="plans b3"');
    expect(out.indexOf("6,90")).toBeLessThan(out.indexOf('<p class="terms">'));
    expect(out.indexOf("6,90")).toBeGreaterThan(out.indexOf('id="proP"'));
  });
});

describe("founders and AI preparation", () => {
  const row = (wave: number) => ({ wave, consentAt: new Date("2026-12-10"), forfeitedAt: null });
  it("both founder groups keep the extra month under Onda B", () => {
    expect(bfBonusMonth(row(2), true)).toBe(true);
    expect(bfBonusMonth(row(1), true)).toBe(true);
    expect(bfBonusMonth(row(2), false)).toBe(false);
    expect(bfBonusMonth({ ...row(1), forfeitedAt: new Date() }, true)).toBe(false);
  });
  it("the free plan's 1 preparation, then pack credits", () => {
    expect(jobPrepAllowance({ paid: true, trial: true, packs: true }, { week: 0, trial: 0 }, 0)).toMatchObject({ limit: 1, left: 1 });
    expect(jobPrepAllowance({ paid: true, trial: true, packs: true }, { week: 0, trial: 1 }, 3)).toMatchObject({ left: 3 });
    expect(jobPrepAllowance({ paid: true, trial: true }, { week: 0, trial: 1 }, 3)).toMatchObject({ left: 0 });
  });
  it("Stripe: the 3-months price is the month × 3 one", () => {
    const p = (unit_amount: number, interval: "month" | "year", interval_count = 1, created = 1) => ({ unit_amount, created, recurring: { interval, interval_count } }) as never;
    const r = pickPrices([p(1900, "month"), p(4500, "month", 3), p(19000, "year"), p(4500, "month", 1)], { month: 1900, year: 19000, quarter: 4500 });
    expect(r.quarter?.recurring?.interval_count).toBe(3);
    expect(r.month?.unit_amount).toBe(1900);
  });
});
