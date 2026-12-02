import { describe, expect, it } from "vitest";
import { canonicalEmail, checkMx, classifyPending, looksLikeTypo, type MxState } from "./merge-pending";
import { addMonth, bonusDecision, bonusPromised, type BonusInput } from "@/lib/app/founder-bonus";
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
    expect(by.g.flags).toContain("format"); // not lower-cased: never stored that way by the form
    expect(by.h).toMatchObject({ group: 2, flags: [], mx: "ok" });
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
  it("plan page promise follows the same row rules", () => {
    expect(bonusPromised(row)).toBe(true);
    expect(bonusPromised({ ...row, bonusAppliedAt: AFTER })).toBe(false);
    expect(bonusPromised({ ...row, consentAt: AFTER })).toBe(false);
    expect(bonusPromised(null)).toBe(false);
  });
});

describe("launch e-mail (prepared, never sent here)", () => {
  const links = { app: "https://example.test/app", leave: "https://example.test/pt/pro/confirm/abc" };
  it("PT group 1: why, seat past 50, free month, and the leave link", () => {
    const m = renderLaunchMail({ locale: "pt", wave: 1, seat: 63, consentAt: BEFORE }, links);
    expect(m.subject).toBe(LAUNCH_MAIL.pt.subject);
    expect(m.text).toContain("29 de novembro de 2026");
    expect(m.text).toContain("lugar 63 do grupo 1");
    expect(m.text).toContain("o 2.º é por nossa conta");
    expect(m.text).toContain("13 meses");
    expect(m.text).toContain(links.leave);
    expect(m.html).toContain(`href="${links.leave}"`);
  });
  it("EN/ES group 2: no free month; other languages fall back to English", () => {
    const en = renderLaunchMail({ locale: "en", wave: 2, seat: 4, consentAt: AFTER }, links);
    expect(en.text).toContain("seat 4 in group 2");
    expect(en.text).not.toContain("2nd is on us");
    const es = renderLaunchMail({ locale: "es", wave: 1, seat: 2, consentAt: BEFORE }, links);
    expect(es.text).toContain("el 2.º corre de nuestra cuenta");
    expect(renderLaunchMail({ locale: "fr", wave: 2, seat: 1, consentAt: AFTER }, links).subject).toBe(LAUNCH_MAIL.en.subject);
  });
  it("escapes the HTML", () => {
    const m = renderLaunchMail({ locale: "en", wave: 2, seat: 1, consentAt: AFTER }, { app: "https://x.test/?a=1&b=2", leave: links.leave });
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
