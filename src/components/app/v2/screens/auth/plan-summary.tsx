import { Check } from "lucide-react";
import type { AuthV2Copy } from "@/lib/app/copy-auth-v2";

/**
 * Register: the plan being signed up for (Onda 1, Pedro 2026-12-08), between the heading and the form. Plain facts, no
 * call to action (the form below is the only primary): free account, the free week, day 8 and the price with VAT and refund.
 * `price` is the normal monthly price, already formatted ("29 €/mês"); founders keep their group price by e-mail.
 */
export function RegisterPlanSummary({ v, price }: { v: AuthV2Copy; price: string }) {
  const points = [v.plan1, v.plan2, v.plan3.replace("{price}", price)];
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
      <p className="v2-meta">{v.planFounder}</p>
    </section>
  );
}
