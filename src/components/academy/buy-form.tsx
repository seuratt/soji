"use client";

import { useActionState } from "react";
import { startAcademyCheckout, type AcademyCheckoutState } from "@/app/actions/academy-checkout";
import type { LearnCopy } from "@/lib/academy/copy-learn";
import { Link } from "@/i18n/navigation";

/** The consent box is NOT pre-ticked. The amount shown is for display; the server decides the price again when the session is created. */
export function BuyForm({ c, priceLabel, amountCents, launchLine, priceLine }: { c: LearnCopy["dash"]; priceLabel: string; amountCents: number; launchLine: string | null; priceLine: string }) {
  const [state, action, pending] = useActionState<AcademyCheckoutState, FormData>(startAcademyCheckout, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="expectCents" value={amountCents} />
      <label className="flex items-start gap-3 text-sm text-text"><input type="checkbox" name="digitalConsent" required className="mt-1 size-5 shrink-0" />{c.consent}</label>
      <p role="alert" className="min-h-5 text-sm text-danger">{state.error ? c.errors[state.error] : ""}</p>
      <button type="submit" disabled={pending} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent-button px-8 text-base font-semibold text-white hover:opacity-90 disabled:opacity-60 sm:w-auto">{pending ? c.opening : c.pay.replace("{price}", priceLabel)}</button>
      {launchLine && <p className="text-sm font-medium text-accent-strong">{launchLine}</p>}
      <p className="text-xs text-text-muted">{priceLine} · <Link href="/academy/legal" target="_blank" className="underline">{c.legal}</Link></p>
    </form>
  );
}
