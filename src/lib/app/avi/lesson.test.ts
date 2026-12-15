import { describe, expect, it } from "vitest";
import { comboOf, comboTone, lessonIndex, lessonStepOf, pathPlace } from "./lesson";

describe("Avi lesson", () => {
  it("maps the apply dialog's steps to lesson steps 1–3 of 5", () => {
    expect(lessonIndex(lessonStepOf("choose"))).toBe(1);
    expect(lessonIndex(lessonStepOf("progress"))).toBe(2);
    expect(lessonIndex(lessonStepOf("review"))).toBe(3);
    expect(lessonIndex("confirm")).toBe(5);
  });

  it("counts the quality combo in order", () => {
    const c = comboOf({ cv: true, prepared: false, opened: true, confirmed: true });
    expect(c.count).toBe(3);
    expect(c.items.map((i) => i.key)).toEqual(["cv", "prepared", "opened", "confirmed"]);
    expect(c.items[1].done).toBe(false);
  });

  it("chooses a kind tone, never a scolding one", () => {
    expect(comboTone(4)).toBe("top");
    expect(comboTone(3)).toBe("good");
    expect(comboTone(2)).toBe("good");
    expect(comboTone(1)).toBe("start");
    expect(comboTone(0)).toBe("start");
  });

  it("places the first 5 applications on the path, then the week", () => {
    expect(pathPlace(1, null)).toEqual({ kind: "first", n: 1 });
    expect(pathPlace(5, { done: 2, goal: 5 })).toEqual({ kind: "first", n: 5 });
    expect(pathPlace(6, { done: 2, goal: 5 })).toEqual({ kind: "week", done: 2, goal: 5 });
    expect(pathPlace(6, null)).toBeNull();
    expect(pathPlace(0, null)).toBeNull();
  });
});
