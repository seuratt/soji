/**
 * "In {country}" as each language says it (articles and contractions change per country: "in the Philippines", "nas Filipinas",
 * "au Royaume-Uni", "auf den Philippinen"). Used by the pay-by-country pages (SEO-26). Hindi adds the postposition में to the name.
 */
const WHERE: Record<string, Record<string, string>> = {
  en: { IN: "in India", PH: "in the Philippines", GB: "in the UK", US: "in the US", BR: "in Brazil", PT: "in Portugal", MX: "in Mexico", NG: "in Nigeria", KE: "in Kenya", EG: "in Egypt", ZA: "in South Africa", MY: "in Malaysia", CA: "in Canada" },
  pt: { IN: "na Índia", PH: "nas Filipinas", GB: "no Reino Unido", US: "nos Estados Unidos", BR: "no Brasil", PT: "em Portugal", MX: "no México", NG: "na Nigéria", KE: "no Quénia", EG: "no Egito", ZA: "na África do Sul", MY: "na Malásia", CA: "no Canadá" },
  es: { IN: "en India", PH: "en Filipinas", GB: "en el Reino Unido", US: "en Estados Unidos", BR: "en Brasil", PT: "en Portugal", MX: "en México", NG: "en Nigeria", KE: "en Kenia", EG: "en Egipto", ZA: "en Sudáfrica", MY: "en Malasia", CA: "en Canadá" },
  fr: { IN: "en Inde", PH: "aux Philippines", GB: "au Royaume-Uni", US: "aux États-Unis", BR: "au Brésil", PT: "au Portugal", MX: "au Mexique", NG: "au Nigeria", KE: "au Kenya", EG: "en Égypte", ZA: "en Afrique du Sud", MY: "en Malaisie", CA: "au Canada" },
  de: { IN: "in Indien", PH: "auf den Philippinen", GB: "im Vereinigten Königreich", US: "in den USA", BR: "in Brasilien", PT: "in Portugal", MX: "in Mexiko", NG: "in Nigeria", KE: "in Kenia", EG: "in Ägypten", ZA: "in Südafrika", MY: "in Malaysia", CA: "in Kanada" },
  it: { IN: "in India", PH: "nelle Filippine", GB: "nel Regno Unito", US: "negli Stati Uniti", BR: "in Brasile", PT: "in Portogallo", MX: "in Messico", NG: "in Nigeria", KE: "in Kenya", EG: "in Egitto", ZA: "in Sudafrica", MY: "in Malesia", CA: "in Canada" },
};

export function countryLabel(iso: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" }).of(iso) ?? iso;
  } catch {
    return iso;
  }
}

/** The localized "in {country}" phrase; falls back to English, then to "in <name>". */
export function inCountry(iso: string, locale: string) {
  if (locale === "hi") return `${countryLabel(iso, "hi")} में`;
  return WHERE[locale]?.[iso] ?? WHERE.en[iso] ?? `in ${countryLabel(iso, "en")}`;
}
