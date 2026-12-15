import { describe, expect, it } from "vitest";
import { MICRO_LESSONS, lessonById } from "./lessons-content";
import { accuracy, advance, answer, dailyReview, finished, orderRight, shuffleOrder, startPlayer } from "./lessons";
import { dayDelta, emptyDay, isActiveDay, XP_RULES } from "@/lib/app/gamification/engine";

describe("micro-lesson content", () => {
  it("has 8 lessons of 4 exercises with unique ids", () => {
    expect(MICRO_LESSONS).toHaveLength(8);
    expect(new Set(MICRO_LESSONS.map((l) => l.id)).size).toBe(8);
    for (const l of MICRO_LESSONS) expect(l.ex).toHaveLength(4);
  });
  it("keeps option count and order the same in every language, with a valid answer", () => {
    for (const l of MICRO_LESSONS)
      for (const e of l.ex) {
        if (e.type === "choice") {
          const n = e.t.en.options.length;
          expect(e.t.pt.options).toHaveLength(n);
          expect(e.t.es.options).toHaveLength(n);
          expect(e.correct).toBeGreaterThanOrEqual(0);
          expect(e.correct).toBeLessThan(n);
        } else {
          const n = e.t.en.items.length;
          expect(n).toBeGreaterThan(1);
          expect(e.t.pt.items).toHaveLength(n);
          expect(e.t.es.items).toHaveLength(n);
        }
        for (const L of ["pt", "en", "es"] as const) expect(e.t[L].why.length).toBeGreaterThan(10);
      }
  });
  it("finds lessons only by a known id", () => {
    expect(lessonById("star-basics")?.id).toBe("star-basics");
    expect(lessonById("nope")).toBeNull();
    expect(lessonById(3)).toBeNull();
  });
});

describe("lesson player", () => {
  it("re-queues a first wrong answer once and ends on success", () => {
    let s = startPlayer(2);
    s = advance(answer(s, false)); // ex 0 wrong → comes back
    s = advance(answer(s, true)); // ex 1 right
    expect(s.queue).toEqual([0, 1, 0]);
    expect(finished(s)).toBe(false);
    s = advance(answer(s, false)); // ex 0 wrong again → no second retry
    expect(finished(s)).toBe(true);
    expect(accuracy(s)).toBe(50);
  });
  it("counts first tries only", () => {
    let s = startPlayer(4);
    for (let i = 0; i < 4; i++) s = advance(answer(s, true));
    expect(accuracy(s)).toBe(100);
  });
  it("shuffles deterministically and never in the right order", () => {
    for (let seed = 0; seed < 50; seed++) {
      const o = shuffleOrder(3, seed);
      expect([...o].sort()).toEqual([0, 1, 2]);
      expect(orderRight(o, 3)).toBe(false);
    }
    expect(shuffleOrder(4, 7)).toEqual(shuffleOrder(4, 7));
    expect(orderRight([0, 1, 2], 3)).toBe(true);
    expect(orderRight([0, 1], 3)).toBe(false);
  });
  it("picks one review lesson per day", () => {
    expect(dailyReview("2026-12-15")).toBe(dailyReview("2026-12-15"));
    expect(MICRO_LESSONS.map((l) => l.id)).toContain(dailyReview("2026-12-16"));
  });
});

describe("lesson XP in the game engine", () => {
  it("gives 10 bonus XP, keeps the day active, never the weekly goal or the league", () => {
    expect(XP_RULES.lesson).toEqual({ xp: 10, tier: "bonus" });
    const d = dayDelta("lesson", 10, 0);
    expect(d).toEqual({ bonusXp: 10, lessons: 1 });
    expect(isActiveDay({ ...emptyDay("2026-12-15"), lessons: 1 })).toBe(true);
    expect(isActiveDay(emptyDay("2026-12-15"))).toBe(false);
  });
});
