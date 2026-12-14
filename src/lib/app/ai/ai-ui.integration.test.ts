import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-557/558 against the local MySQL (never a remote database, never the Anthropic API): a preparation in another
 * language, gap answers → "Gerar de novo com isto" with confirmed facts accepted by the server, per-change decline/accept
 * (the original never changes), no CV → refused, and an improve with the person's answers (numbers from the answers pass).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/ai/ai-ui.integration.test.ts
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
import { requestJobPrep, saveGapAnswers, storeJobPrepResult, jobPrepFor } from "@/lib/app/job-prep/service";
import { createRequest, storeResult } from "@/lib/app/cv-ai/service";
import { setChangeDecision } from "./decisions";
import { aiPoolCounts } from "./quota";
import type { Entitlement } from "@/lib/app/entitlements";
/** R4-L5 · the tests need a live role: the first active one, or a fixture created here (removed afterwards). */
async function seedJob(tag: string): Promise<{ slug: string; created: string | null }> {
  const found = await prisma.job.findFirst({ where: { active: true }, select: { slug: true } }).catch(() => null);
  if (found?.slug) return { slug: found.slug, created: null };
  const id = `${tag}-job`;
  await prisma.job.create({ data: { id, slug: id, company: "Fixture Co", location: "Worldwide", referralUrl: "https://example.test", translations: { create: { locale: "en", title: "Spreadsheet QA", description: "Review AI workbooks.", summary: "QA" } } } });
  return { slug: id, created: id };
}


const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const TAG = `aiui${randomUUID().slice(0, 6)}`;
const ent = { paid: true, trialLimited: false, readOnly: false } as unknown as Entitlement;
const doc = {
  headline: "QA analyst",
  summary: "Testing spreadsheets and reports.",
  skills: ["Excel", "Test plans"],
  experience: [{ title: "QA Analyst", company: "Acme", location: "Lisbon", start: "2020", end: "Present", bullets: ["Tested workbooks for accuracy", "Wrote test plans"] }],
  education: [{ institution: "Uni Lisboa", degree: "BSc Maths", year: "2019" }],
  languages: [{ language: "Portuguese", level: "Native" }],
  certifications: [],
  links: [],
};

describe.skipIf(!run)("APP-557/558 AI UI in local MySQL", () => {
  let accountId = "";
  let jobSlug = "";
  let createdJob: string | null = null;
  let sourceId = "";
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
    ({ slug: jobSlug, created: createdJob } = await seedJob(TAG));
    const a = await prisma.academyLearner.create({
      data: { email: `${TAG}@example.test`, name: "AI UI test", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000), jobPrepConsentAt: new Date(), jobPrepConsentVersion: "2026-11-30", cvAiConsentAt: new Date() },
    });
    accountId = a.id;
  });
  afterAll(async () => {
    const apps = await prisma.proApplication.findMany({ where: { accountId }, select: { id: true } });
    await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((x) => x.id) } } });
    for (const t of ["jobPrep", "aiCvRequest", "proApplication", "cvVersion", "proCredit", "appNotification"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId } }).catch(() => undefined);
    await prisma.academyLearner.deleteMany({ where: { id: accountId } });
    if (createdJob) await prisma.job.delete({ where: { id: createdJob } }).catch(() => undefined);
    vi.unstubAllEnvs();
  });

  it("A5: no CV at all (no version, no file) → the preparation waits for one", async () => {
    expect(jobSlug).not.toBe("");
    expect(await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: jobSlug }, new Date())).toEqual({ ok: false, error: "no_cv" });
  });

  it("A7 + A2 + A3: language kept on the row; gaps answered; regeneration uses the confirmed facts; decline/accept per change", async () => {
    expect(jobSlug).not.toBe("");
    sourceId = (await prisma.cvVersion.create({ data: { accountId, label: "CV", source: "MANUAL", locale: "pt", doc } })).id;
    const r = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: jobSlug, versionId: sourceId, language: "pt" }, new Date());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect((await prisma.jobPrep.findUniqueOrThrow({ where: { id: r.id } })).language).toBe("pt");
    await prisma.jobPrep.update({ where: { id: r.id }, data: { status: "RUNNING", leaseUntil: new Date(Date.now() + 60_000) } });
    const answer = {
      headline: "QA analyst for spreadsheets",
      summary: "Testing spreadsheets and reports with care.",
      skills: ["Test plans", "Excel"],
      bullets: [["Wrote test plans", "Tested workbooks for accuracy"]],
      message: "Olá, testo folhas de cálculo e relatórios na Acme.",
      notes: [],
      gaps: [{ requirement: "SQL", why: "The ad asks for SQL.", question: "A vaga pede SQL e o teu CV não mostra. Tens?" }],
      injectionSuspected: false,
    };
    expect((await storeJobPrepResult(r.id, answer)).ok).toBe(true);
    let prep = await jobPrepFor(accountId, jobSlug);
    expect(prep?.gaps.map((g) => g.requirement)).toEqual(["SQL"]);
    expect(prep?.review?.changes.map((c) => c.id)).toEqual(["headline", "summary", "skills", "bullets:0"]);
    const versionId = prep!.versionId!;
    const sourceBefore = JSON.stringify((await prisma.cvVersion.findUniqueOrThrow({ where: { id: sourceId } })).doc);
    // Decline the headline: the new version gets the source's back; accept again: the AI's text returns.
    const d1 = await setChangeDecision(accountId, versionId, "headline", false);
    expect(d1?.declined).toEqual(["headline"]);
    // QA R2-M1: the decision returns the CV text the preview shows right away.
    expect(d1?.cvText?.split("\n")[0]).toBe("QA analyst");
    expect((await setChangeDecision(accountId, versionId, "headline", true))?.cvText?.split("\n")[0]).toBe("QA analyst for spreadsheets");
    await setChangeDecision(accountId, versionId, "headline", false);
    expect(((await prisma.cvVersion.findUniqueOrThrow({ where: { id: versionId } })).doc as { headline: string }).headline).toBe("QA analyst");
    await setChangeDecision(accountId, versionId, "headline", true);
    expect(((await prisma.cvVersion.findUniqueOrThrow({ where: { id: versionId } })).doc as { headline: string }).headline).toBe("QA analyst for spreadsheets");
    expect(JSON.stringify((await prisma.cvVersion.findUniqueOrThrow({ where: { id: sourceId } })).doc)).toBe(sourceBefore);
    expect(await setChangeDecision(accountId, versionId, "bullets:9", false)).toBeNull();
    // Gaps: a forged requirement is dropped; "Sim, onde usei" becomes a confirmed fact for the new run.
    // QA M1: the answer with contact data is refused on its own; nothing else is lost.
    expect(await saveGapAnswers(accountId, r.id, [{ requirement: "SQL", has: true, where: "Email me at x@y.com" }])).toEqual({ answers: [], errors: { SQL: "contact_in_text" } });
    expect(await saveGapAnswers(accountId, r.id, [{ requirement: "SQL", has: true, where: "Weekly SQL reports at Acme" }, { requirement: "X", has: true, where: "y" }])).toEqual({ answers: [{ requirement: "SQL", has: true, where: "Weekly SQL reports at Acme" }], errors: {} });
    const poolBefore = await aiPoolCounts(accountId, (await prisma.jobPrep.findUniqueOrThrow({ where: { id: r.id } })).weekOf);
    const again = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: jobSlug, regenerateFrom: r.id }, new Date());
    expect(again.ok && !again.existing).toBe(true);
    if (!again.ok) return;
    const row2 = await prisma.jobPrep.findUniqueOrThrow({ where: { id: again.id } });
    expect(row2).toMatchObject({ versionId: sourceId, language: "pt", confirmed: [{ requirement: "SQL", where: "Weekly SQL reports at Acme" }] });
    // Funnel audit 2026-12-11: the first run with the answers is free: flagged, and not counted in the week nor in the trial total.
    expect(row2.freeRegen).toBe(true);
    expect(await aiPoolCounts(accountId, row2.weekOf)).toEqual(poolBefore);
    await prisma.jobPrep.update({ where: { id: again.id }, data: { status: "RUNNING", leaseUntil: new Date(Date.now() + 60_000) } });
    const withSql = { ...answer, skills: ["SQL", "Test plans", "Excel"], bullets: [["Wrote weekly SQL reports", "Tested workbooks for accuracy"]], gaps: [] };
    expect((await storeJobPrepResult(again.id, withSql)).ok).toBe(true);
    prep = await jobPrepFor(accountId, jobSlug);
    expect(prep?.confirmed).toEqual([{ requirement: "SQL", where: "Weekly SQL reports at Acme", kind: "experience" }]);
  });

  it("A6: improve with answers — a number from the person's answer passes; the same number without it is rejected", async () => {
    if (!sourceId) sourceId = (await prisma.cvVersion.create({ data: { accountId, label: "CV", source: "MANUAL", locale: "pt", doc } })).id;
    const result = (n: string) => ({
      cv: { ...doc, experience: [{ ...doc.experience[0]!, bullets: [`Tested ${n} workbooks a month for accuracy`, "Wrote test plans"] }] },
      changes: [{ field: "bullet", role: 0, bullet: 0, before: "Tested workbooks for accuracy", after: `Tested ${n} workbooks a month for accuracy`, why: "Adds the volume you gave." }],
      notes: [],
      injectionSuspected: false,
    });
    const plain = await createRequest({ id: accountId }, { versionId: sourceId, kind: "REVIEW" }, new Date());
    expect(plain.ok).toBe(true);
    if (!plain.ok) return;
    // The shared local queue may hold other rows: never claim() here; lease our own row directly.
    const lease = (id: string) => prisma.aiCvRequest.update({ where: { id }, data: { status: "CLAIMED", claimedAt: new Date(), leaseUntil: new Date(Date.now() + 60_000) } });
    await lease(plain.id);
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: plain.id } })).input).toBeNull();
    expect((await storeResult(plain.id, result("40"), new Date())).status).toBe(422);
    await prisma.aiCvRequest.update({ where: { id: plain.id }, data: { status: "FAILED" } });
    const asked = await createRequest({ id: accountId }, { versionId: sourceId, kind: "REVIEW", answers: [{ question: "Quantos livros testavas por mês?", answer: "Cerca de 40" }] }, new Date());
    expect(asked.ok).toBe(true);
    if (!asked.ok) return;
    const stored = (await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: asked.id } })).input as { answers: { answer: string }[] };
    expect(stored.answers[0]!.answer).toBe("Quantos livros testavas por mês? → Cerca de 40");
    // B2: an answer with a phone number never leaves the server.
    expect(await createRequest({ id: accountId }, { versionId: sourceId, kind: "REVIEW", answers: [{ question: "Q?", answer: "liga para 912 345 678" }] }, new Date())).toEqual({ ok: false, error: "contact_in_text" });
    await lease(asked.id);
    expect((await storeResult(asked.id, result("40"), new Date())).ok).toBe(true);
    const v = await prisma.cvVersion.findFirstOrThrow({ where: { accountId, aiRequestId: asked.id } });
    expect(v.aiDoc).not.toBeNull();
  });

  it("Pedro 14/12: 'Partir de: O meu perfil' builds a new base CV from the profile even when the person has CVs", async () => {
    const other = await prisma.job.findMany({ where: { active: true, slug: { not: jobSlug } }, select: { slug: true }, take: 1 });
    const fixture = other[0] ? null : `${TAG}-job2`;
    if (fixture) await prisma.job.create({ data: { id: fixture, slug: fixture, company: "Fixture Co", location: "Worldwide", referralUrl: "https://example.test", translations: { create: { locale: "en", title: "Data QA", description: "Review data.", summary: "QA" } } } });
    const ref = other[0]?.slug ?? fixture!;
    await prisma.proProfile.upsert({ where: { accountId }, create: { accountId, headline: "Profile headline", summary: "From the profile." }, update: { headline: "Profile headline", summary: "From the profile." } });
    await prisma.proExperience.create({ data: { accountId, title: "Analyst", company: "Profile Co", startDate: "2021-01", current: true, bullets: ["Did profile things"], order: 0 } });
    try {
      expect(await prisma.cvVersion.count({ where: { accountId, source: "MANUAL" } })).toBeGreaterThan(0);
      const r = await requestJobPrep({ id: accountId, locale: "pt" }, ent, { jobRef: ref, fromProfile: true, language: "pt" }, new Date());
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const row = await prisma.jobPrep.findUniqueOrThrow({ where: { id: r.id } });
      const v = await prisma.cvVersion.findUniqueOrThrow({ where: { id: row.versionId } });
      expect(v.source).toBe("BASE");
      expect(JSON.stringify(v.doc)).toContain("Profile headline");
    } finally {
      await prisma.proExperience.deleteMany({ where: { accountId } });
      await prisma.proProfile.deleteMany({ where: { accountId } });
      if (fixture) await prisma.job.delete({ where: { id: fixture } }).catch(() => undefined);
    }
  });
});
