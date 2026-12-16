import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Part 1 of SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (CV-first wizard) against the local databases (never a remote one, never
 * the Anthropic API): the offered message (1 per device, per-IP hour limit, daily cap), its state, the claim into a new
 * account (free READY message, application saved, guest copy and CV gone) and the 3 gift job details.
 * Run with scripts/test-integration.sh (pg_dual soji_pg_apps) or: SOJI_APPS_MYSQL_TEST=1 npx vitest run <this file>
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/notifications", () => ({ notify: async () => undefined }));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async () => undefined }));
vi.mock("@/lib/cv/emails", () => ({ sendOwnerAlert: async () => undefined }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: 0 }) };
});

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { claimGuestOffer, createGuestOffer, guestAccountId, guestOfferState } from "@/lib/app/cv-first/guest-offer";
import { giftJobDetails, openJobDetail } from "@/lib/app/job-details-week";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const TAG = `gf${randomUUID().slice(0, 6)}`;
const doc = { headline: "Support agent", summary: "", skills: ["Zendesk"], experience: [{ title: "Support agent", company: "Acme", location: "", start: "2022", end: "Present", bullets: ["Answered tickets"] }], education: [], languages: [], certifications: [], links: [] };
const big = { ipHour: 50, dailyCap: 1000 };

describe.skipIf(!run)("cv-first guest offer", () => {
  let accountId = "";
  let versionId = "";
  const jobs: string[] = [];
  const offers: string[] = [];
  const mkJob = async (n: number) => {
    const id = `${TAG}-job${n}`;
    await prisma.job.create({ data: { id, slug: id, company: "Fixture Co", location: "Worldwide", referralUrl: "https://example.test", translations: { create: { locale: "en", title: "Customer Support Agent", description: "We need a support agent with Zendesk. Answer customer tickets in English.", summary: "Support" } } } });
    jobs.push(id);
    return id;
  };
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}@example.test`, name: "CV first", locale: "pt", signupSrc: "cv-first" } });
    accountId = a.id;
    versionId = (await prisma.cvVersion.create({ data: { accountId, label: "CV", source: "MANUAL", locale: "en", doc } })).id;
  });
  afterAll(async () => {
    const apps = await prisma.proApplication.findMany({ where: { accountId }, select: { id: true } });
    await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((x) => x.id) } } });
    for (const t of ["jobPrep", "proApplication", "cvVersion", "jobDetailView"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId } }).catch(() => undefined);
    await prisma.academyLearner.deleteMany({ where: { id: accountId } });
    const gid = await guestAccountId();
    const rows = await prisma.guestOffer.findMany({ where: { id: { in: offers } } });
    const left = await prisma.jobPrep.findMany({ where: { accountId: gid, jobRef: { in: jobs } }, select: { versionId: true } });
    await prisma.cvVersion.deleteMany({ where: { accountId: gid, id: { in: left.map((p) => p.versionId) } } });
    await prisma.jobPrep.deleteMany({ where: { accountId: gid, jobRef: { in: jobs } } });
    await prisma.guestOffer.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    for (const id of jobs) await prisma.job.delete({ where: { id } }).catch(() => undefined);
    vi.unstubAllEnvs();
  });

  it("one per device, IP hour limit, daily cap", async () => {
    const now = new Date();
    const slug = await mkJob(1);
    const ip = `${TAG}-ip1`;
    const r = await createGuestOffer({ doc: doc as never, jobRef: slug, deviceHash: `${TAG}-d1`, ipHash: ip, uiLocale: "pt" }, big, now);
    expect(r.ok).toBe(true);
    if (r.ok) offers.push(r.id);
    expect(await createGuestOffer({ doc: doc as never, jobRef: slug, deviceHash: `${TAG}-d1`, ipHash: `${TAG}-ip9`, uiLocale: "pt" }, big, now)).toEqual({ ok: false, error: "device_used" });
    expect(await createGuestOffer({ doc: doc as never, jobRef: slug, deviceHash: `${TAG}-d2`, ipHash: ip, uiLocale: "pt" }, { ipHour: 1, dailyCap: 1000 }, now)).toEqual({ ok: false, error: "ip_limit" });
    expect(await createGuestOffer({ doc: doc as never, jobRef: slug, deviceHash: `${TAG}-d3`, ipHash: `${TAG}-ip3`, uiLocale: "pt" }, { ipHour: 50, dailyCap: 1 }, now)).toEqual({ ok: false, error: "daily_cap" });
  });

  it("state: queued, then ready (guest CV deleted), only for the same device; claim moves it to the account", async () => {
    const now = new Date();
    const slug = await mkJob(2);
    const r = await createGuestOffer({ doc: doc as never, jobRef: slug, deviceHash: `${TAG}-d4`, ipHash: `${TAG}-ip4`, uiLocale: "pt" }, big, now);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    offers.push(r.id);
    expect(await guestOfferState(r.id, `${TAG}-other`, now)).toBeNull();
    expect((await guestOfferState(r.id, `${TAG}-d4`, now))?.status).toBe("QUEUED");
    const prep = await prisma.jobPrep.findUniqueOrThrow({ where: { id: r.prepId } });
    expect(prep.language).toBe("en");
    await prisma.jobPrep.update({ where: { id: r.prepId }, data: { status: "READY", message: "Hi, I answer Zendesk tickets.", report: { notes: ["Zendesk", "Tickets"] }, finishedAt: now } });
    const s = await guestOfferState(r.id, `${TAG}-d4`, now);
    expect(s).toMatchObject({ status: "READY", message: "Hi, I answer Zendesk tickets.", highlights: ["Zendesk", "Tickets"], jobRef: slug });
    expect(await prisma.cvVersion.count({ where: { id: prep.versionId } })).toBe(0);

    expect(await claimGuestOffer(r.id, `${TAG}-other`, { id: accountId }, versionId, now)).toEqual({ ok: false });
    expect(await claimGuestOffer(r.id, `${TAG}-d4`, { id: accountId }, versionId, now)).toEqual({ ok: true, jobRef: slug });
    const mine = await prisma.jobPrep.findFirstOrThrow({ where: { accountId, jobRef: slug } });
    expect(mine).toMatchObject({ status: "READY", kind: "MESSAGE", freeRegen: true, versionId, message: "Hi, I answer Zendesk tickets." });
    expect(mine.applicationId).toBeTruthy();
    expect(await prisma.jobPrep.count({ where: { id: r.prepId } })).toBe(0);
    expect(await claimGuestOffer(r.id, `${TAG}-d4`, { id: accountId }, versionId, now)).toEqual({ ok: false });
    expect((await guestOfferState(r.id, `${TAG}-d4`, now))?.status).toBe("GONE");
  });

  it("the 3 result jobs open free and do not count toward the week", async () => {
    await giftJobDetails(accountId, ["a-1", "a-2", "a-3", "a-4"]);
    const g = await openJobDetail(accountId, "a-2", 1);
    expect(g).toMatchObject({ allowed: true, used: 0 });
    expect((await openJobDetail(accountId, "a-4", 1)).allowed).toBe(true);
    expect((await openJobDetail(accountId, "a-5", 1)).allowed).toBe(false);
  });
});
