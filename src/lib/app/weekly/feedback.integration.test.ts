import { randomUUID } from "node:crypto";
import { it, expect, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { saveMatchFeedback } from "@/app/actions/app-match-feedback";
const identity = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/app/entitlements-server", () => ({
  requireFeature: async () => ({ account: identity }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
it.skipIf(process.env.SOJI_MONTHLY_MYSQL_TEST !== "1")(
  "links an existing application once and keeps unreviewed feedback out of general reports",
  async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["localhost", "127.0.0.1"].includes(u.hostname) ||
      u.pathname !== "/soji_monthly_value_test"
    )
      throw Error("Use isolated MySQL");
    const slug = "feedback-" + randomUUID(),
      a = await prisma.academyLearner.create({
        data: { email: slug + "@example.test", name: "QA" },
      });
    identity.id = a.id;
    const where = { accountId: a.id };
    let application = "";
    try {
      await prisma.job.create({
        data: {
          slug,
          company: "QA",
          location: "Worldwide",
          referralUrl: "https://example.test/listing",translations:{create:{locale:"en",title:"AI Evaluator",summary:"Fixture",description:"Fixture"}},
        },
      });
      application = (
        await prisma.proApplication.create({
          data: {
            ...where,
            status: "SAVED",
            source: "MANUAL",
            title: "Existing job",
          },
        })
      ).id;
      const match = await prisma.weeklyMatch.create({
        data: {
          ...where,
          weekOf: new Date(),
          status: "DELIVERED",
          jobs: [{ ref: slug, title: "Existing job", company: "QA" }],
        },
      });
      const submit = (reason: string, extra: Record<string, string> = {}) => {
        const form = new FormData();
        Object.entries({ reason, ...extra }).forEach(([k, v]) =>
          form.set(k, v),
        );
        return saveMatchFeedback(match.id, slug, form);
      };
      await expect(submit("applied")).rejects.toThrow();
      await submit("applied", { confirm: "on", application });
      await submit("applied", { confirm: "on", application });
      expect(
        await prisma.proApplication.count({
          where: { ...where, jobSlug: slug },
        }),
      ).toBe(1);
      expect(
        await prisma.proApplicationEvent.count({
          where: { applicationId: application, to: "APPLIED" },
        }),
      ).toBe(1);
      await submit("country", { issue: "permit" });
      await submit("rate", { persist: "on", minimum: "22", currency: "EUR" });
      expect(await prisma.matchFeedback.findFirst({ where })).toMatchObject({
        source: "https://example.test/listing",
        issue: "permit",
        reviewedAt: null,
        minRate: 22,
      });
      expect(await prisma.jobReport.count({ where: { jobRef: slug } })).toBe(0);
      await submit("area",{persist:"on"});
      expect(await prisma.matchFeedback.findFirst({where})).toMatchObject({excludedArea:"ai-evaluator",minRate:22});
      await submit("area");
      expect(await prisma.matchFeedback.findFirst({where})).toMatchObject({excludedArea:null,minRate:22});
      const outside = new FormData();
      outside.set("reason", "area");
      await expect(
        saveMatchFeedback(match.id, slug + "-other", outside),
      ).rejects.toThrow();
    } finally {
      await prisma.proApplicationEvent.deleteMany({
        where: { applicationId: application },
      });
      await prisma.matchFeedback.deleteMany({ where });
      await prisma.proApplication.deleteMany({ where });
      await prisma.weeklyMatch.deleteMany({ where });
      await prisma.job.deleteMany({ where: { slug } });
      await prisma.academyLearner.delete({ where: { id: a.id } });
    }
  },
);
