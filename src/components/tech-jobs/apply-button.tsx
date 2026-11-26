"use client";

import { useProApplyGate, type ApplyJob, type ProApplyGate } from "@/components/pro/pro-apply-gate";

type Copy = { apply: string; applyNote: string };

/**
 * Opens the employer's posting in a new tab through /go/tech/[id] (which counts the click). Before that, the SOJI Pro popup
 * (spec POPUP_PRO_CANDIDATAR_2026-11-26) — it replaced the weekly "check your CV" card at this moment; continuing opens the posting.
 * `sticky`: the mobile bar fixed at the bottom (above the cookie banner), like the referral job pages.
 */
export function TechApplyButton({ href, copy, gate, job, sticky = false }: { href: string; copy: Copy; gate: ProApplyGate | null; job: ApplyJob; sticky?: boolean }) {
  const { intercept, dialog } = useProApplyGate(gate);
  const button = (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      onClick={(e) => intercept(e, job, () => window.open(href, "_blank", "noopener"))}
      className={`block w-full rounded-full bg-accent-button px-5 ${sticky ? "py-3" : "py-3.5"} text-center text-sm font-semibold text-white transition-colors hover:opacity-90`}
    >
      {copy.apply} ↗
    </a>
  );
  if (sticky) {
    return (
      <div className="fixed inset-x-0 z-40 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur-md lg:hidden" style={{ bottom: "var(--cookie-banner-h, 0px)" }}>
        {button}
        {dialog}
      </div>
    );
  }
  return (
    <div>
      {button}
      <p className="mt-2 text-center text-xs text-text-muted">{copy.applyNote}</p>
      {dialog}
    </div>
  );
}
