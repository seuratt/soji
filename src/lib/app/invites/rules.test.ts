import { describe, expect, it } from "vitest";
import {
  INVITE_VOID_DAYS,
  inviteRowState,
  inviteUrl,
  isReferralCode,
  monthStart,
  monthsSummary,
  normalizeEmail,
  paymentDecision,
  qualifyingInvoice,
  readSignals,
  REFERRAL_MONTHLY_LIMIT,
  shareLinks,
  voidDecision,
  withSignal,
} from "./rules";
import { inviteCardVisible, INVITE_CARD_KEY } from "./card";
import { invitesMode } from "./service";
import { inviteCodeFromMetadata, inviteCookieFromRequest } from "../gamification/invite-cookie";
import { INVITES_COPY } from "../copy-invites";

const h = (c: string) => c.repeat(64).slice(0, 64);
const DAY = 86_400_000;

describe("invites · payment decision", () => {
  const sig = { ip: [h("a")], device: [h("b")] };
  it("same IP AND same device → never; the same IP or the same device alone counts (round 3, Pedro: colleagues, family)", () => {
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: h("a"), deviceHash: h("b") }, rewardedThisMonth: 0 })).toEqual({ ok: false, reason: "same_person" });
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: h("a"), deviceHash: null }, rewardedThisMonth: 0 })).toEqual({ ok: true });
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: h("a"), deviceHash: h("z") }, rewardedThisMonth: 0 })).toEqual({ ok: true });
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: null, deviceHash: h("b") }, rewardedThisMonth: 0 })).toEqual({ ok: true });
  });
  it("round 3 (QA M1): the same mailbox as the inviter or another paying friend → same person", () => {
    const base = { inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d"), emailHash: h("m") }, rewardedThisMonth: 0 };
    expect(paymentDecision({ ...base, taken: { cards: [], customers: [], emails: [h("m")] } })).toEqual({ ok: false, reason: "same_person" });
    expect(paymentDecision({ ...base, taken: { cards: [], customers: [], emails: [h("n")] } })).toEqual({ ok: true });
    expect(paymentDecision({ ...base, invitee: { ...base.invitee, emailHash: null }, taken: { cards: [], customers: [], emails: [h("m")] } })).toEqual({ ok: true });
  });
  it("normalizeEmail: lowercase, no +tag, no dots for gmail/googlemail only", () => {
    expect(normalizeEmail("Ana.Silva+soji@GMail.com")).toBe("anasilva@gmail.com");
    expect(normalizeEmail(" a.n.a.silva@googlemail.com ")).toBe("anasilva@gmail.com");
    expect(normalizeEmail("Ana.Silva+x@outlook.com")).toBe("ana.silva@outlook.com");
    expect(normalizeEmail("+tag@gmail.com")).toBeNull();
    expect(normalizeEmail("nope")).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });
  it("the 4th paying friend in a month waits; same person is decided before the limit", () => {
    expect(REFERRAL_MONTHLY_LIMIT).toBe(3);
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: 2 })).toEqual({ ok: true });
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: 3 })).toEqual({ ok: false, reason: "monthly_limit" });
    expect(paymentDecision({ inviterSignals: sig, invitee: { ipHash: h("a"), deviceHash: h("b") }, rewardedThisMonth: 3 })).toEqual({ ok: false, reason: "same_person" });
  });
  it("round 2: the same card or Stripe customer as the inviter or another paying friend never counts, before the limit", () => {
    const base = { inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: 0 };
    const taken = { cards: [h("card-1")], customers: [h("cus-1")] };
    expect(paymentDecision({ ...base, payment: { card: h("card-1"), customer: h("cus-9") }, taken })).toEqual({ ok: false, reason: "same_payment" });
    expect(paymentDecision({ ...base, payment: { card: h("card-9"), customer: h("cus-1") }, taken })).toEqual({ ok: false, reason: "same_payment" });
    expect(paymentDecision({ ...base, payment: { card: h("card-9"), customer: h("cus-9") }, taken })).toEqual({ ok: true });
    expect(paymentDecision({ ...base, payment: { card: null, customer: null }, taken })).toEqual({ ok: true });
    expect(paymentDecision({ ...base, rewardedThisMonth: 3, payment: { card: h("card-1"), customer: null }, taken })).toEqual({ ok: false, reason: "same_payment" });
    // Same person still comes first.
    expect(paymentDecision({ ...base, invitee: { ipHash: h("a"), deviceHash: h("b") }, payment: { card: h("card-1"), customer: null }, taken })).toEqual({ ok: false, reason: "same_person" });
  });
  it("only an invoice that paid money qualifies; the month starts on the 1st (UTC)", () => {
    expect(qualifyingInvoice({ amountPaid: 1900 })).toBe(true);
    expect(qualifyingInvoice({ amountPaid: 0 })).toBe(false);
    expect(qualifyingInvoice({ amountPaid: null })).toBe(false);
    expect(monthStart(new Date("2026-12-31T23:59:00Z")).toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("invites · refund and dispute", () => {
  const paidAt = new Date("2026-12-01T10:00:00Z");
  const base = { status: "REWARDED", invoiceRef: "in_1", refundedInvoice: "in_1", paidAt, applied: false, started: false };
  it("within 14 days a kept month is voided; after 14 days it stays", () => {
    expect(INVITE_VOID_DAYS).toBe(14);
    expect(voidDecision({ ...base, at: new Date(paidAt.getTime() + 13 * DAY) })).toBe("void");
    expect(voidDecision({ ...base, at: new Date(paidAt.getTime() + 14 * DAY) })).toBe("void");
    expect(voidDecision({ ...base, at: new Date(paidAt.getTime() + 14 * DAY + 1) })).toBe("late");
  });
  it("a month already put on a renewal is voided until it starts, then it is used", () => {
    expect(voidDecision({ ...base, applied: true, started: false, at: new Date(paidAt.getTime() + DAY) })).toBe("void");
    expect(voidDecision({ ...base, applied: true, started: true, at: new Date(paidAt.getTime() + DAY) })).toBe("used");
  });
  it("another invoice, an already rejected row or no invoice → nothing; a waiting (deferred) row is voided", () => {
    const at = new Date(paidAt.getTime() + DAY);
    expect(voidDecision({ ...base, refundedInvoice: "in_2", at })).toBe("none");
    expect(voidDecision({ ...base, refundedInvoice: null, at })).toBe("none");
    expect(voidDecision({ ...base, status: "REJECTED", at })).toBe("none");
    expect(voidDecision({ ...base, status: "PENDING", at })).toBe("none");
    expect(voidDecision({ ...base, status: "DEFERRED", at })).toBe("void");
  });
});

describe("invites · what the inviter sees", () => {
  const r = (p: Partial<Parameters<typeof inviteRowState>[0]>) => inviteRowState({ status: "PENDING", reason: null, appliedAt: null, paidAt: null, months: null, days: null, ...p });
  it("states, with the reason when it did not count", () => {
    expect(r({})).toEqual({ state: "signed_up" });
    expect(r({ status: "DEFERRED", paidAt: new Date(), reason: "monthly_limit" })).toEqual({ state: "paid", waiting: "monthly_limit" });
    // Older deferred rows (7-day rule) never paid: still "signed up".
    expect(r({ status: "DEFERRED", reason: "trial" })).toEqual({ state: "signed_up" });
    expect(r({ status: "REWARDED", months: 1 })).toEqual({ state: "rewarded", applied: false, days: null });
    expect(r({ status: "REWARDED", months: 1, appliedAt: new Date() })).toEqual({ state: "rewarded", applied: true, days: null });
    expect(r({ status: "REWARDED", days: 7 })).toEqual({ state: "rewarded", applied: true, days: 7 });
    for (const reason of ["same_person", "same_payment", "refunded", "disputed", "deleted", "inactive"] as const) expect(r({ status: "REJECTED", reason })).toEqual({ state: "not_counted", reason });
    expect(r({ status: "REJECTED", reason: "weird" })).toEqual({ state: "not_counted", reason: "other" });
  });
  it("months earned, applied and kept (old 7-day rows are not months)", () => {
    expect(monthsSummary([
      { status: "REWARDED", months: 1, appliedAt: new Date() },
      { status: "REWARDED", months: 1, appliedAt: null },
      { status: "REWARDED", months: null, appliedAt: null },
      { status: "REJECTED", months: 1, appliedAt: null },
    ])).toEqual({ earned: 2, applied: 1, kept: 1 });
  });
  it("every row state and reason has copy in pt, en and es", () => {
    for (const l of ["pt", "en", "es"] as const) {
      const c = INVITES_COPY[l].page;
      for (const k of ["same_person", "same_payment", "refunded", "disputed", "deleted", "inactive", "other"] as const) expect(c.reasons[k].trim()).not.toBe("");
      expect(c.rules.length).toBe(INVITES_COPY.pt.page.rules.length);
    }
  });
});

describe("invites · links, switch and card", () => {
  it("link and share links (only links; the text promises nothing to the friend)", () => {
    expect(inviteUrl("https://x.test", "en", "ABCD2345")).toBe("https://x.test/app/register?ref=ABCD2345");
    expect(inviteUrl("https://x.test", "pt", "ABCD2345")).toBe("https://x.test/pt/app/register?ref=ABCD2345");
    const s = shareLinks("https://x.test/app/register?ref=ABCD2345", "Hi:", "SOJI");
    expect(s.whatsapp).toBe("https://wa.me/?text=Hi%3A%20https%3A%2F%2Fx.test%2Fapp%2Fregister%3Fref%3DABCD2345");
    expect(s.linkedin).toBe("https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fx.test%2Fapp%2Fregister%3Fref%3DABCD2345");
    expect(s.email.startsWith("mailto:?subject=SOJI&body=")).toBe(true);
    for (const l of ["pt", "en", "es"] as const) {
      const t = `${INVITES_COPY[l].page.shareText} ${INVITES_COPY[l].page.shareSubject}`.toLowerCase();
      for (const bad of ["grátis", "gratis", "free", "desconto", "discount", "descuento", "mês", "month", "mes "]) expect(t, `${l}: ${bad}`).not.toContain(bad);
    }
  });
  it("switch: off by default; on + billing off = launch; on + billing on = live; dev override", () => {
    expect(invitesMode({ appInvites: false, billingEnabled: true }, { env: "production" })).toBe("off");
    expect(invitesMode({ appInvites: true, billingEnabled: false }, { env: "production" })).toBe("launch");
    expect(invitesMode({ appInvites: true, billingEnabled: true }, { env: "production" })).toBe("live");
    expect(invitesMode({ appInvites: false, billingEnabled: false }, { env: "production", query: "on" })).toBe("off");
    expect(invitesMode({ appInvites: false, billingEnabled: false }, { env: "development", query: "on" })).toBe("live");
    expect(invitesMode({ appInvites: true, billingEnabled: true }, { env: "development", query: "off" })).toBe("off");
  });
  it("Hoje card: only live and not closed", () => {
    expect(inviteCardVisible("live", null)).toBe(true);
    expect(inviteCardVisible("live", { seen: [INVITE_CARD_KEY] })).toBe(false);
    expect(inviteCardVisible("launch", null)).toBe(false);
    expect(inviteCardVisible("off", null)).toBe(false);
  });
  it("landing cookie, metadata, signals and code format (APP-554 phase-2 backend, reused)", () => {
    expect(inviteCookieFromRequest("/pt/app/register", "ABCD2345")).toBe("ABCD2345");
    expect(inviteCookieFromRequest("/app/register/", "ABCD2345")).toBe("ABCD2345");
    expect(inviteCookieFromRequest("/pt/app/login", "ABCD2345")).toBeNull();
    expect(inviteCookieFromRequest("/pt/app/register", "abcd")).toBeNull();
    expect(inviteCodeFromMetadata({ ref: "ABCD2345", name: "x" })).toBe("ABCD2345");
    expect(inviteCodeFromMetadata({ ref: "abcd2345" })).toBeNull();
    expect(readSignals({ ip: ["1.2.3.4", h("a")], device: "x" })).toEqual({ ip: [h("a")], device: [] });
    let s = { ip: [] as string[], device: [] as string[] };
    for (let i = 0; i < 12; i++) s = withSignal(s, h(String(i % 10)), null);
    expect(s.ip).toHaveLength(10);
    expect(isReferralCode("ABCD2345")).toBe(true);
    expect(isReferralCode("ABCD1O45")).toBe(false);
  });
});
