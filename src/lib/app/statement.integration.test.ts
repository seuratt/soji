import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { confirmPaste, changeStatement } from "@/app/actions/app-statements";
import { importEntries, deleteEntry } from "@/app/actions/app-finance";

const user = vi.hoisted(() => ({ id: "", financeCurrency: "EUR", edit: true }));
vi.mock("@/lib/app/entitlements-server", () => ({
  requireFeature: async () => {
    if (!user.edit) throw Error("read-only");
    return { account: user };
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("./fx", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./fx")>()),
  getEcbHistory: async () => [],
}));
it.skipIf(process.env.SOJI_MONTHLY_MYSQL_TEST !== "1")(
  "imports CSV and sheet once, links instalments and preserves closed November",
  async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["localhost", "127.0.0.1"].includes(u.hostname) ||
      u.pathname !== "/soji_monthly_value_test"
    )
      throw Error("Use isolated MySQL");
    const account = await prisma.academyLearner.create({
      data: { name: "QA", email: randomUUID() + "@example.test" },
    });
    const other = await prisma.academyLearner.create({
      data: { name: "Other QA", email: randomUUID() + "@example.test" },
    });
    user.id = account.id;
    // Pasted rows dated in the future are skipped since 0ceb93c (APP-532 B, same date rules as typing). Pin "today" after every
    // row date so the test does not change with the calendar (APP-555 fix round 1: it started failing once 2026-12 began).
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-15T12:00:00Z") });
    const group = { platform: "QA", currency: "EUR", period: "2026-11" };
    const form = (mode: string, props: Record<string, string> = {}) => {
      const f = new FormData();
      Object.entries({ ...group, mode, ...props }).forEach(([k, v]) =>
        f.set(k, v),
      );
      return f;
    };
    const row = (date: string, value: string, kind: string) => ({
      date,
      value,
      kind,
      platform: group.platform,
      currency: group.currency,
    });
    try {
      const csv = await importEntries([
        {
          date: "2026-12-01",
          amount: 120,
          currency: "EUR",
          kind: "INCOME",
          status: "PAID",
          platform: "QA",
        },
      ]);
      expect(csv.ok).toBe(true);
      const rows = [
        row("2026-11-01", "2", "execution"),
        row("2026-11-02", "3", "execution"),
        row("2026-11-03", "5", "execution"),
        row("2026-11-07", "2", "qualification"),
        row("2026-12-01", "120", "payment"),
        row("2027-01-01", "80", "payment"),
        row("2026-12-09", "2", "execution"),
      ];
      await prisma.proSession.create({
        data: {
          accountId: account.id,
          platform: "QA",
          date: new Date("2026-11-01"),
          minutes: 120,
        },
      });
      expect(await confirmPaste(rows)).toEqual({ inserted: 5, skipped: 0 });
      expect(await confirmPaste(rows)).toEqual({ inserted: 0, skipped: 0 });
      await changeStatement(form("save", { expected: "200" }));
      const receipts = await prisma.finEntry.findMany({
        where: { accountId: user.id },
        orderBy: { date: "asc" },
      });
      expect(receipts.map((r) => r.importOrigin)).toEqual(["csv", "sheet"]);
      await changeStatement(form("assign", { entry: receipts[0]!.id }));
      await changeStatement(form("close"));
      await changeStatement(form("close"));
      const key = {
        accountId_period_platform_currency: { accountId: user.id, ...group },
      };
      const get = () => prisma.finStatement.findUniqueOrThrow({ where: key });
      let history = (await get()).history as {
        totals?: {
          difference: number;
          executionRate: number;
          totalRate: number;
        };
      }[];
      expect(history.length).toBe(1);
      expect(history[0]?.totals?.difference).toBe(8000);
      await changeStatement(form("reopen"));
      await changeStatement(form("assign", { entry: receipts[1]!.id }));
      await changeStatement(form("assign", { entry: receipts[1]!.id }));
      await changeStatement(form("close"));
      history = (await get()).history as typeof history;
      expect(history).toHaveLength(3);
      expect(history[2]?.totals?.executionRate).toBe(2000);
      expect(history[2]?.totals?.totalRate).toBeCloseTo(1666.67, 2);
      expect(history[2]?.totals?.difference).toBe(0);
      expect(receipts.map((r) => r.date.toISOString().slice(0, 7))).toEqual([
        "2026-12",
        "2027-01",
      ]);
      expect(await deleteEntry(receipts[0]!.id)).toEqual({
        ok: false,
        error: "invalid",
      });
      await changeStatement(form("reopen"));
      await changeStatement(
        form("save", {
          expected: "212",
          explained: "12",
          explanation: "Confirmed fee",
        }),
      );
      const { explainedDifference } = await import("./statement");
      expect(explainedDifference((await get()).history, 1200)).toBe(1200);
      await changeStatement(form("remind",{date:"2027-02-02"}));
      await changeStatement(form("remind",{date:"2027-02-02"}));
      expect(await prisma.proReminder.count({where:{accountId:user.id}})).toBe(1);
      const twins = [
        row("2027-01-10", "10", "payment"),
        row("2027-01-10", "10", "payment"),
      ];
      expect(await confirmPaste(twins)).toEqual({ inserted: 2, skipped: 0 });
      expect(await confirmPaste(twins)).toEqual({ inserted: 0, skipped: 0 });
      // A future row follows the typing rule: skipped, and said so.
      expect(await confirmPaste([row("2027-02-02", "10", "payment")])).toEqual({ inserted: 0, skipped: 1 });
      user.edit = false;
      await expect(confirmPaste(rows)).rejects.toThrow("read-only");
      user.edit = true;
      user.id = other.id;
      await changeStatement(form("save", { expected: "200" }));
      await expect(
        changeStatement(form("assign", { entry: receipts[0]!.id })),
      ).rejects.toThrow();
    } finally {
      vi.useRealTimers();
      user.edit = true;
      const where = { accountId: { in: [account.id, other.id] } };
      await prisma.proReminder.deleteMany({where});
      await prisma.finStatement.deleteMany({ where });
      await prisma.finEntry.deleteMany({ where });
      await prisma.proSession.deleteMany({ where });
      await prisma.academyLearner.deleteMany({
        where: { id: { in: [account.id, other.id] } },
      });
    }
  },
);
