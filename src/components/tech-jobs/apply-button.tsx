"use client";

import { useState } from "react";

type Copy = { apply: string; applyNote: string; firstInviteTitle: string; firstInviteBody: string; firstInviteCta: string };

/**
 * Opens the employer's posting in a new tab through /go/tech/[id] (which counts the click). On the first click of the week in
 * this browser, the page shows one invitation: check the CV for free (spec §8, one invite per moment).
 */
export function TechApplyButton({ href, cvHref, week, copy }: { href: string; cvHref: string; week: string; copy: Copy }) {
  const [invite, setInvite] = useState(false);
  const onClick = () => {
    try {
      if (localStorage.getItem("soji_tech_invite") !== week) { localStorage.setItem("soji_tech_invite", week); setInvite(true); }
    } catch { setInvite(true); }
  };
  return (
    <div>
      <a href={href} target="_blank" rel="noopener" onClick={onClick}
        className="block w-full rounded-full bg-accent-button px-5 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:opacity-90">
        {copy.apply}
      </a>
      <p className="mt-2 text-center text-xs text-text-muted">{copy.applyNote}</p>
      {invite && (
        <div role="status" className="mt-4 rounded-2xl border border-accent/40 bg-accent-soft p-4">
          <p className="text-sm font-semibold text-text">{copy.firstInviteTitle}</p>
          <p className="mt-1 text-sm text-text-muted">{copy.firstInviteBody}</p>
          <a href={cvHref} className="mt-3 inline-flex rounded-full border border-line px-4 py-2 text-sm font-semibold text-text hover:border-accent/50">{copy.firstInviteCta}</a>
        </div>
      )}
    </div>
  );
}
