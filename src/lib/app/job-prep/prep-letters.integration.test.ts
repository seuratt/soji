import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Part 2 of SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (prep_letters) against the local databases (never a remote one, never the
 * Anthropic API): letter + message = 1 credit (the letter row is linked and free), no new tailored CV, a letter asked after
 * the message costs 1, and the checklist reads the ad against the CV.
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
import { jobCvChecklist, requestJobPrep } from "@/lib/app/job-prep/service";
import { aiCreditState } from "@/lib/app/ai/quota";
import type { Entitlement } from "@/lib/app/entitlements";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const TAG = `pl${randomUUID().slice(0, 6)}`;
const ent = { paid: true, trialLimited: false, readOnly: false } as unknown as Entitlement;
const doc = {
  headline: "Product designer",
  summary: "Designing apps.",
  skills: ["Figma"],
  experience: [{ title: "Product Designer", company: "Acme", location: "Lisbon", start: "2023", end: "Present", bullets: ["Designed the app"] }],
  education: [],
  languages: [{ language: "Portuguese", level: "Native" }],
  certifications: [],
  links: [],
};

describe.skipIf(!run)("prep_letters: letter + message for 1 credit", () => {
  let accountId = "";
  const jobs: string[] = [];
  let versionId = "";
  const mkJob = async (n: number, description: string) => {
    const id = `${TAG}-job${n}`;
    await prisma.job.create({ data: { id, slug: id, company: "Fixture Co", location: "Worldwide", referralUrl: "https://example.test", translations: { create: { locale: "en", title: "Senior Product Designer", description, summary: "Design" } } } });
    jobs.push(id);
    return id;
  };
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
    const a = await prisma.academyLearner.create({
      data: { email: `${TAG}@example.test`, name: "Letters test", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000), jobPrepConsentAt: new Date(), jobPrepConsentVersion: "2026-11-30" },
    });
    accountId = a.id;
    versionId = (await prisma.cvVersion.create({ data: { accountId, label: "CV", source: "MANUAL", locale: "en", doc } })).id;
  });
  afterAll(async () => {
    const apps = await prisma.proApplication.findMany({ where: { accountId }, select: { id: true } });
    await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((x) => x.id) } } });
    for (const t of ["jobPrep", "proApplication", "cvVersion", "proCredit", "proExperience", "proProfile"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId } }).catch(() => undefined);
    await prisma.academyLearner.deleteMany({ where: { id: accountId } });
    for (const id of jobs) await prisma.job.delete({ where: { id } }).catch(() => undefined);
    vi.unstubAllEnvs();
  });

  it("refuses a new tailored CV when the switch is on", async () => {
    const slug = await mkJob(1, "Figma. SQL.");
    expect(await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: slug, versionId, noTailoredCv: true }, new Date())).toEqual({ ok: false, error: "invalid" });
  });

  it("letter + message: two rows, the letter linked and free, 1 credit in all", async () => {
    const now = new Date();
    const before = (await aiCreditState(accountId, ent, now)).left;
    const slug = await mkJob(2, "Figma and SQL.");
    const r = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: slug, versionId, kind: "MESSAGE", pair: true, noTailoredCv: true }, now);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.letterId).toBeTruthy();
    const rows = await prisma.jobPrep.findMany({ where: { accountId, jobRef: slug }, orderBy: { createdAt: "asc" } });
    expect(rows.map((x) => x.kind).sort()).toEqual(["LETTER", "MESSAGE"]);
    expect(rows.find((x) => x.kind === "LETTER")?.pairOf).toBe(r.id);
    expect((await aiCreditState(accountId, ent, new Date())).left).toBe(before - 1);
    // Asked again: the same rows, nothing more spent.
    const again = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: slug, versionId, kind: "MESSAGE", pair: true, noTailoredCv: true }, new Date());
    expect(again.ok && again.existing).toBe(true);
    expect(await prisma.jobPrep.count({ where: { accountId, jobRef: slug } })).toBe(2);
    expect((await aiCreditState(accountId, ent, new Date())).left).toBe(before - 1);
  });

  it("message first, then letter + message: only the letter is new and it costs 1", async () => {
    const slug = await mkJob(3, "Figma.");
    const before = (await aiCreditState(accountId, ent, new Date())).left;
    const m = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: slug, versionId, kind: "MESSAGE", noTailoredCv: true }, new Date());
    expect(m.ok).toBe(true);
    const p = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: slug, versionId, kind: "MESSAGE", pair: true, noTailoredCv: true }, new Date());
    expect(p.ok && p.existing && !!p.letterId).toBe(true);
    const letter = await prisma.jobPrep.findFirstOrThrow({ where: { accountId, jobRef: slug, kind: "LETTER" } });
    expect(letter.pairOf).toBeNull();
    expect((await aiCreditState(accountId, ent, new Date())).left).toBe(before - 2);
  });

  it("checklist: what the ad asks and the CV does not show", async () => {
    const slug = await mkJob(4, "You have 5+ years of experience. Figma, SQL and Jira daily. Fluent German.");
    const c = await jobCvChecklist(accountId, slug, "pt", new Date());
    expect(c?.versionId).toBe(versionId);
    const kinds = c!.items.map((i) => (i.k === "skill" ? i.label : i.k === "language" ? `lang:${i.code}` : `years:${i.years}`));
    expect(kinds).toContain("lang:de");
    expect(kinds).toContain("years:5");
    expect(kinds).toContain("SQL");
    expect(kinds).toContain("Jira");
    expect(kinds).not.toContain("Figma");
  });
});
