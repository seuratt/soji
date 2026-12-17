import { beforeEach, describe, expect, it } from "vitest";
import { detectAts, postingOf, readJobLink } from "./read-link";
import { clearRobotsCache } from "@/lib/cv/market/robots";

const resolve = async () => ["93.184.216.34"];
const now = new Date("2026-12-17T12:00:00Z");
const long = "We build tools for small teams. You will design pages, review code and ship every week with a friendly team. ".repeat(6);

function fake(routes: Record<string, { status?: number; body: string }>) {
  const calls: string[] = [];
  const f = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    const r = routes[url] ?? (url.endsWith("/robots.txt") ? { status: 404, body: "" } : { status: 404, body: "" });
    return new Response(r.body, { status: r.status ?? 200 });
  }) as typeof fetch;
  return { f, calls };
}

describe("detectAts", () => {
  it("reads the ATS, board and job id from job addresses", () => {
    expect(detectAts("https://job-boards.greenhouse.io/acme/jobs/4012345")).toEqual({ ats: "greenhouse", board: "acme", jobId: "4012345" });
    expect(detectAts("https://boards.greenhouse.io/acme")).toEqual({ ats: "greenhouse", board: "acme", jobId: null });
    expect(detectAts("https://jobs.lever.co/acme/0b3c5a1e-1111-2222-3333-444455556666")).toEqual({ ats: "lever", board: "acme", jobId: "0b3c5a1e-1111-2222-3333-444455556666" });
    expect(detectAts("https://jobs.ashbyhq.com/acme/0b3c5a1e-1111-2222-3333-444455556666/application")).toMatchObject({ ats: "ashby", board: "acme" });
    expect(detectAts("https://apply.workable.com/acme/j/AB12CD34/")).toEqual({ ats: "workable", board: "acme", jobId: "AB12CD34" });
    expect(detectAts("https://acme.com/careers/designer")).toBeNull();
  });
});

describe("postingOf", () => {
  it("reads title, employer, place and dates from JobPosting JSON-LD", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", title: "Product Designer", hiringOrganization: { name: "Acme" }, jobLocation: { address: { addressLocality: "Lisboa", addressCountry: "PT" } }, datePosted: "2026-12-10", description: "<p>Hi</p>" })}</script>`;
    expect(postingOf(html)).toMatchObject({ title: "Product Designer", company: "Acme", location: "Lisboa, PT", remote: false, datePosted: expect.stringContaining("2026-12-10") });
  });
});

describe("readJobLink", () => {
  beforeEach(() => clearRobotsCache());

  it("reads a Greenhouse role through the board API", async () => {
    const board = { jobs: [{ id: 4012345, title: "Product Designer", absolute_url: "https://job-boards.greenhouse.io/acme/jobs/4012345", location: { name: "Lisbon, Portugal" }, first_published: "2026-12-01T00:00:00Z", content: `<p>${long}</p>`, company_name: "Acme" }] };
    const { f, calls } = fake({ "https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true": { body: JSON.stringify(board) } });
    const r = await readJobLink("https://job-boards.greenhouse.io/acme/jobs/4012345", { fetchImpl: f, resolve, now });
    expect(r).toMatchObject({ ok: true, ats: { ats: "greenhouse", board: "acme" }, job: { id: "greenhouse:acme:4012345", title: "Product Designer", company: "Acme", board: "greenhouse:acme", workMode: "onsite" } });
    expect(calls).toContain("https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true");
  });

  it("says closed when the role is no longer on the board", async () => {
    const { f } = fake({ "https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true": { body: JSON.stringify({ jobs: [] }) } });
    expect(await readJobLink("https://job-boards.greenhouse.io/acme/jobs/1", { fetchImpl: f, resolve, now })).toEqual({ ok: false, error: "closed" });
  });

  it("reads a company page with JobPosting JSON-LD as a web role", async () => {
    const ld = { "@type": "JobPosting", title: "Nurse", hiringOrganization: { name: "Clinica Sol" }, jobLocation: { address: { addressLocality: "Porto", addressCountry: "Portugal" } }, datePosted: "2026-12-12", description: `<p>${long}</p>` };
    const { f } = fake({ "https://clinicasol.pt/vagas/enfermeiro": { body: `<html><script type="application/ld+json">${JSON.stringify(ld)}</script></html>` } });
    const r = await readJobLink("https://clinicasol.pt/vagas/enfermeiro#top", { fetchImpl: f, resolve, now });
    expect(r).toMatchObject({ ok: true, ats: null, job: { source: "web", board: "web:clinicasol.pt", title: "Nurse", company: "Clinica Sol", url: "https://clinicasol.pt/vagas/enfermeiro" } });
  });

  it("refuses unsafe addresses, LinkedIn/Indeed, pages without a posting, old postings and robots-disallowed pages", async () => {
    expect(await readJobLink("http://acme.com/job", { resolve, now })).toEqual({ ok: false, error: "unsafe_url" });
    expect(await readJobLink("https://acme.com/job", { resolve: async () => ["10.0.0.1"], now })).toEqual({ ok: false, error: "unsafe_url" });
    expect(await readJobLink("https://www.linkedin.com/jobs/view/1", { resolve, now })).toEqual({ ok: false, error: "blocked_site" });
    const page = fake({ "https://acme.com/about": { body: "<html>About us</html>" } });
    expect(await readJobLink("https://acme.com/about", { fetchImpl: page.f, resolve, now })).toEqual({ ok: false, error: "not_a_job" });
    const old = { "@type": "JobPosting", title: "Nurse", hiringOrganization: { name: "Sol" }, datePosted: "2026-06-01", description: long };
    const stale = fake({ "https://sol.pt/v": { body: `<script type="application/ld+json">${JSON.stringify(old)}</script>` } });
    expect(await readJobLink("https://sol.pt/v", { fetchImpl: stale.f, resolve, now })).toEqual({ ok: false, error: "stale" });
    const blocked = fake({ "https://nobots.pt/robots.txt": { body: "User-agent: *\nDisallow: /" }, "https://nobots.pt/v": { body: "x" } });
    expect(await readJobLink("https://nobots.pt/v", { fetchImpl: blocked.f, resolve, now })).toEqual({ ok: false, error: "robots" });
  });
});
