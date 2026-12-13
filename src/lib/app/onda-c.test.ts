import { describe, expect, it } from "vitest";
import { activationDue, followupApps, funnel, isoWeek, nextStep, ondaCOn, pauseEnd, renewalDue, seenStale, todayThree } from "./onda-c";
import { buildOndaCMail } from "./onda-c-mail";
import { getEntitlement } from "./entitlements";

const H = 3_600_000;
const D = 24 * H;
const t0 = new Date("2026-12-14T10:00:00Z");

describe("Onda C switch", () => {
  const s = (ondaC: "off" | "preview" | "on", list: string[] = []) => ({ ondaC, ondaCPreview: list });
  it("off, preview list, on", () => {
    expect(ondaCOn(s("off"), { email: "a@x.pt" }, { env: "production" })).toBe(false);
    expect(ondaCOn(s("preview", ["a@x.pt"]), { email: "A@x.pt " }, { env: "production" })).toBe(true);
    expect(ondaCOn(s("preview", ["a@x.pt"]), { email: "b@x.pt" }, { env: "production" })).toBe(false);
    expect(ondaCOn(s("on"), null, { env: "production" })).toBe(true);
  });
});

describe("activation e-mails", () => {
  const none = { cv: false, prep: false, alerts: false, applied: false };
  it("asks for the first missing step, in order", () => {
    expect(nextStep(none)).toBe("cv");
    expect(nextStep({ ...none, cv: true })).toBe("prep");
    expect(nextStep({ cv: true, prep: true, alerts: false, applied: false })).toBe("alerts");
    expect(nextStep({ cv: true, prep: true, alerts: true, applied: false })).toBe("apply");
    expect(nextStep({ cv: true, prep: true, alerts: true, applied: true })).toBeNull();
  });
  it("day 0 waits 2 hours; each day once; stale days skipped; nothing after day 8; nothing when all done", () => {
    const sent = new Set<string>();
    expect(activationDue(t0, new Date(t0.getTime() + H), sent, none)).toBeNull();
    expect(activationDue(t0, new Date(t0.getTime() + 3 * H), sent, none)).toEqual({ day: 0, step: "cv" });
    expect(activationDue(t0, new Date(t0.getTime() + D + H), sent, none)).toEqual({ day: 1, step: "cv" });
    expect(activationDue(t0, new Date(t0.getTime() + D + H), new Set(["act_d1"]), none)).toBeNull();
    // Day 2 is between windows (day 1 grace ended, day 3 not yet): nothing.
    expect(activationDue(t0, new Date(t0.getTime() + 2 * D + 2 * H), sent, none)).toBeNull();
    expect(activationDue(t0, new Date(t0.getTime() + 7 * D + H), sent, { ...none, cv: true })).toEqual({ day: 7, step: "prep" });
    expect(activationDue(t0, new Date(t0.getTime() + 9 * D), sent, none)).toBeNull();
    expect(activationDue(t0, new Date(t0.getTime() + 3 * D + H), sent, { cv: true, prep: true, alerts: true, applied: true })).toBeNull();
  });
});

describe("follow-up", () => {
  const app = (days: number, extra: Partial<{ status: string; changed: number }> = {}) => {
    const appliedAt = new Date(t0.getTime() - days * D);
    return { id: `a${days}`, title: `Role ${days}`, company: "Co", status: extra.status ?? "APPLIED", appliedAt, updatedAt: new Date(appliedAt.getTime() + (extra.changed ?? 0)) };
  };
  it("only 7–14 days old, still applied, untouched; oldest first; at most 3", () => {
    const list = [app(3), app(8), app(10), app(15), app(9, { status: "INTERVIEW" }), app(12, { changed: 2 * D }), app(13), app(11)];
    expect(followupApps(list, t0).map((a) => a.id)).toEqual(["a13", "a11", "a10"]);
  });
  it("ISO week", () => {
    expect(isoWeek(new Date("2026-12-14T10:00:00Z"))).toBe("2026-W51");
    expect(isoWeek(new Date("2027-01-01T10:00:00Z"))).toBe("2026-W53");
  });
});

describe("renewal notice", () => {
  const end = new Date(t0.getTime() + 2 * D);
  it("3 days before an active, not ending, not paused plan; one kind per period", () => {
    expect(renewalDue({ plan: "ACTIVE", currentPeriodEnd: end }, t0)).toBe(`renew_${end.toISOString().slice(0, 10)}`);
    expect(renewalDue({ plan: "ACTIVE", currentPeriodEnd: new Date(t0.getTime() + 5 * D) }, t0)).toBeNull();
    expect(renewalDue({ plan: "CANCELED_UNTIL_END", currentPeriodEnd: end }, t0)).toBeNull();
    expect(renewalDue({ plan: "ACTIVE", currentPeriodEnd: end, pausedUntil: new Date(t0.getTime() + 30 * D) }, t0)).toBeNull();
  });
});

describe("3 jobs today", () => {
  const job = (slug: string, ageDays: number) => ({ slug, createdAt: new Date(t0.getTime() - ageDays * D).toISOString() });
  it("new ones first, then a daily rotation, never more than 3, never outside the fits", () => {
    const fits = [job("a", 10), job("b", 1), job("c", 20), job("d", 30), job("e", 40)];
    const today = todayThree(fits, t0);
    expect(today).toHaveLength(3);
    expect(today[0].slug).toBe("b");
    expect(new Set(today.map((j) => j.slug)).size).toBe(3);
    const tomorrow = todayThree(fits, new Date(t0.getTime() + D));
    expect(tomorrow.map((j) => j.slug)).not.toEqual(today.map((j) => j.slug));
    expect(todayThree([job("x", 1)], t0).map((j) => j.slug)).toEqual(["x"]);
  });
  it("a strong fit always beats a newer weaker one", () => {
    const rank = (j: { slug: string }) => (j.slug.startsWith("s") ? 3 : 1);
    const fits = [job("s1", 30), job("s2", 40), job("w1", 1), job("w2", 1), job("w3", 1)];
    const got = todayThree(fits, t0, rank).map((j) => j.slug);
    expect(got.slice(0, 2).sort()).toEqual(["s1", "s2"]);
    expect(got[2].startsWith("w")).toBe(true);
  });
});

describe("pause", () => {
  it("ends the same day N months later, clamped to the month's end", () => {
    expect(pauseEnd(new Date("2027-01-31T09:00:00Z"), 1).toISOString()).toBe("2027-02-28T09:00:00.000Z");
    expect(pauseEnd(new Date("2026-12-14T09:00:00Z"), 3).toISOString()).toBe("2027-03-14T09:00:00.000Z");
  });
  it("a paused subscription is not paid while it lasts, and the data stays readable", () => {
    const a = { plan: "ACTIVE", trialEndsAt: null, trialUsedAt: t0, currentPeriodEnd: new Date(t0.getTime() + 20 * D), cvChecksMonth: null, cvChecksUsed: 0 };
    expect(getEntitlement(a, t0).paid).toBe(true);
    const p = getEntitlement({ ...a, pausedUntil: new Date(t0.getTime() + 30 * D) }, t0);
    expect(p.paid).toBe(false);
    expect(p.readOnly).toBe(true);
    expect(p.paused).toBe(true);
    expect(getEntitlement({ ...a, pausedUntil: new Date(t0.getTime() - D) }, t0).paid).toBe(true);
  });
  it("last seen is written at most once an hour", () => {
    expect(seenStale(null, t0)).toBe(true);
    expect(seenStale(new Date(t0.getTime() - 30 * 60_000), t0)).toBe(false);
    expect(seenStale(new Date(t0.getTime() - H), t0)).toBe(true);
  });
});

describe("retention funnel", () => {
  it("came back on day 2 / day 7 counts only accounts old enough", () => {
    const row = (age: number, backAfter: number | null) => ({
      createdAt: new Date(t0.getTime() - age * D), lastSeenAt: backAfter == null ? null : new Date(t0.getTime() - age * D + backAfter * D),
      profile: true, cv: false, prep: false, applied: false, alerts: false, checkout: false, paid: false,
    });
    const f = funnel([row(10, 8), row(3, 1.5), row(1, null), row(8, 0.1)], t0);
    expect(f.accounts).toBe(4);
    expect(f.profile).toBe(4);
    expect([f.back2, f.eligible2]).toEqual([2, 3]);
    expect([f.back7, f.eligible7]).toEqual([1, 2]);
  });
});

describe("Onda C e-mails", () => {
  it("signed by Pedro with the response time; renewal with and without a known amount", () => {
    const r = buildOndaCMail("pt", { kind: "renew", date: "20 de dezembro", priceCents: 1900 });
    expect(r.subject).toBe("O SOJI Pro renova a 20 de dezembro");
    expect(r.text).toMatch(/cobramos 19\s?€/);
    expect(r.text).toContain("Pedro, fundador da SOJI");
    expect(r.text).toContain("24 horas úteis");
    const n = buildOndaCMail("pt", { kind: "renew", date: "20 de dezembro", priceCents: null });
    expect(n.text).not.toContain("{price}");
    expect(n.text).toContain("cobramos por mais um período");
  });
  it("follow-up lists the applications and gives a message ready to copy", () => {
    const m = buildOndaCMail("en", { kind: "followup", name: "Ana", apps: [{ title: "Data Annotator", company: "Acme", days: 9, date: "5 December" }] });
    expect(m.text).toContain("Data Annotator · Acme (applied 9 days ago)");
    expect(m.text).toContain("I applied for the Data Annotator role on 5 December");
    expect(m.text).toContain("Ana");
  });
  it("activation e-mail per step; abandoned checkout with the monthly price", () => {
    expect(buildOndaCMail("es", { kind: "act", step: "prep" }).subject).toBe("Tu primera candidatura, lista en 2 minutos");
    expect(buildOndaCMail("pt", { kind: "checkout", priceCents: 1900 }).text).toMatch(/19\s?€ por mês/);
  });
});
