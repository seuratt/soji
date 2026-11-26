import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Empty-state illustrations (PLANO_REDESIGN_UX_UI.md §4.9, APP-509).
 *
 * Provisional set: minimal line drawings, 2 px rounded strokes in `--v2-fg-3` (changes with the theme) and one element in
 * `--v2-brand`, no text, 148×112. Pedro generates the final ones from the prompts in AUDITORIA_UX_UI_2026-11-26.md §7.
 *
 * To switch one name to the final art, change its entry in `ILLUSTRATIONS` to
 * `{ kind: "asset", light: "/app/ill/<name>-light.svg", dark: "/app/ill/<name>-dark.svg" }` and drop the files in
 * `public/app/ill/`. The component renders both images (lazy, so neither is preloaded) and CSS shows the one for the current theme. No screen changes.
 */
export type IllustrationName = "jobs-saved" | "applications" | "money" | "hours" | "prep" | "notifications" | "offline";

type Entry = { kind: "inline"; draw: () => React.ReactNode } | { kind: "asset"; light: string; dark: string };

const S = { stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const BRAND = "var(--v2-brand)";
const SOFT = "var(--v2-brand-soft)";

export const ILLUSTRATIONS: Record<IllustrationName, Entry> = {
  "jobs-saved": {
    kind: "inline",
    draw: () => (
      <>
        <rect x="22" y="32" width="104" height="64" rx="12" {...S} />
        <path d="M58 32v-8a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v8" {...S} />
        <path d="M22 56h104" {...S} />
        <path d="M66 50h16v20l-8-5-8 5z" fill={BRAND} />
        <circle cx="114" cy="24" r="11" fill={SOFT} />
        <path d="M114 18v12M108 24h12" stroke={BRAND} strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  },
  applications: {
    kind: "inline",
    draw: () => (
      <>
        <rect x="38" y="20" width="72" height="20" rx="6" {...S} />
        <rect x="32" y="44" width="84" height="22" rx="7" {...S} />
        <rect x="26" y="70" width="96" height="26" rx="8" {...S} />
        <path d="M40 83h40" {...S} />
        <circle cx="104" cy="83" r="8" fill={BRAND} />
        <path d="M100.5 83l2.5 2.5 4.5-5" stroke="var(--v2-surface)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  money: {
    kind: "inline",
    draw: () => (
      <>
        <rect x="26" y="40" width="96" height="56" rx="12" {...S} />
        <path d="M26 56h96" {...S} />
        <path d="M100 68h22v16h-22a8 8 0 0 1 0-16z" {...S} />
        <circle cx="104" cy="76" r="2.5" fill="currentColor" />
        <circle cx="66" cy="24" r="10" fill={BRAND} />
        <path d="M66 38v6" stroke={BRAND} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="2 4" />
      </>
    ),
  },
  hours: {
    kind: "inline",
    draw: () => (
      <>
        <circle cx="70" cy="60" r="34" {...S} />
        <path d="M70 40v20l13 9" {...S} />
        <path d="M70 28v-4M70 96v-4M38 60h-4M106 60h-4" {...S} />
        <circle cx="106" cy="30" r="12" fill={SOFT} />
        <path d="M106 24v12M100 30h12" stroke={BRAND} strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  },
  prep: {
    kind: "inline",
    draw: () => (
      <>
        <path d="M44 16h40l20 20v60a6 6 0 0 1-6 6H44a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z" {...S} />
        <path d="M84 16v20h20" {...S} />
        <path d="M50 54h30M50 66h22M50 78h14" {...S} />
        <path d="M96 62l14-14 6 6-14 14-8 2z" fill={BRAND} />
        <path d="M80 66h12" stroke={BRAND} strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  },
  notifications: {
    kind: "inline",
    draw: () => (
      <>
        <path d="M74 22a24 24 0 0 0-24 24v16l-8 14h64l-8-14V46a24 24 0 0 0-24-24z" {...S} />
        <path d="M66 84a8 8 0 0 0 16 0" {...S} />
        <path d="M74 22v-4" {...S} />
        <circle cx="102" cy="30" r="7" fill={BRAND} />
      </>
    ),
  },
  offline: {
    kind: "inline",
    draw: () => (
      <>
        <path d="M46 84h58a18 18 0 0 0 2-35.9A26 26 0 0 0 56 42a20 20 0 0 0-10 42z" {...S} />
        <path d="M68 60l-6 8h10l-6 8" {...S} />
        <path d="M30 98c20-12 68-12 88 0" stroke={BRAND} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="4 6" fill="none" />
      </>
    ),
  },
};

export function Illustration({ name, className }: { name: IllustrationName; className?: string }) {
  const entry = ILLUSTRATIONS[name];
  if (entry.kind === "asset") {
    return (
      <span className={cn("v2-ill", className)} aria-hidden data-slot="v2-illustration" data-name={name}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static decorative art, sized by CSS */}
        <img className="v2-ill-light" src={entry.light} alt="" width={148} height={112} loading="lazy" decoding="async" />
        {/* eslint-disable-next-line @next/next/no-img-element -- static decorative art, sized by CSS */}
        <img className="v2-ill-dark" src={entry.dark} alt="" width={148} height={112} loading="lazy" decoding="async" />
      </span>
    );
  }
  return (
    <svg className={cn("v2-ill", className)} viewBox="0 0 148 112" aria-hidden focusable="false" data-slot="v2-illustration" data-name={name}>
      {entry.draw()}
    </svg>
  );
}
