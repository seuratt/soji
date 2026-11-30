import { describe, expect, it } from "vitest";
import { isJobRef, parseJobRef } from "./job-ref";
import { parseCompare, toggleCompare, writeCompare } from "./jobs-compare";
import { countryFromAccount, nextWorldPage, worldQueryWhere, WORLD_EXCLUDE_MAX } from "./world-feed";
import { applyJobsQuery, parseJobsQuery, type JobsQueryRow } from "./jobs-query";
import { factsForWorldJob } from "@/lib/world/facts";
import { jobEligibility } from "@/lib/jobs/job-eligibility";
import { nextListLimit, JOBS_PAGE } from "@/components/app/v2/screens/jobs/jobs-list";

describe("APP-549 QA B1 · one ref parser for every source", () => {
  it("SOJI, tech: and world: refs", () => {
    expect(parseJobRef("mercor-ai-safety-red-teamer")).toEqual({ source: "soji", slug: "mercor-ai-safety-red-teamer", ref: "mercor-ai-safety-red-teamer" });
    expect(parseJobRef("tech:red-team-lead-supabase-1a")).toMatchObject({ source: "tech", slug: "red-team-lead-supabase-1a" });
    expect(parseJobRef("world:buyer-specialist-teya-b6b79c")).toMatchObject({ source: "world", slug: "buyer-specialist-teya-b6b79c" });
  });
  it("rejects unknown prefixes, empty slugs, traversal, markup, upper case and long values", () => {
    for (const bad of ["other:x", "world:", "tech:", "world:../x", "world:<script>", "World:x", "world:Upper", "x".repeat(201), "", null, 3]) expect(isJobRef(bad)).toBe(false);
  });
  it("compare keeps world refs from the URL, ticks them and writes them readable", () => {
    const p = new URLSearchParams("cmp=world:a-1,tech:b-2,c-3");
    expect(parseCompare(p)).toEqual(["world:a-1", "tech:b-2", "c-3"]);
    expect(toggleCompare(["world:a-1"], "world:d-4", true)).toEqual(["world:a-1", "world:d-4"]);
    expect(writeCompare("view=all", ["world:a-1", "world:d-4"])).toBe("view=all&cmp=world:a-1,world:d-4");
  });
  it("a world ref not loaded yet survives when the screen marks it pending, and goes when unknown", () => {
    const p = new URLSearchParams("cmp=world:a-1,world:z-9");
    const known = new Set<string>();
    const pending = new Set(["world:a-1"]);
    expect(parseCompare(p, (s) => known.has(s) || pending.has(s))).toEqual(["world:a-1"]);
  });
});

/** An in-memory world table read like the database: newest first (postedAt desc, id desc), keyset after an id. */
function table(n: number) {
  const rows = Array.from({ length: n }, (_, i) => ({ id: `id${String(1000 + i)}`, postedAt: Math.floor(i / 3) }));
  rows.sort((a, b) => b.postedAt - a.postedAt || (a.id < b.id ? 1 : -1));
  return async (take: number, after: string | null) => {
    const from = after ? rows.findIndex((r) => r.id === after) + 1 : 0;
    return rows.slice(from, from + take);
  };
}

describe("APP-549 QA I1 · Ver mais pelo mundo", () => {
  it("5 pages: no duplicates, no skips, and the roles already shown never come back", async () => {
    const load = table(400);
    const everything = await load(1000, null);
    // The initial list: 40 newest + some older best fits (like the trial's fits + newest).
    const shown = new Set([...everything.slice(0, 40), ...everything.filter((_, i) => i % 17 === 0)].map((r) => r.id));
    const seen: string[] = [];
    let after: string | null = null;
    for (let i = 0; i < 5; i++) {
      const page: { rows: { id: string }[]; next: string | null } = await nextWorldPage(load, { after, exclude: shown, page: 30 });
      expect(page.rows).toHaveLength(30);
      seen.push(...page.rows.map((r) => r.id));
      after = page.next;
      expect(after).not.toBeNull();
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.some((id) => shown.has(id))).toBe(false);
    // No skips: the pages are exactly the database order minus the shown roles.
    const expected = everything.map((r) => r.id).filter((id) => !shown.has(id)).slice(0, 150);
    expect(seen).toEqual(expected);
  });
  it("the first click adds roles even when the newest are all shown", async () => {
    const load = table(100);
    const first40 = new Set((await load(40, null)).map((r) => r.id));
    const page = await nextWorldPage(load, { after: null, exclude: first40, page: 30 });
    expect(page.rows).toHaveLength(30);
    expect(page.rows.some((r) => first40.has(r.id))).toBe(false);
  });
  it("the last page says there is no next one", async () => {
    const load = table(50);
    const p1 = await nextWorldPage(load, { after: null, exclude: new Set(), page: 30 });
    const p2 = await nextWorldPage(load, { after: p1.next, exclude: new Set(), page: 30 });
    expect(p2.rows).toHaveLength(20);
    expect(p2.next).toBeNull();
    expect(WORLD_EXCLUDE_MAX).toBeGreaterThanOrEqual(80);
  });
  it("appending never shrinks the visible list; a new list starts at the first page", () => {
    expect(nextListLimit({ first: "a", length: 40 }, { first: "a", length: 70 }, 30)).toBe(70);
    expect(nextListLimit({ first: "a", length: 70 }, { first: "a", length: 100 }, 70)).toBe(100);
    expect(nextListLimit({ first: "a", length: 40 }, { first: "b", length: 40 }, 40)).toBe(JOBS_PAGE);
    expect(nextListLimit({ first: "a", length: 40 }, { first: "a", length: 12 }, 40)).toBe(JOBS_PAGE);
  });
});

describe("APP-549 QA I2 · Para ti with one origin", () => {
  const row = (slug: string, source: JobsQueryRow["source"], score: number | null): JobsQueryRow => ({ slug, title: slug, company: "Acme", createdAt: "2026-11-29T00:00:00Z", source, status: null, matched: score !== null, score, elig: null });
  const ctx = { scored: true, forYou: true };
  const opts = { now: new Date("2026-11-30"), prepared: {} };
  it("shows that origin's best fits even when the overall top 10 has none of them", () => {
    const soji = Array.from({ length: 12 }, (_, i) => row(`s${i}`, "soji", 90 - i));
    const rows = [...soji, row("world:w1", "world", 40), row("world:w2", "world", null)];
    const q = parseJobsQuery(new URLSearchParams("view=foryou&f=world"), ctx);
    expect(applyJobsQuery(rows, q, opts).rows.map((r) => r.slug)).toEqual(["world:w1"]);
  });
  it("no fit of that origin → empty view (the screen shows its own state, not 'no results')", () => {
    const rows = [row("s1", "soji", 80), row("world:w2", "world", null)];
    const q = parseJobsQuery(new URLSearchParams("view=foryou&f=world"), ctx);
    const r = applyJobsQuery(rows, q, opts);
    expect(r.inView).toHaveLength(0);
    expect(r.rows).toHaveLength(0);
  });
});

describe("APP-549 QA I3 · counts with the list's predicates", () => {
  it("'Novas' counts by the date the row shows (posted, or first seen when undated)", () => {
    const since = new Date("2026-11-23T00:00:00Z");
    expect(worldQueryWhere({ countries: ["PT"], modes: null, since })).toMatchObject({
      AND: [{ OR: [{ postedAt: { gte: since } }, { postedAt: null, firstSeenAt: { gte: since } }] }],
    });
    expect(worldQueryWhere({ countries: null, modes: null, q: "designer" }).OR).toBeDefined();
  });
});

describe("APP-549 QA I4 · city radius never warns on an unknown distance", () => {
  const prefs = { workCountries: ["PT"], cities: [{ city: "Lisboa", country: "PT", lat: 38.7223, lng: -9.1393 }], maxDistanceKm: 30 };
  const at = (location: string, countries: string[]) => factsForWorldJob({ title: "Engineer", location, countries, workMode: "hybrid", salary: null, description: "" });
  it("Oeiras is not in our coordinates table: no note", () => {
    expect(jobEligibility(at("Oeiras, Portugal", ["PT"]), prefs).reasons.map((r) => r.code)).not.toContain("far_city");
  });
  it("a measured office beyond the distance still gets the note", () => {
    expect(jobEligibility(at("Porto, Portugal", ["PT"]), prefs).reasons.map((r) => r.code)).toContain("far_city");
  });
  it("one known-far and one unknown office: no note (it may be near)", () => {
    const f = factsForWorldJob({ title: "Engineer", location: "Porto, Portugal; Oeiras, Portugal", countries: ["PT"], workMode: "hybrid", salary: null, description: "" });
    expect(jobEligibility(f, prefs).reasons.map((r) => r.code)).not.toContain("far_city");
  });
  it("the person's city without coordinates: unknown, no note", () => {
    const p = { workCountries: ["PT"], cities: [{ city: "Sintra", country: "PT" }], maxDistanceKm: 30 };
    expect(jobEligibility(at("Lisbon, Portugal", ["PT"]), p).reasons.map((r) => r.code)).not.toContain("far_city");
  });
});

describe("APP-549 QA M5 · free plan's country from the account", () => {
  it("time zone → country; the default Lisbon zone only for Portuguese accounts", () => {
    expect(countryFromAccount("America/Sao_Paulo", "pt")).toBe("BR");
    expect(countryFromAccount("Europe/Berlin", "en")).toBe("DE");
    expect(countryFromAccount("Europe/Lisbon", "pt")).toBe("PT");
    expect(countryFromAccount("Europe/Lisbon", "en")).toBeNull();
    expect(countryFromAccount("Mars/Olympus", "en")).toBeNull();
    expect(countryFromAccount(null, "pt")).toBeNull();
  });
});

describe("APP-549 · US state codes are not countries", () => {
  it("Hawthorne, CA on a US board is an office in the US, not Canada", () => {
    const f = factsForWorldJob({ title: "Engineer", location: "Hawthorne, CA", countries: ["US"], workMode: "onsite", salary: null, description: "" });
    expect(f.locations.every((l) => l.country === "US")).toBe(true);
    expect(jobEligibility(f, { workCountries: ["US"], relocate: "no" }).eligible).toBe(true);
  });
  it("several board countries: offices kept as parsed", () => {
    const f = factsForWorldJob({ title: "Engineer", location: "London, United Kingdom; Berlin, Germany", countries: ["GB", "DE"], workMode: "hybrid", salary: null, description: "" });
    expect(new Set(f.locations.map((l) => l.country))).toEqual(new Set(["GB", "DE"]));
  });
});
