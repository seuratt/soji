import { describe, expect, it } from "vitest";
import { assertPublicUrl, guardedFetch, ingestCandidates, isPrivateIp, pageConfirms, workplaceFrom } from "./scout-intake";
import { configureHttp } from "./http";
import { clearRobotsCache } from "./robots";
import type { CvPrefs } from "../prefs";
import type { VerifyResult } from "./types";

configureHttp({ minGapMs: 0 });
const PUBLIC = async () => ["93.184.216.34"];
const prefs = { goal: "remote_general", roleTypes: ["writing"], countries: ["PT"], languages: ["en", "pt"], englishLevel: "good", hoursBand: null, jobTypes: ["full_time"], payFloorBand: null, platformExperience: null } as unknown as CvPrefs;
const text = "Technical Writer. ".repeat(30) + "This role is fully remote and open to candidates in Portugal. You will write documentation for developers.";
const page = (body = text) => `<html><body><h1>Technical Writer</h1><p>${body}</p></body></html>`;
const ok: VerifyResult = { ok: true, status: 200, reason: "ok", checkedAt: "2026-11-10T10:00:00.000Z" };

const web = (map: Record<string, { status: number; body: string; location?: string }>) =>
  (async (input: RequestInfo | URL) => {
    const url = String(input);
    const hit = map[url] ?? (url.endsWith("/robots.txt") ? { status: 404, body: "" } : { status: 404, body: "" });
    return new Response(hit.body, { status: hit.status, headers: hit.location ? { location: hit.location } : {} });
  }) as typeof fetch;

describe("safe addresses", () => {
  it("recognises addresses that are not on the public internet", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.20.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) expect(isPrivateIp(ip)).toBe(true);
    for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700::1111"]) expect(isPrivateIp(ip)).toBe(false);
  });
  it("accepts a public https address and refuses the rest", async () => {
    await expect(assertPublicUrl("https://jobs.example.com/a", PUBLIC)).resolves.toBeInstanceOf(URL);
    for (const bad of ["http://jobs.example.com/a", "https://127.0.0.1/a", "https://localhost/a", "https://user:pw@jobs.example.com/a", "https://jobs.example.com:8443/a", "https://intranet/a", "https://x.internal/a"]) await expect(assertPublicUrl(bad, PUBLIC)).rejects.toThrow();
    await expect(assertPublicUrl("https://evil.example.com/a", async () => ["10.0.0.9"])).rejects.toThrow("not_public");
  });
  it("checks every request the fetch makes", async () => {
    const f = guardedFetch((async () => new Response("x")) as typeof fetch, async () => ["192.168.0.1"]);
    await expect(f("https://jobs.example.com/a")).rejects.toThrow();
  });
});

describe("reading a page", () => {
  it("reads where the work is from the page", () => {
    expect(workplaceFrom("Writer", "Fully remote role")).toBe("remote");
    expect(workplaceFrom("Writer", "Hybrid, 3 days in the Lisbon office")).toBe("hybrid");
    expect(workplaceFrom("Writer", "Join our team in Lisbon")).toBe("onsite");
  });
  it("needs the page to confirm the place the scout names", () => {
    expect(pageConfirms("Lisbon, Portugal", "onsite", "Join our team in Lisbon")).toBe(true);
    expect(pageConfirms("Lisbon, Portugal", "onsite", "Join our team in Berlin")).toBe(false);
    expect(pageConfirms("Remote", "remote", "Fully remote")).toBe(true);
  });
});

describe("taking in the scout's candidates", () => {
  const base = { prefs, targetField: "writing_editing", profileText: "Technical writer. Documentation for developers.", types: ["remote" as const], existing: [], resolve: PUBLIC, verify: async () => ok };
  const url = "https://jobs.example.com/roles/12345";
  const cand = { url, title: "Technical Writer", company: "Example", location: "Portugal" };

  it("takes a role that passes every rule, with the site as its source", async () => {
    clearRobotsCache();
    const r = await ingestCandidates({ ...base, candidates: [cand], fetchImpl: web({ [url]: { status: 200, body: page() } }) });
    expect(r.rejected).toEqual({});
    expect(r.accepted).toHaveLength(1);
    expect(r.accepted[0]).toMatchObject({ source: "scout", title: "Technical Writer", company: "Example", countries: ["PT"], attribution: { name: "jobs.example.com" } });
  });
  it("turns down an unsafe address, a role already in the pack, an unreadable page and a role that does not fit", async () => {
    clearRobotsCache();
    const r = await ingestCandidates({
      ...base,
      existing: [{ id: "x", source: "x", title: "Same Role", company: "Other", url: "https://a.example.com/1", location: "", countries: [], postedAt: null, description: "", attribution: { name: "x", url: "https://a.example.com" }, verifiedAt: "" }],
      candidates: [
        { url: "http://insecure.example.com/1", title: "T", company: "C" },
        { url: "https://a.example.com/1", title: "Whatever", company: "Z" },
        { url: "https://gone.example.com/1", title: "Gone", company: "G" },
        { url: "https://sales.example.com/1", title: "Account Executive", company: "S", location: "Portugal" },
      ],
      fetchImpl: web({ "https://sales.example.com/1": { status: 200, body: page("Sales role. ".repeat(40) + "Fully remote, Portugal.") } }),
    });
    expect(r.accepted).toEqual([]);
    expect(r.rejected).toMatchObject({ unsafe_url: 1, duplicate: 1, unreachable: 1, not_a_fit: 1 });
  });
  it("turns down a role that the live check finds closed, and a page that does not confirm the place", async () => {
    clearRobotsCache();
    const closed = await ingestCandidates({ ...base, candidates: [cand], verify: async () => ({ ...ok, ok: false, reason: "closed_text" }), fetchImpl: web({ [url]: { status: 200, body: page() } }) });
    expect(closed.rejected).toEqual({ closed_or_unverified: 1 });
    clearRobotsCache();
    const elsewhere = await ingestCandidates({ ...base, types: ["onsite"], candidates: [{ ...cand, location: "Berlin, Germany" }], fetchImpl: web({ [url]: { status: 200, body: page("Technical Writer. ".repeat(30) + "Join our team in Lisbon.") } }) });
    expect(elsewhere.rejected).toEqual({ place_not_on_page: 1 });
  });
});
