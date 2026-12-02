import { randomUUID } from "node:crypto";
import { it, expect } from "vitest";
import { prisma } from "@/lib/prisma";
import { preselect } from "./service";

it.skipIf(process.env.SOJI_MONTHLY_MYSQL_TEST !== "1")(
  "replays two weeks for PT/BR against the same four listings",
  async () => {
    const db = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["localhost", "127.0.0.1"].includes(db.hostname) ||
      db.pathname !== "/soji_monthly_value_test"
    )
      throw Error("Use the isolated monthly value test database");
    const prefix = "weekly-" + randomUUID(),
      accounts: string[] = [],
      slugs = ["applied", "low", "country", "estimate"].map(
        (s) => prefix + "-" + s,
      );
    const [applied, low, country, estimate] = slugs as [
      string,
      string,
      string,
      string,
    ];
    const first = new Date(),
      second = new Date(+first + 7 * 86400000);
    const rules = {
      source: "https://example.test/rules",
      checkedAt: "2026-11-20",
      authorization: null,
      signupCountries: ["PT", "BR"],
      payoutCountries: ["PT", "BR"],
    };
    let week = "";
    try {
      for (const residence of ["PT", "BR"]) {
        const account = await prisma.academyLearner.create({
          data: {
            name: "Fixture",
            email: prefix + residence + "@example.test",
          },
        });
        accounts.push(account.id);
        await prisma.proProfile.create({
          data: {
            accountId: account.id,
            country: residence,
            targetRoles: ["rlhf"],
            languages: [{ code: "en", level: "C1" }],
          },
        });
      }
      for (const slug of slugs)
        await prisma.job.create({
          data: {
            slug,
            company: "Outlier",
            location: "Worldwide",
            referralUrl: "https://example.test/listing",
            salaryMin: 10,
            salaryMax: slug === low ? 12 : 30,
            salaryCurrency: "EUR",
            meta: {
              applicationRules: {
                ...rules,
                rateOrigin: slug === estimate ? "estimate" : "listing",
              },
            },
            translations: {
              create: {
                locale: "en",
                title: "AI Evaluator",
                summary: "Review answers",
                description: "Evaluate training responses.",
              },
            },
          },
        });
      const picks = async (i: number, now: Date) =>
        (await preselect(accounts[i]!, "en", now)).filter((j) =>
          j.ref.startsWith(prefix),
        );
      const original = await picks(0, first);
      expect(original.map((j) => j.ref).sort()).toEqual([...slugs].sort());
      const snapshot = [original.find((j) => j.ref === applied)!];
      week = (
        await prisma.weeklyMatch.create({
          data: {
            accountId: accounts[0]!,
            weekOf: first,
            status: "DELIVERED",
            jobs: JSON.parse(JSON.stringify(snapshot)),
          },
        })
      ).id;
      await prisma.proApplication.create({
        data: {
          accountId: accounts[0]!,
          jobSlug: applied,
          status: "APPLIED",
          title: "AI Evaluator",
          source: "MM_WEEKLY",
        },
      });
      await prisma.matchFeedback.create({
        data: {
          accountId: accounts[0]!,
          jobRef: applied,
          matchId: week,
          reason: "rate",
        },
      });
      expect((await picks(0, second)).map((j) => j.ref)).toContain(low);
      await prisma.matchFeedback.update({
        where: {
          accountId_jobRef: { accountId: accounts[0]!, jobRef: applied },
        },
        data: { minRate: 20, currency: "EUR" },
      });
      await prisma.job.update({
        where: { slug: country },
        data: { meta: { applicationRules: { ...rules, residence: ["BR"] } } },
      });
      const next = await picks(0, second);
      expect(next.map((j) => j.ref)).toEqual([estimate]);
      expect(next[0]?.rate?.origin).toBe("estimate");
      expect((await picks(1, second)).map((j) => j.ref).sort()).toEqual(
        [...slugs].sort(),
      );
      expect(
        (await prisma.weeklyMatch.findUniqueOrThrow({ where: { id: week } }))
          .jobs,
      ).toEqual(snapshot);
      await prisma.matchFeedback.update({
        where: {
          accountId_jobRef: { accountId: accounts[0]!, jobRef: applied },
        },
        data: { minRate: null, currency: null },
      });
      expect((await picks(0, second)).map((j) => j.ref).sort()).toEqual(
        [estimate, low].sort(),
      );
    } finally {
      const where = { accountId: { in: accounts } };
      await prisma.matchFeedback.deleteMany({ where });
      await prisma.proApplication.deleteMany({ where });
      await prisma.weeklyMatch.deleteMany({ where });
      await prisma.proProfile.deleteMany({ where });
      await prisma.academyLearner.deleteMany({
        where: { id: { in: accounts } },
      });
      await prisma.job.deleteMany({ where: { slug: { in: slugs } } });
    }
  },
);

it.skipIf(process.env.SOJI_MONTHLY_MYSQL_TEST !== "1")(
  "keeps the trial material allowance across weeks and preserves an edited application",
  async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["localhost", "127.0.0.1"].includes(u.hostname) ||
      u.pathname !== "/soji_monthly_value_test"
    )
      throw Error("Use isolated MySQL");
    const { storeResult } = await import("./service");
    const { buildBaseDoc } = await import("../base-cv");
    const now = new Date(),
      slug = "trial-" + randomUUID();
    const a = await prisma.academyLearner.create({
      data: {
        name: "QA",
        email: slug + "@example.test",
        plan: "TRIAL",
        trialEndsAt: new Date(+now + 86400000),
      },
    });
    const weeks: string[] = [];
    try {
      await prisma.proProfile.create({
        data: { accountId: a.id, country: "PT" },
      });
      const job = await prisma.job.create({
        data: {
          slug,
          company: "Outlier",
          location: "Worldwide",
          referralUrl: "https://example.test",
          translations: {
            create: {
              locale: "en",
              title: "AI evaluator",
              summary: "Local",
              description: "Synthetic",
            },
          },
        },
      });
      const base = await buildBaseDoc(a.id, "en");
      const manual = await prisma.cvVersion.create({
        data: {
          accountId: a.id,
          label: "Manual",
          locale: "en",
          source: "MANUAL",
          doc: JSON.parse(JSON.stringify(base)),
        },
      });
      const draft = await prisma.proApplication.create({
        data: {
          accountId: a.id,
          jobSlug: slug,
          title: "Fixture",
          status: "SAVED",
          source: "SITE",
          cvVersionId: manual.id,
          preparedMessage: "My edited message",
          preparedAt: now,
        },
      });
      for (let i = 0; i < 3; i++) {
        if (i === 1)
          await prisma.job.update({
            where: { id: job.id },
            data: {
              meta: {
                applicationRules: {
                  source: "https://example.test",
                  checkedAt: "2026-11-20",
                  authorization: null,
                  signupCountries: ["PT"],
                  payoutCountries: ["PT"],
                },
              },
            },
          });
        const w = await prisma.weeklyMatch.create({
          data: {
            accountId: a.id,
            weekOf: new Date(+now + 7 * i * 86400000),
            status: "CLAIMED",
            candidates: [
              {
                ref: slug,
                slug,
                title: "AI evaluator",
                company: "Outlier",
                preparation: "ok",
              },
            ],
          },
        });
        weeks.push(w.id);
        const answer = {
          ranking: [{ ref: slug, score: 90, why: "Profile fit" }],
          items: [
            {
              ref: slug,
              cv: base,
              message: "Automatic message",
              messageLocale: "en",
            },
          ],
          gaps: [],
        };
        expect((await storeResult(w.id, answer, now)).ok).toBe(true);
        expect(
          await prisma.weeklyMatchItem.count({
            where: { weeklyMatchId: { in: weeks } },
          }),
          // Since df87ea8 (canApply, Pedro's rule "misto", 25/11) a role without reviewed platform rules is "ok" with notes, so
          // week 0 already gets its one trial material; later weeks keep the same single allowance (still 1 in total).
        ).toBe(1);
      }
      expect(
        await prisma.proApplication.findUnique({ where: { id: draft.id } }),
      ).toMatchObject({
        cvVersionId: manual.id,
        preparedMessage: "My edited message",
        status: "SAVED",
      });
    } finally {
      const where = { accountId: a.id };
      await prisma.weeklyMatchItem.deleteMany({
        where: { weeklyMatchId: { in: weeks } },
      });
      await prisma.weeklyMatch.deleteMany({ where });
      await prisma.proApplication.deleteMany({ where });
      await prisma.cvVersion.deleteMany({ where });
      await prisma.proProfile.deleteMany({ where });
      await prisma.academyLearner.delete({ where: { id: a.id } });
      await prisma.job.deleteMany({ where: { slug } });
    }
  },
);
