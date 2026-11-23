"use server";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hasPrefs, prefsFromForm, prefsToRow } from "@/lib/alerts";
import { sendPayIndexPdfEmail } from "@/lib/leadmagnet";
import { saveRolesAndEmail } from "@/lib/saved-roles-email";
import { attributeUnsubscribe } from "@/lib/newsletter-campaigns";

export type SubscribeState = {
  status: "idle" | "success" | "error";
  /** Secret link id: lets the success screen offer "choose your alerts". */
  token?: string;
  /** A brand-new subscriber (the only case that counts as a sign-up). */
  isNew?: boolean;
  /** Someone who had unsubscribed and signed up again. */
  reactivated?: boolean;
  /** The address was already on the active list: nothing changed, no error. */
  already?: boolean;
};

/** "context" or "context:detail", lowercase letters, digits and - _ . : only, max 120 chars. */
function cleanSource(formData: FormData): string | null {
  const context = String(formData.get("context") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,32}$/.test(context)) return null;
  const detail = String(formData.get("source") ?? "").trim().toLowerCase().replace(/[^a-z0-9._:/-]/g, "").slice(0, 80);
  return (detail ? `${context}:${detail}` : context).slice(0, 120);
}

export async function subscribeToNewsletter(
  _prevState: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const locale = String(formData.get("locale") ?? "en");

  // Honeypot: bots fill the hidden field; pretend success without storing anything.
  if (String(formData.get("website") ?? "").trim()) return { status: "success" };

  if (!email || !email.includes("@")) {
    return { status: "error" };
  }

  const signupSource = cleanSource(formData);
  // Optional, unticked by default: promotional campaigns (SOJI Pro, Academy) only go to people who ticked it.
  const offers = formData.get("offers") === "on";
  const prefs = prefsFromForm(formData); // only valid categories, pay thresholds and country slugs survive
  let token: string;
  let outcome: Pick<SubscribeState, "isNew" | "reactivated" | "already">;
  try {
    const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
    token = existing?.token ?? randomUUID().replace(/-/g, "");
    if (!existing) {
      await prisma.newsletterSubscriber.create({ data: { email, locale, token, signupSource, ...(offers ? { marketingConsentAt: new Date() } : {}), ...prefsToRow(prefs) } });
      outcome = { isNew: true };
    } else if (existing.unsubscribedAt) {
      // Re-subscribing clears the unsubscribe. Existing alert preferences and the original source are kept.
      await prisma.newsletterSubscriber.update({
        where: { email },
        data: { unsubscribedAt: null, locale, token, signupSource: existing.signupSource ?? signupSource, ...(offers ? { marketingConsentAt: new Date() } : {}) },
      });
      outcome = { reactivated: true };
    } else {
      // Already on the list: never overwrite their choices, only fill alerts they have not set yet.
      const hasOwn = existing.fields !== null || existing.minPay !== null || existing.country !== null;
      const data: Record<string, unknown> = {};
      if (!existing.token) data.token = token;
      if (offers && !existing.marketingConsentAt) data.marketingConsentAt = new Date(); // a signup form never withdraws consent
      if (!hasOwn && hasPrefs(prefs)) Object.assign(data, prefsToRow(prefs));
      if (Object.keys(data).length) await prisma.newsletterSubscriber.update({ where: { email }, data });
      outcome = { already: true };
    }
  } catch {
    return { status: "error" };
  }

  // Lead magnet: the person asked for the Pay Index PDF, so it goes out whether or not they were already subscribed.
  if (String(formData.get("context") ?? "") === "leadmagnet") {
    await sendPayIndexPdfEmail({ email, locale, subscriberToken: token }).catch((err) => console.error("leadmagnet: send failed:", err));
  }

  // "Email me my saved roles": the visitor typed their email on /saved, so keep their roles and send the list.
  if (String(formData.get("context") ?? "") === "saved") {
    const slugs = String(formData.get("slugs") ?? "")
      .split(",")
      .filter((x) => /^[a-z0-9-]{1,191}$/.test(x));
    const sub = await prisma.newsletterSubscriber.findUnique({ where: { email }, select: { id: true } }).catch(() => null);
    if (sub) await saveRolesAndEmail({ subscriberId: sub.id, email, locale, token, slugs }).catch((err) => console.error("saved roles: send failed:", err));
  }

  return { status: "success", token, ...outcome };
}

export type AlertsState = { status: "idle" | "saved" | "error" };

/** Saves the alert preferences of the subscriber who owns this secret token. Never changes the subscription itself. */
export async function saveAlertPreferences(
  token: string,
  _prev: AlertsState,
  formData: FormData,
): Promise<AlertsState> {
  if (!token) return { status: "error" };
  try {
    const sub = await prisma.newsletterSubscriber.findUnique({ where: { token }, select: { id: true, marketingConsentAt: true } });
    if (!sub) return { status: "error" };
    // The preferences form always carries the offers checkbox: ticked keeps/sets consent, unticked withdraws it.
    const offers = formData.get("offers") === "on";
    const consent = formData.get("offersField") ? { marketingConsentAt: offers ? (sub.marketingConsentAt ?? new Date()) : null } : {};
    await prisma.newsletterSubscriber.update({ where: { token }, data: { ...prefsToRow(prefsFromForm(formData)), ...consent } });
  } catch {
    return { status: "error" };
  }
  return { status: "saved" };
}

/** Unsubscribe by secret token (the link in every newsletter email). Idempotent. */
export async function unsubscribeFromNewsletter(token: string, campaignId?: string | null): Promise<{ ok: boolean }> {
  if (!token) return { ok: false };
  const sub = await prisma.newsletterSubscriber.findUnique({ where: { token } });
  if (!sub) return { ok: false };
  if (!sub.unsubscribedAt) {
    await prisma.newsletterSubscriber.update({ where: { token }, data: { unsubscribedAt: new Date() } });
    // Campaign links carry ?c=<id>: count the unsubscribe on that campaign.
    await attributeUnsubscribe(token, campaignId).catch(() => undefined);
  }
  return { ok: true };
}
