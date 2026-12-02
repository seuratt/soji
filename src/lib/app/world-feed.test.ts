import { describe, expect, it } from "vitest";
import { parseWorldRowSlug, worldPlace, worldCandidateScope, worldKeyset, worldQueryWhere, worldRowSlug, WORLD_FREE_ROWS, WORLD_PAID_ROWS, WORLD_POOL } from "./world-feed";
import { factsForWorldJob } from "@/lib/world/facts";
import { jobEligibility } from "@/lib/jobs/job-eligibility";
import { parseJobsQuery, writeJobsQuery, applyJobsQuery, type JobsQueryRow } from "./jobs-query";
import { jobWhere } from "./job-row";
import { WORLD_STEPS } from "@/lib/world/migrate";

describe("APP-549 · world row refs", () => {
  it("round-trips world:<slug> and rejects anything else", () => {
    expect(worldRowSlug("product-designer-acme-1a2b")).toBe("world:product-designer-acme-1a2b");
    expect(parseWorldRowSlug("world:product-designer-acme-1a2b")).toBe("product-designer-acme-1a2b");
    expect(parseWorldRowSlug("tech:product-designer")).toBeNull();
    expect(parseWorldRowSlug("world:../../etc")).toBeNull();
    expect(parseWorldRowSlug("world:")).toBeNull();
    expect(parseWorldRowSlug("world:Upper")).toBeNull();
  });
  it("place line: the board's location, or the country when the board only gave a work mode", () => {
    expect(worldPlace("Porto", "PT")).toBe("Porto");
    expect(worldPlace("Hybrid", "PT")).toBe("Portugal");
    expect(worldPlace(" On-site ", "DE")).toBe("Germany");
    expect(worldPlace("", "")).toBe("");
  });
  it("bounded sizes per request", () => {
    expect(WORLD_POOL).toBeLessThanOrEqual(2000);
    expect(WORLD_PAID_ROWS).toBeGreaterThanOrEqual(WORLD_FREE_ROWS);
  });
});

describe("APP-549 · world query (DB-side filters)", () => {
  it("never reads mirrored remote roles; hybrid and on-site by default", () => {
    const w = worldQueryWhere({ countries: null, modes: null });
    expect(w).toMatchObject({ closedAt: null, techSlug: null, workMode: { in: ["hybrid", "onsite"] } });
    expect(w).not.toHaveProperty("country");
  });
  it("countries, modes and a trimmed search term", () => {
    const w = worldQueryWhere({ countries: ["PT", "ES"], modes: ["hybrid"], q: "  product   designer " });
    expect(w).toMatchObject({ country: { in: ["PT", "ES"] }, workMode: { in: ["hybrid"] } });
    expect(w.OR).toEqual([{ title: { contains: "product designer" } }, { company: { contains: "product designer" } }]);
  });
  it("search term capped at 80 characters", () => {
    const w = worldQueryWhere({ countries: null, modes: null, q: "x".repeat(200) });
    expect((w.OR as { title: { contains: string } }[])[0].title.contains).toHaveLength(80);
  });
  it("keyset after a dated row (postedAt, firstSeenAt, id: the VPS date indexes' order)", () => {
    const at = new Date("2026-11-20T10:00:00Z");
    const seen = new Date("2026-11-21T08:00:00Z");
    const tail = [{ firstSeenAt: { lt: seen } }, { firstSeenAt: seen, id: { lt: "abc" } }];
    expect(worldKeyset({ id: "abc", postedAt: at, firstSeenAt: seen })).toEqual({ OR: [{ postedAt: { lt: at } }, { postedAt: at, OR: tail }, { postedAt: null }] });
    expect(worldKeyset({ id: "abc", postedAt: null, firstSeenAt: seen })).toEqual({ postedAt: null, OR: tail });
  });
});

describe("APP-549 · candidate scope from the wizard answers", () => {
  it("remote-only people read no Worldwide roles", () => {
    expect(worldCandidateScope({ workplaces: ["REMOTE"] }, "PT")).toMatchObject({ skip: true });
  });
  it("hybrid only → hybrid mode; countries from authorisation (EU expanded), cities and own country", () => {
    const s = worldCandidateScope({ workplaces: ["HYBRID", "REMOTE"], workCountries: ["EU"], cities: [{ city: "London", country: "GB" }] }, "PT");
    expect(s.skip).toBe(false);
    expect(s.modes).toEqual(["hybrid"]);
    expect(s.countries).toContain("PT");
    expect(s.countries).toContain("DE");
    expect(s.countries).toContain("GB");
  });
  it("would move anywhere → any country", () => {
    expect(worldCandidateScope({ relocate: "any", workCountries: ["BR"] }, "BR")).toMatchObject({ countries: null, skip: false });
  });
  it("relocation countries join the scope", () => {
    const s = worldCandidateScope({ relocate: "countries", relocateCountries: ["PT", "NL"], workCountries: ["BR"] }, "BR");
    expect(s.countries).toEqual(["BR", "NL", "PT"]);
  });
  it("nothing known → any country", () => {
    expect(worldCandidateScope(null, null)).toMatchObject({ countries: null, modes: null, skip: false });
  });
});

describe("APP-549 · facts of a Worldwide role", () => {
  it("work mode from the board, offices from the location line", () => {
    const f = factsForWorldJob({ title: "Product Designer", location: "Lisbon, Portugal", countries: ["PT"], workMode: "hybrid", salary: null, description: "We design things." });
    expect(f.workplace).toEqual(["HYBRID"]);
    expect(f.locations).toEqual([{ city: "Lisbon", country: "PT" }]);
    expect(f.remoteRegions).toEqual([]);
  });
  it("no city in the line → one office per stated country, city unknown", () => {
    const f = factsForWorldJob({ title: "Engineer", location: "", countries: ["DE", "NL"], workMode: "onsite", salary: null, description: "" });
    expect(f.locations).toEqual([{ city: null, country: "DE" }, { city: null, country: "NL" }]);
  });
  it("visa and salary from explicit phrases only", () => {
    const f = factsForWorldJob({ title: "Data Scientist", location: "Berlin, Germany", countries: ["DE"], workMode: "onsite", salary: "€60,000 - €75,000 per year", description: "Visa sponsorship is not available for this role." });
    expect(f.visaSponsorship).toBe("NO");
    expect(f.salary).toMatchObject({ min: 60000, max: 75000, currency: "EUR", period: "YEAR" });
  });
});

describe("APP-549 · eligibility of Worldwide roles (offices, visa, city radius)", () => {
  const lisbon = factsForWorldJob({ title: "Designer", location: "Lisbon, Portugal", countries: ["PT"], workMode: "hybrid", salary: null, description: "" });
  const porto = factsForWorldJob({ title: "Designer", location: "Porto, Portugal", countries: ["PT"], workMode: "onsite", salary: null, description: "" });
  const berlin = factsForWorldJob({ title: "Designer", location: "Berlin, Germany", countries: ["DE"], workMode: "onsite", salary: null, description: "Visa sponsorship is not available." });
  it("authorised country: eligible", () => {
    expect(jobEligibility(lisbon, { workCountries: ["PT"] }).eligible).toBe(true);
  });
  it("office in a country the person cannot work in and won't move: blocked", () => {
    expect(jobEligibility(berlin, { workCountries: ["BR"], relocate: "no" })).toMatchObject({ eligible: false, reasons: [{ code: "office_country" }] });
  });
  it("would move but needs a visa and the posting says no sponsorship: blocked", () => {
    expect(jobEligibility(berlin, { workCountries: ["BR"], relocate: "any", needsSponsorship: true })).toMatchObject({ eligible: false, reasons: [{ code: "no_sponsorship" }] });
  });
  it("city radius: Porto is far from Lisbon with 50 km, a hint (never blocks); within 400 km no hint", () => {
    const prefs = { workCountries: ["PT"], cities: [{ city: "Lisboa", country: "PT", lat: 38.7223, lng: -9.1393 }] };
    const far = jobEligibility(porto, { ...prefs, maxDistanceKm: 50 });
    expect(far.eligible).toBe(true);
    expect(far.reasons.map((r) => r.code)).toContain("far_city");
    expect(jobEligibility(porto, { ...prefs, maxDistanceKm: 400 }).reasons.map((r) => r.code)).not.toContain("far_city");
  });
  it("a remote-only person rules out on-site roles", () => {
    expect(jobEligibility(porto, { workplaces: ["REMOTE"] })).toMatchObject({ eligible: false, reasons: [{ code: "workplace" }] });
  });
});

describe("APP-549 · Origem filter", () => {
  const ctx = { scored: true, forYou: false };
  it("reads and writes f=world", () => {
    const q = parseJobsQuery(new URLSearchParams("f=world"), ctx);
    expect(q.origin).toBe("world");
    expect(writeJobsQuery("", q, ctx)).toBe("f=world");
  });
  it("two origins at once means every origin", () => {
    expect(parseJobsQuery(new URLSearchParams("f=world,tech"), ctx).origin).toBeNull();
  });
  it("filters rows by source", () => {
    const row = (slug: string, source: JobsQueryRow["source"]): JobsQueryRow => ({ slug, title: slug, company: "Acme", createdAt: "2026-11-29T00:00:00Z", source, status: null, matched: false, score: null, elig: null });
    const rows = [row("a", "soji"), row("tech:b", "tech"), row("world:c", "world")];
    const q = parseJobsQuery(new URLSearchParams("view=all&f=world"), ctx);
    expect(applyJobsQuery(rows, q, { now: new Date("2026-11-30"), prepared: {} }).rows.map((r) => r.slug)).toEqual(["world:c"]);
  });
});

describe("APP-549 · place line of a Worldwide row", () => {
  const c = { world: "Mundo", onsite: "Presencial", hybrid: "Híbrido" };
  it("hybrid and on-site with the office", () => {
    expect(jobWhere({ location: "Lisboa, Portugal", remote: false, workMode: "hybrid" }, "pt", c).label).toBe("Híbrido · Lisboa, Portugal");
    expect(jobWhere({ location: "Porto", remote: false, workMode: "onsite" }, "pt", c).label).toBe("Presencial · Porto");
  });
});

describe("APP-549 · world database steps (additive, MariaDB-safe)", () => {
  it("only ADD COLUMN / CREATE INDEX, checked before running", () => {
    for (const s of WORLD_STEPS) {
      expect(s.sql).toMatch(/^(ALTER TABLE `(WorldJob|CompanyVisaSponsor)` ADD COLUMN|CREATE INDEX)/);
      expect(s.sql).not.toMatch(/CAST\s*\(.*AS\s+JSON/i);
      expect(s.check.name).toBeTruthy();
    }
    expect(WORLD_STEPS.map((s) => s.name)).toEqual([
      "WorldJob.facts", "WorldJob_app_candidates_idx",
      // APP-553 · the App's filter facets.
      "WorldJob.appKinds", "WorldJob.appAreas", "WorldJob.appSectors", "WorldJob.appLevel", "WorldJob.appCity", "WorldJob.appV", "WorldJob_appV_idx",
      "WorldJob.appReg", "CompanyVisaSponsor.active", "CompanyVisaSponsor_country_active_idx",
    ]);
  });
});
