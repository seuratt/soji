"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { accountTransaction } from "@/lib/app/account-transaction";
import { requireFeature } from "@/lib/app/entitlements-server";
import {
  explainedDifference,
  groupSchema,
  pasteRow,
  statementTotals,
} from "@/lib/app/statement";
import type { Prisma } from "@prisma/client";
const refresh = () => revalidatePath("/[locale]/app", "layout");

export async function confirmPaste(raw: unknown) {
  const { account } = await requireFeature("finance", "edit");
  const rows = z.array(pasteRow).min(1).max(500).parse(raw);
  const count = await accountTransaction(account.id, async (tx) => {
    let inserted = 0;
    // Count occurrences so two identical cells in the same confirmed sheet survive a replay.
    const occurrences = new Map<string, number>();
    for (const row of rows) {
      const date = new Date(row.date + "T00:00:00Z");
      const where = { accountId: account.id, platform: row.platform, date };
      const fingerprint = JSON.stringify([
        row.date,
        row.platform.toLowerCase(),
        row.currency,
        row.kind,
        row.kind === "payment" ? row.value : Math.round(row.value * 0.6),
      ]);
      const occurrence = (occurrences.get(fingerprint) ?? 0) + 1;
      occurrences.set(fingerprint, occurrence);
      if (row.kind === "payment") {
        const payment = {
          ...where,
          currency: row.currency,
          kind: "INCOME",
          status: "PAID",
          amountCents: row.value,
        };
        if ((await tx.finEntry.count({ where: payment })) >= occurrence)
          continue;
        const same = row.currency === account.financeCurrency;
        await tx.finEntry.create({
          data: {
            ...payment,
            baseCurrency: account.financeCurrency,
            fxRate: same ? 1 : null,
            amountBaseCents: same ? row.value : null,
            importOrigin: "sheet",
          },
        });
      } else {
        const session = {
          ...where,
          minutes: Math.round(row.value * 0.6),
          importCurrency: row.currency,
          timeKind: row.kind,
        };
        if ((await tx.proSession.count({ where: session })) >= occurrence)
          continue;
        const closed = await tx.finStatement.findFirst({
          where: {
            accountId: account.id,
            platform: row.platform,
            currency: row.currency,
            period: row.date.slice(0, 7),
            closedAt: { not: null },
          },
        });
        if (closed) throw new Error("Reopen the work period first.");
        const legacy = await tx.proSession.findFirst({
          where: {
            ...where,
            minutes: session.minutes,
            importCurrency: null,
            timeKind: null,
          },
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });
        if (legacy) {
          await tx.proSession.update({
            where: { id: legacy.id },
            data: { importCurrency: row.currency, timeKind: row.kind },
          });
          continue;
        }
        await tx.proSession.create({ data: session });
      }
      inserted++;
    }
    return inserted;
  });
  refresh();
  return count;
}

export async function changeStatement(form: FormData) {
  const { account } = await requireFeature("finance", "edit");
  const group = groupSchema.parse(Object.fromEntries(form));
  const key = { accountId: account.id, ...group };
  const mode = z
    .enum(["save", "assign", "close", "reopen", "remind"])
    .parse(form.get("mode"));
  await accountTransaction(account.id, async (tx) => {
    const current = await tx.finStatement.findUnique({
      where: { accountId_period_platform_currency: key },
    });
    const history = Array.isArray(current?.history) ? current.history : [];
    const now = new Date();
    const event = { mode, at: now.toISOString(), accountId: account.id };
    if (mode === "reopen") {
      if (current?.closedAt)
        await tx.finStatement.update({
          where: { id: current.id },
          data: {
            closedAt: null,
            history: [...history, event] as Prisma.InputJsonValue,
          },
        });
      return;
    }
    if (current?.closedAt) return;
    if (mode === "save") {
      const expected = String(form.get("expected") ?? "").replace(",", ".");
      if (!/^\d+(?:\.\d{1,2})?$/.test(expected))
        throw new Error("Invalid expected amount");
      const expectedCents = z
        .number()
        .int()
        .min(0)
        .max(2147483647)
        .parse(Math.round(Number(expected) * 100));
      const explanation =
        z
          .string()
          .max(300)
          .parse(form.get("explanation") ?? "") || null;
      const raw = String(form.get("explained") || "0").replace(",", ".");
      if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw Error("Invalid adjustment");
      const amountCents = z
        .number()
        .int()
        .min(0)
        .max(expectedCents)
        .parse(Math.round(Number(raw) * 100));
      if (amountCents && !explanation)
        throw Error("An explanation is required");
      const previous = explainedDifference(history, expectedCents);
      const data = {
        expectedCents,
        explanation,
        ...(previous !== amountCents
          ? {
              history: [
                ...history,
                { ...event, mode: "explain", amountCents },
              ] as Prisma.InputJsonValue,
            }
          : {}),
      };
      await tx.finStatement.upsert({
        where: { accountId_period_platform_currency: key },
        create: { ...key, ...data },
        update: data,
      });
      return;
    }
    if (!current) throw new Error("Save expected amount first");
    if (mode === "assign") {
      const entry = await tx.finEntry.findFirst({
        where: {
          id: String(form.get("entry")),
          accountId: account.id,
          platform: group.platform,
          currency: group.currency,
          status: "PAID",
          kind: "INCOME",
        },
      });
      if (
        !entry ||
        (entry.earningPeriod && entry.earningPeriod !== group.period)
      )
        throw new Error("Invalid receipt or period");
      if (!entry.earningPeriod)
        await tx.finEntry.update({
          where: { id: entry.id },
          data: { earningPeriod: group.period },
        });
      return;
    }
    if (mode === "remind") {
      const date = z.string().date().parse(form.get("date"));
      const reminder = {
        accountId: account.id,
        sourceUrl: "statement:" + current.id,
        startDate: new Date(date + "T00:00:00Z"),
      };
      if (!(await tx.proReminder.findFirst({ where: reminder })))
        await tx.proReminder.create({
          data: {
            ...reminder,
            title:
              group.platform + " · " + group.period + " · " + group.currency,
            email: false,
          },
        });
      return;
    }
    const receipts = await tx.finEntry.findMany({
      where: {
        accountId: account.id,
        platform: group.platform,
        currency: group.currency,
        earningPeriod: group.period,
        kind: "INCOME",
        status: "PAID",
      },
      select: { id: true, date: true, amountCents: true, importOrigin: true },
    });
    const first = new Date(group.period + "-01T00:00:00Z"),
      end = new Date(first);
    end.setUTCMonth(end.getUTCMonth() + 1);
    const sessions = await tx.proSession.findMany({
      where: {
        accountId: account.id,
        platform: group.platform,
        importCurrency: group.currency,
        date: { gte: first, lt: end },
      },
      select: { id: true, date: true, minutes: true, timeKind: true },
    });
    const snapshot = {
      ...event,
      expected: current.expectedCents,
      explanation: current.explanation,
      receipts,
      sessions,
      totals: statementTotals(current.expectedCents, receipts, sessions),
    };
    await tx.finStatement.update({
      where: { id: current.id },
      data: {
        closedAt: now,
        firstClosedAt: current.firstClosedAt ?? now,
        history: JSON.parse(JSON.stringify([...history, snapshot])),
      },
    });
  });
  refresh();
}
