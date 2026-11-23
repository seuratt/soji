"use client";

import { useActionState, useState, useTransition } from "react";
import { applyCampaignCode, startCvCheckout, type CheckoutState } from "@/app/actions/cv-checkout";
import { formatEur } from "@/lib/cv/pricing";
import { track } from "@/lib/track";

export type CampaignCheckoutLabels = {
  label: string;
  apply: string;
  remove: string;
  applying: string;
  help: string;
  potential: string;
  subtotal: string;
  discountLine: string;
  total: string;
  applied: string;
  errors: Record<"code_invalid" | "code_inactive" | "price_changed" | "generic", string>;
};

export type CheckoutLabels = {
  consent: string;
  /** "Pay {price} with Stripe" */
  pay: string;
  opening: string;
  total: string;
  notNow: string;
  jobLabel: string;
  jobHint: string;
  jobPlaceholder: string;
  errors: Record<Exclude<NonNullable<CheckoutState["error"]>, "code_invalid" | "code_inactive" | "price_changed">, string>;
};

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";

/**
 * Consent box is NOT pre-ticked. "Not now" has the same size and weight as the pay button and just returns to the result.
 * The campaign code is checked by the server when applied and again when paying; until it is applied the total is the base price.
 */
export function CheckoutForm({ token, job, level = 1, labels, backHref, disabled, baseCents, campaign, initialCode = "" }: { token: string; job: string; level?: 1 | 2; labels: CheckoutLabels; backHref: string; disabled: boolean; baseCents: number; campaign: CampaignCheckoutLabels | null; initialCode?: string }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startCvCheckout.bind(null, token), {});
  const [code, setCode] = useState(initialCode);
  const [applied, setApplied] = useState<{ discount: number; final: number } | null>(null);
  const [codeError, setCodeError] = useState<keyof CampaignCheckoutLabels["errors"] | null>(null);
  const [checking, startCheck] = useTransition();
  const total = applied ? applied.final : baseCents;
  const price = formatEur(total);

  const apply = () => {
    setCodeError(null);
    startCheck(async () => {
      const r = await applyCampaignCode(token, level, code).catch(() => null);
      if (!r) return setCodeError("generic");
      if (!r.ok) {
        setApplied(null);
        return setCodeError(r.error === "code_inactive" ? "code_inactive" : "code_invalid");
      }
      if (!r.applied) return setCodeError("code_invalid");
      setApplied({ discount: r.discountCents ?? 0, final: r.finalCents ?? baseCents });
      track("cv_campaign_applied", { level });
    });
  };
  const serverError = state.error;
  const campaignError = serverError === "code_invalid" || serverError === "code_inactive" || serverError === "price_changed" ? campaign?.errors[serverError] : null;

  return (
    <form action={action} className="space-y-4" onSubmit={() => track("cv_checkout_start")}>
      {job && <input type="hidden" name="job" value={job} />}
      <input type="hidden" name="level" value={level} />
      {applied && <input type="hidden" name="campaignCode" value={code} />}
      <input type="hidden" name="expectCents" value={total} />

      {campaign && (
        <section aria-labelledby="campaign-code" className="rounded-2xl border border-line p-4">
          <label id="campaign-code" htmlFor="campaign-input" className="block text-sm font-medium text-text">{campaign.label}</label>
          <div className="mt-1 flex gap-2">
            <input id="campaign-input" value={code} onChange={(e) => { setCode(e.target.value); setApplied(null); setCodeError(null); }} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40} aria-describedby="campaign-help" className={`${FIELD} mt-0`} />
            {applied ? (
              <button type="button" onClick={() => { setApplied(null); setCodeError(null); }} className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm font-semibold text-text hover:bg-white/[0.04]">{campaign.remove}</button>
            ) : (
              <button type="button" onClick={apply} disabled={checking || !code.trim()} className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm font-semibold text-text hover:bg-white/[0.04] disabled:opacity-60">{checking ? campaign.applying : campaign.apply}</button>
            )}
          </div>
          <p id="campaign-help" className="mt-1 text-xs text-text-muted">{campaign.help}</p>
          <p role="status" className="mt-2 min-h-5 text-sm">
            {applied ? <span className="font-medium text-accent-strong">{fill(campaign.applied, { amount: formatEur(applied.discount) })}</span> : null}
            {(codeError || campaignError) && <span role="alert" className="text-danger">{campaign.errors[codeError ?? (serverError as "code_invalid" | "code_inactive" | "price_changed")]}</span>}
          </p>
        </section>
      )}

      <dl className="rounded-2xl border border-line p-4 text-sm">
        {campaign && applied && (
          <>
            <div className="flex justify-between"><dt className="text-text-muted">{campaign.subtotal}</dt><dd className="text-text">{formatEur(baseCents)}</dd></div>
            <div className="mt-1 flex justify-between"><dt className="text-text-muted">{campaign.discountLine}</dt><dd className="text-text">−{formatEur(applied.discount)}</dd></div>
          </>
        )}
        <div className={`flex justify-between font-semibold ${campaign && applied ? "mt-2 border-t border-line pt-2" : ""}`}><dt className="text-text">{labels.total}</dt><dd className="text-text">{price}</dd></div>
      </dl>

      <label className="block text-sm font-medium text-text">
        {labels.jobLabel}
        <textarea name="jobText" rows={4} maxLength={6000} placeholder={labels.jobPlaceholder} className="mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm font-normal text-text focus-visible:outline-2 focus-visible:outline-accent" />
        <span className="mt-1 block text-xs font-normal text-text-muted">{labels.jobHint}</span>
      </label>
      <label className="flex items-start gap-3 text-sm text-text">
        <input type="checkbox" name="digitalConsent" required className="mt-1 size-5 shrink-0" onChange={(e) => e.target.checked && track("cv_digital_consent")} aria-describedby="checkout-error" />
        <span>{labels.consent}</span>
      </label>
      <p id="checkout-error" role="alert" className="min-h-5 text-sm text-danger">
        {serverError && !campaignError ? labels.errors[serverError as keyof CheckoutLabels["errors"]] : ""}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || disabled} aria-busy={pending} className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {pending ? labels.opening : fill(labels.pay, { price })}
        </button>
        <a href={backHref} className="inline-flex min-h-12 items-center justify-center rounded-full border border-line px-6 py-3 text-sm font-semibold text-text hover:bg-white/[0.04]">
          {labels.notNow}
        </a>
      </div>
    </form>
  );
}
