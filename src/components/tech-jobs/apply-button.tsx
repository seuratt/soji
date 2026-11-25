"use client";

import { useState } from "react";

type Copy = { apply: string; applyNote: string; firstInviteTitle: string; firstInviteBody: string; firstInviteCta: string; close: string };

/**
 * Opens the employer's posting in a new tab through /go/tech/[id] (which counts the click). On the first click of the week in
 * this browser, the page shows one invitation: check the CV for free (spec §8, one invite per moment).
 * `sticky`: the mobile bar fixed at the bottom (above the cookie banner), like the referral job pages.
 */
export function TechApplyButton({ href, cvHref, week, copy, sticky = false }: { href: string; cvHref: string; week: string; copy: Copy; sticky?: boolean }) {
  const [invite, setInvite] = useState(false);
  const onClick = () => {
    try {
      if (localStorage.getItem("soji_tech_invite") !== week) { localStorage.setItem("soji_tech_invite", week); setInvite(true); }
    } catch { setInvite(true); }
  };
  const card = invite && (
    <div role="status" className={`${sticky ? "mb-2.5" : "mt-4"} rounded-2xl border border-accent/40 bg-accent-soft p-4`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-text">{copy.firstInviteTitle}</p>
        <button type="button" onClick={() => setInvite(false)} aria-label={copy.close} className="-m-1 rounded-full p-1 text-text-muted hover:text-text">✕</button>
      </div>
      <p className="mt-1 text-sm text-text-muted">{copy.firstInviteBody}</p>
      <a href={cvHref} className="mt-3 inline-flex rounded-full border border-line px-4 py-2 text-sm font-semibold text-text hover:border-accent/50">{copy.firstInviteCta}</a>
    </div>
  );
  const button = (
    <a href={href} target="_blank" rel="noopener" onClick={onClick}
      className={`block w-full rounded-full bg-accent-button px-5 ${sticky ? "py-3" : "py-3.5"} text-center text-sm font-semibold text-white transition-colors hover:opacity-90`}>
      {copy.apply} ↗
    </a>
  );
  if (sticky) {
    return (
      <div className="fixed inset-x-0 z-40 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur-md lg:hidden" style={{ bottom: "var(--cookie-banner-h, 0px)" }}>
        {card}
        {button}
      </div>
    );
  }
  return (
    <div>
      {button}
      <p className="mt-2 text-center text-xs text-text-muted">{copy.applyNote}</p>
      {card}
    </div>
  );
}
