"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { confirmFounderLink } from "@/app/actions/app-founder";
import type { FOUNDER_COPY } from "@/lib/app/copy-founder";
import type { LinkView } from "@/lib/pro/waitlist";

type C = (typeof FOUNDER_COPY)[keyof typeof FOUNDER_COPY]["linkPage"];

/** The seat is linked only when the person presses the button (link scanners do not click). */
export function FounderLinkConfirm({ c, token, initial, appHref }: { c: C; token: string; initial: LinkView; appHref: string }) {
  const [view, setView] = useState<LinkView | { state: "rate" }>(initial);
  const [pending, start] = useTransition();
  const msg = view.state === "linked" ? c.linked : view.state === "expired" ? c.expired : view.state === "pending" ? c.pending.replace("{account}", view.account) : c.invalid;
  return (
    <section className="mx-auto grid max-w-lg gap-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
      <p role="status">{msg}</p>
      {view.state === "pending" ? (
        <div>
          <Button disabled={pending} onClick={() => start(async () => setView(await confirmFounderLink(token)))}>
            {c.cta}
          </Button>
        </div>
      ) : (
        <div>
          <Button variant="outline" asChild>
            <a href={appHref}>{c.back}</a>
          </Button>
        </div>
      )}
    </section>
  );
}
