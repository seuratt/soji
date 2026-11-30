import { proCopy } from "@/lib/pro/copy";
import { waitlistState } from "@/lib/pro/waitlist";
import type { ProApplyGate } from "@/components/pro/pro-apply-gate";
import { getAppSettings } from "@/lib/app/settings";
import { applyGateMode } from "@/lib/pro/gate-storage";

/**
 * Props for the SOJI Pro popup on "Apply" (spec POPUP_PRO_CANDIDATAR_2026-11-26): only the copy it shows and the price on offer now
 * (the open founder group, or the normal price once they are full), and whether it offers a founder seat or the free week
 * (switches by itself when the App, billing and sign-ups are on). Null when the price cannot be read: no popup then.
 */
export async function proApplyGate(locale: string): Promise<ProApplyGate | null> {
  try {
    const c = proCopy(locale);
    const [open, settings] = await Promise.all([waitlistState(), getAppSettings()]);
    return {
      copy: { popup: c.applyPopup, waitlist: { hero: { placeholder: c.hero.placeholder, cta: c.hero.cta, consent: c.hero.consent, privacy: c.hero.privacy }, form: c.form } },
      locale,
      mode: applyGateMode(settings),
      monthCents: open.price.month,
    };
  } catch {
    return null;
  }
}
