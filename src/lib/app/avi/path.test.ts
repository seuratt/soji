import { describe, expect, it } from "vitest";
import { buildPath, chestCredit, isChestKey, lisbonMonthStart, PATH_CREDITS_MONTH, PATH_LESSONS, weekSteps, type PathFacts } from "./path";

const d = (s: string) => new Date(s);
const base = (over: Partial<PathFacts> = {}): PathFacts => ({
  profileDone: false,
  cvAt: null,
  saves: [],
  applied: [],
  followups: [],
  answerAt: null,
  practiceAt: null,
  practiceOn: true,
  week: { key: "2026-12-14", goal: 5, done: 0 },
  since: null,
  opened: new Set(),
  lessons: new Map(),
  ...over,
});
const nodes = (p: ReturnType<typeof buildPath>) => p.units.flatMap((u) => u.items.flatMap((i) => (i.type === "node" ? [i.node] : [])));
const chest = (p: ReturnType<typeof buildPath>, key: string) => p.units.flatMap((u) => u.items).find((i) => i.type === "chest" && i.chest.key === key);
const saves5 = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"].map((s) => d(`${s}T10:00:00Z`));

describe("Avi path", () => {
  it("starts at the profile, one current node, the rest to do", () => {
    const p = buildPath(base());
    expect(p.current?.key).toBe("profile");
    expect(nodes(p).filter((n) => n.state === "current")).toHaveLength(1);
    expect(p.units[0].state).toBe("current");
    expect(p.units[1].state).toBe("todo");
  });

  it("keeps the takeoff chest locked until the first real application", () => {
    const p = buildPath(base({ profileDone: true, cvAt: d("2026-12-01T00:00:00Z"), saves: saves5 }));
    expect(chest(p, "takeoff")).toMatchObject({ chest: { state: "locked" } });
    expect(p.current?.key).toBe("apply1");
    const q = buildPath(base({ profileDone: true, cvAt: d("2026-12-01T00:00:00Z"), saves: saves5, applied: [d("2026-12-06T00:00:00Z")] }));
    expect(chest(q, "takeoff")).toMatchObject({ chest: { state: "ready" } });
    expect(q.readyChests).toEqual(["takeoff"]);
  });

  it("opens chests reached before the switch without credit (old)", () => {
    const f = base({ profileDone: true, cvAt: d("2026-11-01T00:00:00Z"), saves: saves5, applied: saves5, since: d("2026-12-10T00:00:00Z") });
    const p = buildPath(f);
    expect(chest(p, "takeoff")).toMatchObject({ chest: { state: "old" } });
    expect(chest(p, "first-5")).toMatchObject({ chest: { state: "old" } });
    expect(p.readyChests).toEqual([]);
    // The fifth application after the cut-off makes that chest new.
    const later = [...saves5.slice(0, 4), d("2026-12-12T00:00:00Z")];
    expect(chest(buildPath({ ...f, applied: later }), "first-5")).toMatchObject({ chest: { state: "ready" } });
  });

  it("an older account enters further along, and an opened chest stays opened", () => {
    const p = buildPath(base({ profileDone: true, cvAt: d("2026-12-01T00:00:00Z"), saves: saves5, applied: saves5.slice(0, 3), opened: new Set(["takeoff"]) }));
    expect(p.current?.key).toBe("apply4");
    expect(chest(p, "takeoff")).toMatchObject({ chest: { state: "opened" } });
    expect(chest(p, "first-3")).toMatchObject({ chest: { state: "ready" } });
    expect(p.units[0].state).toBe("done");
  });

  it("never shows a later unit done before an earlier one", () => {
    const p = buildPath(base({ followups: saves5, answerAt: d("2026-12-01T00:00:00Z") }));
    expect(nodes(p).find((n) => n.key === "followup1")?.state).toBe("todo");
  });

  it("leaves out interview practice while that tool is off", () => {
    expect(nodes(buildPath(base({ practiceOn: false }))).some((n) => n.key === "practice1")).toBe(false);
    expect(nodes(buildPath(base())).some((n) => n.key === "practice1")).toBe(true);
  });

  it("splits the weekly goal into at most 5 nodes", () => {
    expect(weekSteps(3, 1)).toEqual([{ target: 1, done: true }, { target: 2, done: false }, { target: 3, done: false }]);
    expect(weekSteps(10, 4).map((s) => s.target)).toEqual([2, 4, 6, 8, 10]);
    expect(weekSteps(10, 4).filter((s) => s.done)).toHaveLength(2);
  });

  it("caps chest credits at 5 a month and validates chest keys", () => {
    expect(chestCredit(0)).toBe(1);
    expect(chestCredit(PATH_CREDITS_MONTH - 1)).toBe(1);
    expect(chestCredit(PATH_CREDITS_MONTH)).toBe(0);
    expect(isChestKey("takeoff")).toBe(true);
    expect(isChestKey("week:2026-12-14")).toBe(true);
    expect(isChestKey("week:x")).toBe(false);
    expect(isChestKey("path:takeoff")).toBe(false);
  });

  it("counts the month from midnight in Lisbon (winter UTC+0, summer UTC+1)", () => {
    expect(lisbonMonthStart(d("2026-12-15T10:00:00Z")).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(lisbonMonthStart(d("2026-07-15T10:00:00Z")).toISOString()).toBe("2026-06-30T23:00:00.000Z");
    // 23:30 UTC on 30 June is already 1 July in Lisbon.
    expect(lisbonMonthStart(d("2026-06-30T23:30:00Z")).toISOString()).toBe("2026-06-30T23:00:00.000Z");
  });

  it("fase 4: the Entrevista unit comes after Seguimento, with lesson chests after the 4th and 8th lesson", () => {
    const follow = [d("2026-12-06T00:00:00Z"), d("2026-12-07T00:00:00Z"), d("2026-12-08T00:00:00Z")];
    const four = new Map(PATH_LESSONS.slice(0, 4).map((id) => [id, d("2026-12-09T00:00:00Z")] as const));
    const p = buildPath(base({ profileDone: true, cvAt: d("2026-12-01T00:00:00Z"), saves: saves5, applied: saves5, followups: follow, answerAt: d("2026-12-07T00:00:00Z"), practiceOn: false, lessons: four }));
    expect(p.units.map((u) => u.key)).toEqual(["takeoff", "first", "follow", "interview", "week"]);
    expect(p.current?.key).toBe("lesson:your-questions");
    expect(p.current?.lesson).toBe("your-questions");
    expect(p.current?.dest).toBe("lesson");
    expect(chest(p, "lessons-4")).toMatchObject({ chest: { state: "ready" } });
    expect(chest(p, "lessons-8")).toMatchObject({ chest: { state: "locked" } });
    expect(isChestKey("lessons-4")).toBe(true);
    expect(isChestKey("lessons-5")).toBe(false);
  });
  it("fase 4: lessons done before Seguimento is finished still wait their turn", () => {
    const all = new Map(PATH_LESSONS.map((id) => [id, d("2026-12-09T00:00:00Z")] as const));
    const p = buildPath(base({ lessons: all }));
    expect(nodes(p).filter((n) => n.dest === "lesson").every((n) => n.state === "todo")).toBe(true);
  });
});
