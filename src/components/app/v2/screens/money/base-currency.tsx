"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/app/v2/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { toast } from "@/components/app/v2/ui/toast";
import { setFinanceCurrency } from "@/app/actions/app-finance";
import { baseCurrencyBlock, baseCurrencyOptions } from "@/lib/app/money-base";
import type { MoneySummaryCopy } from "@/lib/app/copy-money-v2";

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/**
 * Dinheiro › Resumo › "Moeda base" (APP-539 B1, was v1 Finanças "Somar em"): one meta line "Somado em EUR · Mudar moeda"
 * that opens a short dialog (pattern §7.3) with the Select and what changes: totals, goal and €/h move to the new
 * currency, converted with each record's own day rate; every record keeps its own currency. The button calls the existing
 * `setFinanceCurrency`. Only for accounts that can edit Dinheiro.
 */
export function BaseCurrency({ c, current, currencies, locale }: { c: MoneySummaryCopy["base"]; current: string; currencies: readonly string[]; locale: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [next, setNext] = React.useState(current);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const options = React.useMemo(() => baseCurrencyOptions(currencies, current, locale), [currencies, current, locale]);
  const block = baseCurrencyBlock(currencies, current, next);

  const change = (o: boolean) => {
    if (busy) return;
    if (o) {
      setNext(current);
      setError(null);
    }
    setOpen(o);
  };

  async function applyChange() {
    if (block) return;
    setBusy(true);
    setError(null);
    let r: Awaited<ReturnType<typeof setFinanceCurrency>>;
    try {
      r = await setFinanceCurrency(next);
    } catch {
      setBusy(false);
      return setError(c.error);
    }
    setBusy(false);
    if (!r.ok) return setError(c.error);
    setOpen(false);
    toast.success(fill(c.saved, { cur: next }));
    router.refresh();
  }

  return (
    <>
      <p className="v2-meta v2-msum-base">
        <span>{fill(c.line, { cur: current })}</span>
        <Button variant="link" size="sm" onClick={() => change(true)}>
          {c.change}
        </Button>
      </p>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent initialFocus="field">
          <DialogHeader>
            <DialogTitle>{c.title}</DialogTitle>
            <DialogDescription>{c.body}</DialogDescription>
          </DialogHeader>
          <Field label={c.label} error={error}>
            <Select options={options} value={next} onValueChange={setNext} />
          </Field>
          <DialogFooter>
            <Button
              size="lg"
              block
              loading={busy}
              disabledReason={block === "same" ? c.same : undefined}
              onClick={() => void applyChange()}
            >
              {fill(c.confirm, { cur: next })}
            </Button>
            <Button variant="ghost" block disabled={busy} onClick={() => change(false)}>
              {c.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
