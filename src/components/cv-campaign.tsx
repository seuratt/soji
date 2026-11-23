"use client";

import { useState } from "react";
import { track } from "@/lib/track";

export type CampaignLabels = { badge: string; condition: string; copy: string; copied: string; withCode: string; priceWithout: string; priceWith: string };
/** What a surface needs to show the campaign next to a price: the base amount (struck), the amount with the code, and the texts. */
export type CampaignView = { base: string; promo: string; labels: CampaignLabels };

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

/** Struck base price, price with the code and the condition, always together; screen readers get the same words as sighted people. */
export function CampaignPrice({ view, size = "lg" }: { view: CampaignView; size?: "lg" | "md" | "sm" }) {
  const big = size === "lg" ? "font-display text-3xl font-semibold" : size === "md" ? "font-display text-lg font-semibold" : "font-semibold";
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`${big} text-text`}>
        <span className="sr-only">{view.labels.priceWith}: </span>
        {view.promo}
      </span>
      <del className="text-sm text-text-muted">
        <span className="sr-only">{view.labels.priceWithout}: </span>
        {view.base}
      </del>
      <span className="text-sm font-medium text-accent-strong">{fill(view.labels.withCode, { price: "" }).trim()}</span>
    </span>
  );
}

/** The badge, the condition and the code with a copy button. Copying only copies: it never applies the discount. */
export function CampaignNote({ labels, code = "SOJICV" }: { labels: CampaignLabels; code?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2 text-sm">
      <p className="inline-flex rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent-strong">{labels.badge}</p>
      <p className="mt-1 text-text-muted">{labels.condition}</p>
      <p className="mt-1 flex flex-wrap items-center gap-2">
        <code className="select-all rounded-lg bg-white/[0.06] px-2.5 py-1 font-mono text-sm font-semibold text-text">{code}</code>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              track("cv_campaign_copy");
            } catch {
              /* clipboard unavailable: the code stays selectable on screen */
            }
          }}
          className="min-h-11 rounded-full border border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-accent"
        >
          {copied ? labels.copied : labels.copy}
        </button>
        <span role="status" className="sr-only">{copied ? labels.copied : ""}</span>
      </p>
    </div>
  );
}
