"use client";

import { useActionState } from "react";
import { redeemCvVoucher, type VoucherState } from "@/app/actions/academy-voucher";
import type { VoucherCopy } from "@/lib/academy/copy-voucher";

export function VoucherRedeem({ token, c }: { token: string; c: VoucherCopy }) {
  const [state, action, pending] = useActionState<VoucherState, FormData>(redeemCvVoucher.bind(null, token), {});
  return (
    <section className="rounded-2xl border border-surface-border bg-surface p-6" aria-labelledby="voucher-h">
      <h2 id="voucher-h" className="font-semibold text-text">{c.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{c.body}</p>
      <form action={action} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="voucher-code">{c.label}</label>
        <input id="voucher-code" name="code" required autoComplete="off" spellCheck={false} placeholder="ACAD-XXXX-XXXX" className="min-h-12 flex-1 rounded-xl border border-line bg-paper px-3 font-mono text-base uppercase text-text focus-visible:outline-2 focus-visible:outline-accent" />
        <button type="submit" disabled={pending} className="inline-flex min-h-12 items-center justify-center rounded-full border border-accent px-6 text-base font-semibold text-accent-strong hover:bg-accent-soft disabled:opacity-60">{pending ? c.applying : c.apply}</button>
      </form>
      <p role="alert" className="mt-2 min-h-5 text-sm text-danger">{state.error ? c.errors[state.error] ?? c.errors.generic : ""}</p>
    </section>
  );
}
