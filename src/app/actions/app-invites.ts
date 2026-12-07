"use server";

import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { ensureInviteCode, invitesModeNow } from "@/lib/app/invites/service";
import { updateUiTips } from "@/lib/app/ui-tips-store";
import { INVITE_CARD_KEY } from "@/lib/app/invites/card";
import { senderIp } from "@/lib/academy/session";

/**
 * Invites (spec ESPECIFICACAO_CONVITES_2026-12-07). Signed in; the link only exists while invites are live (switch and
 * billing on). Any plan can invite (the reward is a month for when they pay).
 */
type Err = { ok: false; error: "signed_out" | "off" | "error" };

/** "Copiar link" / first visit: creates (once) the code and remembers the inviter's hashed IP/device (same-person check). */
export async function createInviteLink(device: unknown): Promise<{ ok: true; code: string } | Err> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if ((await invitesModeNow()) !== "live") return { ok: false, error: "off" };
  const dev = typeof device === "string" && /^[a-z0-9-]{8,64}$/i.test(device) ? device : null;
  try {
    const code = await ensureInviteCode(account.id, { ip: await senderIp().catch(() => null), device: dev });
    return { ok: true, code };
  } catch {
    return { ok: false, error: "error" };
  }
}

/** Hoje · the invite card was closed: it stays closed for this account (AcademyLearner.uiTips, locked write). */
export async function dismissInviteCard(): Promise<{ ok: true } | Err> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  try {
    await updateUiTips(account.id, (t) => (t.seen.includes(INVITE_CARD_KEY) ? t : { ...t, seen: [...t.seen, INVITE_CARD_KEY] }));
    revalidatePath("/[locale]/app", "page");
    return { ok: true };
  } catch {
    return { ok: false, error: "error" };
  }
}
