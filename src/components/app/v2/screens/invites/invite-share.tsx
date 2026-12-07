"use client";

import * as React from "react";
import { Briefcase, Mail, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { InviteLink } from "@/components/app/v2/ui/invite-link";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { toast } from "@/components/app/v2/ui/toast";
import { createInviteLink } from "@/app/actions/app-invites";
import { inviteUrl, shareLinks } from "@/lib/app/invites/rules";
import type { InvitesCopy } from "@/lib/app/copy-invites";

/** A stable random id for this browser (localStorage), sent with the code request for the same-person check (hashed there). */
export function deviceId(): string | null {
  try {
    let d = window.localStorage.getItem("soji.dev");
    if (!d) {
      d = crypto.randomUUID();
      window.localStorage.setItem("soji.dev", d);
    }
    return d;
  } catch {
    return null;
  }
}

/**
 * The invite link (created on first view, once per account) with "Copiar link", the native share sheet where the browser
 * has one, and share links for WhatsApp, LinkedIn and e-mail. SOJI sends nothing: these only open the person's own apps.
 */
export function InviteShare({ code: initial, locale, origin, c }: { code: string | null; locale: string; origin: string; c: InvitesCopy["page"] }) {
  const [code, setCode] = React.useState(initial);
  const [failed, setFailed] = React.useState(false);
  const [canShare, setCanShare] = React.useState(false);
  const started = React.useRef(false);
  const create = React.useCallback(async () => {
    setFailed(false);
    const r = await createInviteLink(deviceId()).catch(() => null);
    if (r && r.ok) setCode(r.code);
    else setFailed(true);
  }, []);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability, read once after mount so the server HTML matches
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    if (!initial && !started.current) {
      started.current = true;
      void create();
    }
  }, [initial, create]);

  if (!code) {
    return failed ? (
      <div className="v2-invite-share">
        <p className="v2-body">{c.error}</p>
        <Button variant="secondary" onClick={() => void create()}>
          {c.retry}
        </Button>
      </div>
    ) : (
      <div className="v2-invite-share" role="status" aria-label={c.creating}>
        <Skeleton width="100%" height={44} radius={10} />
      </div>
    );
  }
  const url = inviteUrl(origin, locale, code);
  const links = shareLinks(url, c.shareText, c.shareSubject);
  const nativeShare = async () => {
    try {
      await navigator.share({ title: c.shareSubject, text: c.shareText, url });
    } catch {
      /* closed by the person, or not allowed: nothing to say */
    }
  };
  return (
    <div className="v2-invite-share">
      <InviteLink
        url={url}
        label={c.label}
        copyLabel={c.copy}
        onCopy={() => {
          // Remembers this device's hashed id for the same-person check (the code already exists).
          void createInviteLink(deviceId()).catch(() => null);
          toast.success(c.copied);
        }}
      />
      <div className="v2-share-row" role="group" aria-label={c.share}>
        {canShare && (
          <Button variant="secondary" size="sm" onClick={() => void nativeShare()}>
            <Share2 aria-hidden="true" />
            {c.shareNative}
          </Button>
        )}
        <Button variant="ghost" size="sm" asChild>
          <a href={links.whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden="true" />
            {c.whatsapp}
          </a>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={links.linkedin} target="_blank" rel="noopener noreferrer">
            <Briefcase aria-hidden="true" />
            {c.linkedin}
          </a>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={links.email}>
            <Mail aria-hidden="true" />
            {c.email}
          </a>
        </Button>
      </div>
    </div>
  );
}
