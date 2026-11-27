"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { isTipId, withSeen } from "@/lib/app/ui-tips";
import { updateUiTips } from "@/lib/app/ui-tips-store";

/**
 * APP-536 · marks a first-visit tip as seen for the signed-in account (any plan, read-only included: it is a UI preference).
 * Only ids from the TIP_IDS allowlist are accepted; anything else is refused without a write. Idempotent.
 */
export async function markTip(id: unknown): Promise<{ ok: true } | { ok: false; error: "signed_out" | "invalid" | "error" }> {
  if (!isTipId(id)) return { ok: false, error: "invalid" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  try {
    // One locked transaction per change (QA I1): parallel calls never overwrite each other.
    await updateUiTips(account.id, (t) => withSeen(t, id));
    return { ok: true };
  } catch {
    return { ok: false, error: "error" };
  }
}
