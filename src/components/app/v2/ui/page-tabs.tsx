"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useSlidingIndicator } from "./sliding-indicator";

/**
 * PageTabs v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506): the sections of a page (Dinheiro: Resumo · Movimentos · Plataformas),
 * always **below** the page title. Each tab is a link to a URL (`?tab=`), so they are navigation: a `<nav>` of links with
 * `aria-current="page"` on the current one (tab semantics would promise panels and arrow-key behaviour that links do not have).
 *
 * The 2 px underline is one element that slides with `transform` only (translateX + scaleX of a 1 px line) in
 * `--v2-dur-base`; no transition on the first paint. Overflows horizontally inside itself on narrow screens.
 */
export type PageTab<T extends string = string> = { value: T; label: React.ReactNode; icon?: React.ReactNode };

export type PageTabsProps<T extends string = string> = {
  tabs: PageTab<T>[];
  value: T;
  hrefFor: (value: T) => string;
  ariaLabel: string;
  /** Extra content at the end of the bar (e.g. "Ferramentas" on mobile). */
  end?: React.ReactNode;
  className?: string;
};

export function PageTabs<T extends string = string>({ tabs, value, hrefFor, ariaLabel, end, className }: PageTabsProps<T>) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const { ready, style, fade } = useSlidingIndicator(rootRef, value, '[aria-current="page"]');

  return (
    <nav aria-label={ariaLabel} className={cn("v2-ptabs", className)} data-slot="v2-page-tabs">
      <div ref={rootRef} className="v2-ptabs-list" data-ready={ready ? "" : undefined} data-fade={fade}>
        <span className="v2-ptabs-ind" aria-hidden="true" style={style} />
        {tabs.map((t) => (
          <Link
            key={t.value}
            href={hrefFor(t.value)}
            scroll={false}
            className="v2-ptab"
            aria-current={t.value === value ? "page" : undefined}
            data-slot="v2-page-tab"
          >
            {t.icon}
            <span>{t.label}</span>
          </Link>
        ))}
      </div>
      {end ? <div className="v2-ptabs-end">{end}</div> : null}
    </nav>
  );
}
