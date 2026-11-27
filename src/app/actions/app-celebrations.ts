"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { readUiTips, withCelebrated } from "@/lib/app/ui-tips";
import { alreadyCelebrated, celebrationKey, isCelebrationKind, type CelebrationFacts } from "@/lib/app/celebrations";
import { accountMonth } from "@/lib/app/periods";
import { loadMoneySummary } from "@/lib/app/money-summary-load";

/** How recent the only application must be to count as the account's first (APP-535). */
const FIRST_WINDOW_MS = 10 * 60 * 1000;

type ClaimResult = { ok: true; celebrate: false } | { ok: true; celebrate: true; facts: CelebrationFacts } | { ok: false; error: "signed_out" | "invalid" | "error" };

/**
 * APP-535 · claims a celebration for the signed-in account. The server decides whether the moment is real (never the
 * browser): the application is the account's and is in Oferta; the month's goal is reached (account time zone, same
 * numbers as Dinheiro › Resumo); the account has exactly one application. The first claim of a key returns
 * `celebrate: true` with the facts for the message and stores the key in `uiTips.celebrated`; later claims return
 * `celebrate: false` (the caller already showed its normal toast). Kinds and references are allowlisted.
 */
export async function claimCelebration(kind: unknown, ref?: unknown): Promise<ClaimResult> {
  if (!isCelebrationKind(kind)) return { ok: false, error: "invalid" };
  if (ref != null && typeof ref !== "string") return { ok: false, error: "invalid" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  try {
    let key: string | null = null;
    const facts: CelebrationFacts = { kind, name: account.name || null, company: null, month: null };

    if (kind === "offer") {
      key = celebrationKey("offer", ref);
      if (!key) return { ok: false, error: "invalid" };
      const app = await appDb().proApplication.findFirst({ where: { id: ref as string, accountId: account.id }, select: { status: true, company: true } });
      if (!app || app.status !== "OFFER") return { ok: true, celebrate: false };
      facts.company = app.company || null;
    } else if (kind === "goal") {
      // The month is always the account's current month (the reference from the browser is ignored).
      const month = accountMonth(account.timezone);
      key = celebrationKey("goal", month);
      if (!key) return { ok: false, error: "invalid" };
      const { summary } = await loadMoneySummary(account);
      if (summary.goal?.state !== "done") return { ok: true, celebrate: false };
      facts.month = month;
    } else {
      key = celebrationKey("first-application");
      // Exactly one application, created in the last few minutes: re-saving an old single row never counts as "first".
      const rows = await appDb().proApplication.findMany({ where: { accountId: account.id }, select: { createdAt: true }, take: 2 });
      if (rows.length !== 1 || Date.now() - rows[0]!.createdAt.getTime() > FIRST_WINDOW_MS) return { ok: true, celebrate: false };
    }

    const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { uiTips: true } });
    const before = readUiTips(row?.uiTips);
    if (alreadyCelebrated(before.celebrated, key!)) return { ok: true, celebrate: false };
    await appDb().academyLearner.update({ where: { id: account.id }, data: { uiTips: withCelebrated(before, key!) } });
    return { ok: true, celebrate: true, facts };
  } catch {
    return { ok: false, error: "error" };
  }
}
