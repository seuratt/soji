import { Check } from "lucide-react";
import type { AuthV2Copy } from "@/lib/app/copy-auth-v2";
import { PriceTag } from "@/components/app/v2/ui/price-tag";

/** Onda B: the free plan without a free week, Pro from the pass, and the monthly price with the old one struck through. */
export type RegisterOndaB = { plan2: string; plan3: string; founder: string; tag: { price: string; unit: string; was: string | null; wasLabel: string | null; save: string | null } };

/**
 * Register: the plan being signed up for (Onda 1, Pedro 2026-12-08), between the heading and the form. Plain facts, no
 * call to action (the form below is the only primary): free account, the free week, day 8 and the price with VAT and refund.
 * `price` is the normal monthly price, already formatted ("29 €/mês"); founders keep their group price by e-mail.
 */
export function RegisterPlanSummary({ v, price, ondaB }: { v: AuthV2Copy; price: string; ondaB?: RegisterOndaB | null }) {
  const points = ondaB ? [v.plan1, ondaB.plan2, ondaB.plan3] : [v.plan1, v.plan2, v.plan3.replace("{price}", price)];
  return (
    <section className="v2-auth-plan" aria-labelledby="register-plan-title" data-slot="v2-auth-plan">
      <h2 id="register-plan-title" className="v2-auth-plan-title">
        {v.planTitle}
      </h2>
      <ul className="v2-auth-plan-list">
        {points.map((p) => (
          <li key={p}>
            <Check aria-hidden="true" />
            <span>{p}</span>
          </li>
        ))}
      </ul>
      {ondaB ? <PriceTag price={ondaB.tag.price} unit={ondaB.tag.unit} was={ondaB.tag.was} wasLabel={ondaB.tag.wasLabel ?? undefined} save={ondaB.tag.save} /> : null}
      <p className="v2-meta">{ondaB ? ondaB.founder : v.planFounder}</p>
    </section>
  );
}

/**
 * Code sign-in (Pedro 2026-12-13): the compact version, one line under the form, only when the person came from /pro with a
 * plan picked (`?plan=`): "Grátis para sempre · Pro desde 6,90 €".
 */
export function RegisterPlanLine({ v, from }: { v: AuthV2Copy; from: string }) {
  return (
    <p className="v2-meta v3-auth-plan-line" data-slot="v3-auth-plan-line">
      <Check aria-hidden="true" />
      <span>{v.planLine.replace("{price}", from)}</span>
    </p>
  );
}
