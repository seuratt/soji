import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Empty-state illustrations (PLANO_REDESIGN_UX_UI.md §4.9, APP-509, APP-542).
 *
 * Final set: Pedro's 7 line drawings (26/11/2026), cropped to transparent PNG at 296×224 (2× of 148×112) on one shared scale,
 * in a light version (stroke #3f3f48, accent #2f5fe0) and a dark one (stroke #a0a0aa, accent #6b70f5). Files live in
 * `public/app/ill/<name>-{light,dark}.png`; the source sheet and crop script are in the planning folder (`ilustracoes-finais/`).
 *
 * Theme switch without a flash (APP-542, O3): both images are rendered and loaded eagerly (each ~4–5 KB), and CSS shows the
 * one for the current theme (`.dark` class set by next-themes, also when the theme follows the system). Because the other
 * image is already decoded, toggling the theme swaps instantly. `loading="lazy"` must not come back: a `display:none` lazy
 * image is never fetched, so the first toggle would show an empty box while it downloads.
 *
 * `kind: "inline"` stays available for a future drawing done in code (2 px `currentColor` strokes, exactly one `--v2-brand`
 * element, no text, 148×112); the test enforces those rules for inline entries.
 */
export type IllustrationName = "jobs-saved" | "applications" | "money" | "hours" | "prep" | "notifications" | "offline";

export type IllustrationEntry = { kind: "inline"; draw: () => React.ReactNode } | { kind: "asset"; light: string; dark: string };

const asset = (name: IllustrationName): IllustrationEntry => ({
  kind: "asset",
  light: `/app/ill/${name}-light.png`,
  dark: `/app/ill/${name}-dark.png`,
});

export const ILLUSTRATIONS: Record<IllustrationName, IllustrationEntry> = {
  "jobs-saved": asset("jobs-saved"), // bookmark + star both indigo, as drawn (DECISIONS 26/11)
  applications: asset("applications"),
  money: asset("money"),
  hours: asset("hours"),
  prep: asset("prep"),
  notifications: asset("notifications"),
  offline: asset("offline"),
};

export function Illustration({ name, className }: { name: IllustrationName; className?: string }) {
  const entry = ILLUSTRATIONS[name];
  if (entry.kind === "asset") {
    return (
      <span className={cn("v2-ill", className)} aria-hidden data-slot="v2-illustration" data-name={name}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static decorative art, sized by CSS */}
        <img className="v2-ill-light" src={entry.light} alt="" width={148} height={112} decoding="async" draggable={false} />
        {/* eslint-disable-next-line @next/next/no-img-element -- static decorative art, sized by CSS */}
        <img className="v2-ill-dark" src={entry.dark} alt="" width={148} height={112} decoding="async" draggable={false} />
      </span>
    );
  }
  return (
    <svg className={cn("v2-ill", className)} viewBox="0 0 148 112" aria-hidden focusable="false" data-slot="v2-illustration" data-name={name}>
      {entry.draw()}
    </svg>
  );
}
