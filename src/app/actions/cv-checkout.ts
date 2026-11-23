"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { getStripe, stripeProduct } from "@/lib/cv/stripe";
import { getPaidOffer } from "@/lib/cv/paid";
import { CONSENT_VERSION, cvLocale } from "@/lib/cv/constants";
import { parsePrefs } from "@/lib/cv/prefs";
import { cleanJobText } from "@/lib/cv/extra";
import { CAMPAIGN, quoteCampaign } from "@/lib/cv/campaign";
import { formatEur } from "@/lib/cv/pricing";
import type { CvFills } from "@/lib/cv/schema";
import type { Prisma } from "@prisma/client";

export type CheckoutState = { error?: "consent" | "unavailable" | "sold_out" | "not_buyable" | "generic" | "code_invalid" | "code_inactive" | "price_changed" };

export type CodeResult = { ok: boolean; error?: "code_invalid" | "code_inactive" | "not_buyable"; baseCents?: number; discountCents?: number; finalCents?: number; applied?: boolean };

/** The campaign code, checked on the server: what the total would be for this request and product. Nothing is stored; a URL or a click never applies it by itself. */
export async function applyCampaignCode(token: string, level: 1 | 2, code: string): Promise<CodeResult> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { ok: false, error: "not_buyable" };
  const row = await prisma.cvReview.findUnique({ where: { token }, select: { priceTier: true, paidAt: true } });
  if (!row || row.paidAt) return { ok: false, error: "not_buyable" };
  const offer = await getPaidOffer(row.priceTier);
  const base = (level === 2 ? offer.price2 : offer.price).amountCents;
  const q = quoteCampaign(base, offer.campaign, code);
  if (q.invalid || (!q.applied && String(code ?? "").trim())) return { ok: false, error: !offer.campaign && !q.invalid ? "code_inactive" : "code_invalid", baseCents: base, finalCents: base };
  return { ok: true, applied: q.applied, baseCents: base, discountCents: q.discountCents, finalCents: q.finalCents };
}

const path = (locale: string, p: string) => (locale === "en" ? p : `/${locale}${p}`);

/**
 * Creates the Stripe Checkout Session. The amount comes from the server (`getPaidOffer`), never from the form.
 * Needs the digital-delivery consent box; records it with the text version.
 */
export async function startCvCheckout(token: string, _prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { error: "not_buyable" };
  const row = await prisma.cvReview.findUnique({ where: { token } });
  if (!row || row.paidAt || !row.extractedText || !["FREE_READY", "DELIVERED_FREE_AI"].includes(row.status)) return { error: "not_buyable" };

  if (formData.get("digitalConsent") !== "on") return { error: "consent" };

  // A role picked on the result page ("Tailor my CV to this role"): only an open SOJI role is accepted, and it is stored with the request.
  const jobSlug = String(formData.get("job") ?? "");
  const jobOk = /^[a-z0-9-]{1,191}$/.test(jobSlug) ? await prisma.job.findFirst({ where: { slug: jobSlug, active: true }, select: { slug: true } }) : null;

  // Level 2 (Market Match) needs the wizard answers: the countries and roles decide which outside roles are shown.
  // Optional: a job posting pasted by the customer. It is stored with the request and handed to the analysis as untrusted text.
  let jobText = cleanJobText(String(formData.get("jobText") ?? ""));
  // No posting pasted but a role was picked (or the check began from one): the analysis reads that role's posting, kept as it is now.
  if (!jobText) {
    const slug = jobOk?.slug ?? row.targetJobSlug;
    const posting = slug ? await prisma.job.findFirst({ where: { slug, active: true }, select: { translations: { select: { locale: true, title: true, description: true } } } }) : null;
    const t = posting?.translations.find((x) => x.locale === "en") ?? posting?.translations[0];
    if (t) jobText = cleanJobText(`${t.title}\n\n${t.description}`);
  }
  const level: 1 | 2 = formData.get("level") === "2" ? 2 : 1;
  if (level === 2 && !parsePrefs(row.prefs as Record<string, unknown> | null)) return { error: "not_buyable" };

  const offer = await getPaidOffer(row.priceTier);
  const stripe = getStripe();
  if (!stripe || !(level === 2 ? offer.marketLive : offer.live)) return { error: "unavailable" };
  const price = level === 2 ? offer.price2 : offer.price;
  if (offer.soldOut) return { error: "sold_out" };
  // The code is decided here, never by the browser. A code that was tried and does not work stops the purchase: no silent fallback to the base price.
  const typed = String(formData.get("campaignCode") ?? "");
  const quote = quoteCampaign(price.amountCents, offer.campaign, typed);
  if (typed.trim() && !offer.campaign && !quote.invalid) return { error: "code_inactive" };
  if (typed.trim() && !quote.applied) return { error: "code_invalid" };
  const expect = Number(formData.get("expectCents"));
  if (Number.isFinite(expect) && expect > 0 && expect !== quote.finalCents) return { error: "price_changed" };

  const locale = cvLocale(row.reportLocale);
  let url: string | null = null;
  try {
    const description =
      level === 2
        ? "Your CV rebuilt in English and tailored to your goal, plus verified open roles outside SOJI with an application message for the top 3 and a market summary."
        : "Your CV rebuilt in English and tailored to your goal: one-column PDF, matching SOJI roles, full report, free re-check.";
    const create = (linkProduct: boolean) =>
      stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: row.email,
        client_reference_id: row.id,
        locale: locale === "pt" ? "pt" : locale === "es" ? "es" : "en",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "eur",
              unit_amount: quote.finalCents,
              ...(linkProduct ? { product: stripeProduct(level) } : { product_data: { name: level === 2 ? "CV Rebuild + Market Match" : "CV Rebuild", description } }),
            },
          },
        ],
        metadata: { cvReviewId: row.id, tier: price.tier, level: String(level), consentVersion: CONSENT_VERSION, ...(quote.applied ? { campaign: CAMPAIGN.id, code: CAMPAIGN.code, baseCents: String(quote.baseCents), discountCents: String(quote.discountCents), finalCents: String(quote.finalCents) } : {}) },
        ...(quote.applied ? { custom_text: { submit: { message: `${CAMPAIGN.code}: -${CAMPAIGN.percent}% (${formatEur(quote.baseCents)} -> ${formatEur(quote.finalCents)})` } } } : {}),
        payment_intent_data: { metadata: { cvReviewId: row.id } },
        success_url: absoluteUrl(path(locale, `/cv-review/r/${row.token}?paid=1&session_id={CHECKOUT_SESSION_ID}`)),
        cancel_url: absoluteUrl(path(locale, `/cv-review/r/${row.token}`)),
      });
    // Link the dashboard product; a restricted key without product access falls back to inline product data.
    const session = await create(true).catch((e) => {
      console.error("cv checkout with product failed, retrying inline", e instanceof Error ? e.message : e);
      return create(false);
    });
    url = session.url;
    await prisma.cvEvent.create({ data: { cvId: row.id, to: "CHECKOUT", note: `plan:${level};tier:${price.tier};base:${quote.baseCents};discount:${quote.discountCents};final:${quote.finalCents}${quote.applied ? `;code:${CAMPAIGN.code}` : ""}` } }).catch(() => {});
    await prisma.cvReview.update({
      where: { id: row.id },
      data: { stripeSessionId: session.id, digitalConsentAt: new Date(), checkoutStartedAt: row.checkoutStartedAt ?? new Date(), amountCents: quote.finalCents, currency: "eur", tier: level, ...(jobText ? { fills: { ...((row.fills ?? {}) as CvFills), extra: { ...((row.fills ?? {}) as CvFills).extra, jobText } } as unknown as Prisma.InputJsonValue } : {}), ...(jobOk ? { targetJobSlug: jobOk.slug } : {}) },
    });
  } catch (e) {
    console.error("cv checkout failed", e instanceof Error ? e.message : e);
    return { error: "generic" };
  }
  if (!url) return { error: "generic" };
  redirect(url);
}
