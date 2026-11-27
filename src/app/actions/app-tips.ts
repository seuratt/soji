"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { isTipId, readUiTips, withSeen } from "@/lib/app/ui-tips";

/**
 * APP-536 · marks a first-visit tip as seen for the signed-in account (any plan, read-only included: it is a UI preference).
 * Only ids from the TIP_IDS allowlist are accepted; anything else is refused without a write. Idempotent.
 */
export async function markTip(id: unknown): Promise<{ ok: true } | { ok: false; error: "signed_out" | "invalid" | "error" }> {
  if (!isTipId(id)) return { ok: false, error: "invalid" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  try {
    const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { uiTips: true } });
    const before = readUiTips(row?.uiTips);
    if (before.seen.includes(id)) return { ok: true };
    const after = withSeen(before, id);
    await appDb().academyLearner.update({ where: { id: account.id }, data: { uiTips: after } });
    return { ok: true };
  } catch {
    return { ok: false, error: "error" };
  }
}
