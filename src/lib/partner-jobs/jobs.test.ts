import { afterEach, describe, expect, it, vi } from "vitest";
import { cacheKey, fromCareerjet, fromJooble, partnerFor, varied, type PartnerJob } from "./jobs";

afterEach(() => vi.unstubAllEnvs());

describe("partner roles", () => {
  it("sends U.S. searches to Jooble and other countries to Careerjet, by filter or by page language", () => {
    vi.stubEnv("JOOBLE_API_KEY", "j");
    vi.stubEnv("CAREERJET_API_KEY", "c");
    expect(partnerFor({ q: "nurse", loc: "", country: "US", locale: "pt" })).toEqual({ via: "jooble", country: "US" });
    expect(partnerFor({ q: "nurse", loc: "", country: "", locale: "en" })).toEqual({ via: "jooble", country: "US" });
    expect(partnerFor({ q: "enfermeiro", loc: "", country: "", locale: "pt" })).toEqual({ via: "careerjet", country: "PT" });
    expect(partnerFor({ q: "", loc: "", country: "BR", locale: "en" })).toEqual({ via: "careerjet", country: "BR" });
    // A country Careerjet has no index for gets no block.
    expect(partnerFor({ q: "x", loc: "", country: "KE", locale: "en" })).toBeNull();
  });

  it("stays off for a partner without its key", () => {
    vi.stubEnv("JOOBLE_API_KEY", "");
    vi.stubEnv("CAREERJET_API_KEY", "c");
    // Without Jooble, U.S. searches go to Careerjet's U.S. index.
    expect(partnerFor({ q: "x", loc: "", country: "US", locale: "en" })).toEqual({ via: "careerjet", country: "US" });
    vi.stubEnv("CAREERJET_API_KEY", "");
    expect(partnerFor({ q: "x", loc: "", country: "PT", locale: "pt" })).toBeNull();
  });

  it("reads Jooble items, strips markup and drops items without a safe link", () => {
    const j = fromJooble({ title: "<b>Registered</b> Nurse", company: "Acme Health", location: "Austin, TX", salary: "$40 - $50 per hour", snippet: "&nbsp;Join our <b>team</b> today", link: "https://jooble.org/desc/1", updated: "2026-11-25T01:08:37.52" });
    expect(j).toEqual({ title: "Registered Nurse", company: "Acme Health", location: "Austin, TX", salary: "$40 - $50 per hour", snippet: "Join our team today", url: "https://jooble.org/desc/1", date: "2026-11-25", via: "jooble" });
    expect(fromJooble({ title: "X", link: "javascript:alert(1)" })).toBeNull();
    expect(fromJooble({ title: "", link: "https://jooble.org/desc/2" })).toBeNull();
  });

  it("reads Careerjet items", () => {
    const j = fromCareerjet({ title: "Analista de Dados", company: "Banco X", locations: "Lisboa", salary: "", description: "Procuramos um analista…", url: "https://jobviewtrack.com/v2/abc", date: "Wed, 25 Nov 2026 19:10:00 GMT" });
    expect(j).toMatchObject({ title: "Analista de Dados", location: "Lisboa", salary: null, url: "https://jobviewtrack.com/v2/abc", date: "2026-11-25", via: "careerjet" });
  });

  it("keys the cache on the search, not on spacing or case", () => {
    expect(cacheKey({ q: " Data  Analyst ", loc: "Lisbon", country: "", locale: "pt" }, "PT")).toBe(cacheKey({ q: "data analyst", loc: "lisbon ", country: "", locale: "en" }, "PT"));
  });

  it("keeps at most two roles per employer", () => {
    const job = (company: string, n: number): PartnerJob => ({ title: `Nurse ${n}`, company, location: "", salary: null, snippet: "", url: `https://jooble.org/desc/${n}`, date: null, via: "jooble" });
    const list = [job("Cross Country", 1), job("Cross Country", 2), job("cross country", 3), job("Acme", 4), job("Cross Country", 5), job("Beta", 6)];
    expect(varied(list).map((j) => j.title)).toEqual(["Nurse 1", "Nurse 2", "Nurse 4", "Nurse 6"]);
  });
});
