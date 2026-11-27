"use client";

import * as React from "react";
import { cutTitle } from "./cut-title";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Row (§4.2, §4.5, APP-505): the whole row is the target. Hover surface-2 with the chevron moving 3 px, pressed
 * surface-3, inner focus ring. Secondary actions (`hoverActions`) show on hover/focus with a mouse and are always
 * visible on touch screens.
 *
 * One pattern for every clickable row (decided 2026-11-26 after axe `label-content-name-mismatch`, WCAG 2.5.3):
 * - `onClick` or `href` → a plain `<div>` whose title is the real `<button>`/Next `<Link>`, stretched over the row
 *   with `::after`, so a click anywhere on the row triggers it and Cmd+click opens links in a new tab. Meta, trailing
 *   and actions stay outside the control: its name is exactly its visible text (the title) and the meta and the
 *   trailing status are its description (`aria-describedby`). Controls (`hoverActions`, a checkbox or state button in
 *   `leading`/`trailing`) sit above the stretched target (z-index), so they never trigger the row and there is no
 *   button inside a button (axe `nested-interactive`). Keyboard: Tab reaches the title (Enter/Space are native),
 *   then each control. Hover, pressed and focus are drawn on the row.
 * - neither → a static `<div>` (no hover, no cursor).
 * Wrap a custom control that is not a button/link/input in `<RowControl>` so it sits above the stretched target.
 */
export type RowForce = "hover" | "press" | "focus";

type RowProps = {
  href?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  leading?: React.ReactNode;
  title: React.ReactNode;
  /** Plain text of the title for the native tooltip when the title is not a string. */
  titleText?: string;
  /** Items are joined with "·". A single node is rendered as is. */
  meta?: React.ReactNode | React.ReactNode[];
  trailing?: React.ReactNode;
  /** Text action beside the chevron ("Escrever", "Registar"); hidden below 560 px of App width. */
  actionLabel?: React.ReactNode;
  hoverActions?: React.ReactNode;
  chevron?: boolean;
  /** Kept for compatibility: every clickable row now uses the stretched title, with or without inner controls. */
  hasControls?: boolean;
  /** Kit and screenshot bank only. */
  force?: RowForce;
  className?: string;
  /** Accessible name of the row target when the title alone is not enough. */
  "aria-label"?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, "title" | "onClick" | "aria-label">;

/** Lifts a custom control above the stretched row target so it gets its own clicks. */
export function RowControl({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span data-row-control="" className={className}>
      {children}
    </span>
  );
}

export function Row({ href, onClick, leading, title, titleText, meta, trailing, actionLabel, hoverActions, chevron, hasControls: _hasControls, force, className, "aria-label": ariaLabel, ...rest }: RowProps) {
  const baseId = React.useId();
  const titleId = `${baseId}t`;
  const metaId = `${baseId}m`;
  const trailingId = `${baseId}r`;
  void _hasControls;
  const actionable = Boolean(onClick || href);
  // Every clickable row uses the stretched title (no "whole row is a button/link" variant any more).
  const stretched = actionable;
  const nativeTitle = titleText ?? (typeof title === "string" ? title : undefined);

  // One item: plain text that wraps normally (no shifted box, no clip).
  // Two or more: items stay whole and wrap between them; each carries its "·" in the gap to its left and the shifted,
  // clipping box hides the separator of an item that starts a line. An item longer than the line ends in an ellipsis
  // (full text in title= when it is a string), never a hard cut.
  const metaItems = (Array.isArray(meta) ? meta : [meta]).filter((m) => m !== null && m !== undefined && m !== false && m !== "");
  const single = metaItems.length === 1;
  const metaNode = single
    ? metaItems[0]
    : metaItems.map((m, i) => (
        <span key={i} className="v2-row-mi">
          <span className="v2-row-dot" aria-hidden>
            ·
          </span>
          <span className="v2-row-mi-text" {...cutTitle(typeof m === "string" ? m : undefined)}>
            {m}
          </span>
        </span>
      ));
  const hasMeta = metaItems.length > 0;

  const hasTrailing = trailing != null || actionLabel != null;
  // Accessible name = the title; meta and the trailing status (eligibility, action label) are the description.
  const a11y = {
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabel ? undefined : titleId,
    "aria-describedby": [hasMeta ? metaId : null, hasTrailing ? trailingId : null].filter(Boolean).join(" ") || undefined,
  };
  const titleEl = (
    <span className="v2-row-title" id={titleId} {...cutTitle(nativeTitle)}>
      {title}
    </span>
  );
  // Stretched target: the title is the real control; its ::after covers the row.
  const hit = !stretched ? (
    titleEl
  ) : href ? (
    <Link href={href} className="v2-row-hit" {...a11y} onClick={onClick as React.MouseEventHandler<HTMLAnchorElement> | undefined}>
      {titleEl}
    </Link>
  ) : (
    <button type="button" className="v2-row-hit" {...a11y} onClick={onClick as React.MouseEventHandler<HTMLButtonElement> | undefined}>
      {titleEl}
    </button>
  );

  const body = (
    <>
      {leading != null && <span className="v2-row-leading">{leading}</span>}
      <span className="v2-row-main">
        {hit}
        {hasMeta && (
          <span className={cn("v2-row-meta", single && "v2-row-meta--single")} id={metaId}>
            {single ? metaNode : <span className="v2-row-meta-in">{metaNode}</span>}
          </span>
        )}
      </span>
      {(trailing != null || actionLabel != null || hoverActions != null || chevron) && (
        <span className="v2-row-end">
          {(trailing != null || actionLabel != null) && (
            <span className="v2-row-trailing" id={trailingId}>
              {trailing}
              {actionLabel != null && <span className="v2-row-action v2-hide-narrow">{actionLabel}</span>}
            </span>
          )}
          {hoverActions != null && <span className="v2-row-hover">{hoverActions}</span>}
          {chevron && <ChevronRight className="v2-row-chevron" aria-hidden />}
        </span>
      )}
    </>
  );

  const common = {
    ...rest,
    className: cn("v2-row", className),
    "data-slot": "v2-row",
    "data-interactive": actionable ? "" : undefined,
    "data-stretched": stretched ? "" : undefined,
    "data-force": force,
  };

  return <div {...(common as object)}>{body}</div>;
}

/** 36 px tile with an icon beside a row's text. */
export function RowIcon({ icon, tone = "neutral", className }: { icon: React.ReactNode; tone?: "neutral" | "brand" | "warn" | "ok"; className?: string }) {
  return (
    <span className={cn("v2-row-icon", tone !== "neutral" && `v2-row-icon--${tone}`, className)} aria-hidden data-slot="v2-row-icon">
      {icon}
    </span>
  );
}
