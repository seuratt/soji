import { describe, expect, it } from "vitest";
import { parsePrefs, type CvPrefs } from "../prefs";
import { linkedinSearchUrl } from "./linkedin";
import { buildMarketPool, fitsPlace, verifyTop, type ScoredJob } from "./pool";
import type { Fetcher, MarketJob, VerifyResult } from "./types";

const NOW = new Date("2026-10-29T12:00:00Z");

const job = (o: Partial<MarketJob> & { id: string }): MarketJob => ({
  source: "test",
  title: "Product Designer",
  company: "Acme",
  url: `https://example.com/${o.id}`,
  location: "Worldwide",
  remote: true,
  countries: "worldwide",
  postedAt: "2026-10-27T00:00:00Z",
  description: "Design product experiences in Figma for our users.",
  tags: [],
  attribution: { name: "Test", url: "https://example.com" },
  ...o,
});
const fetcher = (id: string, jobs: MarketJob[]): Fetcher => ({ source: { id, name: id, url: "https://example.com", termsNote: "" }, fetch: async () => jobs });
const failing: Fetcher = { source: { id: "bad", name: "bad", url: "https://example.com", termsNote: "" }, fetch: async () => Promise.reject(new Error("boom")) };

const prefs = (o: Record<string, unknown> = {}) => parsePrefs({ goal: "both", roleTypes: ["design", "rlhf"], countries: ["PT"], languages: ["en", "pt"], englishLevel: "fluent", ...o }) as CvPrefs;
const CV = "Product designer with eight years designing mobile apps and design systems in Figma, user research, prototyping.";
const run = (jobs: MarketJob[], p = prefs(), extra: Fetcher[] = []) =>
  buildMarketPool({ prefs: p, targetField: "creative_media", profileText: CV, fetchers: [fetcher("a", jobs), ...extra], now: NOW });

describe("buildMarketPool", () => {
  it("excludes a US-only job for someone who chose only Portugal, keeps worldwide and Portugal-eligible", async () => {
    const r = await run([
      job({ id: "us", countries: ["US"], location: "USA Only" }),
      job({ id: "ww", title: "Senior Product Designer" }),
      job({ id: "eu", title: "UX Designer", countries: ["PT", "ES"], location: "Portugal, Spain" }),
    ]);
    const ids = r.candidates.map((c) => c.job.id).sort();
    expect(ids).toEqual(["eu", "ww"]);
    expect(r.perSource[0]).toMatchObject({ source: "a", fetched: 3, eligible: 2, kept: 2 });
  });

  it("excludes jobs with unknown eligibility and non-remote jobs", async () => {
    const r = await run([job({ id: "unk", countries: [] }), job({ id: "onsite", remote: false, title: "UI Designer" })]);
    expect(r.candidates).toEqual([]);
  });

  it("drops a title about a subject the CV never mentions", async () => {
    const r = await run([job({ id: "food", title: "Food Delivery Designer" }), job({ id: "ok", title: "Mobile App Designer" })]);
    expect(r.candidates.map((c) => c.job.id)).toEqual(["ok"]);
  });

  it("drops jobs that are not for the person's roles", async () => {
    const r = await run([job({ id: "eng", title: "Backend Engineer", description: "Build APIs.", tags: ["Engineering"] })]);
    expect(r.candidates).toEqual([]);
  });

  it("drops a job that needs a language the person did not list", async () => {
    const r = await run([job({ id: "de", title: "Product Designer", description: "Fluent German is required." }), job({ id: "pt", title: "UX Designer", description: "Fluent Portuguese preferred." })]);
    expect(r.candidates.map((c) => c.job.id)).toEqual(["pt"]);
    const other = await run([job({ id: "am", title: "AI Trainers Network - Amharic" })]);
    expect(other.candidates).toEqual([]);
  });

  it("dedupes by company+title and by url, keeping the first source", async () => {
    const first = job({ id: "a1", company: "Acme", title: "Product Designer", url: "https://acme.com/job/1" });
    const dupTitle = job({ id: "b1", source: "b", company: "ACME", title: "Product  designer", url: "https://remote.example/x" });
    const dupUrl = job({ id: "b2", source: "b", company: "Other", title: "UX Designer", url: "https://acme.com/job/1/" });
    const r = await run([first], prefs(), [fetcher("b", [dupTitle, dupUrl])]);
    expect(r.candidates.map((c) => c.job.id)).toEqual(["a1"]);
  });

  it("one failing source never fails the others and is reported", async () => {
    const r = await run([job({ id: "ok" })], prefs(), [failing]);
    expect(r.candidates).toHaveLength(1);
    expect(r.perSource.find((s) => s.source === "bad")).toMatchObject({ fetched: 0, error: "boom" });
  });

  it("ranks by fit and CV words, and respects limit and per-company cap", async () => {
    const jobs = [
      job({ id: "weak", company: "W", title: "Creative Lead", description: "Lead creative." }),
      job({ id: "strong", company: "S", title: "Product Designer, Mobile Apps", description: "Design systems in Figma." }),
      ...["1", "2", "3", "4"].map((n) => job({ id: `c${n}`, company: "Same", title: `Visual Designer ${n}` })),
    ];
    const r = await buildMarketPool({ prefs: prefs(), targetField: "creative_media", profileText: CV, fetchers: [fetcher("a", jobs)], now: NOW, limit: 4 });
    expect(r.candidates[0].job.id).toBe("strong");
    expect(r.candidates).toHaveLength(4);
    expect(r.candidates.filter((c) => c.job.company === "Same").length).toBeLessThanOrEqual(3);
  });
});

describe("verifyTop", () => {
  const cands: ScoredJob[] = Array.from({ length: 10 }, (_, i) => ({ job: job({ id: `j${i}` }), score: 100 - i }));
  const result = (ok: boolean, reason: VerifyResult["reason"] = ok ? "ok" : "closed_text"): VerifyResult => ({ ok, status: 200, reason, checkedAt: "2026-10-29T12:00:00.000Z" });

  it("returns verified jobs in score order and stops early", async () => {
    const seen: string[] = [];
    const out = await verifyTop(cands, {
      max: 3,
      concurrency: 2,
      verify: async (j) => {
        seen.push(j.id);
        return result(j.id !== "j1");
      },
    });
    expect(out.map((v) => v.job.id)).toEqual(["j0", "j2", "j3"]);
    expect(out[0]).toMatchObject({ verifiedAt: "2026-10-29T12:00:00.000Z", check: { ok: true } });
    expect(seen.length).toBeLessThan(10);
  });

  it("returns fewer when too few pass", async () => {
    const out = await verifyTop(cands, { verify: async (j) => result(j.id === "j4") });
    expect(out.map((v) => v.job.id)).toEqual(["j4"]);
  });
});

describe("linkedinSearchUrl", () => {
  it("builds a pre-filled search with at most 6 meaningful terms", () => {
    const u = new URL(linkedinSearchUrl({ keywords: ["Senior Product Designer", "UX research", "Figma", "design systems", "mobile apps"], countryName: "Portugal" }));
    expect(u.origin + u.pathname).toBe("https://www.linkedin.com/jobs/search/");
    expect(u.searchParams.get("keywords")?.split(" ")).toHaveLength(6);
    expect(u.searchParams.get("location")).toBe("Portugal");
    expect(u.searchParams.get("f_WT")).toBe("2");
  });
  it("omits the remote filter when asked", () => {
    expect(linkedinSearchUrl({ keywords: ["writer"], remote: false })).not.toContain("f_WT");
  });
});

describe("workplace types", () => {
  const office = (o: Partial<MarketJob> & { id: string }) => job({ remote: false, workplace: "onsite", countries: ["PT"], location: "Lisbon, Portugal", ...o });

  it("a remote job follows its countries; an office job needs a country the person named", () => {
    expect(fitsPlace(job({ id: "r1" }), ["remote"], ["PT"], false)).toBe(true);
    expect(fitsPlace(office({ id: "o1" }), ["remote"], ["PT"], false)).toBe(false);
    expect(fitsPlace(office({ id: "o2" }), ["onsite"], ["PT"], false)).toBe(true);
    expect(fitsPlace(office({ id: "o3" }), ["onsite"], ["ES"], false)).toBe(false);
    expect(fitsPlace(office({ id: "o4" }), ["onsite"], [], true)).toBe(false);
    expect(fitsPlace(office({ id: "h1", workplace: "hybrid" }), ["onsite"], ["PT"], false)).toBe(false);
    expect(fitsPlace(office({ id: "h2", workplace: "hybrid" }), ["remote", "hybrid"], ["PT"], false)).toBe(true);
  });

  it("the pool keeps only the kinds asked for, remote by default", async () => {
    const jobs = [job({ id: "r", title: "Product Designer" }), office({ id: "o", title: "Product Designer" }), office({ id: "h", title: "UX Designer", workplace: "hybrid" })];
    const dflt = await buildMarketPool({ prefs: prefs(), targetField: "creative_media", profileText: CV, fetchers: [fetcher("a", jobs)], now: NOW });
    expect(dflt.candidates.map((c) => c.job.id)).toEqual(["r"]);
    const withOffices = await buildMarketPool({ prefs: prefs(), targetField: "creative_media", profileText: CV, fetchers: [fetcher("a", jobs)], types: ["onsite", "hybrid"], now: NOW });
    expect(withOffices.candidates.map((c) => c.job.id).sort()).toEqual(["h", "o"]);
  });
});
