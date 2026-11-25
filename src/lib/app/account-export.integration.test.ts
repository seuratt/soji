import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { deleteAccountData, exportAccount, recordDataEvent } from "./account-data";

describe.skipIf(process.env.SOJI_FOUNDER_MYSQL_TEST !== "1")("account export against local MySQL", () => {
  let local = false;
  beforeAll(() => { vi.stubEnv("APP_DB", "mysql"); });
  afterAll(async () => {
    if (local) await prisma.$disconnect();
    vi.unstubAllEnvs();
  });

  it("includes the missing app and Academy records and excludes the other account and sign-in secrets", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || !["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/soji_founder_047_test") {
      throw new Error("Use only the isolated local soji_founder_047_test database");
    }
    local = true;
    const suffix = randomUUID().slice(0, 8);
    const ids: string[] = [];
    const matchIds: string[] = [];
    const now = new Date();
    try {
      for (const label of ["mine", "other"]) {
        const acc = await prisma.academyLearner.create({ data: {
          email: `app132-${label}-${suffix}@example.test`, name: label,
          passwordHash: "private-password-fixture", calendarToken: randomUUID(),
        } });
        ids.push(acc.id);
        const match = await prisma.weeklyMatch.create({ data: { accountId: acc.id, weekOf: now, status: "DELIVERED" } });
        matchIds.push(match.id);
        await Promise.all([
          prisma.cancelReason.create({ data: { accountId: acc.id, reason: "OTHER", text: `${label}-cancel-note` } }),
          prisma.jobReport.create({ data: { accountId: acc.id, jobRef: `${label}-job`, reason: "OTHER" } }),
          prisma.weeklyMatchItem.create({ data: { weeklyMatchId: match.id, jobRef: `${label}-job`, rank: 1, message: `${label}-match-message` } }),
          prisma.academyAttempt.create({ data: {
            learnerId: acc.id, endsAt: now, submittedAt: now, questionIds: "private-exam-question-ids", answers: `${label}-exam-answer`,
          } }),
          prisma.academyAttempt.create({ data: {
            learnerId: acc.id, endsAt: now, questionIds: "private-ongoing-exam", answers: "private-unsubmitted-answer",
          } }),
          prisma.academyCertificate.create({ data: { learnerId: acc.id, code: `${label === "mine" ? "m" : "o"}${suffix}`, displayName: label } }),
        ]);
      }

      const payload = await exportAccount(ids[0]!);
      expect(payload.cancelReasons).toMatchObject([{ text: "mine-cancel-note" }]);
      expect(payload.jobReports).toMatchObject([{ jobRef: "mine-job" }]);
      expect(payload.weeklyMatches).toMatchObject([{ items: [{ message: "mine-match-message" }] }]);
      expect(payload.academy.attempts).toMatchObject([{ answers: "mine-exam-answer" }]);
      expect(payload.academy.certificates).toMatchObject([{ displayName: "mine" }]);
      const body = JSON.stringify(payload);
      expect(body).not.toMatch(/other-|private-password-fixture|private-exam-question-ids|private-ongoing-exam|private-unsubmitted-answer|calendarToken/);
    } finally {
      await prisma.weeklyMatchItem.deleteMany({ where: { weeklyMatchId: { in: matchIds } } });
      await prisma.weeklyMatch.deleteMany({ where: { id: { in: matchIds } } });
      await prisma.cancelReason.deleteMany({ where: { accountId: { in: ids } } });
      await prisma.jobReport.deleteMany({ where: { accountId: { in: ids } } });
      await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    }
  });
  it("keeps a receipt of the export and of the deletion, with no personal data, after the account is erased", async () => {
    if (new URL(process.env.DATABASE_URL ?? "").pathname !== "/soji_founder_047_test") throw new Error("Use only the isolated local soji_founder_047_test database");
    local = true;
    const acc = await prisma.academyLearner.create({ data: { email: `app140-gdpr-${randomUUID().slice(0, 8)}@example.test`, name: "gdpr" } });
    try {
      await prisma.techJobApply.create({ data: { jobId: "tech-job-x", accountId: acc.id, weekKey: "2026-W48" } });
      expect((await exportAccount(acc.id)).techStartupApplications).toMatchObject([{ week: "2026-W48" }]);
      await recordDataEvent(acc.id, "DATA_EXPORT");
      await deleteAccountData(acc.id);
      expect(await prisma.techJobApply.count({ where: { accountId: acc.id } })).toBe(0);
      await recordDataEvent(acc.id, "ACCOUNT_DELETED");
      const rows = await prisma.subEvent.findMany({ where: { accountId: acc.id }, orderBy: { at: "asc" }, select: { type: true, meta: true, amountCents: true } });
      expect(rows.map((r) => r.type).sort()).toEqual(["ACCOUNT_DELETED", "DATA_EXPORT"]);
      expect(rows.every((r) => r.meta === null && r.amountCents === null)).toBe(true);
      const after = await prisma.academyLearner.findUnique({ where: { id: acc.id }, select: { email: true, deletedAt: true } });
      expect(after?.deletedAt).toBeTruthy();
      expect(after?.email).toBe(`deleted-${acc.id}@deleted.invalid`);
    } finally {
      await prisma.subEvent.deleteMany({ where: { accountId: acc.id } });
      await prisma.academyLearner.deleteMany({ where: { id: acc.id } });
    }
  });
});
