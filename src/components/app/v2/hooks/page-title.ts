"use client";

import * as React from "react";

/**
 * Page title for the shell's phone top bar (APP-532 A Lead review): the shell names the five destinations itself, but a
 * secondary page (Agenda under Candidaturas, Definições, Ajuda, Dinheiro's tools) shows its own name. `PageHeader`
 * reports its text title here; the shell decides which one to show (`shellTitle`).
 */
type Ctx = { set: (title: string | null) => void };
const PageTitleContext = React.createContext<Ctx | null>(null);
export const PageTitleProvider = PageTitleContext.Provider;

/** True inside the v2 App shell (the provider is only mounted there). Used by pages shared with v1 (e.g. not-found). */
export function useInV2Shell(): boolean {
  return React.useContext(PageTitleContext) !== null;
}

/** Called by PageHeader with its title when it is plain text; cleared on unmount. Outside the shell it does nothing. */
export function useReportPageTitle(title: React.ReactNode) {
  const ctx = React.useContext(PageTitleContext);
  const text = typeof title === "string" ? title : null;
  React.useEffect(() => {
    if (!ctx) return;
    ctx.set(text);
    return () => ctx.set(null);
  }, [ctx, text]);
}

/**
 * Pure: what the top bar shows. On a destination's own page, the destination's name (the Hoje greeting never becomes the
 * bar title); anywhere else (a sub-page of a destination, or an account page), the page's title, falling back to the
 * destination's name until the page has reported one.
 */
export function shellTitle(o: { destinationLabel: string | null; atDestinationRoot: boolean; pageTitle: string | null }): string {
  if (o.destinationLabel && o.atDestinationRoot) return o.destinationLabel;
  return o.pageTitle ?? o.destinationLabel ?? "";
}
