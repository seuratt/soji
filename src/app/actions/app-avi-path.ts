"use server";

import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { accountTransaction } from "@/lib/app/account-transaction";
import { appSettingsCached, gameView } from "@/lib/app/gamification/service";
import { dayIn } from "@/lib/app/gamification/engine";
import { buildPath, chestCredit, chestCreditRef, isChestKey, lisbonMonthStart, PATH_CREDITS_MONTH } from "@/lib/app/avi/path";
import { pathFacts, pathOn, type PathDb } from "@/lib/app/avi/path-server";

export type OpenChestResult =
  | { ok: true; credit: number; capped: boolean; monthLeft: number }
  | { ok: false; error: "signed_out" | "off" | "invalid" | "not_ready" };

/**
 * Avi fase 2 · open a path chest (docs/AVI_FASE2_CAMINHO.md). The path is recomputed on the server inside the account lock:
 * the chest must be "ready" (reached, after the first real application, after the switch's cut-off, not opened yet). The open
 * is a ProGameEvent "path_chest" (unique per account + chest: a second open never counts); the credit is a ProCredit
 * AI_CREDIT +1 (ref path:<chest>), only while this month's path credits are under 5 (Lisbon month). A capped chest still
 * opens, without credit, and says so.
 */
export async function openPathChest(key: unknown): Promise<OpenChestResult> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!isChestKey(key)) return { ok: false, error: "invalid" };
  const settings = await appSettingsCached();
  if (!pathOn(settings)) return { ok: false, error: "off" };
  const game = await gameView(account.id, account.email, account.timezone, "/app").catch(() => null);
  const now = new Date();
  const res = await accountTransaction(account.id, async (tx) => {
    // Read on the transaction's connection (the account row is locked): no second connection held while waiting.
    const facts = await pathFacts(account, game, settings, tx as unknown as PathDb);
    if (!buildPath(facts).readyChests.includes(key)) return { ok: false as const, error: "not_ready" as const };
    const opened = await tx.proGameEvent.createMany({
      data: [{ accountId: account.id, kind: "path_chest", ref: key, day: dayIn(account.timezone, now), xp: 0, tier: "meta" }],
      skipDuplicates: true,
    });
    if (!opened.count) return { ok: false as const, error: "not_ready" as const };
    const used = (
      await tx.proCredit.findMany({
        where: { accountId: account.id, kind: "AI_CREDIT", qty: { gt: 0 }, ref: { startsWith: chestCreditRef("") }, createdAt: { gte: lisbonMonthStart(now) } },
        select: { qty: true },
      })
    ).reduce((s, r) => s + r.qty, 0);
    const credit = chestCredit(used);
    if (credit > 0) await tx.proCredit.create({ data: { accountId: account.id, kind: "AI_CREDIT", qty: credit, ref: chestCreditRef(key) } });
    return { ok: true as const, credit, capped: credit === 0, monthLeft: Math.max(0, PATH_CREDITS_MONTH - used - credit) };
  });
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
