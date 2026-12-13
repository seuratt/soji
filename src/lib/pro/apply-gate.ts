import { proCopy } from "@/lib/pro/copy";
import { waitlistState } from "@/lib/pro/waitlist";
import type { ProApplyGate } from "@/components/pro/pro-apply-gate";
import { getAppSettings, publicLaunchLive } from "@/lib/app/settings";
import { PRO_NORMAL } from "@/lib/pro/waves";
import { ONDA_B_PRICE, eur, intlOf, ondaBSiteOn, wasPrice } from "@/lib/pro/onda-b";
import { fillB, ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";
import { applyGateMode } from "@/lib/pro/gate-storage";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { matchPopupProps } from "@/lib/job-match/props";

/**
 * Props for the SOJI Pro popup on "Apply" (spec POPUP_PRO_CANDIDATAR_2026-11-26): only the copy it shows and the price on offer now
 * (the open founder group, or the normal price once they are full), and whether it offers a founder seat or the free week
 * (switches by itself when the App, billing and sign-ups are on). Null when the price cannot be read: no popup then.
 * Public launch (app_public_launch effective, Pedro 2026-12-07): the popup invites to create an App account ("open") at the normal
 * price new accounts pay, never a founder seat. With the launch off it is exactly as before.
 */
function popupOndaB(locale: string, anchor: boolean): NonNullable<ProApplyGate["ondaB"]> {
  const b = ondaBSiteCopy(locale);
  const intl = intlOf(locale);
  const was = wasPrice("month", anchor);
  return {
    price: eur(ONDA_B_PRICE.month, intl),
    unit: b.plans.month.unit,
    was: was ? eur(was, intl) : null,
    wasLabel: was ? fillB(b.was, { was: eur(was, intl) }) : null,
    terms: withPrices(b.popupTerms, locale, anchor),
    matchCta: b.entry.matchCta,
    matchNote: withPrices(b.entry.matchNote, locale, anchor),
  };
}

export async function proApplyGate(locale: string): Promise<ProApplyGate | null> {
  try {
    const c = proCopy(locale);
    const [open, settings, matchOn] = await Promise.all([waitlistState(), getAppSettings(), jobMatchEnabled()]);
    const launched = publicLaunchLive(settings);
    return {
      copy: { popup: c.applyPopup, waitlist: { hero: { placeholder: c.hero.placeholder, cta: c.hero.cta, consent: c.hero.consent, privacy: c.hero.privacy }, form: c.form } },
      locale,
      mode: launched ? "open" : applyGateMode(settings),
      monthCents: launched ? PRO_NORMAL.month : open.price.month,
      // Onda B (2026-12-13): the monthly price with the old one struck through, "Pro from 6,90 €", the 14-day refund.
      ondaB: launched && ondaBSiteOn(settings) ? popupOndaB(locale, settings.ondaBAnchor) : null,
      // Switch job_match_card (off by default): the popup's "your match with this job" line.
      match: matchPopupProps(matchOn, locale),
    };
  } catch {
    return null;
  }
}
