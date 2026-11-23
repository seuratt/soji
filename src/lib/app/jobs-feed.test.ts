import { describe, expect, it } from "vitest";
import { sortSojiJobs } from "./jobs-feed";

const r = (slug: string, o: { score?: number | null; matched?: boolean; elig?: "ok" | "check" | "no" | null; at?: string }) => ({
  slug,
  score: o.score ?? null,
  matched: o.matched ?? false,
  elig: o.elig === null ? null : { status: o.elig ?? "ok" },
  createdAt: o.at ?? "2026-11-01",
});

describe("sortSojiJobs (spec 2026-11-12 §4)", () => {
  it("matching first by score, then other eligible by date, then not eligible", () => {
    const out = sortSojiJobs([
      r("no-elig", { elig: "no", at: "2026-11-10" }),
      r("other-old", { at: "2026-11-01" }),
      r("match-70", { score: 70, matched: true }),
      r("other-new", { at: "2026-11-09", elig: "check" }),
      r("match-90", { score: 90, matched: true }),
      r("match-no", { score: 99, matched: true, elig: "no" }),
    ]).map((x) => x.slug);
    expect(out).toEqual(["match-90", "match-70", "other-new", "other-old", "no-elig", "match-no"]);
  });
});
