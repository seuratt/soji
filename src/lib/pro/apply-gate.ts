import { proCopy } from "@/lib/pro/copy";
import { waitlistState } from "@/lib/pro/waitlist";
import type { ProApplyGate } from "@/components/pro/pro-apply-gate";
import { getAppSettings, publicLaunchLive } from "@/lib/app/settings";
import { PRO_NORMAL } from "@/lib/pro/waves";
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
      // Switch job_match_card (off by default): the popup's "your match with this job" line.
      match: matchPopupProps(matchOn, locale),
    };
  } catch {
    return null;
  }
}
