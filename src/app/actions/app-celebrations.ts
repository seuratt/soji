"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { readUiTips, withCelebrated } from "@/lib/app/ui-tips";
import { updateUiTips } from "@/lib/app/ui-tips-store";
import { alreadyCelebrated, celebrationKey, isCelebrationKind, type CelebrationFacts } from "@/lib/app/celebrations";
import { accountMonth } from "@/lib/app/periods";
import { loadMoneySummary } from "@/lib/app/money-summary-load";
import { gameView } from "@/lib/app/gamification/service";
import { addDays, dayIn, weekOf } from "@/lib/app/gamification/engine";

/** How recent the only application must be to count as the account's first (APP-535). */
const FIRST_WINDOW_MS = 10 * 60 * 1000;

type ClaimResult = { ok: true; celebrate: false } | { ok: true; celebrate: true; facts: CelebrationFacts } | { ok: false; error: "signed_out" | "forbidden" | "invalid" | "error" };

/**
 * APP-535 · claims a celebration for the signed-in account. The server decides whether the moment is real (never the
 * browser): the application is the account's and is in Oferta; the month's goal is reached (account time zone, same
 * numbers as Dinheiro › Resumo); the account has exactly one application; the weekly game goal is met; the account has
 * exactly one paid earning, registered just now. The first claim of a key returns
 * `celebrate: true` with the facts for the message and stores the key in `uiTips.celebrated`; later claims return
 * `celebrate: false` (the caller already showed its normal toast). Kinds and references are allowlisted.
 */
export async function claimCelebration(kind: unknown, ref?: unknown): Promise<ClaimResult> {
  if (!isCelebrationKind(kind)) return { ok: false, error: "invalid" };
  if (ref != null && typeof ref !== "string") return { ok: false, error: "invalid" };
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  // Read-only accounts (trial or gift ended) cannot change anything, so nothing to celebrate (QA M2).
  if (ent.readOnly) return { ok: false, error: "forbidden" };
  try {
    // Cheap check first (QA M3): a key already celebrated skips the database work below (the locked write still decides).
    const stored = readUiTips((await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { uiTips: true } }))?.uiTips);
    let key: string | null = null;
    const facts: CelebrationFacts = { kind, name: account.name || null, company: null, month: null };

    if (kind === "offer") {
      key = celebrationKey("offer", ref);
      if (!key) return { ok: false, error: "invalid" };
      if (alreadyCelebrated(stored.celebrated, key)) return { ok: true, celebrate: false };
      const app = await appDb().proApplication.findFirst({ where: { id: ref as string, accountId: account.id }, select: { status: true, company: true } });
      if (!app || app.status !== "OFFER") return { ok: true, celebrate: false };
      facts.company = app.company || null;
    } else if (kind === "goal") {
      // The month is always the account's current month (the reference from the browser is ignored).
      const month = accountMonth(account.timezone);
      key = celebrationKey("goal", month);
      if (!key) return { ok: false, error: "invalid" };
      if (alreadyCelebrated(stored.celebrated, key)) return { ok: true, celebrate: false };
      const { summary } = await loadMoneySummary(account);
      if (summary.goal?.state !== "done") return { ok: true, celebrate: false };
      facts.month = month;
    } else if (kind === "week-goal") {
      // Motion M15: the weekly goal of the game, from the same view Hoje and Progresso show (the browser's ref is ignored).
      // Cheap check first: this week (account time zone) already celebrated → no game view at all.
      if (alreadyCelebrated(stored.celebrated, celebrationKey("week-goal", weekOf(dayIn(account.timezone, new Date())))!)) return { ok: true, celebrate: false };
      const game = await gameView(account.id, account.email, account.timezone, "");
      if (!game?.week.met) return { ok: true, celebrate: false };
      key = celebrationKey("week-goal", weekOf(game.today)); // the game's own day (a claim across midnight keeps its week)
      if (!key) return { ok: false, error: "invalid" };
      if (alreadyCelebrated(stored.celebrated, key)) return { ok: true, celebrate: false };
    } else if (kind === "first-payment") {
      // Motion M15 (Pedro 05/12): exactly one paid earning on the account, registered just now (created in the last few
      // minutes, or dated today/yesterday in the account zone when a pending payment was marked as paid).
      key = celebrationKey("first-payment")!;
      if (alreadyCelebrated(stored.celebrated, key)) return { ok: true, celebrate: false };
      const rows = await appDb().finEntry.findMany({ where: { accountId: account.id, kind: "INCOME", status: "PAID" }, select: { createdAt: true, date: true }, take: 2 });
      if (rows.length !== 1) return { ok: true, celebrate: false };
      const row = rows[0]!;
      const today = dayIn(account.timezone, new Date());
      const day = row.date.toISOString().slice(0, 10);
      const fresh = Date.now() - row.createdAt.getTime() <= FIRST_WINDOW_MS || day >= addDays(today, -1);
      if (!fresh) return { ok: true, celebrate: false };
    } else {
      key = celebrationKey("first-application")!;
      if (alreadyCelebrated(stored.celebrated, key)) return { ok: true, celebrate: false };
      // Exactly one application, created in the last few minutes: re-saving an old single row never counts as "first".
      const rows = await appDb().proApplication.findMany({ where: { accountId: account.id }, select: { createdAt: true }, take: 2 });
      if (rows.length !== 1 || Date.now() - rows[0]!.createdAt.getTime() > FIRST_WINDOW_MS) return { ok: true, celebrate: false };
    }

    // Locked write (QA I1): with parallel claims only the one that adds the key celebrates.
    const k = key!;
    const { changed } = await updateUiTips(account.id, (t) => (alreadyCelebrated(t.celebrated, k) ? t : withCelebrated(t, k)));
    return changed ? { ok: true, celebrate: true, facts } : { ok: true, celebrate: false };
  } catch {
    return { ok: false, error: "error" };
  }
}
