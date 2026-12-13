"use server";

import { appDb } from "@/lib/app/db";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentAccess } from "@/lib/app/entitlements-server";
import { endSession, revokeAllSessions } from "@/lib/academy/session";
import { clearAppHint } from "@/lib/app/hint-cookie";
import { deleteAccountData, recordDataEvent } from "@/lib/app/account-data";
import { getAppStripe } from "@/lib/app/stripe-app";
import { appLocale, appPath } from "@/lib/app/copy";

/** Account settings (APP-130). Every signed-in account, any plan. */
const settingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  locale: z.enum(["en", "pt", "es"]),
  timezone: z.string().trim().max(40).refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }),
  reminders: z.boolean(),
  weeklyMatch: z.boolean(),
  /** Onda C: activation and follow-up e-mails. Absent = on. */
  tips: z.boolean().optional(),
  newsletter: z.boolean(),
});

export async function saveSettings(input: unknown): Promise<{ ok: boolean; error?: "signed_out" | "invalid"; locale?: string }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const p = settingsSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const d = p.data;
  await appDb().academyLearner.update({
    where: { id: account.id },
    data: { name: d.name, locale: d.locale, timezone: d.timezone, newsletterOptIn: d.newsletter, emailPrefs: { reminders: d.reminders, weeklyMatch: d.weeklyMatch, tips: d.tips ?? true } },
  });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, locale: d.locale };
}

/**
 * Deletes the account (spec §12): the person types their e-mail to confirm. Any live subscription is cancelled at once,
 * app data is removed, the account is anonymised, every session ends.
 */
export async function deleteMyAccount(confirmEmail: string): Promise<{ ok: false; error: "signed_out" | "mismatch" | "stripe" } | never> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (confirmEmail.trim().toLowerCase() !== account.email.toLowerCase()) return { ok: false, error: "mismatch" };
  const l = appLocale(account.locale);
  if (account.stripeSubId) {
    const stripe = getAppStripe();
    if (!stripe) return { ok: false, error: "stripe" };
    try {
      await stripe.subscriptions.cancel(account.stripeSubId);
    } catch (e) {
      // Never delete data while a subscription might keep charging: stop here and let the person retry or contact us.
      console.error("[app] stripe cancel on delete failed", e instanceof Error ? e.message : e);
      return { ok: false, error: "stripe" };
    }
  }
  await deleteAccountData(account.id);
  await recordDataEvent(account.id, "ACCOUNT_DELETED");
  await revokeAllSessions(account.id);
  await endSession();
  await clearAppHint();
  redirect(`${appPath(l, "/login")}?deleted=1`);
}
