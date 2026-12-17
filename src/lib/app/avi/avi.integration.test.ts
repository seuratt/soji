import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Avi agent · "Colar link" against the local databases (App on MySQL or local Supabase, world on the isolated
 * soji_world_test). No network: the fetch is a fake. Run with scripts/test-integration.sh (pg_dual soji_pg_avi) or:
 * SOJI_AVI_TEST=1 WORLD_DATABASE_URL=mysql://root@127.0.0.1:3306/soji_world_test npx vitest run <this file>
 */
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async () => ({ ok: true, provider: "dev" }) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), aviAgent: "on" }) };
});

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { appDb } from "@/lib/app/db";
import { wdb } from "@/lib/world/db";
import { clearRobotsCache } from "@/lib/cv/market/robots";
import { pasteLink } from "./service";

const run = process.env.SOJI_AVI_TEST === "1";
const TAG = `avi${randomUUID().slice(0, 6)}`;
const pro = { paid: true, readOnly: false };
const resolve = async () => ["93.184.216.34"];
const now = new Date("2026-12-17T12:00:00Z");
const long = "You will design the product with our team, run research, build prototypes in Figma and ship every week. ".repeat(6);

const page = (title: string, company: string) =>
  `<html><script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title, hiringOrganization: { name: company }, jobLocation: { address: { addressLocality: "Lisboa", addressCountry: "PT" } }, datePosted: "2026-12-10", description: `<p>${long}</p>` })}</script></html>`;
const fetchImpl = (async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.endsWith("/robots.txt")) return new Response("", { status: 404 });
  if (url.includes(`/${TAG}/designer`)) return new Response(page("Product Designer", `${TAG} Studio`), { status: 200 });
  if (url.includes(`/${TAG}/nurse`)) return new Response(page("Enfermeiro", `${TAG} Clinica`), { status: 200 });
  return new Response("<html>about</html>", { status: 200 });
}) as typeof fetch;

describe.skipIf(!run)("Avi · paste a job link", () => {
  let accountId = "";
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    const w = new URL(process.env.WORLD_DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    if (w.hostname !== "127.0.0.1" || w.pathname !== "/soji_world_test") throw Error("Use the isolated soji_world_test database");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
    clearRobotsCache();
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}@example.test`, name: "Avi test", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000) } });
    accountId = a.id;
    await prisma.proProfile.create({ data: { accountId, headline: "Product designer", targetTitles: ["Product Designer"], seniority: "mid" } });
  });
  afterAll(async () => {
    await appDb().aviFind.deleteMany({ where: { accountId } });
    await prisma.proProfile.deleteMany({ where: { accountId } });
    await prisma.academyLearner.deleteMany({ where: { id: accountId } });
    await wdb().worldJob.deleteMany({ where: { company: { startsWith: TAG } } });
    vi.unstubAllEnvs();
  });

  it("reads the ad, stores a noindex web role and returns a card with the match level", async () => {
    const r = await pasteLink({ id: accountId, email: `${TAG}@example.test` }, pro, `https://careers.example.org/${TAG}/designer`, now, { fetchImpl, resolve });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.card).toMatchObject({ title: "Product Designer", company: `${TAG} Studio`, follow: null, level: expect.stringMatching(/strong|good/) });
    const row = await wdb().worldJob.findFirstOrThrow({ where: { slug: r.card.slug } });
    expect(row).toMatchObject({ source: "web", board: "web:careers.example.org", closedAt: null });
    const find = await appDb().aviFind.findFirstOrThrow({ where: { accountId, jobRef: r.card.jobRef } });
    expect(find).toMatchObject({ origin: "link", title: "Product Designer" });
    // The same link again: one role, one find.
    const again = await pasteLink({ id: accountId, email: `${TAG}@example.test` }, pro, `https://careers.example.org/${TAG}/designer`, now, { fetchImpl, resolve });
    expect(again.ok && again.card.slug).toBe(r.card.slug);
    expect(await appDb().aviFind.count({ where: { accountId } })).toBe(1);
  });

  it("an unrelated role comes back weak; a page without a posting is refused; free accounts are refused", async () => {
    const r = await pasteLink({ id: accountId, email: `${TAG}@example.test` }, pro, `https://careers.example.org/${TAG}/nurse`, now, { fetchImpl, resolve });
    expect(r.ok && r.card.level).toBe("weak");
    expect(await pasteLink({ id: accountId, email: "" }, pro, `https://careers.example.org/${TAG}/about`, now, { fetchImpl, resolve })).toEqual({ ok: false, error: "not_a_job" });
    expect(await pasteLink({ id: accountId, email: "" }, { paid: false, readOnly: false }, `https://careers.example.org/${TAG}/designer`, now, { fetchImpl, resolve })).toEqual({ ok: false, error: "pro_only" });
  });

  it("stops at 30 links a day", async () => {
    await appDb().aviFind.createMany({ data: Array.from({ length: 30 }, (_, i) => ({ accountId, origin: "link", jobRef: `world:${TAG}-cap-${i}`, title: "x", company: "x", url: "https://x.test", createdAt: now })) });
    expect(await pasteLink({ id: accountId, email: "" }, pro, `https://careers.example.org/${TAG}/designer`, now, { fetchImpl, resolve })).toEqual({ ok: false, error: "daily_cap" });
  });
});

describe.skipIf(!run)("Avi · follow a company", () => {
  let accountId = "";
  const board = `${TAG}board`;
  let jobs: { id: number; title: string }[] = [{ id: 1, title: "Product Designer" }];
  const gh = (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.endsWith("/robots.txt")) return new Response("", { status: 404 });
    if (url === `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`)
      return new Response(JSON.stringify({ jobs: jobs.map((j) => ({ id: j.id, title: j.title, absolute_url: `https://job-boards.greenhouse.io/${board}/jobs/${j.id}`, location: { name: "Lisbon, Portugal" }, first_published: "2026-12-15T00:00:00Z", content: `<p>${long}</p>`, company_name: `${TAG} Follow Co` })) }), { status: 200 });
    return new Response("", { status: 404 });
  }) as typeof fetch;
  beforeAll(async () => {
    vi.stubEnv("APP_DB", testAppDb());
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}f@example.test`, name: "Avi follow", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000) } });
    accountId = a.id;
    await prisma.proProfile.create({ data: { accountId, headline: "Product designer", targetTitles: ["Product Designer"], seniority: "mid" } });
  });
  afterAll(async () => {
    await appDb().aviFind.deleteMany({ where: { accountId } });
    await appDb().aviFollow.deleteMany({ where: { accountId } });
    await appDb().appNotification.deleteMany({ where: { accountId } });
    await prisma.proProfile.deleteMany({ where: { accountId } });
    await prisma.academyLearner.deleteMany({ where: { id: accountId } });
    await wdb().worldJob.deleteMany({ where: { company: { startsWith: TAG } } });
  });

  it("follows, then announces only roles that appear later (bell + e-mail), once", async () => {
    const { followCompany, checkFollows, FOLLOW_EVERY_MS } = await import("./follow");
    const f = await followCompany({ id: accountId, email: "" }, pro, { ats: "greenhouse", board }, now, { fetchImpl: gh, resolve });
    expect(f).toEqual({ ok: true, company: `${TAG} Follow Co`, open: 1 });
    jobs = [...jobs, { id: 2, title: "Senior Product Designer" }];
    const later = new Date(now.getTime() + FOLLOW_EVERY_MS + 1000);
    const r = await checkFollows(later, { deps: { fetchImpl: gh, resolve } });
    expect(r).toMatchObject({ boards: 1, failed: 0, announced: 1 });
    const finds = await appDb().aviFind.findMany({ where: { accountId, origin: "follow" } });
    expect(finds.map((x) => x.title)).toEqual(["Senior Product Designer"]);
    expect(await appDb().appNotification.count({ where: { accountId, kind: "NEW_JOBS" } })).toBe(1);
    // Not due again until 6 hours later; and nothing new → nothing announced.
    expect((await checkFollows(new Date(later.getTime() + 60_000), { deps: { fetchImpl: gh, resolve } })).boards).toBe(0);
    expect((await checkFollows(new Date(later.getTime() + FOLLOW_EVERY_MS + 1000), { deps: { fetchImpl: gh, resolve } })).announced).toBe(0);
  });

  it("refuses free accounts and a 26th company", async () => {
    const { followCompany } = await import("./follow");
    expect(await followCompany({ id: accountId, email: "" }, { paid: false, readOnly: false }, { ats: "greenhouse", board }, now)).toEqual({ ok: false, error: "pro_only" });
    await appDb().aviFollow.createMany({ data: Array.from({ length: 24 }, (_, i) => ({ accountId, ats: "lever", board: `${TAG}-${i}`, company: "x", knownIds: [] })) });
    expect(await followCompany({ id: accountId, email: "" }, pro, { ats: "lever", board: `${TAG}-new` }, now)).toEqual({ ok: false, error: "limit" });
  });
});
