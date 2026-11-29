/**
 * "In {country}" as each language says it (articles and contractions change per country: "in the Philippines", "nas Filipinas",
 * "au Royaume-Uni", "auf den Philippinen"). Used by the pay-by-country pages (SEO-26). Hindi adds the postposition में to the name.
 */
const WHERE: Record<string, Record<string, string>> = {
  en: { IN: "in India", PH: "in the Philippines", GB: "in the UK", US: "in the US", BR: "in Brazil", PT: "in Portugal", MX: "in Mexico", NG: "in Nigeria", KE: "in Kenya", EG: "in Egypt", ZA: "in South Africa", MY: "in Malaysia", CA: "in Canada" , DE: "in Germany", FR: "in France", SG: "in Singapore", ES: "in Spain", AU: "in Australia", JP: "in Japan", IT: "in Italy", HK: "in Hong Kong", CN: "in China", NL: "in the Netherlands", IE: "in Ireland", CH: "in Switzerland", PL: "in Poland", SE: "in Sweden", KR: "in South Korea", IL: "in Israel", AE: "in the United Arab Emirates", AR: "in Argentina", CO: "in Colombia", CL: "in Chile"},
  pt: { IN: "na Índia", PH: "nas Filipinas", GB: "no Reino Unido", US: "nos Estados Unidos", BR: "no Brasil", PT: "em Portugal", MX: "no México", NG: "na Nigéria", KE: "no Quénia", EG: "no Egito", ZA: "na África do Sul", MY: "na Malásia", CA: "no Canadá" , DE: "na Alemanha", FR: "em França", SG: "em Singapura", ES: "em Espanha", AU: "na Austrália", JP: "no Japão", IT: "em Itália", HK: "em Hong Kong", CN: "na China", NL: "nos Países Baixos", IE: "na Irlanda", CH: "na Suíça", PL: "na Polónia", SE: "na Suécia", KR: "na Coreia do Sul", IL: "em Israel", AE: "nos Emirados Árabes Unidos", AR: "na Argentina", CO: "na Colômbia", CL: "no Chile"},
  es: { IN: "en India", PH: "en Filipinas", GB: "en el Reino Unido", US: "en Estados Unidos", BR: "en Brasil", PT: "en Portugal", MX: "en México", NG: "en Nigeria", KE: "en Kenia", EG: "en Egipto", ZA: "en Sudáfrica", MY: "en Malasia", CA: "en Canadá" , DE: "en Alemania", FR: "en Francia", SG: "en Singapur", ES: "en España", AU: "en Australia", JP: "en Japón", IT: "en Italia", HK: "en Hong Kong", CN: "en China", NL: "en los Países Bajos", IE: "en Irlanda", CH: "en Suiza", PL: "en Polonia", SE: "en Suecia", KR: "en Corea del Sur", IL: "en Israel", AE: "en los Emiratos Árabes Unidos", AR: "en Argentina", CO: "en Colombia", CL: "en Chile"},
  fr: { IN: "en Inde", PH: "aux Philippines", GB: "au Royaume-Uni", US: "aux États-Unis", BR: "au Brésil", PT: "au Portugal", MX: "au Mexique", NG: "au Nigeria", KE: "au Kenya", EG: "en Égypte", ZA: "en Afrique du Sud", MY: "en Malaisie", CA: "au Canada" , DE: "en Allemagne", FR: "en France", SG: "à Singapour", ES: "en Espagne", AU: "en Australie", JP: "au Japon", IT: "en Italie", HK: "à Hong Kong", CN: "en Chine", NL: "aux Pays-Bas", IE: "en Irlande", CH: "en Suisse", PL: "en Pologne", SE: "en Suède", KR: "en Corée du Sud", IL: "en Israël", AE: "aux Émirats arabes unis", AR: "en Argentine", CO: "en Colombie", CL: "au Chili"},
  de: { IN: "in Indien", PH: "auf den Philippinen", GB: "im Vereinigten Königreich", US: "in den USA", BR: "in Brasilien", PT: "in Portugal", MX: "in Mexiko", NG: "in Nigeria", KE: "in Kenia", EG: "in Ägypten", ZA: "in Südafrika", MY: "in Malaysia", CA: "in Kanada" , DE: "in Deutschland", FR: "in Frankreich", SG: "in Singapur", ES: "in Spanien", AU: "in Australien", JP: "in Japan", IT: "in Italien", HK: "in Hongkong", CN: "in China", NL: "in den Niederlanden", IE: "in Irland", CH: "in der Schweiz", PL: "in Polen", SE: "in Schweden", KR: "in Südkorea", IL: "in Israel", AE: "in den Vereinigten Arabischen Emiraten", AR: "in Argentinien", CO: "in Kolumbien", CL: "in Chile"},
  it: { IN: "in India", PH: "nelle Filippine", GB: "nel Regno Unito", US: "negli Stati Uniti", BR: "in Brasile", PT: "in Portogallo", MX: "in Messico", NG: "in Nigeria", KE: "in Kenya", EG: "in Egitto", ZA: "in Sudafrica", MY: "in Malesia", CA: "in Canada" , DE: "in Germania", FR: "in Francia", SG: "a Singapore", ES: "in Spagna", AU: "in Australia", JP: "in Giappone", IT: "in Italia", HK: "a Hong Kong", CN: "in Cina", NL: "nei Paesi Bassi", IE: "in Irlanda", CH: "in Svizzera", PL: "in Polonia", SE: "in Svezia", KR: "in Corea del Sud", IL: "in Israele", AE: "negli Emirati Arabi Uniti", AR: "in Argentina", CO: "in Colombia", CL: "in Cile"},
};

export function countryLabel(iso: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" }).of(iso) ?? iso;
  } catch {
    return iso;
  }
}

/** The localized "in {country}" phrase when this language has one written (Hindi always), otherwise null. */
export function knownInCountry(iso: string, locale: string): string | null {
  if (locale === "hi") return `${countryLabel(iso, "hi")} में`;
  return WHERE[locale]?.[iso] ?? null;
}

/**
 * "in the UK and in the US" / "no Reino Unido e nos Estados Unidos" for every country of a role, or null when one of them has no
 * written phrase in this language (the caller then shows the plain list, which is always grammatical).
 */
export function inCountries(isos: string[], locale: string): string | null {
  const phrases = [...new Set(isos)].map((c) => knownInCountry(c, locale));
  if (!phrases.length || phrases.some((p) => !p)) return null;
  try {
    return new Intl.ListFormat(locale === "pt" ? "pt-PT" : locale, { style: "long", type: "conjunction" }).format(phrases as string[]);
  } catch {
    return (phrases as string[]).join(", ");
  }
}

/** The localized "in {country}" phrase; falls back to English, then to "in <name>". */
export function inCountry(iso: string, locale: string) {
  if (locale === "hi") return `${countryLabel(iso, "hi")} में`;
  return WHERE[locale]?.[iso] ?? WHERE.en[iso] ?? `in ${countryLabel(iso, "en")}`;
}
