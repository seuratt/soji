"use client";

/**
 * App v3 · AI credits in the shell (Pedro, 2026-12-13): a ✦ counter in the rail and a "Os teus créditos ✦ N" block at the
 * top of the account menu with "Comprar créditos · Obter" (the billing page, where the packs are sold). One read per
 * shell, refreshed when the activity poll changes (work started or finished spends credits) and on window focus.
 */
import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getAiCredits } from "@/app/actions/app-credits";
import { SHELL_V3_COPY } from "@/lib/app/copy-shell-v3";
import { appLocale } from "@/lib/app/copy";
import { MenuItem, MenuSeparator } from "../ui/menu";
import { useShellActivity } from "./shell-v3-extras";

export type AiCredits = Awaited<ReturnType<typeof getAiCredits>>;

const CreditsCtx = React.createContext<AiCredits>(null);
export const useAiCredits = () => React.useContext(CreditsCtx);

export function CreditsProvider({ on, children }: { on: boolean; children: React.ReactNode }) {
  const [credits, setCredits] = React.useState<AiCredits>(null);
  const activity = useShellActivity();
  const load = React.useCallback(() => {
    getAiCredits()
      .then((v) => setCredits(v ?? null))
      .catch(() => {});
  }, []);
  // First load and every activity change (a new poll result is a new object).
  React.useEffect(() => {
    if (on) load();
  }, [on, load, activity]);
  React.useEffect(() => {
    if (!on) return;
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [on, load]);
  return <CreditsCtx.Provider value={on ? credits : null}>{children}</CreditsCtx.Provider>;
}

const fmt = (locale: string, n: number) => new Intl.NumberFormat(locale).format(Math.max(0, n));

/** Rail counter: ✦ + number, links to the billing page. Hidden until the first read (no 0 flash). */
export function CreditsCounter({ locale, base }: { locale: string; base: string }) {
  const credits = useAiCredits();
  const c = SHELL_V3_COPY[appLocale(locale)].credits;
  if (!credits) return null;
  const label = c.count.replace("{n}", fmt(locale, credits.left));
  return (
    <Link href={`${base}/billing`} className="v3-credits" aria-label={label} title={label} data-empty={credits.left <= 0 ? "" : undefined}>
      <Sparkles aria-hidden="true" />
      <span className="num" aria-hidden="true">{credits.left > 999 ? "999+" : fmt(locale, credits.left)}</span>
    </Link>
  );
}

/** Top of the account menu: balance line + "Comprar créditos" row with an "Obter" pill. */
export function CreditsMenuBlock({ locale, onBuy }: { locale: string; onBuy: () => void }) {
  const credits = useAiCredits();
  const c = SHELL_V3_COPY[appLocale(locale)].credits;
  if (!credits) return null;
  return (
    <>
      <div className="v3-credits-head" role="presentation">
        <span>{c.label}</span>
        <span className="v3-credits-n num">
          <Sparkles aria-hidden="true" />
          {fmt(locale, credits.left)}
        </span>
      </div>
      <MenuItem className="v3-credits-buy" onSelect={onBuy}>
        <span className="v3-credits-buy-text">{c.buy}</span>
        <span className="v3-credits-get" aria-hidden="true">{c.get}</span>
      </MenuItem>
      <MenuSeparator />
    </>
  );
}
