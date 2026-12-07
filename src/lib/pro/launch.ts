/**
 * Public launch of SOJI Pro on the site (launch plan LANCAMENTO_SOJI_APP_2026-12-01 §5.7, Pedro 2026-12-07), behind the admin
 * switch `app_public_launch` and shown only while the App is reachable (`publicLaunchLive` in src/lib/app/settings.ts).
 * With the switch on, /pro has no founder waitlist (no e-mail form, seat counter, "Save my seat" or founder groups as capture)
 * and shows "Sign in" / "Create an account" in the App; the home band, header and announcement bar advertise the App.
 *
 * Founders who already saved a seat keep their group price when they subscribe within the window after the free trial: the App
 * matches a confirmed founder-list row to the account by e-mail at checkout (`founderRowFor` / `groupPriceFor` in waitlist.ts,
 * `keepsGroupPrice` in window.ts), so they sign up with the same e-mail.
 *
 * The launch texts live apart from the /pro copy (i18n/launch/<locale>.json) so that, with the switch off, nothing the /pro page
 * sends to the browser changes.
 */

import enJson from "./i18n/launch/en.json";
import pt from "./i18n/launch/pt.json";
import es from "./i18n/launch/es.json";
import fr from "./i18n/launch/fr.json";
import de from "./i18n/launch/de.json";
import it from "./i18n/launch/it.json";
import hi from "./i18n/launch/hi.json";
import { appLocale, appPath } from "@/lib/app/copy";
import { fill, type ProCopy } from "./copy";

export type LaunchCopy = typeof enJson;
export const LAUNCH_COPY: Record<string, LaunchCopy> = { en: enJson, pt, es, fr, de, it, hi };
export const launchCopy = (locale: string): LaunchCopy => LAUNCH_COPY[locale] ?? enJson;

/**
 * The /pro FAQ items about the founder offer, by position (the same in every language; launch.test.ts checks it; item 0 is
 * "What jobs are on SOJI?", added 2026-12-07):
 * "What does 'for life' mean?" (dropped at launch: the founder rule is in the "I saved a founder seat" answer),
 * "Do I pay anything to join the list?" and "What happens now that group 1 is closed?" (replaced).
 */
export const FAQ_FOR_LIFE = 3;
export const FAQ_JOIN_LIST = 4;
export const FAQ_GROUPS = 5;

/** App sign-up and sign-in links. The App speaks EN/PT/ES: other site languages go straight to the English App. */
export function appLinks(locale: string, src: string) {
  const l = appLocale(locale);
  return { signup: appPath(l, `/register?src=${src}`), login: appPath(l, "/login") };
}

/**
 * The /pro copy with the waitlist texts replaced: price section, FAQ (the "for life" question is dropped and the two list
 * questions become "create an account" and "I saved a founder seat") and the final call to action. `month` / `year` are the formatted normal prices.
 */
export function launchProCopy(c: ProCopy, l: LaunchCopy, prices: { month: string; year: string }): ProCopy {
  const items = c.faq.items
    .map((f, i) => (i === FAQ_JOIN_LIST ? l.faqSignup : i === FAQ_GROUPS ? l.faqFounders : f))
    .filter((_, i) => i !== FAQ_FOR_LIFE);
  return {
    ...c,
    pricing: { ...c.pricing, titleSerif: l.pricingTitleSerif, lead: fill(l.pricingLead, prices), freeCta: l.freeCta, proCta: l.proCta },
    faq: { ...c.faq, title: l.faqTitle, titleSerif: l.faqTitleSerif, items },
    final: { ...c.final, title: l.finalTitle, titleSerif: l.finalTitleSerif },
  };
}
