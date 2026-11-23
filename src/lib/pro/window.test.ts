import { describe, expect, it } from "vitest";
import { DAY_MS, keepsGroupPrice, noticesDue, tooLate, windowState } from "./window";

const END = new Date("2026-12-01T10:00:00Z");
const at = (ms: number) => new Date(END.getTime() + ms);
const MIN = 60_000;
const trial = { plan: "TRIAL", trialEndsAt: END, founderWindowEndsAt: at(3 * DAY_MS) };
const founder = { wave: 1, seat: 4, confirmedAt: new Date("2026-11-20T00:00:00Z"), forfeitedAt: null };
const normalRow = { wave: null, seat: null, confirmedAt: new Date("2026-11-20T00:00:00Z"), forfeitedAt: null };

describe("windowState", () => {
  it("trial until the end, minute by minute", () => {
    expect(windowState(trial, founder, at(-MIN)).kind).toBe("trial");
    expect(windowState(trial, founder, at(0))).toMatchObject({ kind: "window", day: 1 });
  });
  it("keeps the offer until the first notice starts the clock", () => {
    const waiting = { ...trial, founderWindowEndsAt: null };
    expect(windowState(waiting, founder, at(9 * DAY_MS)).kind).toBe("awaiting_notice");
    expect(keepsGroupPrice(waiting, founder, at(9 * DAY_MS))).toBe(true);
    expect(noticesDue(waiting, founder, at(9 * DAY_MS)).map((n) => n.kind)).toEqual(["trial_ends_soon", "window_day1"]);
  });
  it("counts the three days and closes the offer after them", () => {
    expect(windowState(trial, founder, at(DAY_MS - MIN))).toMatchObject({ kind: "window", day: 1 });
    expect(windowState(trial, founder, at(DAY_MS))).toMatchObject({ kind: "window", day: 2 });
    expect(windowState(trial, founder, at(3 * DAY_MS - MIN))).toMatchObject({ kind: "window", day: 3, endsAt: at(3 * DAY_MS) });
    expect(windowState(trial, founder, at(3 * DAY_MS)).kind).toBe("closing");
  });
  it("non-founders just end; paid accounts are paid; no trial is none", () => {
    expect(windowState(trial, normalRow, at(MIN)).kind).toBe("ended");
    expect(windowState(trial, null, at(MIN)).kind).toBe("ended");
    expect(windowState({ plan: "ACTIVE", trialEndsAt: END }, founder, at(5 * DAY_MS)).kind).toBe("paid");
    expect(windowState({ plan: "FREE", trialEndsAt: null }, founder, at(0)).kind).toBe("none");
    expect(windowState({ plan: "TRIAL", trialEndsAt: null }, founder, at(0)).kind).toBe("none");
  });
  it("a recorded forfeit wins even before the window math", () => {
    expect(windowState(trial, { ...founder, forfeitedAt: at(-DAY_MS) }, at(-2 * DAY_MS)).kind).toBe("forfeited");
  });
});

describe("keepsGroupPrice", () => {
  it("keeps the price during trial and window, loses it after", () => {
    expect(keepsGroupPrice(trial, founder, at(-DAY_MS))).toBe(true);
    expect(keepsGroupPrice(trial, founder, at(3 * DAY_MS - MIN))).toBe(true);
    expect(keepsGroupPrice(trial, founder, at(3 * DAY_MS))).toBe(false);
  });
  it("founder without a trial keeps the price; forfeited or normal rows never do", () => {
    expect(keepsGroupPrice({ plan: "FREE", trialEndsAt: null }, founder, at(99 * DAY_MS))).toBe(true);
    expect(keepsGroupPrice(trial, { ...founder, forfeitedAt: at(0) }, at(0))).toBe(false);
    expect(keepsGroupPrice(trial, normalRow, at(0))).toBe(false);
  });
});

describe("late joiners", () => {
  const late = { ...founder, confirmedAt: at(4 * DAY_MS) };
  const during = { ...founder, confirmedAt: at(DAY_MS + MIN) };
  it("starts a late founder's window with the first notice instead of the trial date", () => {
    const waiting = { ...trial, founderWindowEndsAt: null };
    expect(windowState(waiting, late, at(5 * DAY_MS)).kind).toBe("awaiting_notice");
    expect(keepsGroupPrice(waiting, late, at(30 * DAY_MS))).toBe(true);
    expect(noticesDue(waiting, late, at(5 * DAY_MS)).find((n) => n.kind === "window_day1")?.dueAt).toEqual(late.confirmedAt);
    const started = { ...waiting, founderWindowEndsAt: at(8 * DAY_MS) };
    expect(windowState(started, late, at(7 * DAY_MS)).kind).toBe("window");
    expect(keepsGroupPrice(started, late, at(8 * DAY_MS))).toBe(false);
  });
  it("a seat confirmed during the window is bound by it", () => {
    expect(windowState(trial, during, at(2 * DAY_MS))).toMatchObject({ kind: "window", day: 3 });
    expect(keepsGroupPrice(trial, during, at(3 * DAY_MS))).toBe(false);
  });
});

describe("noticesDue", () => {
  const kinds = (row: Parameters<typeof noticesDue>[1], ms: number) => noticesDue(trial, row, at(ms)).map((n) => n.kind);
  it("founder schedule", () => {
    expect(kinds(founder, -2 * DAY_MS - MIN)).toEqual([]);
    expect(kinds(founder, -2 * DAY_MS)).toEqual(["trial_ends_soon"]);
    expect(kinds(founder, 0)).toEqual(["trial_ends_soon", "window_day1"]);
    expect(kinds(founder, DAY_MS)).toEqual(["trial_ends_soon", "window_day1", "window_day2"]);
    expect(kinds(founder, 3 * DAY_MS)).toEqual(["trial_ends_soon", "window_day1", "window_day2", "window_day3", "window_forfeit"]);
  });
  it("non-founder schedule", () => {
    expect(kinds(null, 0)).toEqual(["trial_ends_soon", "trial_ended"]);
    expect(kinds(normalRow, 5 * DAY_MS)).toEqual(["trial_ends_soon", "trial_ended"]);
  });
  it("after the forfeit is recorded the schedule stays the founder one", () => {
    expect(kinds({ ...founder, forfeitedAt: at(3 * DAY_MS) }, 4 * DAY_MS)).toEqual(["trial_ends_soon", "window_day1", "window_day2", "window_day3", "window_forfeit"]);
  });
  it("nothing for paid or trial-less accounts", () => {
    expect(noticesDue({ plan: "ACTIVE", trialEndsAt: END }, founder, at(DAY_MS))).toEqual([]);
    expect(noticesDue({ plan: "FREE", trialEndsAt: null }, founder, at(DAY_MS))).toEqual([]);
  });
  it("keeps the first and final notices eligible even when late", () => {
    expect(tooLate({ kind: "window_day1", dueAt: at(0) }, at(DAY_MS))).toBe(false);
    expect(tooLate({ kind: "window_day1", dueAt: at(0) }, at(DAY_MS + MIN))).toBe(false);
    expect(tooLate({ kind: "window_day2", dueAt: at(0) }, at(DAY_MS + MIN))).toBe(true);
    expect(tooLate({ kind: "window_forfeit", dueAt: at(0) }, at(30 * DAY_MS))).toBe(false);
  });
});
