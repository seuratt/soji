import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

const sync = vi.hoisted(() => ({ isApp: true, synced: [] as unknown[] }));
vi.mock("@/lib/app/billing-sync", () => ({ isAppSubscription: () => sync.isApp, syncSubscription: async (s: unknown) => void sync.synced.push(s) }));
const reversed = vi.hoisted(() => [] as unknown[][]);
vi.mock("@/lib/app/invites/service", () => ({ inviteInvoiceReversed: async (...a: unknown[]) => { reversed.push(a); return "none"; } }));
import { canonicalEmail, checkMx, classifyPending, looksLikeTypo, type MxState } from "./merge-pending";
import { cycleOf, segmentsOf, targetOf } from "@/lib/app/subscription-extensions";
import { addMonth, appRefundWork, revokeFounderBonus, bonusDeadline, bonusDeadlineText, bonusDecision, billingPhase, bonusPromised, type BonusInput } from "@/lib/app/founder-bonus";
import { renderLaunchMail, LAUNCH_MAIL } from "./launch-mail";
import { activeSince } from "./idle-seats";
import { BF_END, group1Closed, honoursGroup1 } from "./black-friday";
import { PRO_COPY } from "./copy";

/** APP-555 founders launch: pure parts (no database, no DNS, no Stripe). */
const BEFORE = new Date("2026-11-29T12:00:00Z");
const AFTER = new Date("2026-12-01T09:00:00Z");

describe("D1 helpers", () => {
  it("group 1 honours every sign-up saved until 30/11 23:59 Lisbon, and is shown closed after it", () => {
    expect(honoursGroup1(new Date(BF_END.getTime() - 1))).toBe(true);
    expect(honoursGroup1(BF_END)).toBe(false);
    expect(group1Closed(AFTER)).toBe(true);
    expect(group1Closed(BEFORE)).toBe(false);
  });
  it("every /pro language has the closed-group line and the honoured-seat lines", () => {
    for (const [l, c] of Object.entries(PRO_COPY)) {
      expect(c.hero.group1Closed, l).toMatch(/30/);
      expect(c.confirm.seatHonoured, l).toContain("{seat}");
      expect(c.mail.alreadySeatHonoured, l).toContain("{seat}");
      expect(c.confirm.seatHonoured, l).not.toContain("{total}");
      expect(c.pricing.lead, l).not.toMatch(/\b50\b.*\b19\b.*\b50\b/);
    }
    expect(PRO_COPY.pt.hero.group1Closed).toBe("Grupo 1 fechado · lugares guardados até 30/11 honrados");
  });
});

describe("merge dry run (D2/D3)", () => {
  const row = (id: string, email: string, consentAt: Date) => ({ id, email, consentAt, createdAt: consentAt });
  it("splits by sign-up date and flags format, typos, duplicates and domains without MX", () => {
    const mx = new Map<string, MxState>([["example.test", "ok"], ["gmail.com", "ok"], ["nomx.test", "none"], ["slow.test", "unknown"]]);
    const plan = classifyPending(
      [
        row("a", "ana@example.test", BEFORE),
        row("b", "bad email@example.test", BEFORE),
        row("c", "rui@gmial.com", BEFORE),
        row("d", "j.o.a.o+pro@gmail.com", AFTER),
        row("e", "x@nomx.test", AFTER),
        row("f", "y@slow.test", AFTER),
        row("g", "ANA@example.test", AFTER),
        row("h", "zed@example.test", AFTER),
      ],
      ["joao@gmail.com"],
      mx,
    );
    const by = Object.fromEntries(plan.map((p) => [p.id, p]));
    expect(by.a).toMatchObject({ group: 1, flags: [] });
    expect(by.b.flags).toContain("format");
    expect(by.c.flags).toContain("typo");
    expect(by.d).toMatchObject({ group: 2 });
    expect(by.d.flags).toContain("duplicate"); // same Gmail mailbox as a confirmed row
    expect(by.e.flags).toEqual(["no_mx"]);
    expect(by.f.flags).toEqual(["mx_unknown"]);
    expect(by.g.flags).toEqual(["duplicate"]); // case alone is not "format" (M9); same mailbox as "a", signed up later
    expect(by.h).toMatchObject({ group: 2, flags: [], mx: "ok" });
  });
  it("a confirmation link still valid (< 72 h) is left for the person to confirm (M2)", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const fresh = { ...row("fresh", "f@example.test", BEFORE), tokenAt: new Date("2026-12-09T13:00:00Z") };
    const old = { ...row("old", "o@example.test", BEFORE), tokenAt: new Date("2026-12-07T11:00:00Z") };
    const plan = classifyPending([fresh, old], [], new Map(), now);
    expect(plan.find((p) => p.id === "fresh")?.flags).toEqual(["link_valid"]);
    expect(plan.find((p) => p.id === "old")?.flags).toEqual([]);
  });
  it("two pending rows for one mailbox: the earliest sign-up stays", () => {
    const plan = classifyPending([row("late", "maria+x@example.test", AFTER), row("early", "maria@example.test", BEFORE)], [], new Map());
    expect(plan.map((p) => [p.id, p.flags])).toEqual([["early", []], ["late", ["duplicate"]]]);
    expect(plan[0].mx).toBe("skipped");
  });
  it("canonical form and typo list", () => {
    expect(canonicalEmail("J.Silva+bf@GoogleMail.com")).toBe("jsilva@gmail.com");
    expect(canonicalEmail("j.silva@outlook.com")).toBe("j.silva@outlook.com");
    expect(looksLikeTypo("hotmial.com")).toBe(true);
    expect(looksLikeTypo("empresa.con")).toBe(true);
    expect(looksLikeTypo("gmail.com")).toBe(false);
  });
  it("MX lookups go through the injected resolver only (fake here): answers, missing domains, timeouts", async () => {
    const calls: string[] = [];
    const fake = async (d: string) => {
      calls.push(d);
      if (d === "ok.test") return [{ exchange: "mx.ok.test" }];
      if (d === "null.test") return [{ exchange: "." }];
      if (d === "gone.test") throw Object.assign(new Error("x"), { code: "ENOTFOUND" });
      return new Promise<{ exchange: string }[]>(() => {}); // never answers
    };
    const out = await checkMx(["ok.test", "ok.test", "null.test", "gone.test", "hang.test"], fake, 30);
    expect(Object.fromEntries(out)).toEqual({ "ok.test": "ok", "null.test": "none", "gone.test": "none", "hang.test": "unknown" });
    expect(calls.sort()).toEqual(["gone.test", "hang.test", "null.test", "ok.test"]);
  });
});

describe("free month (D4/D5)", () => {
  const row = { id: "row1", wave: 1, consentAt: BEFORE, forfeitedAt: null, bonusAppliedAt: null };
  const base: BonusInput = {
    billingReason: "subscription_create", row, seatId: "row1", group: "1", interval: "month", status: "active", cancelAtPeriodEnd: false,
    paidAt: new Date("2026-12-10T10:00:00Z"), windowEndsAt: null, periodEnd: Date.UTC(2027, 0, 10) / 1000,
  };
  it("monthly → next charge one month later by default, coupon only when chosen; yearly → 13-month year", () => {
    expect(bonusDecision(base)).toEqual({ apply: "extend", trialEnd: Date.UTC(2027, 1, 10) / 1000 });
    expect(bonusDecision({ ...base, monthlyMode: "coupon" })).toEqual({ apply: "coupon" });
    expect(bonusDecision({ ...base, interval: "year", periodEnd: Date.UTC(2027, 11, 10) / 1000 })).toEqual({ apply: "extend", trialEnd: Date.UTC(2028, 0, 10) / 1000 });
  });
  it("addMonth clamps to the month's last day", () => {
    expect(addMonth(Date.UTC(2027, 0, 31, 8) / 1000)).toBe(Date.UTC(2027, 1, 28, 8) / 1000);
    expect(addMonth(Date.UTC(2027, 11, 15) / 1000)).toBe(Date.UTC(2028, 0, 15) / 1000);
  });
  it("no bonus: renewals, group 2, signed up after 30/11, released seat, already applied, other seat", () => {
    expect(bonusDecision({ ...base, billingReason: "subscription_cycle" })).toEqual({ skip: "not_first_invoice" });
    expect(bonusDecision({ ...base, billingReason: "subscription_update" })).toEqual({ skip: "not_first_invoice" });
    expect(bonusDecision({ ...base, row: { ...row, wave: 2 } })).toEqual({ skip: "not_eligible" });
    expect(bonusDecision({ ...base, row: { ...row, consentAt: AFTER } })).toEqual({ skip: "not_eligible" });
    expect(bonusDecision({ ...base, row: { ...row, forfeitedAt: AFTER } })).toEqual({ skip: "not_eligible" });
    expect(bonusDecision({ ...base, row: { ...row, bonusAppliedAt: AFTER } })).toEqual({ skip: "already" });
    expect(bonusDecision({ ...base, seatId: "none" })).toEqual({ skip: "seat_mismatch" });
    expect(bonusDecision({ ...base, seatId: undefined, group: "1" })).toMatchObject({ apply: "extend" }); // legacy checkout
    expect(bonusDecision({ ...base, row: null })).toEqual({ skip: "no_row" });
  });
  it("first payment after the founder window, or cancelled before the 2nd month: no bonus", () => {
    expect(bonusDecision({ ...base, windowEndsAt: new Date("2026-12-10T09:59:59Z") })).toEqual({ skip: "after_window" });
    expect(bonusDecision({ ...base, windowEndsAt: new Date("2026-12-10T10:00:00Z") })).toMatchObject({ apply: "extend" });
    expect(bonusDecision({ ...base, cancelAtPeriodEnd: true })).toEqual({ skip: "canceling" });
    expect(bonusDecision({ ...base, status: "canceled" })).toEqual({ skip: "not_active" });
  });
  it("deadline from the account's own trial dates, whatever the e-mail switch (M8)", () => {
    const trialEndsAt = new Date("2026-12-14T10:00:00Z");
    expect(bonusDeadline({ trialEndsAt, founderWindowEndsAt: null })?.toISOString()).toBe("2026-12-17T10:00:00.000Z");
    expect(bonusDeadline({ trialEndsAt: null, trialUsedAt: new Date("2026-12-07T10:00:00Z"), founderWindowEndsAt: null })?.toISOString()).toBe("2026-12-17T10:00:00.000Z");
    expect(bonusDeadline({ trialEndsAt, founderWindowEndsAt: new Date("2026-12-18T09:00:00Z") })?.toISOString()).toBe("2026-12-18T09:00:00.000Z");
    expect(bonusDeadline({ trialEndsAt: null, founderWindowEndsAt: null })).toBeNull();
    expect(bonusDeadlineText({ trialEndsAt, founderWindowEndsAt: null }, "pt", "Europe/Lisbon")).toMatch(/17 de dezembro/);
    expect(bonusDeadlineText(null, "pt", null, "3 dias depois do fim dos teus 7 dias de teste")).toBe("3 dias depois do fim dos teus 7 dias de teste");
  });
  it("plan page promise follows the same row rules, and stops after the person's deadline", () => {
    const acc = { trialEndsAt: new Date("2026-12-14T10:00:00Z"), founderWindowEndsAt: null };
    expect(bonusPromised(row, acc, new Date("2026-12-17T09:00:00Z"))).toBe(true);
    expect(bonusPromised(row, acc, new Date("2026-12-17T11:00:00Z"))).toBe(false);
    expect(bonusPromised(row)).toBe(true);
    expect(bonusPromised({ ...row, bonusAppliedAt: AFTER })).toBe(false);
    expect(bonusPromised({ ...row, consentAt: AFTER })).toBe(false);
    expect(bonusPromised(null)).toBe(false);
  });
});

describe("launch e-mail (prepared, never sent here)", () => {
  const links = { app: "https://example.test/app", leave: "https://example.test/pt/pro/confirm/abc", privacy: "https://example.test/pt/privacy" };
  it("PT group 1: why, seat past 50, free month, and the leave link", () => {
    const m = renderLaunchMail({ locale: "pt", wave: 1, seat: 63, consentAt: BEFORE }, links);
    expect(m.subject).toBe(LAUNCH_MAIL.pt.subject);
    expect(m.text).toContain("29 de novembro de 2026");
    expect(m.text).toContain("lugar 63 do grupo 1");
    expect(m.text).toContain("se subscreveres até 3 dias depois do fim dos teus 7 dias de teste, pagas o 1.º mês e o 2.º é por nossa conta");
    expect(m.text).toContain("Cancelar ou pedir reembolso no 1.º mês retira-o");
    expect(m.text).toContain(links.privacy);
    expect(m.text).toContain("13 meses");
    expect(m.text).toContain(links.leave);
    expect(m.html).toContain(`href="${links.leave}"`);
  });
  it("EN/ES group 2: no free month; other languages fall back to English", () => {
    const en = renderLaunchMail({ locale: "en", wave: 2, seat: 4, consentAt: AFTER }, links);
    expect(en.text).toContain("seat 4 in group 2");
    expect(en.text).not.toContain("2nd is on us");
    const es = renderLaunchMail({ locale: "es", wave: 1, seat: 2, consentAt: BEFORE }, links);
    expect(es.text).toContain("si te suscribes hasta 3 días después del fin de tus 7 días de prueba");
    const dated = renderLaunchMail({ locale: "en", wave: 1, seat: 3, consentAt: BEFORE }, links, { trialEndsAt: new Date("2026-12-14T10:00:00Z"), founderWindowEndsAt: null, timezone: "Europe/Lisbon" });
    expect(dated.text).toMatch(/if you subscribe by 17 December/);
    expect(renderLaunchMail({ locale: "fr", wave: 2, seat: 1, consentAt: AFTER }, links).subject).toBe(LAUNCH_MAIL.en.subject);
  });
  it("escapes the HTML", () => {
    const m = renderLaunchMail({ locale: "en", wave: 2, seat: 1, consentAt: AFTER }, { app: "https://x.test/?a=1&b=2", leave: links.leave, privacy: links.privacy });
    expect(m.html).toContain("a=1&amp;b=2");
  });
});

describe("idle admin seats (switch off by default)", () => {
  const launch = new Date("2026-12-10T00:00:00Z");
  it("active = account created or seen after the launch", () => {
    expect(activeSince(null, launch)).toBe(false);
    expect(activeSince({ createdAt: new Date("2026-12-01"), lastSeenAt: null }, launch)).toBe(false);
    expect(activeSince({ createdAt: new Date("2026-12-01"), lastSeenAt: new Date("2026-12-11") }, launch)).toBe(true);
    expect(activeSince({ createdAt: new Date("2026-12-12"), lastSeenAt: null }, launch)).toBe(true);
  });
});

describe("free month taken back on an early cancel or refund (I1, fake Stripe)", () => {
  const paidUntil = Date.UTC(2027, 0, 10) / 1000;
  const fake = () => {
    const update = vi.fn(async (id: string, params: Record<string, unknown>) => ({ id, ...params }) as unknown as Stripe.Subscription);
    return { stripe: { subscriptions: { update } } as unknown as Pick<Stripe, "subscriptions">, update };
  };
  const sub = (extra: Record<string, unknown> = {}) =>
    ({ id: "sub_1", status: "trialing", cancel_at_period_end: true, cancel_at: null, trial_end: Date.UTC(2027, 1, 10) / 1000, metadata: { founderBonus: "month", founderBonusPaidUntil: String(paidUntil) }, ...extra }) as unknown as Stripe.Subscription;
  const inMonth1 = new Date("2027-01-05T00:00:00Z");
  it("cancel in month 1 → the renewal goes back to the paid date, no proration", async () => {
    const { stripe, update } = fake();
    expect(await revokeFounderBonus(sub(), stripe, "cancel", inMonth1)).not.toBeNull();
    expect(update).toHaveBeenCalledWith("sub_1", { trial_end: paidUntil, proration_behavior: "none", metadata: { founderBonus: "removed", founderBonusRemoved: "cancel" } }, { idempotencyKey: `soji555_revoke_sub_1_${paidUntil}` });
  });
  it("a cancel_at later than the paid date is brought back to it", async () => {
    const { stripe, update } = fake();
    await revokeFounderBonus(sub({ cancel_at_period_end: false, cancel_at: Date.UTC(2027, 1, 10) / 1000 }), stripe, "cancel", inMonth1);
    expect(update.mock.calls[0][1]).toMatchObject({ trial_end: paidUntil, cancel_at: paidUntil });
  });
  it("cancel during the free month, no cancel at all, or already removed → nothing", async () => {
    const { stripe, update } = fake();
    expect(await revokeFounderBonus(sub(), stripe, "cancel", new Date("2027-01-15T00:00:00Z"))).toBeNull();
    expect(await revokeFounderBonus(sub({ cancel_at_period_end: false }), stripe, "cancel", inMonth1)).toBeNull();
    expect(await revokeFounderBonus(sub({ metadata: { founderBonus: "removed", founderBonusPaidUntil: String(paidUntil) } }), stripe, "cancel", inMonth1)).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });
  it("refund in month 1 without cancelling → bonus removed; coupon mode → the unused coupon is removed", async () => {
    const { stripe, update } = fake();
    await revokeFounderBonus(sub({ cancel_at_period_end: false }), stripe, "refund", inMonth1);
    expect(update.mock.calls[0][1]).toMatchObject({ trial_end: paidUntil, metadata: { founderBonusRemoved: "refund" } });
    await revokeFounderBonus(sub({ status: "active", trial_end: null, cancel_at_period_end: false }), stripe, "refund", inMonth1);
    expect(update.mock.calls[1][1]).toMatchObject({ discounts: "" });
  });
});

describe("refund work shared by both webhook paths (round 2)", () => {
  const paidUntil = Math.floor(Date.now() / 1000) + 10 * 86_400;
  const subscription = { id: "sub_r", status: "trialing", cancel_at_period_end: false, cancel_at: null, trial_end: paidUntil + 30 * 86_400, metadata: { founderBonus: "month", founderBonusPaidUntil: String(paidUntil) } };
  const fakeStripe = (withInvoice = true) => {
    const update = vi.fn(async (id: string, params: Record<string, unknown>) => ({ id, ...params }));
    return {
      update,
      stripe: {
        invoicePayments: { list: async () => ({ data: withInvoice ? [{ invoice: "in_1" }] : [] }) },
        invoices: { retrieve: async () => ({ id: "in_1", parent: { subscription_details: { subscription: "sub_r" } } }) },
        subscriptions: { retrieve: async () => subscription, update },
      } as unknown as Parameters<typeof appRefundWork>[1],
    };
  };
  it("a SOJI Pro subscription payment: removes the free month and resyncs", async () => {
    sync.isApp = true;
    sync.synced.length = 0;
    const { stripe, update } = fakeStripe();
    const work = await appRefundWork("pi_1", stripe);
    expect(work).toBeTypeOf("function");
    await work!();
    expect(update.mock.calls[0][1]).toMatchObject({ trial_end: paidUntil, metadata: { founderBonusRemoved: "refund" } });
    expect(sync.synced).toHaveLength(1);
    // Invites (07/12): the same refund is passed to the invite void check, with the invoice id.
    expect(reversed.at(-1)?.slice(0, 2)).toEqual([expect.any(String), "refunded"]);
  });
  it("round 2: a partial refund keeps the founder free month and only reaches the invite check", async () => {
    sync.isApp = true;
    sync.synced.length = 0;
    const { stripe, update } = fakeStripe();
    const work = await appRefundWork("pi_1", stripe, new Date(), false);
    await work!();
    expect(update).not.toHaveBeenCalled();
    expect(sync.synced).toHaveLength(0);
    expect(reversed.at(-1)?.slice(0, 2)).toEqual([expect.any(String), "refunded"]);
  });
  it("another product, or a payment without an invoice: no work", async () => {
    sync.isApp = false;
    expect(await appRefundWork("pi_1", fakeStripe().stripe)).toBeNull();
    sync.isApp = true;
    expect(await appRefundWork("pi_1", fakeStripe(false).stripe)).toBeNull();
  });
});

describe("founder free month and invite days together (r3)", () => {
  const P = new Date("2027-01-10T00:00:00Z"); // end of the paid first month
  const M = new Date("2027-02-10T00:00:00Z"); // + 1 month
  const at = (iso: string) => new Date(iso);
  it("ledger: cycle, derived target and segments; labels and MRR phase come only from the ledger and the founder row", () => {
    const p = P.getTime() / 1000;
    const month = (M.getTime() - P.getTime()) / 1000;
    const row = (id: string, kind: string, seconds: number, at: number, removedAt: Date | null = null) => ({ id, kind, ref: id, paidEnd: P, seconds, appliedAt: new Date(at), removedAt });
    const bonusFirst = [row("b", "BONUS", month, 1), row("i", "INVITE", 7 * 86_400, 2)];
    const c = cycleOf(p + month + 7 * 86_400, bonusFirst);
    expect([c.paidEnd, targetOf(c)]).toEqual([p, p + month + 7 * 86_400]);
    expect(segmentsOf(c).map((x) => [x.kind, x.from - p])).toEqual([["BONUS", 0], ["INVITE", month]]);
    // A lost write (end still at the paid date + month) belongs to the same cycle and is repaired to the derived target.
    expect(targetOf(cycleOf(p + month, bonusFirst))).toBe(p + month + 7 * 86_400);
    // After the renewal the end is past the extended cycle: a new cycle with nothing in it.
    expect(cycleOf(p + month + 7 * 86_400 + 30 * 86_400, bonusFirst)).toEqual({ paidEnd: p + month + 37 * 86_400, active: [] });
    const info = (rows: ReturnType<typeof row>[], removed = false) => {
      const cy = cycleOf(targetOf(cycleOf(p, rows)) || p, rows);
      const segments = segmentsOf(cy);
      return { segments, paidEnd: cy.paidEnd, inviteDays: segments.filter((x) => x.kind === "INVITE").length * 7, bonusRemoved: removed };
    };
    const a = info(bonusFirst);
    expect(billingPhase({ status: "trialing", now: at("2027-01-05"), ...a })).toBe("paid");
    expect(billingPhase({ status: "trialing", now: at("2027-01-20"), ...a })).toBe("free");
    expect(billingPhase({ status: "trialing", now: at("2027-02-12"), ...a })).toBe("invite");
    const b = info([row("i", "INVITE", 7 * 86_400, 1), row("b", "BONUS", month, 2)]);
    expect(billingPhase({ status: "trialing", now: at("2027-01-12"), ...b })).toBe("invite");
    expect(billingPhase({ status: "trialing", now: at("2027-01-20"), ...b })).toBe("free");
    const removed = info([row("b", "BONUS", month, 1, at("2027-01-04")), row("i", "INVITE", 7 * 86_400, 2)], true);
    expect(billingPhase({ status: "trialing", now: at("2027-01-05"), ...removed })).toBe("removed");
    expect(billingPhase({ status: "trialing", now: at("2027-01-12"), ...removed })).toBe("invite");
    // "trialing" with no ledger and no founder row is never a free month
    expect(billingPhase({ status: "trialing", now: at("2027-01-20"), segments: [], paidEnd: null, inviteDays: 0, bonusRemoved: false })).toBeNull();
  });
  it("removal takes off only the bonus window, keeping invite days granted before or after it", async () => {
    const update = vi.fn(async (id: string, params: Record<string, unknown>) => ({ id, ...params }) as unknown as Stripe.Subscription);
    const stripe = { subscriptions: { update } } as unknown as Pick<Stripe, "subscriptions">;
    const p = P.getTime() / 1000;
    const seconds = (M.getTime() - P.getTime()) / 1000;
    const sub = (trialEnd: number) => ({ id: "sub_x", status: "trialing", cancel_at_period_end: true, cancel_at: null, trial_end: trialEnd, items: { data: [{ current_period_end: trialEnd }] }, metadata: { founderBonus: "month", founderBonusPaidUntil: String(p), founderBonusSeconds: String(seconds) } }) as unknown as Stripe.Subscription;
    await revokeFounderBonus(sub(M.getTime() / 1000 + 7 * 86_400), stripe, "cancel", at("2027-01-05"));
    expect(update.mock.calls[0][1]).toMatchObject({ trial_end: p + 7 * 86_400 });
    await revokeFounderBonus(sub(p + 7 * 86_400 + seconds), stripe, "cancel", at("2027-01-05")); // invite first, then bonus
    expect(update.mock.calls[1][1]).toMatchObject({ trial_end: p + 7 * 86_400 });
    // A retry after success: Stripe already says "removed" → no second call.
    const done = { ...sub(p + 7 * 86_400), metadata: { founderBonus: "removed", founderBonusPaidUntil: String(p) } } as unknown as Stripe.Subscription;
    expect(await revokeFounderBonus(done, stripe, "cancel", at("2027-01-05"))).toBeNull();
    expect(update).toHaveBeenCalledTimes(2);
  });
});

