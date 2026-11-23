"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { joinWaitlist, openPortal, startCheckout, startTrial } from "@/app/actions/app-billing";
import type { BILLING_COPY } from "@/lib/app/copy-billing";

type C = (typeof BILLING_COPY)[keyof typeof BILLING_COPY];

/** Start the free week (no card) or join the waiting list. */
export function StartTrialButton({ c, next }: { c: C; next: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      disabled={pending}
      className="bg-brand-button text-white hover:bg-brand-button/90"
      onClick={() =>
        start(async () => {
          const r = await startTrial();
          if (r.ok) {
            toast.success(c.started);
            router.push(next);
            router.refresh();
          } else {
            toast.error(c.errors[r.error]);
            router.refresh();
          }
        })
      }
    >
      {c.start.cta}
    </Button>
  );
}

export function WaitlistButton({ c }: { c: C }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await joinWaitlist();
          if (result.ok) toast.success(c.full.joined);
          router.refresh();
        })
      }
    >
      {c.full.cta}
    </Button>
  );
}

/** Monthly / yearly SOJI Pro checkout (APP-040). Redirects to Stripe Checkout. */
export function SubscribeButtons({ c, month, year }: { c: C; month: string | null; year: string | null }) {
  const [pending, start] = useTransition();
  const go = (interval: "month" | "year") =>
    start(async () => {
      const r = await startCheckout(interval);
      if (r.ok) window.location.assign(r.url);
      else toast.error(c.pay.errors[r.error]);
    });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {month && (
        <button type="button" disabled={pending} onClick={() => go("month")} className="flex min-h-11 flex-col items-start gap-0.5 rounded-xl border bg-card p-4 text-left hover:border-brand disabled:opacity-60">
          <span className="text-sm text-muted-foreground">{c.pay.month}</span>
          <span className="text-lg font-semibold">{c.pay.perMonth.replace("{price}", month)}</span>
        </button>
      )}
      {year && (
        <button type="button" disabled={pending} onClick={() => go("year")} className="flex min-h-11 flex-col items-start gap-0.5 rounded-xl border border-brand bg-brand-soft/40 p-4 text-left hover:bg-brand-soft disabled:opacity-60">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            {c.pay.year} <span className="rounded-full bg-brand px-2 py-px text-[11px] font-medium text-white">{c.pay.yearNote}</span>
          </span>
          <span className="text-lg font-semibold">{c.pay.perYear.replace("{price}", year)}</span>
        </button>
      )}
    </div>
  );
}

/** Opens the Stripe customer portal (APP-043). */
export function ManageButton({ c }: { c: C }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await openPortal();
          if (r.ok) window.location.assign(r.url);
          else toast.error(c.pay.errors[r.error]);
        })
      }
    >
      {c.manage}
    </Button>
  );
}

/** After Checkout the webhook may arrive a few seconds later: refresh a few times until the plan changes. */
export function PaidRefresher({ c }: { c: C }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const t = window.setInterval(() => {
      router.refresh();
      if (++n >= 6) window.clearInterval(t);
    }, 4000);
    return () => window.clearInterval(t);
  }, [router]);
  return <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm">{c.pay.thanks}</p>;
}
