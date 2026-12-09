import { describe, expect, it } from "vitest";
import { keepBetter, lisbonDay, needsRefresh, PARTIAL_RETRY_MS, sumNumbers, updatedStamp, worldOwn, type SiteNumbers } from "./site-numbers";
import { NUMBERS_COPY } from "./site-numbers-copy";

const at = (iso: string) => new Date(iso);
const full = (iso: string, total = 100): SiteNumbers => ({ at: iso, ai: 10, tech: 20, world: total - 30, total, partial: false });

describe("site numbers · daily summary", () => {
  it("adds the three offers and marks a section that could not be read", () => {
    expect(sumNumbers({ ai: 300, tech: 9_000, world: 7_000_000, techOn: true, worldOn: true }, at("2026-12-09T10:00:00Z"))).toMatchObject({ ai: 300, tech: 9_000, world: 7_000_000, total: 7_009_300, partial: false });
    expect(sumNumbers({ ai: 300, tech: 9_000, world: null, techOn: true, worldOn: true }, at("2026-12-09T10:00:00Z"))).toMatchObject({ world: null, total: 9_300, partial: true });
  });
  it("a section that is off is left out, not partial", () => {
    expect(sumNumbers({ ai: 300, tech: 9_000, world: null, techOn: false, worldOn: false }, at("2026-12-09T10:00:00Z"))).toMatchObject({ tech: null, world: null, total: 300, partial: false });
  });
  it("Worldwide never counts the Tech mirrors: the snapshot row, else the section count minus the open Tech roles", () => {
    expect(worldOwn({ n: 7_000_000, at: "x" }, 7_009_000, 9_000)).toEqual({ n: 7_000_000, estimate: false });
    expect(worldOwn(null, 7_009_000, 9_000)).toEqual({ n: 7_000_000, estimate: true });
    expect(worldOwn(null, null, 9_000)).toEqual({ n: null, estimate: false });
    expect(worldOwn(null, 100, 9_000).n).toBe(0);
  });
  it("is taken once per Lisbon day", () => {
    // 23:30 UTC on 9 Dec is 23:30 in Lisbon (winter); 00:30 UTC on 10 Dec is a new day.
    expect(lisbonDay(at("2026-12-09T23:30:00Z"))).toBe("2026-12-09");
    expect(needsRefresh(null, at("2026-12-09T10:00:00Z"))).toBe(true);
    expect(needsRefresh(full("2026-12-09T00:05:00Z"), at("2026-12-09T23:59:00Z"))).toBe(false);
    expect(needsRefresh(full("2026-12-09T23:00:00Z"), at("2026-12-10T00:01:00Z"))).toBe(true);
    // Summer time: 23:30 UTC on 1 Jul is already 2 Jul in Lisbon.
    expect(lisbonDay(at("2026-07-01T23:30:00Z"))).toBe("2026-07-02");
  });
  it("a partial summary is retried after 10 minutes", () => {
    const p = { ...full("2026-12-09T10:00:00Z"), partial: true };
    expect(needsRefresh(p, new Date(Date.parse(p.at) + PARTIAL_RETRY_MS - 1000))).toBe(false);
    expect(needsRefresh(p, new Date(Date.parse(p.at) + PARTIAL_RETRY_MS + 1000))).toBe(true);
  });
  it("a partial summary never replaces a complete one of the same day, nor a bigger one of yesterday", () => {
    const now = at("2026-12-09T12:00:00Z");
    const today = full("2026-12-09T00:10:00Z", 7_000_000);
    const partial = { ...full("2026-12-09T12:00:00Z", 9_000), partial: true };
    expect(keepBetter(today, partial, now)).toBe(today);
    const yesterday = full("2026-12-08T00:10:00Z", 7_000_000);
    expect(keepBetter(yesterday, partial, now)).toBe(yesterday);
    const complete = full("2026-12-09T12:00:00Z", 7_100_000);
    expect(keepBetter(today, complete, now)).toBe(complete);
    expect(keepBetter(null, partial, now)).toBe(partial);
  });
  it("writes the time as DD/MM HH:MM in Lisbon", () => {
    expect(updatedStamp("2026-12-09T14:05:00Z")).toBe("09/12 14:05");
    expect(updatedStamp("2026-07-01T23:30:00Z")).toBe("02/07 00:30");
  });
  it("every language has the same words and the {date} placeholder", () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
    for (const [loc, c] of Object.entries(NUMBERS_COPY)) {
      expect(keys(c), loc).toEqual(keys(NUMBERS_COPY.en));
      expect(c.updated, loc).toContain("{date}");
    }
  });
});
