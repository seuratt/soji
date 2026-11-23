"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { joinWaitlistFromApp, linkWaitlistEmail } from "@/app/actions/app-founder";
import type { FOUNDER_COPY } from "@/lib/app/copy-founder";

type C = (typeof FOUNDER_COPY)[keyof typeof FOUNDER_COPY];

/** "Reserve a founder seat" with the account e-mail (spec 2026-11-19 A13). */
export function FounderInviteButton({ c }: { c: C }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  if (sent) return <p className="text-sm" role="status">{c.inviteSent}</p>;
  return (
    <div className="grid gap-1.5">
      <div>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await joinWaitlistFromApp();
              if (r.ok) setSent(true);
              else toast.error(r.error === "rate" ? c.rate : c.error);
            })
          }
        >
          {c.inviteCta}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{c.inviteConsent}</p>
    </div>
  );
}

/** "Joined the list with another e-mail?" (spec 2026-11-19 A14). Same message whatever the e-mail. */
export function FounderLinkForm({ c }: { c: C }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{c.linkQ}</summary>
      {sent ? (
        <p className="mt-3" role="status">{c.linkSent}</p>
      ) : (
        <form
          className="mt-3 grid gap-2 sm:max-w-sm"
          action={(fd) =>
            start(async () => {
              const r = await linkWaitlistEmail(fd);
              if (r.ok) setSent(true);
              else toast.error(r.error === "rate" ? c.rate : c.error);
            })
          }
        >
          <Label htmlFor="founder-link-email">{c.linkLabel}</Label>
          <Input id="founder-link-email" name="email" type="email" autoComplete="email" required maxLength={191} />
          <div>
            <Button type="submit" variant="outline" disabled={pending}>
              {c.linkCta}
            </Button>
          </div>
        </form>
      )}
    </details>
  );
}
