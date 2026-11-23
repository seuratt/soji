"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CardShell } from "./card-shell";
import { buyPack, startPlus, spendMatchCredit } from "@/app/actions/app-plus";
import type { PLUS_COPY } from "@/lib/app/copy-plus";
import type { CreditKind, PackId } from "@/lib/app/plus";

type C = (typeof PLUS_COPY)["en"];

/** Pro+ and one-off packs on the Plan page (spec 2026-11-18 §10–11). Prices come from Stripe; null = not on sale yet. */
export function PlusExtras({ c, plus, plusPrice, isPlus, packs, credits }: { c: C; plus: boolean; plusPrice: string | null; isPlus: boolean; packs: { id: PackId; price: string | null }[]; credits: Record<CreditKind, number> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (p: Promise<{ ok: true; url?: string } | { ok: false; error: keyof C["errors"] }>, ok?: string) =>
    start(async () => {
      const r = await p;
      if (!r.ok) return void toast.error(c.errors[r.error] ?? c.errors.closed);
      if (r.url) window.location.href = r.url;
      else {
        if (ok) toast.success(ok);
        router.refresh();
      }
    });
  const balance = (Object.entries(credits) as [CreditKind, number][]).filter(([, n]) => n > 0);
  return (
    <CardShell title={c.extras}>
      <div className="grid gap-5">
        {plus && (
          <div className="rounded-xl border p-4">
            <p className="font-semibold">
              {c.plusName}
              {plusPrice && (
                <span className="ml-2 font-normal text-muted-foreground">
                  {plusPrice} {c.perMonth}
                </span>
              )}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{c.plusBody}</p>
            {isPlus ? (
              <p className="mt-3 text-sm text-success">{c.plusYou}</p>
            ) : (
              <Button className="mt-3 bg-brand-button text-white hover:bg-brand-button/90" disabled={pending || !plusPrice} onClick={() => go(startPlus())}>
                {plusPrice ? c.plusCta : c.soon}
              </Button>
            )}
          </div>
        )}
        {packs.length > 0 && (
          <div>
            <p className="font-semibold">{c.packs}</p>
            <p className="text-sm text-muted-foreground">{c.packsBody}</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {packs.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border p-4">
                  <span>
                    <span className="block font-medium">{c.pack[p.id].name}</span>
                    <span className="block text-xs text-muted-foreground">{c.pack[p.id].body}</span>
                  </span>
                  <Button size="sm" variant="outline" disabled={pending || !p.price} onClick={() => go(buyPack(p.id))}>
                    {p.price ? `${c.buy} · ${p.price}` : c.soon}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {balance.length > 0 && (
          <div>
            <p className="font-semibold">{c.balance}</p>
            <ul className="mt-2 grid gap-1 text-sm">
              {balance.map(([k, n]) => (
                <li key={k} className="flex justify-between gap-3">
                  <span>{c.credit[k]}</span>
                  <span className="tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
            {credits.MATCH > 0 && (
              <Button size="sm" className="mt-3" variant="outline" disabled={pending} onClick={() => go(spendMatchCredit(), c.matchQueued)}>
                {c.useMatch}
              </Button>
            )}
          </div>
        )}
      </div>
    </CardShell>
  );
}
