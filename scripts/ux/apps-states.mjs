#!/usr/bin/env node
/**
 * Local helper for the Candidaturas v2 captures (APP-519): gives the trial and free test accounts a varied set of
 * applications (every live stage, a closed one, "no reply for 19 days", a booked interview, a prepared one), and takes
 * them away again. LOCAL database only (refuses anything else). The pro test account already has real local rows.
 *
 *   node scripts/ux/apps-states.mjs up      # adds the rows (trial: 7, free: 7)
 *   node scripts/ux/apps-states.mjs down    # deletes exactly the rows (and their history) that `up` added
 *
 * The ids `up` created are kept in scripts/ux/.apps-state.json (git-ignored), so `down` never touches anything else.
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

const STATE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".apps-state.json");
const ACCOUNTS = ["qa-f1-percurso@example.test", "academy.test@example.test"];
const DAY = 86_400_000;
const now = Date.now();
const at = (days) => new Date(now - days * DAY);
// Next Tuesday 15:00 Lisbon (UTC in winter).
const tue = (() => {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + ((9 - d.getUTCDay()) % 7 || 7));
  d.setUTCHours(15, 0, 0, 0);
  return d;
})();

const SET = [
  { title: "Translator EN to PT", company: "Mercor", status: "APPLIED", appliedAt: at(19), lastChangeAt: at(19) },
  { title: "Data Annotator (Spanish)", company: "Micro1", status: "APPLIED", appliedAt: at(3), lastChangeAt: at(3) },
  { title: "AI Trainer · Portuguese", company: "Outlier", status: "INTERVIEW", appliedAt: at(10), lastChangeAt: at(2), eventAt: tue, eventKind: "INTERVIEW" },
  { title: "Search Quality Rater", company: "TELUS Digital", status: "TEST", appliedAt: at(8), lastChangeAt: at(1) },
  { title: "Response Rating Specialist", company: "Alignerr", status: "OFFER", appliedAt: at(14), lastChangeAt: at(1) },
  { title: "Prompt Writer", company: "Scale AI", status: "SAVED", lastChangeAt: at(1), preparedAt: at(1) },
  { title: "Content Moderator", company: "Appen", status: "REJECTED", appliedAt: at(30), lastChangeAt: at(12) },
];

const db = new PrismaClient();
try {
  const cmd = process.argv[2];
  if (cmd === "up") {
    if (existsSync(STATE)) throw new Error("a previous `up` is still active: run `down` first");
    const ids = [];
    for (const email of ACCOUNTS) {
      const acc = await db.academyLearner.findFirst({ where: { email }, select: { id: true } });
      if (!acc) throw new Error(`test account not found: ${email}`);
      for (const r of SET) {
        const row = await db.proApplication.create({ data: { accountId: acc.id, source: "MANUAL", ...r } });
        await db.proApplicationEvent.create({ data: { applicationId: row.id, from: null, to: r.status, at: r.lastChangeAt } });
        ids.push(row.id);
      }
      console.log(`${email}: ${SET.length} applications added.`);
    }
    writeFileSync(STATE, JSON.stringify({ ids }, null, 2));
  } else if (cmd === "down") {
    if (!existsSync(STATE)) {
      console.log("Nothing to undo.");
    } else {
      const { ids } = JSON.parse(readFileSync(STATE, "utf8"));
      await db.proApplicationEvent.deleteMany({ where: { applicationId: { in: ids } } });
      const r = await db.proApplication.deleteMany({ where: { id: { in: ids } } });
      await db.proWork.deleteMany({ where: { applicationId: { in: ids } } });
      unlinkSync(STATE);
      console.log(`Removed ${r.count} seeded applications.`);
    }
  } else {
    console.log("Usage: node scripts/ux/apps-states.mjs up|down");
    process.exitCode = 1;
  }
} finally {
  await db.$disconnect();
}
