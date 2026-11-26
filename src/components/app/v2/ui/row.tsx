"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Row (§4.2, §4.5, APP-505): the whole row is the target. Hover surface-2 with the chevron moving 3 px, pressed
 * surface-3, inner focus ring. Secondary actions (`hoverActions`) show on hover/focus with a mouse and are always
 * visible on touch screens.
 *
 * Element chosen from the props:
 * - `onClick` or `href`, no inner controls → the whole row is a `<button>` or a Next `<Link>`;
 * - `onClick` or `href` with inner controls (`hoverActions`, or `hasControls` for a checkbox/state button in
 *   `leading`/`trailing`) → a plain `<div>` whose title is the real `<button>`/`<Link>`, stretched over the row with
 *   `::after`. Controls sit above it (z-index), so they never trigger the row and there is no button inside a button
 *   (axe `nested-interactive`). Keyboard: Tab reaches the title (Enter/Space are native), then each control.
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
  /** The row holds interactive controls in `leading`/`trailing` (checkbox, state button). */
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

export function Row({ href, onClick, leading, title, titleText, meta, trailing, actionLabel, hoverActions, chevron, hasControls, force, className, "aria-label": ariaLabel, ...rest }: RowProps) {
  const metaId = React.useId();
  const actionable = Boolean(onClick || href);
  const stretched = actionable && Boolean(hoverActions || hasControls);
  const nativeTitle = titleText ?? (typeof title === "string" ? title : undefined);

  const metaNode = Array.isArray(meta)
    ? meta
        .filter((m) => m !== null && m !== undefined && m !== false && m !== "")
        .map((m, i) => (
          <span key={i} className="v2-row-mi">
            {m}
          </span>
        ))
    : meta;
  const hasMeta = metaNode != null && (!Array.isArray(metaNode) || metaNode.length > 0);

  const titleEl = (
    <span className="v2-row-title" title={nativeTitle}>
      {title}
    </span>
  );
  // Stretched target: the title is the real control; its ::after covers the row.
  const hit = !stretched ? (
    titleEl
  ) : href ? (
    <Link href={href} className="v2-row-hit" aria-label={ariaLabel} aria-describedby={hasMeta ? metaId : undefined} onClick={onClick as React.MouseEventHandler<HTMLAnchorElement> | undefined}>
      {titleEl}
    </Link>
  ) : (
    <button type="button" className="v2-row-hit" aria-label={ariaLabel} aria-describedby={hasMeta ? metaId : undefined} onClick={onClick as React.MouseEventHandler<HTMLButtonElement> | undefined}>
      {titleEl}
    </button>
  );

  const body = (
    <>
      {leading != null && <span className="v2-row-leading">{leading}</span>}
      <span className="v2-row-main">
        {hit}
        {hasMeta && (
          <span className="v2-row-meta" id={metaId}>
            {metaNode}
          </span>
        )}
      </span>
      {(trailing != null || actionLabel != null || hoverActions != null || chevron) && (
        <span className="v2-row-end">
          {(trailing != null || actionLabel != null) && (
            <span className="v2-row-trailing">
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

  if (actionable && !stretched && href) {
    return (
      <Link href={href} {...(common as object)} aria-label={ariaLabel} onClick={onClick as React.MouseEventHandler<HTMLAnchorElement> | undefined}>
        {body}
      </Link>
    );
  }
  if (actionable && !stretched) {
    return (
      <button type="button" {...(common as object)} aria-label={ariaLabel} onClick={onClick as React.MouseEventHandler<HTMLButtonElement> | undefined}>
        {body}
      </button>
    );
  }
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
