"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Button } from "@/components/app/v2/ui/button";
import { Panel } from "@/components/app/v2/ui/panel";
import { Chip } from "@/components/app/v2/ui/chip";
import { PriceTag } from "@/components/app/v2/ui/price-tag";
import { intlOf } from "@/lib/pro/onda-b";
import type { OndaBBilling } from "@/lib/pro/onda-b-billing";
import { PERIODS, acceptParts, pickerModel, rowFor, type Period, type Tier } from "./plan-model";
import { legalHrefs, pickerCopy } from "./picker-copy";
import "./pricing.css";

/** The App's language from the path ("/pt/app/billing" → pt); the App speaks en/pt/es. */
function useAppLocale(): "en" | "pt" | "es" {
  const seg = (usePathname() ?? "").split("/")[1];
  return seg === "pt" || seg === "es" ? seg : "en";
}

/**
 * Faturação (Onda B on): the OpenBot-style plan picker with App v2 parts only (Segmented, ChoiceList, Panel, Checkbox,
 * Button). Periods are the Onda B plans the billing page lists; the main button calls the SAME actions as the old rows
 * (`onPass` → buyPass, `onCheckout(plan)` → startCheckout). The free row is the person's current plan: nothing to buy.
 */
export function PlanPickerApp({ b, pending, onPass, onCheckout }: { b: OndaBBilling; pending: boolean; onPass: () => void; onCheckout: (plan: "month" | "quarter" | "year") => void }) {
  const locale = useAppLocale();
  const c = pickerCopy(locale);
  const legal = legalHrefs(locale);
  const anchor = b.rows.some((r) => !!r.was);
  // Site order (month, 3 months, year, pass), whatever order the billing rows come in.
  const periods = PERIODS.filter((p) => b.rows.some((r) => r.plan === p));
  const model = pickerModel({ locale, intl: intlOf(locale), anchor, copy: c, periods });
  const [period, setPeriod] = React.useState<Period>(periods.includes("month") ? "month" : (periods[0] ?? "month"));
  const [tier, setTier] = React.useState<Tier>("paid");
  const [accepted, setAccepted] = React.useState(false);

  const current = model.find((p) => p.id === period) ?? model[0];
  if (!current) return null;
  const row = rowFor(current, tier);
  // The pass tab has no "paid" row: there the plan choice is the pass.
  const buying: Period = row.tier === "pass" ? "pass" : period;
  const buyable = b.rows.find((r) => r.plan === buying)?.buyable ?? false;
  const reason = tier === "free" ? c.currentNote : !buyable ? c.unavailable : !accepted ? c.acceptFirst : null;
  const a = acceptParts(c.accept);
  const links = [
    <a key="t" href={legal.terms} target="_blank" rel="noopener">
      {c.termsLink}
    </a>,
    <a key="p" href={legal.privacy} target="_blank" rel="noopener">
      {c.privacyLink}
    </a>,
  ];
  const [first, second] = a.termsFirst ? links : [links[1], links[0]];

  const go = () => {
    if (reason) return;
    if (buying === "pass") onPass();
    else onCheckout(buying as "month" | "quarter" | "year");
  };

  return (
    <div className="pp pp--app" data-pp-app="" data-period={period} data-tier={tier}>
      <Segmented<Period> ariaLabel={c.period} block options={model.map((p) => ({ value: p.id, label: p.label }))} value={period} onChange={setPeriod} />
      <div className="pp-app-grid">
        <ChoiceList
          type="single"
          label={`${c.plans} · ${current.label}`}
          value={row.tier}
          onChange={(v) => setTier(v as Tier)}
          options={current.rows.map((r) => ({
            value: r.tier,
            label: (
              <span className="pp-app-label">
                <span className="flex items-center gap-2">
                  {r.name}
                  {r.tier === "free" ? <Chip size="sm">{c.current}</Chip> : null}
                </span>
                <PriceTag price={r.price} unit={r.unit} was={r.was} wasLabel={r.wasLabel ?? undefined} save={r.save} />
              </span>
            ),
            description: r.note,
          }))}
        />
        <Panel aria-labelledby="pp-app-sum">
          <p id="pp-app-sum" className="v2-meta">
            {c.summary}
          </p>
          <dl className="pp-lines" aria-live="polite">
            {row.lines.map((l) => (
              <div key={l.label} className={l.tone === "save" ? "pp-line pp-line--save" : "pp-line"}>
                <dt className="v2-body">{l.label}</dt>
                <dd className="v2-label tabular-nums">{l.value}</dd>
              </div>
            ))}
          </dl>
          <div className="pp-total">
            <span className="v2-body">{c.total}</span>
            <span className="pp-total-v">
              <b className="tabular-nums">{row.total.value}</b>
              <small>{row.total.unit}</small>
            </span>
          </div>
          <p className="v2-label mt-4">{c.included}</p>
          <ul className="pp-inc">
            {row.includes.map((x) => (
              <li key={x} className="v2-body">
                <Check aria-hidden />
                {x}
              </li>
            ))}
          </ul>
          {tier !== "free" && (
            <>
              <Checkbox
                className="pp-accept-row"
                checked={accepted}
                onCheckedChange={(v) => setAccepted(v === true)}
                label={
                  <>
                    {a.before}
                    {first}
                    {a.between}
                    {second}
                    {a.after}
                  </>
                }
              />
              <div className="mt-3">
                <Button variant="primary" size="lg" block loading={pending} disabledReason={reason ?? undefined} onClick={go} data-pp-cta="">
                  {c.cta}
                </Button>
              </div>
            </>
          )}
          {tier === "free" && <p className="v2-caption mt-3">{c.currentNote}</p>}
          <p className="v2-body mt-3">{b.guarantee}</p>
          <p className="v2-caption mt-1">{b.applyFree}</p>
        </Panel>
      </div>
    </div>
  );
}
