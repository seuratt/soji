"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { accountTransaction } from "@/lib/app/account-transaction";
import { requireFeature } from "@/lib/app/entitlements-server";
import {
  explainedDifference,
  groupSchema,
  parseStatementAmounts,
  pasteRow,
  statementTotals,
} from "@/lib/app/statement";
import type { Prisma } from "@prisma/client";
import { pasteRowDateError } from "@/lib/app/statement";
import { accountToday } from "@/lib/app/date-guards";
import { rateOn } from "@/lib/app/fx-rate";
const refresh = () => revalidatePath("/[locale]/app", "layout");

/**
 * Confirms a pasted sheet. APP-532 B QA I3: every row follows the same date rules as typing it (`pasteRowDateError`, account
 * day) and a payment gets its base-currency value with the frozen rate of its own day (`rateOn`, the same path as `addEntry`).
 * Rows that break a date rule are not saved; the answer says how many were inserted and how many were skipped.
 */
export async function confirmPaste(raw: unknown): Promise<{ inserted: number; skipped: number }> {
  const { account } = await requireFeature("finance", "edit");
  const all = z.array(pasteRow).min(1).max(500).parse(raw);
  const today = accountToday(account.timezone);
  const rows = all.filter((r) => pasteRowDateError(r, today) == null);
  const skipped = all.length - rows.length;
  // Rates are looked up before the transaction (they may hit the network), one per currency and day.
  const rates = new Map<string, number | null>();
  for (const r of rows)
    if (r.kind === "payment" && r.currency !== account.financeCurrency && !rates.has(`${r.currency}|${r.date}`))
      rates.set(`${r.currency}|${r.date}`, await rateOn(r.currency, account.financeCurrency, r.date));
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
        const fx = row.currency === account.financeCurrency ? 1 : (rates.get(`${row.currency}|${row.date}`) ?? null);
        await tx.finEntry.create({
          data: {
            ...payment,
            baseCurrency: account.financeCurrency,
            fxRate: fx,
            amountBaseCents: fx == null ? null : Math.round(row.value * fx),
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
  return { inserted: count, skipped };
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
      // APP-527: amounts read by locale (the form sends its locale), not "first comma → dot".
      const amounts = parseStatementAmounts({ expected: form.get("expected"), explained: form.get("explained") || "0" }, String(form.get("locale") ?? "pt"));
      if (!amounts) throw new Error("Invalid amount");
      const expectedCents = amounts.expectedCents;
      const explanation =
        z
          .string()
          .max(300)
          .parse(form.get("explanation") ?? "") || null;
      const amountCents = amounts.explainedCents;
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
