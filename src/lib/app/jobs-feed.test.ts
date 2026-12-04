import { describe, expect, it } from "vitest";
import { remoteKeeps, remoteRowSlug, sortSojiJobs } from "./jobs-feed";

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

describe("04/12 · Remotas row refs (remoteRowSlug)", () => {
  it("a mirror opens as its Tech row, a career-site role as a Worldwide row", () => {
    expect(remoteRowSlug({ slug: "ml-engineer-acme-1a2b", techSlug: "ml-engineer-acme" })).toBe("tech:ml-engineer-acme");
    expect(remoteRowSlug({ slug: "ml-engineer-acme-1a2b", techSlug: null })).toBe("world:ml-engineer-acme-1a2b");
  });
  it("a mirror with an invalid Tech slug is skipped, never turned into a world row the panel refuses", () => {
    for (const bad of ["Upper-Case", "-leading-dash", "has space", "../etc", "a".repeat(200)]) expect(remoteRowSlug({ slug: "ok-slug-1a2b", techSlug: bad })).toBeNull();
    expect(remoteRowSlug({ slug: "Bad Slug", techSlug: null })).toBeNull();
  });
});

describe("04/12 · Todas with 'Pelo mundo': the remote stream skips Tech mirrors (remoteKeeps)", () => {
  it("mirrors are kept normally and skipped with noMirrors; career-site roles always kept; bad refs never", () => {
    const mirror = { slug: "ml-engineer-acme-1a2b", techSlug: "ml-engineer-acme" };
    const career = { slug: "ml-engineer-acme-1a2b", techSlug: null };
    expect(remoteKeeps(mirror, false)).toBe(true);
    expect(remoteKeeps(mirror, true)).toBe(false);
    expect(remoteKeeps(career, true)).toBe(true);
    expect(remoteKeeps({ slug: "ok-slug-1a2b", techSlug: "Upper-Case" }, false)).toBe(false);
  });
});
