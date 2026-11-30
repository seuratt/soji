#!/usr/bin/env node
/**
 * Local helper for the job panel captures (APP-517): puts the trial test account (qa-f1-percurso) in the states the
 * screenshot bank cannot reach on its own, and takes them away again. LOCAL database only (refuses anything else).
 *
 *   node scripts/ux/job-panel-states.mjs up [running] [pro] [listing]   # default: running
 *   node scripts/ux/job-panel-states.mjs down                            # undoes everything `up` did
 *
 *   running  one RUNNING preparation on --running for the trial account (also makes the free week's quota 0)
 *   pro      the free test account (academy.test) gets trialUsedAt = now (free week already used)
 *   listing  the app switch job_prep_enabled = "false" (AI preparation off for everyone, LOCAL only)
 *   ask      (APP-552) the trial account has mercor-real-estate-appraisal-expert on the board, Guardada, listing opened just
 *            now from "Candidatar" and not answered yet → the panel opens with "Já te candidataste?"
 *   later    (APP-552) the trial account answered "Ainda não" 3 days ago on mercor-ai-safety-red-teamer → Hoje shows
 *            "Ainda te queres candidatar a …?"
 *   consent  (APP-552) the trial account has the AI consent stored (the dialog shows the short line; Definições shows the date)
 *   setup    the free test account (academy.test) gets onboardingStep = 2 (Hoje Grátis with the set-up banner, APP-523);
 *            `done` instead sets it to 5 (onboarding finished)
 * What `up` changed is kept in scripts/ux/.job-panel-state.json (git-ignored) so `down` restores the exact old values.
 *
 * How each state of the panel's primary is reached with the test accounts (jobs from the local data, 26/11/2026):
 *   prepare  trial · mercor-ai-safety-red-teamer (eligible, no preparation, 1 of 2 left)
 *   check    trial · mercor-real-estate-appraisal-expert (eligibility "check")
 *   no       trial · tech:senior-product-manager-paris-or-remote-lemlist-2d8783 (eligibility "no")
 *   ready    trial · mercor-spreadsheet-qa-workbook-maintenance-evaluator (READY preparation)
 *   running  after `up`: trial · the --running job
 *   quota    after `up`: trial · mercor-ai-safety-red-teamer (the RUNNING one uses the free week's 2nd preparation)
 *   trial    free (academy.test) · any job (free week never used)
 *   pro      after `up pro`: free · any job
 *   listing  after `up listing`: trial or pro · any eligible job without a preparation
 *   closed   any account · tech:account-executive-enterprise-future-opportunities-san-francisco-chicago-new-york-1password-a94d10
 *            (a closed Tech & Startups role in the local data; no SOJI job is inactive locally)
 *   missing  any account · ?job=nao-existe-xyz (toast + the parameter leaves the URL; no panel to capture)
 *   error    not seedable: block the server action in the browser (QA did it with a fetch override)
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";

const { PrismaClient } = prismaPkg;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error("Refusing: DATABASE_URL is not a local database.");
  process.exit(1);
}

const MARK = "APP-517 capture seed";
const STATE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".job-panel-state.json");
const args = process.argv.slice(2);
const cmd = args[0];
const runningRef = args.includes("--running") ? args[args.indexOf("--running") + 1] : "mercor-management-consulting-expert";
const wanted = args.slice(1).filter((a, i, all) => !a.startsWith("--") && all[i - 1] !== "--running");
const states = cmd === "up" ? (wanted.length ? wanted : ["running"]) : [];
const db = new PrismaClient();

try {
  if (cmd === "up") {
    if (existsSync(STATE)) throw new Error("a previous `up` is still active: run `down` first");
    const saved = {};
    for (const st of states) {
      if (st === "running") {
        const account = await db.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" }, select: { id: true } });
        if (!account) throw new Error("trial test account not found");
        const ready = await db.jobPrep.findFirst({ where: { accountId: account.id }, select: { versionId: true, weekOf: true } });
        const version = ready?.versionId ?? (await db.cvVersion.findFirst({ where: { accountId: account.id }, select: { id: true } }))?.id;
        if (!version) throw new Error("trial account has no CV version");
        await db.jobPrep.create({
          data: { accountId: account.id, jobRef: runningRef, jobTitle: runningRef, company: "Seed", versionId: version, note: MARK, status: "RUNNING", weekOf: ready?.weekOf ?? new Date(), leaseUntil: new Date(Date.now() + 3600_000) },
        });
        saved.running = { accountId: account.id };
        console.log(`running: RUNNING preparation on ${runningRef} (trial account).`);
      } else if (st === "pro") {
        const free = await db.academyLearner.findFirst({ where: { email: "academy.test@example.test" }, select: { id: true, trialUsedAt: true } });
        if (!free) throw new Error("free test account not found");
        await db.academyLearner.update({ where: { id: free.id }, data: { trialUsedAt: new Date() } });
        saved.pro = { id: free.id, trialUsedAt: free.trialUsedAt?.toISOString() ?? null };
        console.log("pro: free account marked as having used its free week.");
      } else if (st === "setup" || st === "done") {
        const free = await db.academyLearner.findFirst({ where: { email: "academy.test@example.test" }, select: { id: true, onboardingStep: true } });
        if (!free) throw new Error("free test account not found");
        await db.academyLearner.update({ where: { id: free.id }, data: { onboardingStep: st === "setup" ? 2 : 5 } });
        saved.setup = { id: free.id, onboardingStep: free.onboardingStep };
        console.log(`${st}: free account onboardingStep = ${st === "setup" ? 2 : 5} (was ${free.onboardingStep}).`);
      } else if (st === "ask" || st === "later") {
        const account = await db.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" }, select: { id: true } });
        if (!account) throw new Error("trial test account not found");
        const ref = st === "ask" ? "mercor-real-estate-appraisal-expert" : "mercor-ai-safety-red-teamer";
        if (await db.proApplication.findFirst({ where: { accountId: account.id, jobSlug: ref } })) throw new Error(`${st}: the trial account already has ${ref} on the board`);
        const job = await db.job.findUnique({ where: { slug: ref }, select: { company: true, translations: { where: { locale: "en" }, select: { title: true } } } });
        const ago = new Date(Date.now() - (st === "later" ? 3 * 86_400_000 : 60_000));
        await db.proApplication.create({
          data: {
            accountId: account.id, jobSlug: ref, title: job?.translations[0]?.title ?? ref, company: job?.company ?? null, status: "SAVED", source: "SITE", notes: MARK,
            listingOpenedAt: ago, ...(st === "later" ? { applyAskedAt: ago, applyLaterAt: ago } : {}),
          },
        });
        saved[st] = { ref };
        console.log(`${st}: seeded application on ${ref} (trial account).`);
      } else if (st === "consent") {
        const t = await db.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" }, select: { id: true, jobPrepConsentAt: true, jobPrepConsentVersion: true } });
        if (!t) throw new Error("trial test account not found");
        await db.academyLearner.update({ where: { id: t.id }, data: { jobPrepConsentAt: new Date(), jobPrepConsentVersion: "2026-11-30" } });
        saved.consent = { id: t.id, at: t.jobPrepConsentAt?.toISOString() ?? null, version: t.jobPrepConsentVersion };
        console.log("consent: trial account has the AI consent stored.");
      } else if (st === "listing") {
        const row = await db.appSetting.findUnique({ where: { key: "job_prep_enabled" } });
        await db.appSetting.upsert({ where: { key: "job_prep_enabled" }, update: { value: "false" }, create: { key: "job_prep_enabled", value: "false" } });
        saved.listing = { value: row?.value ?? null };
        console.log("listing: job_prep_enabled = false (local).");
      } else throw new Error(`unknown state: ${st}`);
      writeFileSync(STATE, JSON.stringify(saved, null, 2));
    }
  } else if (cmd === "down") {
    const saved = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
    const r = await db.jobPrep.deleteMany({ where: { note: MARK } });
    if (r.count) console.log(`running: removed ${r.count} seeded preparation(s).`);
    const seededApps = await db.proApplication.findMany({ where: { notes: MARK }, select: { id: true } });
    if (seededApps.length) {
      await db.proApplicationEvent.deleteMany({ where: { applicationId: { in: seededApps.map((a) => a.id) } } });
      await db.proApplication.deleteMany({ where: { id: { in: seededApps.map((a) => a.id) } } });
      console.log(`ask/later: removed ${seededApps.length} seeded application(s).`);
    }
    if (saved.pro) {
      await db.academyLearner.update({ where: { id: saved.pro.id }, data: { trialUsedAt: saved.pro.trialUsedAt ? new Date(saved.pro.trialUsedAt) : null } });
      console.log("pro: free account restored.");
    }
    if (saved.setup) {
      await db.academyLearner.update({ where: { id: saved.setup.id }, data: { onboardingStep: saved.setup.onboardingStep } });
      console.log(`setup: free account onboardingStep restored (${saved.setup.onboardingStep}).`);
    }
    if (saved.consent) {
      await db.academyLearner.update({ where: { id: saved.consent.id }, data: { jobPrepConsentAt: saved.consent.at ? new Date(saved.consent.at) : null, jobPrepConsentVersion: saved.consent.version } });
      console.log("consent: trial account restored.");
    }
    if (saved.listing) {
      if (saved.listing.value === null) await db.appSetting.deleteMany({ where: { key: "job_prep_enabled" } });
      else await db.appSetting.update({ where: { key: "job_prep_enabled" }, data: { value: saved.listing.value } });
      console.log(`listing: job_prep_enabled restored (${saved.listing.value ?? "no row"}).`);
    }
    if (existsSync(STATE)) unlinkSync(STATE);
  } else {
    console.error("Usage: job-panel-states.mjs up [running] [pro] [listing] [ask] [later] [consent] [setup|done] [--running <jobRef>] | down");
    process.exitCode = 1;
  }
} finally {
  await db.$disconnect();
}
