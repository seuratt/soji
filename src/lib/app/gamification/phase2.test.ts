import { describe, expect, it } from "vitest";
import {
  aggregatePeers,
  closeStandings,
  isMonday,
  isReferralCode,
  leagueWeek,
  leagueXp,
  liveOrder,
  nextTier,
  peerGroupKey,
  PEER_K,
  pseudonymFor,
  readSignals,
  referralDecision,
  REFERRAL_MONTHLY_LIMIT,
  weekSummary,
  withSignal,
} from "./phase2";
import { emptyDay, isActiveDay, type DayRow } from "./engine";
import { GAME2_COPY, summaryEmailBlock } from "../copy-gamification-2";
import { forYouBody } from "../weekly/for-you";

const row = (day: string, p: Partial<DayRow> = {}): DayRow => ({ ...emptyDay(day), ...p });
const h = (c: string) => c.repeat(64).slice(0, 64);

describe("Leagues (APP-554 phase 2)", () => {
  it("one reference week: Monday 00:00 Europe/Lisbon", () => {
    expect(leagueWeek(new Date("2026-12-06T23:30:00Z"))).toBe("2026-11-30"); // Sunday 23:30 in Lisbon
    expect(leagueWeek(new Date("2026-12-07T00:30:00Z"))).toBe("2026-12-07");
  });

  it("pseudonym and avatar come from the id and the week, never the name; a new week gives a new one", () => {
    const a = pseudonymFor("acc1", "2026-11-30");
    expect(a).toEqual(pseudonymFor("acc1", "2026-11-30"));
    expect(a.pseudonym).toMatch(/^\S+ \d{2}$/);
    expect(pseudonymFor("acc1", "2026-12-07").pseudonym === a.pseudonym && pseudonymFor("acc1", "2026-12-07").avatar === a.avatar).toBe(false);
  });

  it("league XP is quality XP of the week only (no views, saves or chest)", () => {
    const rows = [row("2026-11-30", { qualityXp: 30, lowXp: 20, bonusXp: 15 }), row("2026-12-06", { qualityXp: 25 }), row("2026-12-07", { qualityXp: 99 })];
    expect(leagueXp(rows, "2026-11-30")).toBe(55);
  });

  it("close: top 20 % up, bottom 20 % down with 10+ competitors; paused keep their place; small leagues stay", () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, xp: (10 - i) * 10, paused: false }));
    const s = closeStandings([...ten, { id: "p", xp: 500, paused: true }], 3);
    expect(s.filter((x) => x.outcome === "up").map((x) => x.id)).toEqual(["m0", "m1"]);
    expect(s.filter((x) => x.outcome === "down").map((x) => x.id)).toEqual(["m8", "m9"]);
    expect(s.find((x) => x.id === "p")).toMatchObject({ rank: null, outcome: "paused" });
    expect(closeStandings(ten.slice(0, 9), 3).every((x) => x.outcome === "stay")).toBe(true);
    // Never above 5 or below 1; nobody goes up with 0 XP.
    expect(closeStandings(ten, 5).some((x) => x.outcome === "up")).toBe(false);
    expect(closeStandings(ten, 1).some((x) => x.outcome === "down")).toBe(false);
    expect(closeStandings(ten.map((m) => ({ ...m, xp: 0 })), 2).some((x) => x.outcome === "up")).toBe(false);
    expect(nextTier(5, "up")).toBe(5);
    expect(nextTier(1, "down")).toBe(1);
    expect(nextTier(2, "paused")).toBe(2);
  });

  it("live order: ranked by XP, paused at the end without a place", () => {
    const o = liveOrder([{ id: "a", xp: 10, paused: false }, { id: "b", xp: 30, paused: false }, { id: "c", xp: 99, paused: true }]);
    expect(o.map((x) => [x.id, x.rank])).toEqual([["b", 1], ["a", 2], ["c", null]]);
  });
});

describe("Anonymous comparison (k ≥ 20)", () => {
  it("group key: profession/area + level + kind of work; no area → no group", () => {
    expect(peerGroupKey({ professionEsco: "2512", seniority: "mid", workTypeMain: "remote" })).toBe("2512|mid|remote");
    expect(peerGroupKey({ profession: "  Data  Annotator ", seniority: null, workTypeMain: null })).toBe("data annotator|any|any");
    expect(peerGroupKey({ targetRoles: ["annotation", "rlhf"] })).toBe("role:annotation|any|any");
    expect(peerGroupKey({})).toBeNull();
  });

  it("only groups with 20+ distinct people who applied are kept; one decimal; interview ratio", () => {
    const people = Array.from({ length: PEER_K }, (_, i) => ({ key: "g", apps: 13, interviews: i < 13 ? 1 : 0 }));
    const out = aggregatePeers([...people, ...Array.from({ length: 19 }, () => ({ key: "small", apps: 5, interviews: 1 })), { key: "g", apps: 0, interviews: 0 }]);
    expect(out).toEqual([{ groupKey: "g", people: 20, appsPerWeek10: 10, interviewEvery: 20 }]);
    expect(aggregatePeers(Array.from({ length: 20 }, () => ({ key: "x", apps: 2, interviews: 0 })))[0]!.interviewEvery).toBeNull();
  });
});

describe("Monday summary", () => {
  it("last week in numbers and one next step (never a judgement)", () => {
    const rows = [row("2026-11-24", { quality: 2, qualityXp: 50, views: 3 }), row("2026-11-26", { quality: 1, qualityXp: 25 }), row("2026-12-01", { quality: 5 })];
    expect(weekSummary(rows, "2026-11-23", 3, isActiveDay)).toMatchObject({ done: 3, met: true, activeDays: 2, next: "keep" });
    expect(weekSummary(rows, "2026-11-23", 1, isActiveDay).next).toBe("raise");
    expect(weekSummary(rows, "2026-11-23", 5, isActiveDay)).toMatchObject({ met: false, next: "start" });
    expect(isMonday("2026-11-30")).toBe(true);
    expect(isMonday("2026-12-01")).toBe(false);
  });

  it("e-mail block and the For you body (summary between the intro and the list)", () => {
    const s = weekSummary([row("2026-11-24", { quality: 1 })], "2026-11-23", 3, isActiveDay);
    const block = summaryEmailBlock(s, "pt");
    expect(block).toContain("Fizeste 1 de 3 ações de qualidade");
    expect(block).toContain("nova oportunidade");
    expect(forYouBody("Intro", "• A", block)).toBe(`Intro\n\n${block}\n\n• A`);
    expect(forYouBody("Intro", "• A", null)).toBe("Intro\n\n• A");
  });
});

describe("Invites", () => {
  it("same IP or device hash as the inviter → never rewarded; monthly limit", () => {
    const sig = { ip: [h("a")], device: [h("b")] };
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("a"), deviceHash: null }, rewardedThisMonth: 0 })).toEqual({ ok: false, reason: "same_person" });
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("b") }, rewardedThisMonth: 0 })).toEqual({ ok: false, reason: "same_person" });
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: REFERRAL_MONTHLY_LIMIT })).toEqual({ ok: false, reason: "monthly_limit" });
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: 0 })).toEqual({ ok: true });
  });

  it("signals: only hashes, last 10, no repeats; code format", () => {
    expect(readSignals({ ip: ["1.2.3.4", h("a")], device: "x" })).toEqual({ ip: [h("a")], device: [] });
    let s = { ip: [] as string[], device: [] as string[] };
    for (let i = 0; i < 12; i++) s = withSignal(s, h(String(i % 10)), null);
    expect(s.ip).toHaveLength(10);
    expect(isReferralCode("ABCD2345")).toBe(true);
    expect(isReferralCode("abcd2345")).toBe(false);
    expect(isReferralCode("ABCD1O45")).toBe(false);
  });
});

describe("Phase 2 copy", () => {
  const flat = (o: unknown): string[] => (typeof o === "string" ? [o] : Array.isArray(o) ? o.flatMap(flat) : o && typeof o === "object" ? Object.values(o).flatMap(flat) : []);
  const keys = (o: unknown, p = ""): string[] => (o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p]);
  it("pt, en and es have the same keys; no guilt wording", () => {
    expect(keys(GAME2_COPY.en)).toEqual(keys(GAME2_COPY.pt));
    expect(keys(GAME2_COPY.es)).toEqual(keys(GAME2_COPY.pt));
    const all = flat(GAME2_COPY).join(" ").toLowerCase();
    for (const bad of ["vais perder", "falhaste", "you failed", "you'll lose", "fallaste", "vas a perder"]) expect(all).not.toContain(bad);
  });
});
