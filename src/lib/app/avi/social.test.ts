import { describe, expect, it } from "vitest";
import { firstName, friendStreak, isShareKind, leagueInviteDue, milestoneDue, FRIEND_CODE_RE } from "./social";

const set = (...d: string[]) => new Set(d);

describe("friendStreak", () => {
  it("counts days both were active, back from yesterday, plus today when both done", () => {
    const a = set("2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16");
    const b = set("2026-12-14", "2026-12-15", "2026-12-16");
    expect(friendStreak(a, b, "2026-12-16", "2026-12-01")).toEqual({ days: 3, todayA: true, todayB: true });
  });
  it("today not done by one does not break it", () => {
    const a = set("2026-12-14", "2026-12-15", "2026-12-16");
    const b = set("2026-12-14", "2026-12-15");
    expect(friendStreak(a, b, "2026-12-16", "2026-12-01")).toEqual({ days: 2, todayA: true, todayB: false });
  });
  it("one missed day ends it (no freezes)", () => {
    const a = set("2026-12-13", "2026-12-15");
    const b = set("2026-12-13", "2026-12-14", "2026-12-15");
    expect(friendStreak(a, b, "2026-12-16", "2026-12-01").days).toBe(1);
  });
  it("never counts before the pairing day", () => {
    const a = set("2026-12-13", "2026-12-14", "2026-12-15");
    expect(friendStreak(a, a, "2026-12-16", "2026-12-15").days).toBe(1);
  });
  it("crosses month and year ends", () => {
    const d = set("2026-12-30", "2026-12-31", "2027-01-01");
    expect(friendStreak(d, d, "2027-01-02", "2026-12-01").days).toBe(3);
  });
});

describe("milestoneDue", () => {
  it("returns the highest reached milestone not yet seen", () => {
    expect(milestoneDue(6, 0)).toBeNull();
    expect(milestoneDue(7, 0)).toBe(7);
    expect(milestoneDue(8, 7)).toBeNull();
    expect(milestoneDue(31, 7)).toBe(30);
    expect(milestoneDue(120, 0)).toBe(100);
    expect(milestoneDue(120, 100)).toBeNull();
  });
});

describe("leagueInviteDue", () => {
  const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-12-${String(16 - i).padStart(2, "0")}`);
  it("needs two weeks of play and 6 active days in 28", () => {
    expect(leagueInviteDue({ joined: false, activeDays: days(6), firstDay: "2026-12-01", today: "2026-12-16" })).toBe(true);
    expect(leagueInviteDue({ joined: false, activeDays: days(5), firstDay: "2026-12-01", today: "2026-12-16" })).toBe(false);
    expect(leagueInviteDue({ joined: false, activeDays: days(6), firstDay: "2026-12-05", today: "2026-12-16" })).toBe(false);
    expect(leagueInviteDue({ joined: true, activeDays: days(10), firstDay: "2026-11-01", today: "2026-12-16" })).toBe(false);
    expect(leagueInviteDue({ joined: false, activeDays: [], firstDay: null, today: "2026-12-16" })).toBe(false);
  });
});

describe("helpers", () => {
  it("firstName keeps only the first word and never an e-mail", () => {
    expect(firstName("  Ana Maria Costa ")).toBe("Ana");
    expect(firstName("ana@example.com")).toBeNull();
    expect(firstName(null)).toBeNull();
    expect(firstName("")).toBeNull();
  });
  it("share kinds and friend codes", () => {
    expect(isShareKind("apply")).toBe(true);
    expect(isShareKind("money")).toBe(false);
    expect(FRIEND_CODE_RE.test("ABCDEFGH23")).toBe(true);
    expect(FRIEND_CODE_RE.test("ABCDEFGH2I")).toBe(false);
    expect(FRIEND_CODE_RE.test("abcdefgh23")).toBe(false);
  });
});
