import { describe, expect, it } from "vitest";
import {
  addDays,
  chestOpen,
  clampGoal,
  dayDelta,
  dayIn,
  emptyDay,
  followupAllowed,
  goalFor,
  hourIn,
  isActiveDay,
  levelOf,
  LOW_XP_DAILY_CAP,
  missionProgress,
  missionsFor,
  pathNodes,
  pausedDays,
  pausedNow,
  pauseAllowed,
  pauseDaysUsed,
  expiredPause,
  pauseUntil,
  closeExpired,
  reachMilestones,
  readPauses,
  rejectionTip,
  reminderDecision,
  replay,
  stageSignals,
  stageXp,
  streakCalendar,
  suggestedGoal,
  togglePause,
  weekOf,
  weeksRun,
  withGoal,
  xpOfDays,
  XP_RULES,
  type DayRow,
} from "./engine";

const row = (day: string, p: Partial<DayRow> = {}): DayRow => ({ ...emptyDay(day), ...p });
const rows = (...r: DayRow[]) => new Map(r.map((x) => [x.day, x]));
const active = (day: string) => row(day, { views: 3, lowXp: 6 });
const goal3 = () => 3;

describe("XP from the daily summary (APP-554 fix 1)", () => {
  it("quality XP in full, low-value XP capped per day, chest bonus", () => {
    expect(xpOfDays([row("2026-12-01", { qualityXp: 30, lowXp: 100, bonusXp: 15 })])).toBe(30 + LOW_XP_DAILY_CAP + 15);
    expect(xpOfDays([row("2026-12-01", { lowXp: 50 }), row("2026-12-02", { lowXp: 50 })])).toBe(2 * LOW_XP_DAILY_CAP);
  });

  it("each ledger kind adds the right counters; undo subtracts the same", () => {
    expect(dayDelta("apply_cv", 30, 1, true)).toMatchObject({ qualityXp: 30, quality: 1, applyCv: 1, statusLogs: 1 });
    expect(dayDelta("apply_confirmed", 20, 1)).toMatchObject({ qualityXp: 20, quality: 1, statusLogs: 1 });
    expect(dayDelta("apply_confirmed", 20, 1).applyCv).toBeUndefined();
    // Bulk application without a CV: no XP, no goal, but a status for the streak.
    expect(dayDelta("apply_bulk", 0, 0)).toEqual({ statusLogs: 1 });
    expect(dayDelta("view", 2, 0)).toEqual({ lowXp: 2, views: 1 });
    expect(dayDelta("rejection", 20, 1)).toMatchObject({ rejections: 1, quality: 1 });
    expect(dayDelta("chest", 15, 0)).toEqual({ bonusXp: 15 });
  });

  it("stage XP once per application for the highest stage; Oferta after Entrevista adds only the difference", () => {
    expect(stageXp("interview", false)).toEqual({ xp: 40, quality: 1 });
    expect(stageXp("offer", true)).toEqual({ xp: 10, quality: 0 });
    expect(stageXp("offer", false)).toEqual({ xp: 50, quality: 1 });
  });

  it("I1: stage XP needs a listing or job link and an application older than 24 h", () => {
    const at = new Date("2026-12-02T12:00:00Z");
    const old = new Date("2026-11-30T12:00:00Z");
    expect(stageSignals({ listingOpenedAt: null, jobSlug: null, createdAt: old }, at)).toBe(false);
    expect(stageSignals({ listingOpenedAt: null, jobSlug: "job-1", createdAt: old }, at)).toBe(true);
    expect(stageSignals({ listingOpenedAt: old, jobSlug: null, createdAt: new Date("2026-12-02T00:00:00Z") }, at)).toBe(false);
  });

  it("I3: follow-up only on Candidatada / Sem resposta, 5+ days after applying, once per 7 days", () => {
    const applied = new Date("2026-11-25T10:00:00Z");
    expect(followupAllowed({ status: "APPLIED", appliedAt: applied }, null, "2026-12-01", "Europe/Lisbon")).toBe(true);
    expect(followupAllowed({ status: "APPLIED", appliedAt: applied }, null, "2026-11-28", "Europe/Lisbon")).toBe(false);
    expect(followupAllowed({ status: "SAVED", appliedAt: null }, null, "2026-12-01", "Europe/Lisbon")).toBe(false);
    expect(followupAllowed({ status: "REJECTED", appliedAt: applied }, null, "2026-12-01", "Europe/Lisbon")).toBe(false);
    expect(followupAllowed({ status: "NO_REPLY", appliedAt: applied }, "2026-11-28", "2026-12-01", "Europe/Lisbon")).toBe(false);
    expect(followupAllowed({ status: "NO_REPLY", appliedAt: applied }, "2026-11-24", "2026-12-01", "Europe/Lisbon")).toBe(true);
  });

  it("levels", () => {
    expect(levelOf(0)).toMatchObject({ level: 1, from: 0, to: 100, progress: 0 });
    expect(levelOf(175)).toMatchObject({ level: 2, progress: 50 });
    expect(levelOf(3200).level).toBe(10);
    expect(levelOf(4000).level).toBe(11);
  });
});

describe("Replay: streak, freezes, weekly goal", () => {
  it("counts active days in a row; today pending does not break it; 3 views make a day active", () => {
    const r = replay({ startedDay: "2026-11-28", today: "2026-12-01", rows: rows(active("2026-11-28"), active("2026-11-29"), active("2026-11-30")), paused: new Set(), goalFor: goal3 });
    expect(r).toMatchObject({ streak: 3, todayDone: false });
    expect(isActiveDay(row("x", { views: 2 }))).toBe(false);
    expect(isActiveDay(row("x", { views: 3 }))).toBe(true);
  });

  it("the streak starts at the first day of the game (nothing judged backwards)", () => {
    const r = replay({ startedDay: "2026-11-30", today: "2026-12-01", rows: rows(active("2026-11-20"), active("2026-11-30")), paused: new Set(), goalFor: goal3 });
    expect(r.streak).toBe(1);
  });

  it("meeting the weekly goal earns a freeze; a missed day spends it and the streak stays", () => {
    // Mon–Wed active with 3 quality actions on Wed (goal 3 met → +1 freeze); Thu missed; Fri active.
    const r = replay({
      startedDay: "2026-11-23",
      today: "2026-11-28",
      rows: rows(active("2026-11-23"), active("2026-11-24"), row("2026-11-25", { quality: 3, qualityXp: 75 }), active("2026-11-27")),
      paused: new Set(),
      goalFor: goal3,
    });
    expect(r.frozen.has("2026-11-26")).toBe(true);
    expect(r.freezes).toBe(0);
    expect(r.streak).toBe(4);
    expect(r.met.get("2026-11-23")).toBe("2026-11-25");
  });

  it("no freezes: a missed day ends the streak, and a broken streak never burns freezes", () => {
    const r = replay({ startedDay: "2026-11-26", today: "2026-12-01", rows: rows(active("2026-11-26")), paused: new Set(), goalFor: goal3 });
    expect(r.streak).toBe(0);
    expect(r.frozen.size).toBe(0);
  });

  it("M1: at 2 freezes, meeting the goal does not 'earn' one", () => {
    const q = (d: string) => row(d, { quality: 3, qualityXp: 60, views: 3 });
    const r = replay({ startedDay: "2026-11-16", today: "2026-12-01", rows: rows(q("2026-11-16"), q("2026-11-23"), q("2026-11-30"), ...["17", "18", "19", "20", "21", "22", "24", "25", "26", "27", "28", "29"].map((d) => active(`2026-11-${d}`))), paused: new Set(), goalFor: goal3 });
    expect(r.freezes).toBe(2);
    expect(r.met.has("2026-11-30")).toBe(true);
    expect(r.earnedThisWeek).toBe(false);
  });

  it("goal history: a goal change applies from that week on, never backwards", () => {
    const h = withGoal(withGoal([], "2026-11-16", 2), "2026-11-30", 5);
    expect(goalFor(h, "2026-11-09", 3)).toBe(3);
    expect(goalFor(h, "2026-11-23", 3)).toBe(2);
    expect(goalFor(h, "2026-12-07", 3)).toBe(5);
    expect(clampGoal(0)).toBe(1);
    expect(clampGoal(99)).toBe(30);
    expect(suggestedGoal("stable", "now")).toBe(5);
    expect(suggestedGoal("extra", null)).toBe(2);
  });

  it("week rollover: Sunday counts for the old week, Monday for the new one", () => {
    expect(weekOf("2026-12-06")).toBe("2026-11-30");
    expect(weekOf("2026-12-07")).toBe("2026-12-07");
    const r = replay({ startedDay: "2026-11-30", today: "2026-12-07", rows: rows(row("2026-12-06", { quality: 1 }), row("2026-12-07", { quality: 1 })), paused: new Set(), goalFor: () => 2 });
    expect(r.met.size).toBe(0);
    expect(r.weekQuality).toBe(1);
  });

  it("the day comes from the account's time zone", () => {
    const at = new Date("2026-12-06T23:30:00Z");
    expect(dayIn("Europe/Lisbon", at)).toBe("2026-12-06");
    expect(dayIn("Asia/Tokyo", at)).toBe("2026-12-07");
    expect(dayIn("Not/AZone", at)).toBe("2026-12-06");
    expect(hourIn("Asia/Tokyo", at)).toBe(8);
  });
});

describe("Pauses (I7, M6)", () => {
  const tz = "Europe/Lisbon";
  it("a day is paused only when the pause covered the whole local day", () => {
    // On at 21:00, off at 08:00 next day: no full day covered.
    const evening = [{ from: "2026-11-25T21:00:00Z", to: "2026-11-26T08:00:00Z" }];
    expect([...pausedDays(readPauses(evening), tz, "2026-11-20", "2026-11-30")]).toEqual([]);
    // On Tuesday evening, off Friday morning: Wednesday and Thursday covered.
    const trip = [{ from: "2026-11-24T20:00:00Z", to: "2026-11-27T08:00:00Z" }];
    expect([...pausedDays(readPauses(trip), tz, "2026-11-20", "2026-11-30")]).toEqual(["2026-11-25", "2026-11-26"]);
  });

  it("touching periods (a pause and a hidden period) merge to cover a day", () => {
    const p = readPauses([
      { from: "2026-11-24T20:00:00Z", to: "2026-11-25T12:00:00Z", kind: "pause" },
      { from: "2026-11-25T12:00:00Z", to: "2026-11-26T06:00:00Z", kind: "hidden" },
    ]);
    expect([...pausedDays(p, tz, "2026-11-20", "2026-11-30")]).toEqual(["2026-11-25"]);
  });

  it("history is kept in full (no cap) and toggling opens/closes by kind", () => {
    let p = readPauses([]);
    for (let i = 0; i < 15; i++) {
      p = togglePause(p, new Date(Date.UTC(2026, 0, 1 + i * 3, 20)), true);
      p = togglePause(p, new Date(Date.UTC(2026, 0, 3 + i * 3, 8)), false);
    }
    expect(p).toHaveLength(15);
    p = togglePause(p, new Date("2026-12-01T10:00:00Z"), true, "hidden");
    expect(p.filter((x) => x.to == null)).toHaveLength(1);
    expect(p.at(-1)?.kind).toBe("hidden");
  });

  it("R2-I5: a pause lasts at most 4 weeks; after that it no longer covers days and is closed by the bell", () => {
    const p = readPauses([{ from: "2026-10-01T10:00:00Z", to: null }]);
    const now = new Date("2026-12-01T10:00:00Z");
    const days = pausedDays(p, tz, "2026-09-25", "2026-12-01", now);
    expect(days.has("2026-10-15")).toBe(true);
    expect(days.has("2026-10-29")).toBe(false);
    expect(days.size).toBeLessThanOrEqual(28);
    expect(pausedNow(p, now)).toBe(false);
    expect(expiredPause(p, now)).not.toBeNull();
    expect(pausedNow(p, new Date("2026-10-20T10:00:00Z"))).toBe(true);
    expect(pauseUntil(p, new Date("2026-10-20T10:00:00Z"), tz)).toBe("2026-10-29");
  });

  it("R2-I5: at most 8 paused weeks in a rolling 12 months", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const two = readPauses([
      { from: "2026-03-01T00:00:00Z", to: "2026-03-29T00:00:00Z" },
      { from: "2026-06-01T00:00:00Z", to: "2026-06-29T00:00:00Z" },
    ]);
    expect(pauseDaysUsed(two, now)).toBe(56);
    expect(pauseAllowed(two, now)).toBe(false);
    expect(pauseAllowed(two.slice(0, 1), now)).toBe(true);
    // A year later the old pauses are out of the window.
    expect(pauseAllowed(two, new Date("2027-07-01T00:00:00Z"))).toBe(true);
  });

  it("R3-M1: a pause never runs past the allowance left when it started", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    // 55 days already used: the new pause may last 1 day only.
    const p = readPauses([
      { from: "2026-03-01T00:00:00Z", to: "2026-03-29T00:00:00Z" },
      { from: "2026-06-01T00:00:00Z", to: "2026-06-28T00:00:00Z" },
      { from: "2026-11-30T00:00:00Z", to: null },
    ]);
    expect(pauseDaysUsed(p, now)).toBe(56);
    expect(pausedNow(p, now)).toBe(false);
    expect(pauseUntil(p, new Date("2026-11-30T12:00:00Z"), tz)).toBe("2026-12-01");
  });

  it("R3-M2: hiding freezes with no limit and never uses the allowance", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const p = readPauses([{ from: "2026-09-01T10:00:00Z", to: null, kind: "hidden" }]);
    expect(pauseDaysUsed(p, now)).toBe(0);
    expect(pausedNow(p, now)).toBe(true);
    expect(pausedDays(p, tz, "2026-09-01", "2026-11-30", now).size).toBeGreaterThan(80);
    expect(pauseAllowed(p, now)).toBe(true);
    expect(expiredPause(p, now)).toBeNull();
  });

  it("R3-M3: an expired open pause is closed (idempotent) and never blocks a new one", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const old = readPauses([{ from: "2026-10-01T10:00:00Z", to: null }]);
    const closed = closeExpired(old, now);
    expect(closed[0]!.to).toBe("2026-10-29T10:00:00.000Z");
    expect(closeExpired(readPauses(closed), now)[0]!.to).toBe("2026-10-29T10:00:00.000Z");
    const next = togglePause(old, now, true);
    expect(next).toHaveLength(2);
    expect(pausedNow(readPauses(next), now)).toBe(true);
  });

  it("R2-I5: activity on a paused day never grows the streak", () => {
    const r = replay({ startedDay: "2026-11-23", today: "2026-11-28", rows: rows(active("2026-11-23"), active("2026-11-24"), active("2026-11-25"), active("2026-11-26"), active("2026-11-27")), paused: new Set(["2026-11-25", "2026-11-26"]), goalFor: goal3 });
    expect(r.streak).toBe(3);
  });

  it("paused days keep the streak without adding to it", () => {
    const r = replay({ startedDay: "2026-11-23", today: "2026-11-28", rows: rows(active("2026-11-23"), active("2026-11-24"), active("2026-11-27")), paused: new Set(["2026-11-25", "2026-11-26"]), goalFor: goal3 });
    expect(r.streak).toBe(3);
    expect(r.frozen.size).toBe(0);
  });

  it("weeks in a row: a paused week is neutral; one missed week per month is the automatic pause", () => {
    const met = new Map([["2026-11-02", "x"], ["2026-11-09", "x"], ["2026-11-23", "x"], ["2026-11-30", "x"]]);
    // 16 Nov missed: the November automatic pause keeps the run.
    expect(weeksRun({ firstWeek: "2026-11-02", thisWeek: "2026-12-07", met, paused: new Set() }).best).toBe(4);
    // A second missed week in November breaks it.
    const met2 = new Map([["2026-11-02", "x"], ["2026-11-23", "x"], ["2026-11-30", "x"]]);
    expect(weeksRun({ firstWeek: "2026-11-02", thisWeek: "2026-12-07", met: met2, paused: new Set() }).best).toBe(2);
    // ... unless that week was paused (3+ full days).
    const paused = new Set(["2026-11-16", "2026-11-17", "2026-11-18"]);
    expect(weeksRun({ firstWeek: "2026-11-02", thisWeek: "2026-12-07", met: met2, paused }).best).toBe(3);
  });
});

describe("Plural rules (R3-M5)", () => {
  it("uses the language's plural rules", async () => {
    const { GAME_COPY, pluralGame } = await import("../copy-gamification");
    expect(pluralGame(1, GAME_COPY.pt.bar.streak, "pt")).toBe("1 dia seguido");
    expect(pluralGame(2, GAME_COPY.pt.bar.streak, "pt")).toBe("2 dias seguidos");
    expect(pluralGame(1, GAME_COPY.en.bar.streak, "en")).toBe("1 day in a row");
    expect(pluralGame(1, GAME_COPY.es.missions.coach.zeroStreak, "es")).toMatch(/^¡1 día seguido!/);
    expect(pluralGame(0, GAME_COPY.pt.bar.streak, "pt")).toBe("0 dias seguidos");
  });
});

describe("Missions, chest, reminder, milestones, path, rejection, calendar", () => {
  it("3 missions a day, stable, always the 'com CV' application (G5)", () => {
    const a = missionsFor("2026-12-01");
    expect(a).toHaveLength(3);
    expect(a).toContain("quality1");
    expect(new Set(a).size).toBe(3);
    expect(missionsFor("2026-12-01")).toEqual(a);
  });

  it("the 'com CV' mission needs an application with a CV linked at confirmation", () => {
    expect(missionProgress(["quality1"], row("d", { quality: 1 }))[0]!.done).toBe(0);
    expect(missionProgress(["quality1"], row("d", { quality: 1, applyCv: 1 }))[0]!.done).toBe(1);
    expect(chestOpen(missionProgress(["view3", "quality1", "cv"], row("d", { views: 3, applyCv: 1, cv: 1 })))).toBe(true);
    expect(chestOpen(missionProgress(["view3", "quality1", "cv"], row("d", { views: 3, applyCv: 1 })))).toBe(false);
  });

  it("reminder: once a day from the chosen hour, never when done, paused or hidden, stops after 3 misses", () => {
    const base = { today: "2026-12-01", hour: 19, reminderHour: 18, reminderDay: null, misses: 0, lastActiveDay: null, paused: false, hidden: false };
    expect(reminderDecision(base)).toEqual({ send: true, misses: 0 });
    expect(reminderDecision({ ...base, hour: 17 }).send).toBe(false);
    expect(reminderDecision({ ...base, reminderDay: "2026-12-01" }).send).toBe(false);
    expect(reminderDecision({ ...base, lastActiveDay: "2026-12-01" }).send).toBe(false);
    expect(reminderDecision({ ...base, paused: true }).send).toBe(false);
    expect(reminderDecision({ ...base, hidden: true }).send).toBe(false);
    expect(reminderDecision({ ...base, reminderDay: "2026-11-30", misses: 0 })).toEqual({ send: true, misses: 1 });
    expect(reminderDecision({ ...base, reminderDay: "2026-11-30", misses: 2 })).toEqual({ send: false, misses: 3 });
    expect(reminderDecision({ ...base, reminderDay: "2026-11-28", misses: 3, lastActiveDay: "2026-11-29" })).toEqual({ send: true, misses: 0 });
  });

  it("milestones: reached once, queued in order (M4), never twice", () => {
    const a = reachMilestones({}, [], ["first-interview", "first-offer"], "2026-12-01");
    expect(a.queue).toEqual(["first-interview", "first-offer"]);
    const b = reachMilestones(a.reached, [], ["first-offer"], "2026-12-02");
    expect(b.changed).toBe(false);
  });

  it("path: done nodes, one current, the rest 'por alcançar' (G3)", () => {
    expect(pathNodes(new Set(["first-application"])).map((n) => n.state)).toEqual(["current", "done", "todo", "todo", "todo"]);
  });

  it("rejection tip follows the pattern (3 at the same stage)", () => {
    expect(rejectionTip([{ from: "APPLIED" }])).toBe("general");
    expect(rejectionTip([{ from: "INTERVIEW" }, { from: "INTERVIEW" }, { from: "INTERVIEW" }])).toBe("interview");
    expect(rejectionTip([{ from: "TEST" }, { from: "TEST" }, { from: "TEST" }])).toBe("test");
  });

  it("calendar marks active, frozen, paused, missed and future days", () => {
    const cal = streakCalendar("2026-12-02", 2, rows(active("2026-11-30")), new Set(["2026-11-29"]), new Set(["2026-11-27"]), "2026-11-24");
    const flat = Object.fromEntries(cal.flat().map((d) => [d.day, d.state]));
    expect(flat["2026-11-23"]).toBe("future");
    expect(flat["2026-11-26"]).toBe("missed");
    expect(flat["2026-11-27"]).toBe("paused");
    expect(flat["2026-11-29"]).toBe("frozen");
    expect(flat["2026-11-30"]).toBe("active");
    expect(flat["2026-12-02"]).toBe("today");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(XP_RULES.apply_bulk.xp).toBe(0);
  });
});
