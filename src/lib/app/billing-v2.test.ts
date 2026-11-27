import { describe, expect, it } from "vitest";
import { billingView, trialDaysLeft, type BillingInput } from "./billing-v2";
import { BILLING_V2_COPY } from "./copy-billing-v2";

const now = new Date("2026-11-27T12:00:00Z");
const c = BILLING_V2_COPY.pt;
const date = (d: Date) => d.toISOString().slice(0, 10);
const money = (cents: number, cur: string) => `${(cents / 100).toFixed(2)} ${cur}`;

function input(o: Partial<BillingInput> = {}): BillingInput {
  return {
    plan: "FREE", granted: false, grantEndsAt: null, readOnly: false, grantEnded: false,
    canTrial: false, full: false, waitlisted: false, trialUsed: false, admissionsOpen: true,
    trialEndsAt: null, currentPeriodEnd: null, subscription: null, billingReady: false, hasCustomer: false, now,
    ...o,
  };
}
const view = (o: Partial<BillingInput>) => billingView(input(o), c, date, money);

describe("billingView (APP-531)", () => {
  it("FREE with the trial on offer: trial action, honest no-card sentence, no subscribe section", () => {
    const v = view({ canTrial: true });
    expect(v.kind).toBe("offer");
    expect(v.action).toBe("trial");
    expect(v.sentence).toMatch(/Sem cartão/);
    expect(v.sentence).not.toMatch(/cancel/i);
    expect(v.subscribe).toBe(false);
    expect(v.billingOff).toBe(false);
  });

  it("FREE, trial places full: waiting list action; already on the list: no action", () => {
    expect(view({ canTrial: true, full: true }).action).toBe("waitlist");
    const w = view({ canTrial: true, full: true, waitlisted: true });
    expect(w.kind).toBe("waitlisted");
    expect(w.action).toBeNull();
    expect(w.chip.label).toBe(c.chips.waitlist);
  });

  it("FREE after the trial was used: plain free plan, says so, billing off line instead of a button", () => {
    const v = view({ trialUsed: true });
    expect(v.kind).toBe("free");
    expect(v.note).toBe(c.free.usedTrial);
    expect(v.action).toBeNull();
    expect(v.billingOff).toBe(true);
    expect(v.subscribe).toBe(false);
  });

  it("TRIAL with days left; the last day reads differently; nothing is charged", () => {
    const v = view({ plan: "TRIAL", trialEndsAt: new Date("2026-11-30T12:00:00Z") });
    expect(v.kind).toBe("trial");
    expect(v.sentence).toBe("Faltam 3 dias · termina a 2026-11-30.");
    expect(v.note).toMatch(/Nada é cobrado/);
    expect(view({ plan: "TRIAL", trialEndsAt: new Date("2026-11-28T06:00:00Z") }).sentence).toMatch(/^Último dia/);
    expect(trialDaysLeft(new Date("2026-11-20T00:00:00Z"), now)).toBe(0);
  });

  it("TRIAL text never appears on an active subscription (the v1 bug)", () => {
    const v = view({ plan: "ACTIVE", currentPeriodEnd: new Date("2026-12-26T00:00:00Z") });
    expect(`${v.title} ${v.sentence}`).not.toMatch(/7 dias|grátis/i);
  });

  it("ACTIVE: renewal with amount only when Stripe confirmed and not cancelling", () => {
    const sub = { confirmed: true, cancelAtPeriodEnd: false, amountCents: 1900, currency: "EUR", periodEnd: new Date("2026-12-26T00:00:00Z") };
    expect(view({ plan: "ACTIVE", subscription: sub }).sentence).toBe("Renova a 2026-12-26 · 19.00 EUR");
    expect(view({ plan: "ACTIVE", subscription: { ...sub, amountCents: null } }).sentence).toBe("Renova a 2026-12-26");
    // Unconfirmed or cancelling: no renewal promise, only the period end.
    expect(view({ plan: "ACTIVE", subscription: { ...sub, confirmed: false } }).sentence).toBe("Período atual até 2026-12-26.");
    expect(view({ plan: "ACTIVE", subscription: { ...sub, cancelAtPeriodEnd: true } }).sentence).toBe("Período atual até 2026-12-26.");
  });

  it("ACTIVE / PAST_DUE / CANCELED: manage only when billing is ready and there is a Stripe customer", () => {
    expect(view({ plan: "ACTIVE" }).action).toBeNull();
    expect(view({ plan: "ACTIVE", billingReady: true, hasCustomer: true }).action).toBe("manage");
    expect(view({ plan: "PAST_DUE", billingReady: true, hasCustomer: true }).action).toBe("manage");
    expect(view({ plan: "PAST_DUE" }).chip.tone).toBe("warn");
    expect(view({ plan: "ACTIVE" }).subscribe).toBe(false);
  });

  it("CANCELLED shows the end date and that nothing more is charged", () => {
    const v = view({ plan: "CANCELED_UNTIL_END", currentPeriodEnd: new Date("2026-12-26T00:00:00Z") });
    expect(v.kind).toBe("canceled");
    expect(v.sentence).toBe("Manténs o SOJI Pro até 2026-12-26. Não é cobrado mais nada.");
  });

  it("read-only after the trial, and after an offered Pro ended", () => {
    const v = view({ readOnly: true, trialUsed: true });
    expect(v.kind).toBe("readOnly");
    expect(v.title).toBe(c.readOnly.title);
    expect(v.billingOff).toBe(true);
    expect(view({ readOnly: true, grantEnded: true }).title).toBe(c.readOnly.grantTitle);
    expect(view({ readOnly: true, billingReady: true }).subscribe).toBe(true);
  });

  it("granted access: no charge, nothing renews, no subscribe section", () => {
    const v = view({ plan: "ACTIVE", granted: true, grantEndsAt: new Date("2027-01-10T00:00:00Z") });
    expect(v.kind).toBe("granted");
    expect(v.title).toContain("2027-01-10");
    expect(v.subscribe).toBe(false);
    expect(v.billingOff).toBe(false);
  });

  it("every language has every state's copy", () => {
    for (const [l, cc] of Object.entries(BILLING_V2_COPY)) {
      const v = billingView(input({ plan: "TRIAL", trialEndsAt: new Date("2026-12-01T00:00:00Z") }), cc, date, money);
      expect(v.sentence.length, l).toBeGreaterThan(5);
      expect(cc.billingOff.length, l).toBeGreaterThan(10);
    }
  });
  it("trial days are calendar days in the account time zone (QA M1)", () => {
    // 23:30 in Lisbon on 27 Nov; the trial ends at 00:30 Lisbon on 29 Nov → 2 calendar days, not ceil of hours.
    const n = new Date("2026-11-27T23:30:00Z");
    const end = new Date("2026-11-29T00:30:00Z");
    expect(trialDaysLeft(end, n, "Europe/Lisbon")).toBe(2);
    // Same instants in Tokyo (UTC+9): 28 Nov 08:30 → 29 Nov 09:30 = 1 day.
    expect(trialDaysLeft(end, n, "Asia/Tokyo")).toBe(1);
    expect(trialDaysLeft(end, n, "Not/AZone")).toBe(2);
  });

  it("past due or cancelled without a way to manage here: no dead 'update your card', Help instead (QA I3)", () => {
    const p = view({ plan: "PAST_DUE" });
    expect(p.sentence).toBe(c.pastDue.sentenceNoManage);
    expect(p.sentence).not.toMatch(/cartão/);
    expect(p.help).toBe(true);
    const k = view({ plan: "CANCELED_UNTIL_END", currentPeriodEnd: new Date("2026-12-26T00:00:00Z") });
    expect(k.note).toBe(c.noManage);
    expect(k.help).toBe(true);
    expect(view({ plan: "PAST_DUE", billingReady: true, hasCustomer: true }).help).toBe(false);
  });

  it("active without a period end says the plan is active (QA M3)", () => {
    expect(view({ plan: "ACTIVE" }).sentence).toBe(c.active.noEnd);
  });

  it("an offered access never hides a paid subscription; it becomes a note (QA M4)", () => {
    const sub = { confirmed: true, cancelAtPeriodEnd: false, amountCents: 1900, currency: "EUR", periodEnd: new Date("2026-12-26T00:00:00Z") };
    const v = view({ plan: "ACTIVE", granted: true, grantEndsAt: new Date("2027-01-10T00:00:00Z"), hasCustomer: true, billingReady: true, subscription: sub });
    expect(v.kind).toBe("active");
    expect(v.sentence).toMatch(/^Renova/);
    expect(v.action).toBe("manage");
    expect(v.note).toContain("2027-01-10");
  });
});
