"use client";

import * as React from "react";
import { claimCelebration } from "@/app/actions/app-celebrations";
import { CELEBRATION_STYLE, celebrationMessage, type CelebrationKind } from "@/lib/app/celebrations";
import { appLocale } from "@/lib/app/copy";
import { APPLICATION_OFFER_EVENT, type ApplicationOfferDetail } from "@/lib/app/applications-view";
import { CelebrationLayer, playCelebration } from "@/components/app/v2/ui/celebrate";
import { CAPTURE_SAVED_EVENT } from "@/components/app/v2/capture/capture-dialog";

/**
 * APP-535 · app-level celebrations. Screens never decide on their own: they fire their usual event (or call
 * `celebrate()`), the server checks the moment and whether it was already celebrated (`claimCelebration`), and only
 * then the confetti + toast play. Triggers:
 * - an application reaches Oferta (APPLICATION_OFFER_EVENT from Candidaturas: list, board, panel);
 * - an earning saved (Registar ganho, Movimentos add / edit / mark as paid) → the account's first paid earning
 *   (motion M15, confetti); otherwise the month's goal, if reached (a goal held back now plays on the next save);
 * - an application created (Registar candidatura, Guardar in the job panel) → the account's first one.
 */
export const MONEY_SAVED_EVENT = "money:saved";

/** Keys already asked in this page session: avoids repeated server calls (the server still dedupes for real). */
const asked = new Set<string>();

/** Claims and plays one celebration; true when it played. */
export async function celebrate(kind: CelebrationKind, ref: string | null, locale: string): Promise<boolean> {
  const memo = `${kind}:${ref ?? ""}`;
  // "goal" / "week-goal" may become true later in the same session, so only remember them once celebrated.
  const later = kind === "goal" || kind === "week-goal";
  if (!later && asked.has(memo)) return false;
  if (!later) asked.add(memo);
  try {
    const r = await claimCelebration(kind, ref);
    if (r.ok && r.celebrate) {
      if (later) asked.add(memo);
      playCelebration(celebrationMessage(r.facts, appLocale(locale)), CELEBRATION_STYLE[kind]);
      return true;
    }
  } catch {
    /* a celebration is never worth an error message */
  }
  return false;
}

/** A paid earning was saved: the first payment ever wins; otherwise the month's goal (never two bursts at once). */
async function celebratePayment(locale: string) {
  if (!(await celebrate("first-payment", null, locale))) await celebrate("goal", null, locale);
}

/** Fires the money trigger (Movimentos and the entry dialog call this after a successful save of an earning). */
export function notifyMoneySaved() {
  window.dispatchEvent(new CustomEvent(MONEY_SAVED_EVENT));
}

/** Mounted once by the v2 shell: listens to the triggers and renders the confetti layer. */
export function CelebrationHost({ locale }: { locale: string }) {
  React.useEffect(() => {
    const onOffer = (e: Event) => {
      const d = (e as CustomEvent<ApplicationOfferDetail>).detail;
      if (d?.id) void celebrate("offer", d.id, locale);
    };
    const onCapture = (e: Event) => {
      const t = (e as CustomEvent<{ type?: string }>).detail?.type;
      if (t === "ganho") void celebratePayment(locale);
      else if (t === "candidatura") void celebrate("first-application", null, locale);
    };
    const onMoney = () => void celebratePayment(locale);
    window.addEventListener(APPLICATION_OFFER_EVENT, onOffer);
    window.addEventListener(CAPTURE_SAVED_EVENT, onCapture);
    window.addEventListener(MONEY_SAVED_EVENT, onMoney);
    return () => {
      window.removeEventListener(APPLICATION_OFFER_EVENT, onOffer);
      window.removeEventListener(CAPTURE_SAVED_EVENT, onCapture);
      window.removeEventListener(MONEY_SAVED_EVENT, onMoney);
    };
  }, [locale]);
  return <CelebrationLayer />;
}
