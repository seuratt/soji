#!/usr/bin/env node
/**
 * Local helper for the job panel captures (APP-517): puts the trial test account (qa-f1-percurso) in the states the
 * screenshot bank cannot reach on its own, and takes them away again. LOCAL database only (refuses anything else).
 *
 *   node scripts/ux/job-panel-states.mjs up     # one RUNNING preparation on --running (default below)
 *   node scripts/ux/job-panel-states.mjs down   # removes what `up` created (marked by its note)
 *
 * How each state of the panel's primary is reached with the test accounts (jobs from the local data, 26/11/2026):
 *   prepare  trial · mercor-ai-safety-red-teamer (eligible, no preparation, 1 of 2 left)
 *   check    trial · mercor-real-estate-appraisal-expert (eligibility "check")
 *   no       trial · tech:senior-product-manager-paris-or-remote-lemlist-2d8783 (eligibility "no")
 *   ready    trial · mercor-spreadsheet-qa-workbook-maintenance-evaluator (READY preparation)
 *   running  after `up`: trial · the --running job
 *   quota    after `up`: trial · mercor-ai-safety-red-teamer (the RUNNING one uses the free week's 2nd preparation)
 *   trial    free (academy.test) · any job (free week never used)
 *   pro/listing: free account with trialUsedAt set / app setting job_prep_enabled off (not seeded here)
 */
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
const args = process.argv.slice(2);
const cmd = args[0];
const running = args.includes("--running") ? args[args.indexOf("--running") + 1] : "mercor-management-consulting-expert";
const db = new PrismaClient();

try {
  const account = await db.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" }, select: { id: true } });
  if (!account) throw new Error("trial test account not found");
  if (cmd === "up") {
    const ready = await db.jobPrep.findFirst({ where: { accountId: account.id }, select: { versionId: true, weekOf: true } });
    const version = ready?.versionId ?? (await db.cvVersion.findFirst({ where: { accountId: account.id }, select: { id: true } }))?.id;
    if (!version) throw new Error("trial account has no CV version");
    await db.jobPrep.deleteMany({ where: { accountId: account.id, note: MARK } });
    await db.jobPrep.create({
      data: { accountId: account.id, jobRef: running, jobTitle: running, company: "Seed", versionId: version, note: MARK, status: "RUNNING", weekOf: ready?.weekOf ?? new Date(), leaseUntil: new Date(Date.now() + 3600_000) },
    });
    console.log(`RUNNING preparation on ${running} (trial account).`);
  } else if (cmd === "down") {
    const r = await db.jobPrep.deleteMany({ where: { accountId: account.id, note: MARK } });
    console.log(`Removed ${r.count} seeded preparation(s).`);
  } else {
    console.error("Usage: job-panel-states.mjs up|down [--running <jobRef>]");
    process.exitCode = 1;
  }
} finally {
  await db.$disconnect();
}
