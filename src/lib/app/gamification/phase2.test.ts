import { describe, expect, it } from "vitest";
import {
  activeDaysWithin,
  aggregatePeers,
  bandRange,
  closeStandings,
  interviewBand,
  isMonday,
  isReferralCode,
  leagueWeek,
  leagueXp,
  liveOrder,
  nextTier,
  peerGroupKey,
  peerUpdateAllowed,
  planLeagues,
  pseudonymFor,
  readSignals,
  referralDecision,
  REFERRAL_MONTHLY_LIMIT,
  uniquePseudonym,
  weekSummary,
  withSignal,
} from "./phase2";
import { emptyDay, isActiveDay, type DayRow } from "./engine";
import { GAME2_COPY, summaryEmailBlock } from "../copy-gamification-2";
import { forYouBody } from "../weekly/for-you";
import { inviteCodeFromMetadata, inviteCookieFromRequest } from "./invite-cookie";

const row = (day: string, p: Partial<DayRow> = {}): DayRow => ({ ...emptyDay(day), ...p });
const h = (c: string) => c.repeat(64).slice(0, 64);

describe("Leagues (APP-554 phase 2, fix round 1)", () => {
  it("F2-M3: the league week closes Monday 12:00 UTC (Sunday has ended everywhere)", () => {
    expect(leagueWeek(new Date("2026-12-07T11:59:00Z"))).toBe("2026-11-30");
    expect(leagueWeek(new Date("2026-12-07T12:00:00Z"))).toBe("2026-12-07");
    expect(leagueWeek(new Date("2026-12-06T23:30:00Z"))).toBe("2026-11-30");
  });

  it("pseudonyms come from the id, the week and an attempt; unique inside a league (F2-M1)", () => {
    const a = pseudonymFor("acc1", "2026-11-30");
    expect(a.pseudonym).toMatch(/^\S+ \d{3}$/);
    const taken = new Set([a.pseudonym]);
    expect(uniquePseudonym("acc1", "2026-11-30", taken).pseudonym).not.toBe(a.pseudonym);
    // 2000 simulated leagues of 30: never a duplicate inside a league.
    for (let l = 0; l < 2000; l++) {
      const seen = new Set<string>();
      for (let i = 0; i < 30; i++) seen.add(uniquePseudonym(`a${l}-${i}`, "w", seen).pseudonym);
      expect(seen.size).toBe(30);
    }
  });

  it("F2-M2/F2-I2: placement is fixed at the week start, deterministic and even: 40 people → 2 leagues of 20", () => {
    const people = Array.from({ length: 40 }, (_, i) => ({ accountId: `p${i}`, tier: 5 }));
    const plan = planLeagues(people, "2026-12-07");
    expect(plan.map((p) => p.members.length)).toEqual([20, 20]);
    expect(planLeagues(people, "2026-12-07")).toEqual(plan);
    expect(planLeagues(Array.from({ length: 31 }, (_, i) => ({ accountId: `q${i}`, tier: 1 })), "w").map((p) => p.members.length)).toEqual([16, 15]);
  });

  it("league XP counts the league column only (manual applications are not in it)", () => {
    expect(leagueXp([row("2026-11-30", { qualityXp: 30, leagueXp: 0 }), row("2026-12-06", { qualityXp: 25, leagueXp: 25 }), row("2026-12-07", { leagueXp: 99 })], "2026-11-30")).toBe(25);
  });

  it("close: 20 % up / down with 10+ (size at the week start, people who left included with their frozen XP)", () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, xp: (10 - i) * 10, paused: false }));
    const s = closeStandings([...ten, { id: "p", xp: 500, paused: true }], 3);
    expect(s.filter((x) => x.outcome === "up").map((x) => x.id)).toEqual(["m0", "m1"]);
    expect(s.filter((x) => x.outcome === "down").map((x) => x.id)).toEqual(["m8", "m9"]);
    expect(s.find((x) => x.id === "p")).toMatchObject({ rank: null, outcome: "paused" });
    expect(closeStandings(ten.slice(0, 9), 3).every((x) => x.outcome === "stay")).toBe(true);
    expect(nextTier(5, "up")).toBe(5);
    expect(nextTier(1, "down")).toBe(1);
  });

  it("F2-M4 / F2R2-M1: ties share rank and outcome; 0-XP ties never go down; ties crossing a line never move", () => {
    const zeros = Array.from({ length: 10 }, (_, i) => ({ id: `z${i}`, xp: i < 6 ? 10 : 0, paused: false }));
    const a = closeStandings(zeros, 3);
    expect(a.filter((x) => x.outcome === "down")).toHaveLength(0);
    expect(new Set(a.filter((x) => x.xp === 0).map((x) => x.rank))).toEqual(new Set([7]));
    // Tie of 3 at 5 XP straddling the bottom 2: nobody in it goes down.
    const straddle = [...Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, xp: 100 - i, paused: false })), ...["t1", "t2", "t3"].map((id) => ({ id, xp: 5, paused: false }))];
    expect(closeStandings(straddle, 3).filter((x) => x.outcome === "down")).toHaveLength(0);
    // F2R2-M1: a tie that would overflow the 2 top slots does not go up (only "a" moves); a tie that fits does.
    const top = [{ id: "a", xp: 50, paused: false }, ...["b", "c"].map((id) => ({ id, xp: 40, paused: false })), ...Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, xp: 30 - i, paused: false }))];
    expect(closeStandings(top, 3).filter((x) => x.outcome === "up").map((x) => x.id)).toEqual(["a"]);
    const fits = [...["a", "b"].map((id) => ({ id, xp: 50, paused: false })), ...Array.from({ length: 8 }, (_, i) => ({ id: `r${i}`, xp: 30 - i, paused: false }))];
    expect(closeStandings(fits, 3).filter((x) => x.outcome === "up").map((x) => x.id)).toEqual(["a", "b"]);
    // A whole quiet league on the same XP never all moves up (nor down).
    expect(closeStandings(Array.from({ length: 12 }, (_, i) => ({ id: `q${i}`, xp: 20, paused: false })), 3).every((x) => x.outcome === "stay")).toBe(true);
    // F2R2-I2: the 10-person minimum counts the week-start membership (9 competing + 1 paused still move).
    const nine = Array.from({ length: 9 }, (_, i) => ({ id: `n${i}`, xp: 90 - i * 10, paused: false }));
    expect(closeStandings([...nine, { id: "pz", xp: 0, paused: true }], 3).filter((x) => x.outcome === "up").map((x) => x.id)).toEqual(["n0", "n1"]);
    // A single 0-XP last place (no tie) still goes down.
    expect(closeStandings(Array.from({ length: 10 }, (_, i) => ({ id: `u${i}`, xp: 9 - i, paused: false })), 3).find((x) => x.id === "u9")?.outcome).toBe("down");
    expect(liveOrder([{ id: "a", xp: 10, paused: false }, { id: "b", xp: 10, paused: false }]).map((x) => x.rank)).toEqual([1, 1]);
  });
});

describe("Anonymous comparison (F2-I3)", () => {
  it("groups only from controlled values (ESCO or the wizard area), never free text", () => {
    expect(peerGroupKey({ professionEsco: "2512.1", seniority: "mid", workTypeMain: "remote" })).toBe("esco:2512.1|mid|remote");
    expect(peerGroupKey({ targetRoles: ["annotation", "rlhf"] })).toBe("role:annotation|any|any");
    expect(peerGroupKey({ targetRoles: ["Free text with spaces"] })).toBeNull();
    expect(peerGroupKey({})).toBeNull();
  });

  it("19 fakes + a victim: the victim's numbers never come out exactly", () => {
    const fakes = Array.from({ length: 19 }, () => ({ key: "g", apps: 3, interviews: 0 }));
    const victim = { key: "g", apps: 10, interviews: 1 };
    const [g] = aggregatePeers([...fakes, victim]);
    expect(g!.people).toBe(20);
    expect(g!.appsPerWeek10 % 5).toBe(0); // rounded to 0.5
    expect(g!.interviewEvery).toBe(21); // "fewer than 1 in 20": no exact ratio
    // Fakes with fewer than 3 applications never count: 19 + victim < 20 → nothing.
    expect(aggregatePeers([...Array.from({ length: 19 }, () => ({ key: "g", apps: 2, interviews: 0 })), victim])).toEqual([]);
  });

  it("interview bands and suppression of small changes", () => {
    expect(interviewBand(90, 10)).toBe(8);
    expect(bandRange(8)).toEqual([8, 10]);
    expect(interviewBand(10, 0)).toBe(21);
    expect(bandRange(21)).toBeNull();
    expect(peerUpdateAllowed(null, 20)).toBe(true);
    expect(peerUpdateAllowed(20, 21)).toBe(false);
    expect(peerUpdateAllowed(20, 25)).toBe(true);
    expect(peerUpdateAllowed(25, 21)).toBe(false);
  });
});

describe("Monday summary", () => {
  it("last week in numbers, one next step; a fully paused week gets its own kind line", () => {
    const rows = [row("2026-11-24", { quality: 2, qualityXp: 50, views: 3 }), row("2026-11-26", { quality: 1, qualityXp: 25 })];
    expect(weekSummary(rows, "2026-11-23", 3, isActiveDay)).toMatchObject({ done: 3, met: true, activeDays: 2, next: "keep", paused: false });
    expect(weekSummary(rows, "2026-11-23", 5, isActiveDay)).toMatchObject({ met: false, next: "start" });
    expect(weekSummary([], "2026-11-23", 3, isActiveDay, 7).paused).toBe(true);
    expect(isMonday("2026-11-30")).toBe(true);
  });

  it("e-mail block with plurals (pt/en/es) and the paused line; For you body order", () => {
    const one = weekSummary([row("2026-11-24", { quality: 1, views: 3 })], "2026-11-23", 3, isActiveDay);
    expect(summaryEmailBlock(one, "pt")).toContain("tiveste atividade em 1 dia.");
    expect(summaryEmailBlock(one, "en")).toContain("active on 1 day.");
    expect(summaryEmailBlock(one, "es")).toContain("tuviste actividad 1 día.");
    const paused = weekSummary([], "2026-11-23", 3, isActiveDay, 7);
    expect(summaryEmailBlock(paused, "pt")).toContain("Estiveste em pausa");
    expect(summaryEmailBlock(paused, "pt")).not.toContain("começa com 1");
    expect(forYouBody("Intro", "• A", "B")).toBe("Intro\n\nB\n\n• A");
  });
});

describe("Invites", () => {
  it("same IP or device hash → never; monthly limit", () => {
    const sig = { ip: [h("a")], device: [h("b")] };
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("a"), deviceHash: null }, rewardedThisMonth: 0 })).toEqual({ ok: false, reason: "same_person" });
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: REFERRAL_MONTHLY_LIMIT })).toEqual({ ok: false, reason: "monthly_limit" });
    expect(referralDecision({ inviterSignals: sig, invitee: { ipHash: h("c"), deviceHash: h("d") }, rewardedThisMonth: 0 })).toEqual({ ok: true });
  });

  it("F2-I4: active days within the first 14 days", () => {
    const start = new Date("2026-12-01T10:00:00Z");
    const d = (s: string) => new Date(s);
    expect(activeDaysWithin([d("2026-12-01T11:00:00Z"), d("2026-12-01T12:00:00Z"), d("2026-12-05T09:00:00Z"), d("2026-12-20T09:00:00Z")], start, 14)).toBe(2);
  });

  it("F2-I5: the invite landing cookie only on the register page with a well-formed code", () => {
    expect(inviteCookieFromRequest("/pt/app/register", "ABCD2345")).toBe("ABCD2345");
    // F2R2-M2: the code kept on the pending Supabase account (confirmed on another device); anything else is ignored.
    expect(inviteCodeFromMetadata({ ref: "ABCD2345", name: "x" })).toBe("ABCD2345");
    expect(inviteCodeFromMetadata({ ref: "abcd2345" })).toBeNull();
    expect(inviteCodeFromMetadata(null)).toBeNull();
    expect(inviteCookieFromRequest("/app/register/", "ABCD2345")).toBe("ABCD2345");
    expect(inviteCookieFromRequest("/pt/app/login", "ABCD2345")).toBeNull();
    expect(inviteCookieFromRequest("/pt/app/register", "abcd")).toBeNull();
  });

  it("signals and code format", () => {
    expect(readSignals({ ip: ["1.2.3.4", h("a")], device: "x" })).toEqual({ ip: [h("a")], device: [] });
    let s = { ip: [] as string[], device: [] as string[] };
    for (let i = 0; i < 12; i++) s = withSignal(s, h(String(i % 10)), null);
    expect(s.ip).toHaveLength(10);
    expect(isReferralCode("ABCD2345")).toBe(true);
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
