"use client";

import * as React from "react";
import Link from "next/link";
import { Gift, X } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { toast } from "@/components/app/v2/ui/toast";
import { restoreFocusSoon } from "@/components/app/v2/hooks/focus-return";
import { dismissInviteCard } from "@/app/actions/app-invites";
import { appLocale } from "@/lib/app/copy";
import { INVITES_COPY } from "@/lib/app/copy-invites";

/**
 * Hoje · invites card (spec ESPECIFICACAO_CONVITES_2026-12-07 §2): one quiet strip with the reward, a text link to the page
 * and a close button. Closed once → never again for this account (stored on the server); the menu entry stays.
 * Not a Banner (that is the page's primary, for the set-up) and no filled button.
 */
export function InviteCard({ locale, href }: { locale: string; href: string }) {
  const c = INVITES_COPY[appLocale(locale)].card;
  const [hidden, setHidden] = React.useState(false);
  if (hidden) return null;
  const close = async () => {
    setHidden(true);
    restoreFocusSoon();
    const r = await dismissInviteCard().catch(() => null);
    if (r && r.ok) toast.success(c.closed);
  };
  return (
    <section className="v2-invite-card" aria-label={c.title}>
      <span className="v2-invite-card-icon" aria-hidden="true">
        <Gift />
      </span>
      <div className="v2-invite-card-text">
        <p className="v2-label">{c.title}</p>
        <p className="v2-body">{c.body}</p>
        <Button variant="link" size="sm" asChild>
          <Link href={href}>{c.cta}</Link>
        </Button>
      </div>
      <Button variant="icon" aria-label={c.close} className="v2-invite-card-close" onClick={() => void close()}>
        <X aria-hidden />
      </Button>
    </section>
  );
}
