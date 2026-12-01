import { describe, expect, it } from "vitest";
import {
  activeDays,
  addDays,
  chestOpen,
  clampGoal,
  creditWeeks,
  dayIn,
  deriveActions,
  fullWeek,
  hourIn,
  levelOf,
  LOW_XP_DAILY_CAP,
  missionProgress,
  missionsFor,
  pathNodes,
  readPauses,
  rejectionTip,
  reminderDecision,
  settleStreak,
  streakCalendar,
  streakOf,
  suggestedGoal,
  togglePause,
  totalXp,
  weekOf,
  weekQuality,
  weeksInARow,
  XP_RULES,
  type GameFacts,
} from "./engine";

const facts = (p: Partial<GameFacts> = {}): GameFacts => ({ apps: [], events: [], views: [], followups: [], cvDays: [], interviewPreps: [], ...p });
const ev = (id: string, applicationId: string, from: string | null, to: string, day: string) => ({ id, applicationId, from, to, day });

describe("XP (APP-554): quality only, idempotent, undo removes it", () => {
  it("an application with a CV linked gives high XP; confirmed without CV less; bulk without CV nothing", () => {
    const f = facts({
      apps: [
        { id: "a1", cvLinked: true, confirmed: false },
        { id: "a2", cvLinked: false, confirmed: true },
        { id: "a3", cvLinked: false, confirmed: false },
      ],
      events: [ev("e1", "a1", "SAVED", "APPLIED", "2026-12-01"), ev("e2", "a2", "SAVED", "APPLIED", "2026-12-01"), ev("e3", "a3", null, "APPLIED", "2026-12-01")],
    });
    const acts = deriveActions(f);
    expect(acts.map((a) => a.kind).sort()).toEqual(["apply_bulk", "apply_confirmed", "apply_cv"]);
    expect(totalXp(acts)).toBe(XP_RULES.apply_cv.xp + XP_RULES.apply_confirmed.xp);
    // Bulk applications never count for the weekly goal.
    expect(weekQuality(acts, "2026-11-30")).toBe(2);
  });

  it("the same event never gives XP twice (moving back and forth, duplicated rows)", () => {
    const f = facts({
      apps: [{ id: "a1", cvLinked: true, confirmed: true }],
      events: [
        ev("e1", "a1", "SAVED", "APPLIED", "2026-12-01"),
        ev("e2", "a1", "APPLIED", "SAVED", "2026-12-01"),
        ev("e3", "a1", "SAVED", "APPLIED", "2026-12-02"),
        ev("e4", "a1", "APPLIED", "INTERVIEW", "2026-12-03"),
        ev("e5", "a1", "INTERVIEW", "APPLIED", "2026-12-03"),
        ev("e6", "a1", "APPLIED", "INTERVIEW", "2026-12-04"),
      ],
      views: [{ ref: "job-1", day: "2026-12-01" }, { ref: "job-1", day: "2026-12-01" }],
    });
    const acts = deriveActions(f);
    expect(acts.filter((a) => a.kind === "apply_cv")).toHaveLength(1);
    expect(acts.filter((a) => a.kind === "interview")).toHaveLength(1);
    expect(acts.filter((a) => a.kind === "view")).toHaveLength(1);
    // Calling twice gives the same result.
    expect(totalXp(deriveActions(f))).toBe(totalXp(acts));
  });

  it("undo deletes the history event, so its XP goes away", () => {
    const base = facts({ apps: [{ id: "a1", cvLinked: true, confirmed: true }], events: [ev("e1", "a1", null, "SAVED", "2026-12-01")] });
    const before = totalXp(deriveActions(base));
    const moved = { ...base, events: [...base.events, ev("e2", "a1", "SAVED", "APPLIED", "2026-12-01")] };
    expect(totalXp(deriveActions(moved))).toBe(before + XP_RULES.apply_cv.xp);
    // undoMove deletes e2 → back to the same XP.
    expect(totalXp(deriveActions(base))).toBe(before);
    // A follow-up undone removes its ledger row.
    const fu = facts({ followups: [{ ref: "a1:2026-12-01", day: "2026-12-01" }] });
    expect(totalXp(deriveActions(fu))).toBe(XP_RULES.followup.xp);
    expect(totalXp(deriveActions(facts()))).toBe(0);
  });

  it("anti-farm: low-value XP is capped per day, quality XP is not", () => {
    const views = Array.from({ length: 50 }, (_, i) => ({ ref: `job-${i}`, day: "2026-12-01" }));
    const acts = deriveActions(facts({ views, followups: [{ ref: "a:1", day: "2026-12-01" }] }));
    expect(totalXp(acts)).toBe(LOW_XP_DAILY_CAP + XP_RULES.followup.xp);
    // The cap is per day: another day earns again.
    const two = deriveActions(facts({ views: [...views, ...views.map((v) => ({ ...v, ref: `${v.ref}b`, day: "2026-12-02" }))] }));
    expect(totalXp(two)).toBe(2 * LOW_XP_DAILY_CAP);
  });

  it("rejection, interview prep and offer are quality; saves and status moves are low", () => {
    const acts = deriveActions(
      facts({
        apps: [{ id: "a1", cvLinked: false, confirmed: false }],
        events: [ev("e1", "a1", null, "SAVED", "2026-12-01"), ev("e2", "a1", "SAVED", "REJECTED", "2026-12-02"), ev("e3", "a1", "REJECTED", "OFFER", "2026-12-03")],
        interviewPreps: [{ id: "s1", day: "2026-12-02" }],
        cvDays: ["2026-12-01", "2026-12-01"],
      }),
    );
    expect(acts.map((a) => a.kind).sort()).toEqual(["cv", "interview_prep", "offer", "rejection", "save"]);
  });

  it("levels", () => {
    expect(levelOf(0)).toMatchObject({ level: 1, from: 0, to: 100, progress: 0 });
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100).level).toBe(2);
    expect(levelOf(175)).toMatchObject({ level: 2, progress: 50 });
    expect(levelOf(3200).level).toBe(10);
    expect(levelOf(4000).level).toBe(11);
    expect(levelOf(-5).level).toBe(1);
  });
});

describe("Daily streak, freezes and pause", () => {
  const set = (...d: string[]) => new Set(d);

  it("counts active days in a row; today pending does not break it", () => {
    const active = set("2026-11-28", "2026-11-29", "2026-11-30");
    expect(streakOf("2026-12-01", active, set(), [])).toEqual({ days: 3, todayDone: false });
    expect(streakOf("2026-12-01", set(...active, "2026-12-01"), set(), [])).toEqual({ days: 4, todayDone: true });
    // A missed day breaks it.
    expect(streakOf("2026-12-01", set("2026-11-28", "2026-11-30"), set(), [])).toEqual({ days: 1, todayDone: false });
  });

  it("3 roles seen make a day active; 2 do not", () => {
    const acts = (n: number) => deriveActions(facts({ views: Array.from({ length: n }, (_, i) => ({ ref: `j${i}`, day: "2026-12-01" })) }));
    expect(activeDays(acts(2)).has("2026-12-01")).toBe(false);
    expect(activeDays(acts(3)).has("2026-12-01")).toBe(true);
  });

  it("a frozen or paused day keeps the chain without adding to it", () => {
    const active = set("2026-11-27", "2026-11-28", "2026-11-30");
    expect(streakOf("2026-12-01", active, set("2026-11-29"), []).days).toBe(3);
    expect(streakOf("2026-12-01", active, set(), [{ from: "2026-11-29", to: "2026-11-29" }]).days).toBe(3);
  });

  it("settle spends a freeze for a missed day while the streak is alive", () => {
    const r = settleStreak({ settled: "2026-11-28", yesterday: "2026-11-30", active: set("2026-11-27", "2026-11-28", "2026-11-30"), frozen: set(), pauses: [], freezes: 2 });
    expect(r).toEqual({ freezes: 1, frozenNow: ["2026-11-29"], settled: "2026-11-30" });
  });

  it("settle with no freezes breaks the chain and never spends later; settling twice changes nothing", () => {
    const r = settleStreak({ settled: "2026-11-25", yesterday: "2026-11-30", active: set("2026-11-25"), frozen: set(), pauses: [], freezes: 1 });
    // 26 is frozen (1 freeze), 27 breaks it, 28–30 nothing is spent.
    expect(r.frozenNow).toEqual(["2026-11-26"]);
    expect(r.freezes).toBe(0);
    const again = settleStreak({ settled: r.settled, yesterday: "2026-11-30", active: set("2026-11-25"), frozen: set(...r.frozenNow), pauses: [], freezes: r.freezes });
    expect(again.frozenNow).toEqual([]);
  });

  it("a broken streak never burns freezes", () => {
    const r = settleStreak({ settled: "2026-11-20", yesterday: "2026-11-30", active: set(), frozen: set(), pauses: [], freezes: 2 });
    expect(r).toMatchObject({ freezes: 2, frozenNow: [] });
  });

  it('"Estou de pausa" freezes everything without spending freezes', () => {
    const pauses = [{ from: "2026-11-26", to: null }];
    const r = settleStreak({ settled: "2026-11-25", yesterday: "2026-11-30", active: set("2026-11-25"), frozen: set(), pauses, freezes: 2 });
    expect(r).toMatchObject({ freezes: 2, frozenNow: [] });
    expect(streakOf("2026-12-01", set("2026-11-25"), set(), pauses).days).toBe(1);
  });

  it("pause toggling and defensive readers", () => {
    const on = togglePause([], "2026-12-01", true);
    expect(on).toEqual([{ from: "2026-12-01", to: null }]);
    // Same day off → removed.
    expect(togglePause(on, "2026-12-01", false)).toEqual([]);
    expect(togglePause(on, "2026-12-05", false)).toEqual([{ from: "2026-12-01", to: "2026-12-04" }]);
    expect(readPauses([{ from: "x" }, { from: "2026-12-01" }, null])).toEqual([{ from: "2026-12-01", to: null }]);
  });
});

describe("Weekly goal, rollover and time zone", () => {
  it("weeks start on Monday", () => {
    expect(weekOf("2026-12-01")).toBe("2026-11-30"); // Tuesday
    expect(weekOf("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(weekOf("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(weekOf("2026-12-07")).toBe("2026-12-07");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("week rollover: Sunday's actions count for the old week, Monday's for the new one", () => {
    const acts = deriveActions(facts({ followups: [{ ref: "x:1", day: "2026-12-06" }, { ref: "x:2", day: "2026-12-07" }] }));
    expect(weekQuality(acts, "2026-11-30")).toBe(1);
    expect(weekQuality(acts, "2026-12-07")).toBe(1);
  });

  it("the day comes from the account's time zone", () => {
    const at = new Date("2026-12-06T23:30:00Z"); // Sunday 23:30 in Lisbon, Monday 08:30 in Tokyo
    expect(dayIn("Europe/Lisbon", at)).toBe("2026-12-06");
    expect(dayIn("Asia/Tokyo", at)).toBe("2026-12-07");
    expect(dayIn("America/Sao_Paulo", at)).toBe("2026-12-06");
    expect(dayIn("Not/AZone", at)).toBe("2026-12-06");
    expect(hourIn("Asia/Tokyo", at)).toBe(8);
  });

  it("meeting the goal earns a freeze once per week, max 2 held", () => {
    const acts = deriveActions(facts({ followups: [{ ref: "1", day: "2026-12-01" }, { ref: "2", day: "2026-12-02" }] }));
    const r = creditWeeks({ today: "2026-12-02", actions: acts, goal: 2, credited: [], startedDay: "2026-11-01", freezes: 0 });
    expect(r).toEqual({ weeks: ["2026-11-30"], freezes: 1 });
    expect(creditWeeks({ today: "2026-12-02", actions: acts, goal: 2, credited: ["2026-11-30"], startedDay: null, freezes: 1 }).weeks).toEqual([]);
    expect(creditWeeks({ today: "2026-12-02", actions: acts, goal: 2, credited: [], startedDay: null, freezes: 2 }).freezes).toBe(2);
    expect(creditWeeks({ today: "2026-12-02", actions: acts, goal: 3, credited: [], startedDay: null, freezes: 0 }).weeks).toEqual([]);
  });

  it("goal limits and suggestion from the wizard", () => {
    expect(clampGoal(0)).toBe(1);
    expect(clampGoal(99)).toBe(30);
    expect(clampGoal(Number.NaN)).toBe(1);
    expect(suggestedGoal("stable", "now")).toBe(5);
    expect(suggestedGoal("extra", null)).toBe(2);
    expect(suggestedGoal(null, null)).toBe(3);
  });

  it("weeks in a row", () => {
    expect(weeksInARow(["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"])).toBe(4);
    expect(weeksInARow(["2026-11-09", "2026-11-23", "2026-11-30"])).toBe(2);
    expect(weeksInARow([])).toBe(0);
  });
});

describe("Missions, chest, reminder, path, rejection", () => {
  it("3 missions a day, stable, always one quality application", () => {
    const a = missionsFor("2026-12-01", { followupsDue: true, hasActive: true });
    expect(a).toHaveLength(3);
    expect(a).toContain("quality1");
    expect(missionsFor("2026-12-01", { followupsDue: true, hasActive: true })).toEqual(a);
    expect(new Set(a).size).toBe(3);
    // No follow-up mission without follow-ups due.
    for (let i = 0; i < 30; i++) expect(missionsFor(addDays("2026-12-01", i), { followupsDue: false, hasActive: false })).not.toContain("followup");
  });

  it("chest opens when the 3 missions are done", () => {
    const acts = deriveActions(
      facts({
        apps: [{ id: "a1", cvLinked: true, confirmed: false }, { id: "a2", cvLinked: false, confirmed: false }],
        events: [ev("e1", "a1", null, "SAVED", "2026-12-01"), ev("e2", "a1", "SAVED", "APPLIED", "2026-12-01"), ev("e3", "a2", null, "SAVED", "2026-12-01")],
        views: ["a", "b", "c"].map((r) => ({ ref: r, day: "2026-12-01" })),
        cvDays: ["2026-12-01"],
      }),
    );
    const m = missionProgress(["view3", "quality1", "cv"], acts, "2026-12-01");
    expect(chestOpen(m)).toBe(true);
    expect(chestOpen(missionProgress(["view3", "quality1", "followup"], acts, "2026-12-01"))).toBe(false);
    expect(fullWeek(true, 5)).toBe(true);
    expect(fullWeek(true, 4)).toBe(false);
    expect(fullWeek(false, 7)).toBe(false);
  });

  it("reminder: once a day from the chosen hour, never when done, paused or hidden, stops after 3 misses", () => {
    const base = { today: "2026-12-01", hour: 19, reminderHour: 18, reminderDay: null, misses: 0, active: new Set<string>(), paused: false, hidden: false };
    expect(reminderDecision(base)).toEqual({ send: true, misses: 0 });
    expect(reminderDecision({ ...base, hour: 17 }).send).toBe(false);
    expect(reminderDecision({ ...base, reminderDay: "2026-12-01" }).send).toBe(false);
    expect(reminderDecision({ ...base, active: new Set(["2026-12-01"]) }).send).toBe(false);
    expect(reminderDecision({ ...base, paused: true }).send).toBe(false);
    expect(reminderDecision({ ...base, hidden: true }).send).toBe(false);
    expect(reminderDecision({ ...base, reminderHour: null }).send).toBe(false);
    // Yesterday's reminder unanswered → miss 1, 2; the third unanswered stops them.
    expect(reminderDecision({ ...base, reminderDay: "2026-11-30", misses: 0 })).toEqual({ send: true, misses: 1 });
    expect(reminderDecision({ ...base, reminderDay: "2026-11-30", misses: 1 })).toEqual({ send: true, misses: 2 });
    expect(reminderDecision({ ...base, reminderDay: "2026-11-30", misses: 2 })).toEqual({ send: false, misses: 3 });
    expect(reminderDecision({ ...base, reminderDay: "2026-11-28", misses: 3 }).send).toBe(false);
    // Activity after the last reminder starts them again.
    expect(reminderDecision({ ...base, reminderDay: "2026-11-28", misses: 3, active: new Set(["2026-11-29"]) })).toEqual({ send: true, misses: 0 });
  });

  it("path: done nodes, then one current, then locked", () => {
    expect(pathNodes(new Set(["first-application"])).map((n) => n.state)).toEqual(["current", "done", "locked", "locked", "locked"]);
    expect(pathNodes(new Set(["profile-complete", "first-application", "first-interview", "first-offer", "first-payment"])).every((n) => n.state === "done")).toBe(true);
  });

  it("rejection tip follows the pattern (3 at the same stage)", () => {
    expect(rejectionTip([{ from: "APPLIED" }])).toBe("general");
    expect(rejectionTip([{ from: "INTERVIEW" }, { from: "INTERVIEW" }, { from: "INTERVIEW" }, { from: "APPLIED" }])).toBe("interview");
    expect(rejectionTip([{ from: "TEST" }, { from: "TEST" }, { from: "TEST" }])).toBe("test");
    expect(rejectionTip([{ from: "APPLIED" }, { from: null }, { from: "NO_REPLY" }])).toBe("screening");
  });

  it("calendar marks active, frozen, paused, missed and future days", () => {
    const cal = streakCalendar("2026-12-02", 2, new Set(["2026-11-30"]), new Set(["2026-11-29"]), [{ from: "2026-11-27", to: "2026-11-28" }], "2026-11-24");
    const flat = Object.fromEntries(cal.flat().map((d) => [d.day, d.state]));
    expect(cal).toHaveLength(2);
    expect(flat["2026-11-23"]).toBe("future"); // before the person started
    expect(flat["2026-11-26"]).toBe("missed");
    expect(flat["2026-11-27"]).toBe("paused");
    expect(flat["2026-11-29"]).toBe("frozen");
    expect(flat["2026-11-30"]).toBe("active");
    expect(flat["2026-12-02"]).toBe("today");
    expect(flat["2026-12-03"]).toBe("future");
  });
});
