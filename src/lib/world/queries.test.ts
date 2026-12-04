import { afterEach, describe, expect, it, vi } from "vitest";
import { capsCount, ftWords, worldWhere } from "./queries";

describe("world word search (VPS scale)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("turns a query into required prefix words for the FULLTEXT index", () => {
    expect(ftWords("Senior Nurse")).toBe("+senior* +nurse*");
    expect(ftWords("data-engineer, Berlin!")).toBe("+data* +engineer* +berlin*");
    expect(ftWords("Pflegefachkraft (m/w/d)")).toBe("+pflegefachkraft*");
    expect(ftWords("QA")).toBeNull();
  });

  it("searches title or company through the index on the VPS, and falls back to a plain match for short terms", () => {
    vi.stubEnv("WORLD_DB_LIMIT_GB", "150");
    expect(worldWhere({ q: "nurse" })).toMatchObject({ AND: [{ OR: [{ title: { search: "+nurse*" } }, { company: { search: "+nurse*" } }] }] });
    expect(worldWhere({ q: "UX" })).toMatchObject({ AND: [{ OR: [{ title: { contains: "UX" } }, { company: { contains: "UX" } }] }] });
    expect(worldWhere({ q: "" })).not.toHaveProperty("AND");
    expect(worldWhere({ q: "", loc: "Lisbon" })).toMatchObject({ AND: [{ location: { search: "+lisbon*" } }] });
  });

  it("keeps the plain match on the shared-hosting database (no FULLTEXT index there)", () => {
    expect(worldWhere({ q: "nurse", loc: "Lisbon" })).toMatchObject({ AND: [{ OR: [{ title: { contains: "nurse" } }, { company: { contains: "nurse" } }] }, { location: { contains: "Lisbon" } }] });
  });
});

describe("capped counts for filter mixes the snapshots do not warm", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("caps 2+ filters, area, region, place and office days on the VPS store", () => {
    vi.stubEnv("WORLD_DB_LIMIT_GB", "150");
    expect(capsCount({ q: "", mode: "remote", country: "PT" })).toBe(true);
    expect(capsCount({ q: "", area: "engineering" })).toBe(true);
    expect(capsCount({ q: "", region: "europe" })).toBe(true);
    expect(capsCount({ q: "", loc: "Lisbon" })).toBe(true);
    expect(capsCount({ q: "", days: "3" })).toBe(true);
  });
  it("keeps exact counts for the warmed lists, word searches and the shared-hosting database", () => {
    vi.stubEnv("WORLD_DB_LIMIT_GB", "150");
    expect(capsCount({ q: "" })).toBe(false);
    expect(capsCount({ q: "", mode: "remote" })).toBe(false);
    expect(capsCount({ q: "", country: "PT" })).toBe(false);
    expect(capsCount({ q: "", salary: true })).toBe(false);
    expect(capsCount({ q: "", visa: "yes" })).toBe(false);
    expect(capsCount({ q: "nurse", mode: "remote", country: "PT" })).toBe(false);
    vi.unstubAllEnvs();
    expect(capsCount({ q: "", mode: "remote", country: "PT" })).toBe(false);
  });
});
