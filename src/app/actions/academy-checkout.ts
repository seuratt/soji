"use server";

import { appDb } from "@/lib/app/db";
import { redirect } from "next/navigation";
import { absoluteUrl } from "@/lib/site";
import { getAppStripe } from "@/lib/app/stripe-app";
import { getLearner } from "@/lib/academy/session";
import { academyVisible, canBuyAcademy } from "@/lib/academy/gate";
import { academyPrice, getAcademySettings } from "@/lib/academy/settings";
import { academyLocale, academyPath } from "@/lib/academy/locale";
import { ACADEMY_CONSENT_VERSION, markAcademyPaid } from "@/lib/academy/payments";
import { hasPaid } from "@/lib/academy/access";

export type AcademyCheckoutState = { error?: "login" | "unverified" | "consent" | "paid" | "unavailable" | "price_changed" | "generic" };

/**
 * Creates the Stripe Checkout Session. The amount comes from the server (launch price only before its real end date), never from the form.
 * Needs a verified e-mail and the digital-delivery consent box (not pre-ticked).
 */
export async function startAcademyCheckout(_prev: AcademyCheckoutState, fd: FormData): Promise<AcademyCheckoutState> {
  if (!(await academyVisible()) || !(await canBuyAcademy())) return { error: "unavailable" };
  const learner = await getLearner();
  if (!learner) return { error: "login" };
  if (!learner.emailVerifiedAt) return { error: "unverified" };
  if (hasPaid(learner)) return { error: "paid" };
  if (fd.get("digitalConsent") !== "on") return { error: "consent" };
  const stripe = getAppStripe();
  const settings = await getAcademySettings();
  if (!stripe) return { error: "unavailable" };
  const price = academyPrice(settings);
  const expect = Number(fd.get("expectCents"));
  if (Number.isFinite(expect) && expect > 0 && expect !== price.amountCents) return { error: "price_changed" };

  const l = academyLocale(learner.locale);
  let url: string | null = null;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: learner.email,
      client_reference_id: learner.id,
      locale: l,
      line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: price.amountCents, product_data: { name: "SOJI Academy: SOJI Certified AI Evaluator, Fundamentals", description: "All modules, the final exam, a certificate with a public verification page, and a free CV review." } } }],
      metadata: { kind: "academy", learnerId: learner.id, consentVersion: ACADEMY_CONSENT_VERSION, launch: price.launch ? "1" : "0" },
      payment_intent_data: { metadata: { kind: "academy", learnerId: learner.id } },
      success_url: absoluteUrl(academyPath(l, "/academy/me?paid=1&session_id={CHECKOUT_SESSION_ID}")),
      cancel_url: absoluteUrl(academyPath(l, "/academy/me")),
    });
    url = session.url;
    await appDb().academyLearner.update({ where: { id: learner.id }, data: { stripeSessionId: session.id } }).catch(() => {});
  } catch (e) {
    console.error("academy checkout failed", e instanceof Error ? e.message : e);
    return { error: "generic" };
  }
  if (!url) return { error: "generic" };
  redirect(url);
}

/** On return from Stripe: ask Stripe (not the URL) whether the session is paid, so access does not depend only on the webhook. */
export async function confirmAcademyCheckout(sessionId: string): Promise<boolean> {
  const learner = await getLearner();
  const stripe = getAppStripe();
  if (!learner || !stripe || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  try {
    const s = await stripe.checkout.sessions.retrieve(sessionId);
    if (s.client_reference_id !== learner.id) return false;
    const r = await markAcademyPaid(s);
    return r === "paid" || r === "already";
  } catch {
    return false;
  }
}
