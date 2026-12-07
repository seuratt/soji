"use client";

import { useEffect, useState, useTransition } from "react";
import { forgetProSeat, rememberProSeat } from "@/lib/pro/gate-storage";
import { Link } from "@/i18n/navigation";
import { confirmProSeat, leaveProWaitlist, resendProSeatLink } from "@/app/actions/pro-waitlist";
import { fill, type ProCopy } from "@/lib/pro/copy";
import type { ConfirmView } from "@/lib/pro/waitlist";
import { SampleJobs } from "@/components/pro/sample-jobs";

type View = ConfirmView | { state: "rate" } | { state: "left" } | { state: "kept" };

/**
 * The e-mail link opens this page; the seat is taken only when the person presses the button (link scanners do not click).
 * `prices[wave]` is the monthly price text of each founder group.
 */
type Option = { value: string; label: string };

export function ConfirmSeat({
  c,
  token,
  initial,
  prices,
  total,
  sample,
  resend,
}: {
  c: ProCopy;
  token: string;
  initial: ConfirmView;
  prices: Record<number, string>;
  total: number;
  sample: { locale: string; countries: Option[]; fields: Option[]; defaultCountry: string };
  /** Public launch only (QA 2026-12-07): an expired link can ask for a new one, since the /pro page has no form any more. */
  resend?: { body: string; button: string; sent: string; error: string };
}) {
  const [view, setView] = useState<View>(initial);
  // The apply popup stops asking for a seat in any browser where the seat is confirmed (often the phone that opened the e-mail).
  useEffect(() => {
    if (view.state === "confirmed") rememberProSeat();
    else if (view.state === "left") forgetProSeat();
  }, [view.state]);
  const [pending, start] = useTransition();
  const [resent, setResent] = useState<"sent" | "error" | null>(null);
  const k = c.confirm;

  const leave = (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await leaveProWaitlist(token);
          // A paying founder keeps the seat: only list e-mails stop (APP-555), so never say the e-mail was removed.
          if (r === "kept") setView({ state: "kept" });
          else if (r) setView({ state: "left" });
        })
      }
      className="mt-8 text-sm text-text-muted underline underline-offset-2 hover:text-text"
    >
      {k.leave}
    </button>
  );

  let title = k.invalidTitle;
  let body: React.ReactNode = <p className="mt-3 text-text-muted">{k.invalidBody}</p>;
  if (view.state === "pending") {
    title = k.pendingTitle;
    body = (
      <>
        <p className="mt-3 text-text-muted">{fill(k.pendingBody, { email: view.email })}</p>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setView(await confirmProSeat(token)))}
          className="mt-8 inline-flex h-11 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold text-[#09090b] hover:bg-white/90 disabled:opacity-70"
        >
          {pending ? c.form.sending : k.button}
        </button>
        <div>{leave}</div>
      </>
    );
  } else if (view.state === "confirmed") {
    title = k.confirmedTitle;
    body = (
      <>
        <p className="mt-3 text-lg">{view.wave && view.seat ? fill(view.wave === 1 ? k.seatHonoured : k.seat, { seat: view.seat, total, price: prices[view.wave] ?? "" }) : k.list}</p>
        <p className="mt-3 text-text-muted">{k.next}</p>
        <SampleJobs c={c} token={token} {...sample} />
        <div>{leave}</div>
      </>
    );
  } else if (view.state === "expired") {
    title = k.expiredTitle;
    body = resend ? (
      <>
        <p className="mt-3 text-text-muted">{resend.body}</p>
        {resent === "sent" ? (
          <p className="mt-8 text-success" role="status">{resend.sent}</p>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await resendProSeatLink(token);
                  if (r === "sent") setResent("sent");
                  else if (r === "confirmed") setView(await confirmProSeat(token));
                  else setResent("error");
                })
              }
              className="mt-8 inline-flex h-11 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold text-[#09090b] hover:bg-white/90 disabled:opacity-70"
            >
              {pending ? c.form.sending : resend.button}
            </button>
            {resent === "error" && <p className="mt-3 text-sm text-danger" role="status">{resend.error}</p>}
          </>
        )}
      </>
    ) : (
      <p className="mt-3 text-text-muted">{k.expiredBody}</p>
    );
  } else if (view.state === "rate") {
    title = k.invalidTitle;
    body = <p className="mt-3 text-text-muted">{c.form.errors.rate}</p>;
  } else if (view.state === "left") {
    title = k.left;
    body = null;
  } else if (view.state === "kept") {
    title = k.kept;
    body = null;
  }

  return (
    <div className="mx-auto max-w-xl py-24 text-center sm:py-32" aria-live="polite">
      <h1 className="text-[clamp(30px,4.2vw,46px)] leading-[1.08] font-semibold tracking-[-0.04em] text-balance">{title}</h1>
      {body}
      <p className="mt-10">
        <Link href="/pro" className="text-sm font-semibold text-accent-strong hover:underline">
          {k.back}
        </Link>
      </p>
    </div>
  );
}
