import { beforeEach, describe, expect, it } from "vitest";
import { clearFeedCache, configureHttp } from "./http";
import { clearRobotsCache } from "./robots";
import type { MarketJob } from "./types";
import { collapsedToListing, hasClosedSignal, verifyJob } from "./verify";

configureHttp({ minGapMs: 0 });

const job = (o: Partial<MarketJob> = {}): MarketJob => ({
  id: "remotive:2091135",
  source: "remotive",
  title: "Product Designer",
  company: "Acme",
  url: "https://example.com/jobs/product-designer-2091135",
  location: "Worldwide",
  remote: true,
  countries: "worldwide",
  postedAt: null,
  description: "",
  tags: [],
  attribution: { name: "Example", url: "https://example.com" },
  ...o,
});

type Route = Response | (() => Response | Promise<Response>);
function mockFetch(routes: Record<string, Route>) {
  const calls: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const r = routes[url] ?? (url.endsWith("/robots.txt") ? new Response("", { status: 404 }) : new Response("nope", { status: 404 }));
    return typeof r === "function" ? r() : r.clone();
  }) as typeof fetch;
  return { impl, calls };
}
const html = (body: string, status = 200) => new Response(`<html><body>${body}</body></html>`, { status });
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });

beforeEach(() => {
  clearRobotsCache();
  clearFeedCache();
});

describe("verifyJob: posting pages", () => {
  it("passes an open posting", async () => {
    const { impl } = mockFetch({ [job().url]: html("<h1>Product Designer</h1><p>Apply now</p>") });
    const r = await verifyJob(job(), { fetchImpl: impl });
    expect(r).toMatchObject({ ok: true, status: 200, reason: "ok" });
    expect(Date.parse(r.checkedAt)).not.toBeNaN();
  });

  it("fails on a 404", async () => {
    const { impl } = mockFetch({});
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, status: 404, reason: "http_error" });
  });

  it("treats 403 and 429 as blocked, not as closed", async () => {
    const { impl } = mockFetch({ [job().url]: html("", 403) });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, reason: "blocked" });
  });

  it("fails when the posting redirects to a listing page", async () => {
    const { impl } = mockFetch({ [job().url]: redirect("https://example.com/jobs"), "https://example.com/jobs": html("<h1>All jobs</h1>") });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, reason: "redirected_to_listing" });
  });

  it("fails when the job id disappears from the final url", async () => {
    const { impl } = mockFetch({ [job().url]: redirect("https://example.com/jobs/other-role-77"), "https://example.com/jobs/other-role-77": html("<h1>Other</h1>") });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, reason: "redirected_to_listing" });
  });

  it("follows a harmless redirect to the same posting", async () => {
    const to = "https://example.com/jobs/product-designer-2091135?ref=x";
    const { impl } = mockFetch({ [job().url]: redirect(to), [to]: html("<h1>Product Designer</h1>") });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: true, reason: "ok" });
  });

  it("gives up after 3 redirects", async () => {
    const hop = (n: number) => `https://example.com/jobs/product-designer-2091135?h=${n}`;
    const { impl } = mockFetch({ [job().url]: redirect(hop(1)), [hop(1)]: redirect(hop(2)), [hop(2)]: redirect(hop(3)), [hop(3)]: redirect(hop(4)), [hop(4)]: html("ok") });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, reason: "http_error" });
  });

  it.each([
    ["en", "Sorry, this position has been filled."],
    ["en", "We are no longer accepting applications for this role."],
    ["pt", "Esta vaga foi encerrada. Veja outras oportunidades."],
    ["es", "Lo sentimos, esta oferta cerrada ya no recibe candidatos."],
    ["fr", "Cette offre expirée n'est plus visible."],
    ["de", "Diese Stelle ist besetzt."],
  ])("fails on closed text (%s)", async (_lang, text) => {
    const { impl } = mockFetch({ [job().url]: html(`<h1>Product Designer</h1><p>${text}</p>`) });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, status: 200, reason: "closed_text" });
  });

  it("ignores closed words inside scripts", () => {
    expect(hasClosedSignal("<script>var s='no longer accepting'</script><p>Apply</p>")).toBe(false);
  });

  it("respects robots.txt", async () => {
    const { impl, calls } = mockFetch({ "https://example.com/robots.txt": new Response("User-agent: *\nDisallow: /jobs/", { status: 200 }), [job().url]: html("open") });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, status: null, reason: "robots" });
    expect(calls).not.toContain(job().url);
  });

  it("lets a more specific Allow beat Disallow", async () => {
    const { impl } = mockFetch({ "https://example.com/robots.txt": new Response("User-agent: *\nDisallow: /jobs/\nAllow: /jobs/product", { status: 200 }), [job().url]: html("open") });
    expect((await verifyJob(job(), { fetchImpl: impl })).ok).toBe(true);
  });

  it("does not guess when robots.txt is down (5xx)", async () => {
    const { impl } = mockFetch({ "https://example.com/robots.txt": new Response("", { status: 503 }), [job().url]: html("open") });
    expect(await verifyJob(job(), { fetchImpl: impl })).toMatchObject({ ok: false, reason: "robots" });
  });

  it("reports a timeout and never throws", async () => {
    const impl = ((_u: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))))) as typeof fetch;
    expect(await verifyJob(job(), { fetchImpl: impl, timeoutMs: 20 })).toMatchObject({ ok: false, reason: "timeout" });
    const boom = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    expect(await verifyJob(job(), { fetchImpl: boom })).toMatchObject({ ok: false, reason: "robots" });
  });
});

describe("verifyJob: ATS boards", () => {
  it("passes a greenhouse posting still on the board and fails a vanished one", async () => {
    const g = job({ id: "greenhouse:gitlab:123", source: "greenhouse", url: "https://job-boards.greenhouse.io/gitlab/jobs/123" });
    const api = "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs/123";
    expect((await verifyJob(g, { fetchImpl: mockFetch({ [api]: new Response("{}", { status: 200 }) }).impl })).ok).toBe(true);
    expect(await verifyJob(g, { fetchImpl: mockFetch({}).impl })).toMatchObject({ ok: false, status: 404, reason: "closed_text" });
  });

  it("checks lever by posting id", async () => {
    const l = job({ id: "lever:aircall:abc", source: "lever" });
    expect((await verifyJob(l, { fetchImpl: mockFetch({ "https://api.lever.co/v0/postings/aircall/abc": new Response("{}") }).impl })).ok).toBe(true);
  });

  it("ashby: missing from the board list or unlisted counts as closed", async () => {
    const a = job({ id: "ashby:ramp:u1", source: "ashby" });
    const board = "https://api.ashbyhq.com/posting-api/job-board/ramp";
    const listed = new Response(JSON.stringify({ jobs: [{ id: "u1", isListed: true }] }));
    const gone = new Response(JSON.stringify({ jobs: [{ id: "u2" }] }));
    expect((await verifyJob(a, { fetchImpl: mockFetch({ [board]: listed }).impl })).ok).toBe(true);
    clearFeedCache();
    expect(await verifyJob(a, { fetchImpl: mockFetch({ [board]: gone }).impl })).toMatchObject({ ok: false, reason: "closed_text" });
  });
});

describe("collapsedToListing", () => {
  it("flags fewer path segments, a lost id and greenhouse error redirects", () => {
    expect(collapsedToListing("https://a.com/jobs/x-12345", "https://a.com/jobs")).toBe(true);
    expect(collapsedToListing("https://a.com/jobs/x-12345", "https://a.com/jobs/y-999")).toBe(true);
    expect(collapsedToListing("https://a.com/gl/jobs/1", "https://a.com/gl/jobs/1?error=true")).toBe(true);
    expect(collapsedToListing("https://a.com/jobs/x-12345", "https://a.com/jobs/x-12345?utm=1")).toBe(false);
  });
});
