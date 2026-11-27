"use client";

import * as React from "react";
import { ExternalLink } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Chip } from "@/components/app/v2/ui/chip";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { comparePayouts, PAYOUT_CURRENCIES, PAYOUT_DATA, type PayoutCurrency, type WiseLive } from "@/lib/tools/payout";
import { parseMoneyInput } from "@/lib/app/format";
import { intlLocale } from "@/lib/app/money";
import type { ToolsCopy } from "@/lib/tools/copy";
import { fillCopy, type ToolsV2Copy } from "@/lib/app/copy-tools-v2";
import { ToolPage } from "./tool-shell";

const NAMES: Record<string, string> = { paypal: "PayPal", payoneer: "Payoneer", wise: "Wise" };

/**
 * Formas de receber v2 (APP-532 part B): the same comparison as the public tool (`comparePayouts`, live Wise quote,
 * official sources and check dates), laid out with the library. Every plan. Amounts are read in the account's language.
 */
export function PayoutsScreen({
  c,
  v,
  locale,
  wise,
  back,
  title,
}: {
  title: string;
  c: ToolsCopy["payout"];
  v: ToolsV2Copy;
  locale: string;
  wise: Partial<Record<PayoutCurrency, WiseLive>>;
  back: { href: string; label: string };
}) {
  const [amount, setAmount] = React.useState("1000");
  const [cur, setCur] = React.useState<PayoutCurrency>("EUR");
  const parsed = parseMoneyInput(amount, locale, { max: 1_000_000 });
  const live = wise[cur] ?? null;
  const rows = comparePayouts(parsed ?? 0, live);
  const usd = (n: number) => new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "USD" }).format(n);
  const range = (lo: number, hi: number) => (lo === hi ? usd(hi) : fillCopy(c.range, { low: usd(lo), high: usd(hi) }));

  return (
    <ToolPage header={{ title, description: `${c.title} ${c.titleSerif}`.trim(), back }}>
      <p className="v2-body v2-tools-muted v2-pay-intro">{c.intro}</p>
      <Panel>
        <div className="v2-form-grid">
          <Field label={c.amount} id="pay-amount" error={parsed == null ? fillCopy(c.range, { low: usd(0), high: usd(1_000_000) }) : undefined}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label={c.currency} id="pay-cur">
            <Select options={PAYOUT_CURRENCIES.map((x) => ({ value: x, label: x }))} value={cur} onValueChange={(x) => setCur(x as PayoutCurrency)} />
          </Field>
        </div>
      </Panel>

      <Section title={v.payouts.results}>
        <List>
          <ol className="v2-pay-list" aria-live="polite">
            {rows.map((r, i) => {
              const d = PAYOUT_DATA[r.provider];
              return (
                <li key={r.provider} className="v2-pay-item">
                  <div className="v2-pay-head">
                    <span className="v2-heading">
                      {i + 1}. {NAMES[r.provider] ?? r.provider}
                    </span>
                    {i === 0 && (
                      <Chip tone="brand" size="sm">
                        {v.payouts.first}
                      </Chip>
                    )}
                    <span className="v2-pay-keep">
                      <span className="v2-caption">{c.keep}</span>
                      <span className="v2-pay-value num">{range(r.keepLow, r.keepHigh)}</span>
                    </span>
                  </div>
                  <p className="v2-meta">
                    {c.cost}: <span className="num">{range(r.costLow, r.costHigh)}</span>
                  </p>
                  <ul className="v2-pay-notes v2-caption">
                    {r.live && live && <li>{fillCopy(c.live, { date: live.at })}</li>}
                    {d.notes.map((n) => (
                      <li key={n}>{c.notes[n as keyof typeof c.notes]}</li>
                    ))}
                  </ul>
                  <p className="v2-pay-links v2-caption">
                    <a href={d.source} target="_blank" rel="noopener noreferrer" className="v2-pay-link">
                      {c.official} <ExternalLink aria-hidden className="size-3.5" />
                    </a>
                    <span>{fillCopy(c.checked, { date: d.checked })}</span>
                    {d.affiliateUrl && (
                      <a href={d.affiliateUrl} target="_blank" rel="sponsored noopener noreferrer" className="v2-pay-link">
                        {NAMES[r.provider] ?? r.provider} <ExternalLink aria-hidden className="size-3.5" />
                      </a>
                    )}
                  </p>
                </li>
              );
            })}
          </ol>
        </List>
      </Section>

      <div className="v2-tools-note v2-caption v2-pay-foot">
        <p>{c.order}</p>
        {Object.values(PAYOUT_DATA).some((d) => d.affiliateUrl) && <p>{c.affiliate}</p>}
        <p>{c.disclaimer}</p>
        <p>{c.which}</p>
      </div>
    </ToolPage>
  );
}
