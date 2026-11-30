import { describe, expect, it } from "vitest";
import { BF_END, bfBonusMonth, bfCopy, bfOn, nextPosition, shownGiven } from "./black-friday";
import { openWave, placeFor } from "./waves";

/** UTC instant of a Lisbon wall-clock time, computed with the real Europe/Lisbon rules. */
function lisbon(y: number, m: number, d: number, h: number, mi: number, s: number) {
  const guess = Date.UTC(y, m - 1, d, h, mi, s);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(guess));
  const v = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const shown = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return new Date(guess - (shown - guess));
}

describe("Black Friday deadline (Europe/Lisbon)", () => {
  const last = lisbon(2026, 11, 30, 23, 59, 59);
  const first = lisbon(2026, 12, 1, 0, 0, 0);
  it("the deadline constant is 1/12 00:00 in Lisbon", () => {
    expect(BF_END.getTime()).toBe(first.getTime());
  });
  it("is on at 30/11 23:59:59 and off at 1/12 00:00 Lisbon time", () => {
    expect(bfOn(last)).toBe(true);
    expect(bfOn(first)).toBe(false);
    expect(bfOn(new Date("2026-11-26T09:30:00Z"))).toBe(true);
  });
  it("shows €19 (group 1) until the deadline and €24 (group 2) from 1/12, with seats left in group 1", () => {
    expect(openWave(shownGiven(12, last)).price.month).toBe(1900);
    expect(openWave(shownGiven(12, first)).price.month).toBe(2400);
    expect(openWave(shownGiven(12, first)).taken).toBe(0);
    expect(openWave(shownGiven(70, first)).price.month).toBe(2400);
    expect(openWave(shownGiven(120, first)).price.month).toBe(2900);
  });
  it("places a seat by sign-up time: before the deadline in group 1, after it in group 2", () => {
    expect(placeFor(nextPosition(12, last))).toEqual({ wave: 1, seat: 13 });
    expect(placeFor(nextPosition(12, first))).toEqual({ wave: 2, seat: 1 });
    expect(placeFor(nextPosition(55, first))).toEqual({ wave: 2, seat: 6 });
    expect(placeFor(nextPosition(50, last))).toEqual({ wave: 2, seat: 1 });
  });
  it("gives the extra month to group-1 seats saved before the deadline only", () => {
    expect(bfBonusMonth({ wave: 1, consentAt: last })).toBe(true);
    expect(bfBonusMonth({ wave: 1, consentAt: first })).toBe(false);
    expect(bfBonusMonth({ wave: 2, consentAt: last })).toBe(false);
    expect(bfBonusMonth({ wave: 1, consentAt: last, forfeitedAt: first })).toBe(false);
  });
  it("has banner copy in EN/PT/ES with the price placeholders", () => {
    for (const l of ["en", "pt", "es"]) {
      const c = bfCopy(l)!;
      expect(c.body).toContain("{price}");
      expect(c.body).toContain("{after}");
      expect(c.body).toMatch(/23:59/);
    }
    expect(bfCopy("fr")).toBeNull();
  });
});
