import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * PriceTag (Onda B, 2026-12-13): a price with the old one struck through before it ("29 €  19 € / mês"), as Pedro asked for
 * every sale point. The struck price is a real <s> with screen-reader text ("Antes 29 €"), so the discount is never only
 * visual; `save` adds a small badge ("−34 %"). Without `was` it is a plain price (the pass has no old price).
 */
export function PriceTag({ price, unit, was, wasLabel, save, size = "md", className }: { price: string; unit?: string; was?: string | null; wasLabel?: string; save?: string | null; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span className={cn("v2-price", `v2-price--${size}`, className)} data-slot="v2-price-tag">
      {was ? (
        <s className="v2-price-was">
          <span className="sr-only">{wasLabel ?? ""} </span>
          <span aria-hidden={wasLabel ? true : undefined}>{was}</span>
        </s>
      ) : null}
      <b className="v2-price-now tabular-nums">{price}</b>
      {unit ? <span className="v2-price-unit">{unit}</span> : null}
      {was && save ? <span className="v2-price-save">{save}</span> : null}
    </span>
  );
}
