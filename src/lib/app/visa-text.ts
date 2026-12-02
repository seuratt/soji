import { appLocale } from "./copy";
import { JOB_FILTERS_COPY } from "./copy-job-filters";
import { regionName } from "./job-row";
import type { VisaStatus } from "./visa-status";
import { countryPhrase } from "./country-grammar";

/** "GB" → "UK" on the short tag (the code people read); other countries keep their ISO code. */
const shortCode = (c: string) => (c === "GB" ? "UK" : c);

/**
 * APP-553 · The words of a row's visa tag, computed on the server (Node and browser ICU disagree on country names, so the
 * country is never named in the browser). Rows show only "patrocina" / "não patrocina" (L5). Round 2 R6: when a register of
 * ONE of the role's countries is the source, the country is part of the tag ("Patrocina · Reino Unido", short
 * "Patrocina · UK") and of the screen-reader name.
 */
export function visaRowText(visa: VisaStatus | null | undefined, locale: string): { text: string; short: string; label: string } | undefined {
  if (!visa || (visa.state !== "sponsors" && visa.state !== "no")) return undefined;
  const v = JOB_FILTERS_COPY[appLocale(locale)];
  if (visa.only) {
    const name = regionName(visa.only, locale) ?? visa.only;
    return {
      text: v.visaTagOnly.replace("{c}", name),
      short: `${v.visaTagShort.sponsors} · ${shortCode(visa.only)}`,
      label: v.visaTagLabel.replace("{s}", v.visaOnlyLabel.replace("{inC}", countryPhrase(visa.only, name, appLocale(locale)).in)),
    };
  }
  return { text: v.visaTag[visa.state], short: v.visaTagShort[visa.state], label: v.visaTagLabel.replace("{s}", v.visaStates[visa.state]) };
}
