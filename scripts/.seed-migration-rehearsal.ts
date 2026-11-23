import { Prisma } from "@prisma/client";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { requireLocalRehearsal, tablePlan } from "./lib/supabase-rehearsal";

const date = new Date("2026-11-16T00:00:00.000Z");
const later = new Date("2026-11-24T00:00:00.000Z");
const id = (table: string) => `rehearsal-${table.toLowerCase()}`;
const accountId = id("AcademyLearner");
const email = "verified@example.test";
const enums = new Map(Prisma.dmmf.datamodel.enums.map((e) => [e.name, e.values[0].name]));

async function seed() {
  requireLocalRehearsal();
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage().drawText("Synthetic migration CV", { font });
  const fileData = await doc.save();
  const fixtures: Record<string, object> = {
    AcademyLearner: { email, emailVerifiedAt: date, name: "Verified Fixture", locale: "pt", plan: "ACTIVE", passwordHash: "synthetic-legacy-hash", paidAt: date, currentPeriodEnd: later },
    AcademyAttempt: { questionIds: JSON.stringify([id("AcademyQuestion")]), answers: JSON.stringify({ q1: "synthetic" }) },
    AcademyCertificate: { code: "ACDEFGHJKMNP" },
    AcademyQuestion: { moduleId: id("AcademyModule") },
    ProCvFile: { fileName: "synthetic.pdf", fileType: "pdf", fileSize: fileData.length, fileData, createdAt: date },
    ProApplication: { status: "SAVED", source: "JOB", jobSlug: "job-rehearsal" },
    ProApplicationEvent: { to: "SAVED" },
    CvVersion: { doc: { summary: "Synthetic", meta: { a: 0, z: 2 }, experience: [] }, locale: "pt" },
    WeeklyMatch: { status: "DELIVERED", candidates: [{ ref: id("Job"), slug: "job-rehearsal" }], jobs: Prisma.JsonNull },
    ProWaitlist: { email, accountId, wave: 1, seat: 1, confirmedAt: date, tokenHash: "f".repeat(64) },
    TrialNotice: { kind: "window_day1", sentAt: date, claimedUntil: later },
    Job: { slug: "job-rehearsal", meta: { hoursPerWeek: "10-20", payCadence: "weekly" } },
    JobAlertPref: { accountId },
    JobReport: { reason: "OTHER", jobRef: "job-rehearsal" },
    SubEvent: { type: "ENDED", accountId: "former-account-with-retention" },
  };
  const values: Record<string, string> = {
    locale: "en", currency: "EUR", baseCurrency: "EUR", month: "2026-11",
    moduleId: id("AcademyModule"), stepId: id("AcademyStep"), questionId: id("AcademyQuestion"),
    learnerId: accountId, accountId, versionId: id("CvVersion"), applicationId: id("ProApplication"),
    weeklyMatchId: id("WeeklyMatch"), reminderId: id("ProReminder"), jobId: id("Job"),
  };

  for (const { source, key } of tablePlan()) {
    const data: Record<string, unknown> = { [key]: key === "accountId" ? accountId : id(source.name) };
    for (const field of source.fields) {
      if (field.kind === "object" || !field.isRequired || field.hasDefaultValue || field.name === key) continue;
      const { name, type } = field;
      data[name] = values[name] ?? enums.get(type) ?? ({ String: "fixture", Int: 1, DateTime: date, Json: { nested: [true, 0, null] }, Boolean: false })[type];
    }
    const model = source.name[0].toLowerCase() + source.name.slice(1);
    await (prisma as unknown as Record<string, { createMany(args: object): Promise<unknown> }>)[model].createMany({ data: [{ ...data, ...fixtures[source.name] }], skipDuplicates: true });
  }
  await prisma.academyLearner.createMany({ data: [
    { id: "rehearsal-unverified", email: "unverified@example.test", name: "Unverified Fixture", locale: "es", passwordHash: "legacy-local-only" },
    { id: "rehearsal-deleted", email: "deleted-rehearsal@deleted.invalid", name: "", deletedAt: date },
  ], skipDuplicates: true });
  await prisma.proExperience.createMany({ data: Array.from({ length: 501 }, (_, i) => ({
    id: `rehearsal-experience-${String(i).padStart(4, "0")}`, accountId, title: `Synthetic role ${i}`, order: i + 1,
  })), skipDuplicates: true });
  await prisma.academySession.createMany({ data: [{ learnerId: accountId, tokenHash: "a".repeat(64) }], skipDuplicates: true });
  console.log("Synthetic rehearsal dataset ready");
}

seed().catch((error) => {
  // This script creates synthetic data, so fixture errors can be inspected locally.
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
