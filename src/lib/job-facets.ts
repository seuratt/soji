import { describeLocation } from "./location";

/* ------------------------- languages (detected from the English title) ------------------------- */

export type LanguageFacet = { slug: string; code: string; re: RegExp };

// Order matters: specific names first (e.g. "Swiss German" must not also count as "German").
export const LANGUAGE_FACETS: LanguageFacet[] = [
  { slug: "swiss-german", code: "gsw", re: /\bSwiss German\b/i },
  { slug: "german", code: "de", re: /(?<!Swiss )\bGerman\b/i },
  { slug: "cantonese", code: "yue", re: /\bCantonese\b/i },
  { slug: "mandarin", code: "zh", re: /\b(Mandarin|Chinese)\b/i },
  { slug: "english", code: "en", re: /\bEnglish\b/i },
  { slug: "spanish", code: "es", re: /\bSpanish\b/i },
  { slug: "portuguese", code: "pt", re: /\bPortuguese\b/i },
  { slug: "french", code: "fr", re: /\bFrench\b/i },
  { slug: "italian", code: "it", re: /\bItalian\b/i },
  { slug: "japanese", code: "ja", re: /\bJapanese\b/i },
  { slug: "korean", code: "ko", re: /\bKorean\b/i },
  { slug: "arabic", code: "ar", re: /\bArabic\b/i },
  { slug: "hindi", code: "hi", re: /\bHindi\b/i },
  { slug: "bengali", code: "bn", re: /\bBengali\b/i },
  { slug: "tamil", code: "ta", re: /\bTamil\b/i },
  { slug: "telugu", code: "te", re: /\bTelugu\b/i },
  { slug: "marathi", code: "mr", re: /\bMarathi\b/i },
  { slug: "gujarati", code: "gu", re: /\bGujarati\b/i },
  { slug: "punjabi", code: "pa", re: /\bPunjabi\b/i },
  { slug: "urdu", code: "ur", re: /\bUrdu\b/i },
  { slug: "russian", code: "ru", re: /\bRussian\b/i },
  { slug: "polish", code: "pl", re: /\bPolish\b/i },
  { slug: "dutch", code: "nl", re: /\bDutch\b/i },
  { slug: "danish", code: "da", re: /\bDanish\b/i },
  { slug: "finnish", code: "fi", re: /\bFinnish\b/i },
  { slug: "norwegian", code: "no", re: /\bNorwegian\b/i },
  { slug: "swedish", code: "sv", re: /\bSwedish\b/i },
  { slug: "turkish", code: "tr", re: /\bTurkish\b/i },
  { slug: "vietnamese", code: "vi", re: /\bVietnamese\b/i },
  { slug: "indonesian", code: "id", re: /\bIndonesian\b/i },
  { slug: "malay", code: "ms", re: /\bMalay\b/i },
  { slug: "tagalog", code: "fil", re: /\bTagalog\b/i },
  { slug: "thai", code: "th", re: /\bThai\b/i },
  { slug: "hebrew", code: "he", re: /\bHebrew\b/i },
  { slug: "georgian", code: "ka", re: /\bGeorgian\b/i },
  { slug: "lithuanian", code: "lt", re: /\bLithuanian\b/i },
];

export function detectLanguages(enTitle: string): string[] {
  return LANGUAGE_FACETS.filter((l) => l.re.test(enTitle)).map((l) => l.slug);
}

export function getLanguageFacet(slug: string) {
  return LANGUAGE_FACETS.find((l) => l.slug === slug);
}

/** Localized language name ("italien", "Italienisch", …), capitalised. */
export function languageName(code: string, locale: string) {
  let name = code;
  try {
    name = new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    /* unknown code */
  }
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

/* ------------------------------------ pay bands ------------------------------------ */

export const PAY_BANDS = [25, 50, 75, 100, 150] as const;

export function getPayBand(slug: string): number | undefined {
  const n = Number(slug);
  return (PAY_BANDS as readonly number[]).includes(n) ? n : undefined;
}

/* ------------------------------------- countries ------------------------------------- */

export type CountryFacet = { slug: string; iso: string; name: string; languages: string[] };

// Curated markets (name = English name used in Job.location). `languages` = local-language roles that
// make the page genuinely specific to that market.
export const COUNTRY_FACETS: CountryFacet[] = [
  { slug: "united-states", iso: "US", name: "United States", languages: [] },
  { slug: "united-kingdom", iso: "GB", name: "United Kingdom", languages: [] },
  { slug: "canada", iso: "CA", name: "Canada", languages: [] },
  { slug: "australia", iso: "AU", name: "Australia", languages: [] },
  { slug: "portugal", iso: "PT", name: "Portugal", languages: ["portuguese"] },
  { slug: "brazil", iso: "BR", name: "Brazil", languages: ["portuguese"] },
  { slug: "spain", iso: "ES", name: "Spain", languages: ["spanish"] },
  { slug: "mexico", iso: "MX", name: "Mexico", languages: ["spanish"] },
  { slug: "germany", iso: "DE", name: "Germany", languages: ["german"] },
  { slug: "france", iso: "FR", name: "France", languages: ["french"] },
  { slug: "italy", iso: "IT", name: "Italy", languages: ["italian"] },
  { slug: "india", iso: "IN", name: "India", languages: ["hindi", "bengali", "tamil", "telugu", "marathi", "gujarati", "punjabi", "urdu"] },
  { slug: "pakistan", iso: "PK", name: "Pakistan", languages: ["urdu", "punjabi"] },
  { slug: "bangladesh", iso: "BD", name: "Bangladesh", languages: ["bengali"] },
  { slug: "philippines", iso: "PH", name: "Philippines", languages: ["tagalog"] },
  { slug: "indonesia", iso: "ID", name: "Indonesia", languages: ["indonesian"] },
  { slug: "vietnam", iso: "VN", name: "Vietnam", languages: ["vietnamese"] },
  { slug: "egypt", iso: "EG", name: "Egypt", languages: ["arabic"] },
  { slug: "nigeria", iso: "NG", name: "Nigeria", languages: [] },
  { slug: "kenya", iso: "KE", name: "Kenya", languages: [] },
  { slug: "south-africa", iso: "ZA", name: "South Africa", languages: [] },
];

export function getCountryFacet(slug: string) {
  return COUNTRY_FACETS.find((c) => c.slug === slug);
}

export function countryName(iso: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(iso) ?? iso;
  } catch {
    return iso;
  }
}

type EligibilityJob = { location: string; remote: boolean };

/** English-name eligibility of a job: worldwide, or an explicit list of countries (regions expanded). */
export function eligibility(job: EligibilityJob) {
  const info = describeLocation(job.location, job.remote, "en");
  return {
    worldwide: job.remote && info.worldwide,
    countries: info.countries,
    explicit: info.explicitCountries,
    onsite: !job.remote,
  };
}
