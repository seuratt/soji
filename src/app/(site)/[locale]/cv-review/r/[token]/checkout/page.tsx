import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAppSettings } from "@/lib/app/settings";
import { setRequestLocale } from "next-intl/server";
import { Check } from "lucide-react";
import { Container } from "@/components/container";
import { CheckoutForm } from "@/components/cv-checkout-form";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { cvMessages, fill } from "@/lib/cv/i18n";
import { getPaidOffer } from "@/lib/cv/paid";
import { parsePrefs } from "@/lib/cv/prefs";
import { cvTarget } from "@/lib/cv/target";
import { formatEur } from "@/lib/cv/pricing";
import { promoCents } from "@/lib/cv/campaign";
import { stripeTestMode } from "@/lib/cv/stripe";
import { localizedPath } from "@/lib/seo";
import { VoucherRedeem } from "@/components/academy/voucher-redeem";
import { VOUCHER_COPY } from "@/lib/academy/copy-voucher";
import { academyVisible } from "@/lib/academy/gate";
import { academyLocale } from "@/lib/academy/locale";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "CV Rebuild checkout", robots: { index: false, follow: false } };

export default async function CvCheckoutPage({ params, searchParams }: { params: Promise<{ locale: string; token: string }>; searchParams: Promise<{ job?: string; level?: string; code?: string }> }) {
  const { locale, token } = await params;
  const { job = "", level: levelParam = "", code: codeParam = "" } = await searchParams;
  const level: 1 | 2 = levelParam === "2" ? 2 : 1;
  setRequestLocale(locale);
  const back = localizedPath(locale, `cv-review/r/${token}`);
  const row = /^[a-f0-9]{48}$/.test(token) ? await prisma.cvReview.findUnique({ where: { token } }) : null;
  // Pedro 2026-12-14: CV Rebuild is not sold while the public CV Studio is on; the editor replaces it.
  if ((await getAppSettings().catch(() => null))?.cvStudioPublic) redirect(`${locale === "en" ? "" : `/${locale}`}/cv-review/editor`);
  if (!row || row.paidAt || row.status === "PURGED" || !["FREE_READY", "DELIVERED_FREE_AI"].includes(row.status)) redirect(back);

  const m = cvMessages(row.reportLocale);
  const c = m.cv.paid.checkout;
  const o = m.cv.offer;
  const offer = await getPaidOffer(row.priceTier);
  // Not live, no text left to analyse, or sold out: no payment form, a plain explanation and the way back.
  const blocked = !(level === 2 ? offer.marketLive : offer.live) ? c.errUnavailable : level === 2 && !parsePrefs(row.prefs as Record<string, unknown> | null) ? c.errNotBuyable : !row.extractedText ? m.cv.paid.offer.expired : offer.soldOut ? c.errSoldOut : null;

  let country = row.country;
  try {
    country = new Intl.DisplayNames([row.reportLocale], { type: "region" }).of(row.country) ?? row.country;
  } catch {
    /* keep the code */
  }
  const baseCents = (level === 2 ? offer.price2 : offer.price).amountCents;
  const price = formatEur(baseCents, row.reportLocale);
  const cc = m.cv.campaign;
  const campaignOn = offer.campaign && !blocked;
  const items = level === 2 ? m.cv.tiers.t2.items : m.cv.tiers.t1.items;

  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="font-display text-3xl font-semibold text-text">{c.title}</h1>
        {stripeTestMode() && <p role="status" className="rounded-xl border border-line bg-white/[0.04] p-3 text-sm text-text">{c.testMode}</p>}
        <section className="rounded-2xl border border-surface-border bg-surface p-6" aria-label={c.includes}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-semibold text-text">{level === 2 ? m.cv.tiers.t2.title : c.product}</h2>
            <span className="font-display text-2xl font-semibold text-text">{price}</span>
          </div>
          <p className="mt-1 text-xs text-text-muted">{fill(c.priceFor, { country })}</p>
          {campaignOn && <p className="mt-1 text-sm font-medium text-accent-strong">{fill(cc.checkout.potential, { price: formatEur(promoCents(baseCents), row.reportLocale) })}</p>}
          <ul className="mt-4 space-y-2 text-sm text-text">
            {items.map((b) => fill(b, { target: cvTarget(m, parsePrefs(row.prefs as Record<string, unknown> | null)) })).map((b) => (
              <li key={b} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />
                <span>{b}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-text-muted">{c.emailLabel}</dt><dd className="text-text">{row.email}</dd></div>
          </dl>
        </section>

        {blocked ? (
          <div className="space-y-4">
            <p role="status" className="text-text">{blocked}</p>
            <Link href={`/cv-review/r/${row.token}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-strong underline">{c.back}</Link>
          </div>
        ) : (
          <CheckoutForm
            token={row.token}
            job={/^[a-z0-9-]{1,191}$/.test(job) ? job : ""}
            level={level}
            backHref={back}
            disabled={false}
            baseCents={baseCents}
            initialCode={/^[A-Za-z0-9]{1,20}$/.test(codeParam) ? codeParam : ""}
            campaign={campaignOn ? { label: cc.checkout.label, apply: cc.checkout.apply, remove: cc.checkout.remove, applying: cc.checkout.applying, help: cc.checkout.help, potential: cc.checkout.potential, subtotal: cc.checkout.subtotal, discountLine: cc.checkout.discountLine, total: cc.checkout.total, applied: cc.checkout.applied, errors: cc.checkout.errors } : null}
            labels={{
              consent: c.consent,
              pay: c.pay,
              opening: c.opening,
              total: c.total,
              notNow: c.notNow,
              jobLabel: c.jobLabel,
              jobHint: c.jobHint,
              jobPlaceholder: c.jobPlaceholder,
              errors: { consent: c.errConsent, unavailable: c.errUnavailable, sold_out: c.errSoldOut, not_buyable: c.errNotBuyable, generic: c.errGeneric },
            }}
          />
        )}
        {/* A course voucher does not need Stripe: it only needs text to analyse and room in the queue. */}
        {!!row.extractedText && !offer.soldOut && (await academyVisible()) && <VoucherRedeem token={row.token} c={VOUCHER_COPY[academyLocale(row.reportLocale)]} />}
        <p className="text-xs text-text-muted">{o.noPromise}</p>
        <p className="text-xs text-text-muted">
          {c.secure} · <Link href="/cv-review/refund" className="underline">{c.refundLink}</Link> · <Link href={`/cv-review/delete/${row.token}`} className="underline">{c.deleteLink}</Link>
        </p>
      </div>
    </Container>
  );
}
