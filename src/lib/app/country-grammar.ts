/**
 * APP-553 round 3 · Country names inside sentences, with the article and preposition each language needs:
 * PT-PT "no Reino Unido", "nos Estados Unidos", "em Portugal", "do Canadá"; es "en el Reino Unido", "del Reino Unido";
 * en "in the United Kingdom". A small map of articles (the countries the App lists most); others take none.
 */
type Art = "o" | "a" | "os" | "as";
const PT: Record<string, Art> = {
  GB: "o", US: "os", NL: "os", CA: "o", BR: "o", ES: "a", FR: "a", DE: "a", IE: "a", IN: "a", CH: "a", IT: "a", BE: "a", SE: "a", JP: "o", MX: "o",
  AU: "a", PL: "a", NO: "a", DK: "a", FI: "a", AT: "a", CN: "a", AR: "a", CL: "o", CO: "a", AE: "os", PH: "as", CZ: "a", GR: "a", HU: "a", RO: "a",
  ZA: "a", NZ: "a", KR: "a", TR: "a", UA: "a", EE: "a", LT: "a", LV: "a", PE: "o", UY: "o", VE: "a", EG: "o", MA: "o", NG: "a", KE: "o", PK: "o",
  ID: "a", VN: "o", TH: "a", MY: "a", LU: "o", BG: "a", HR: "a", SK: "a", SI: "a", IS: "a", RS: "a", QA: "o", SA: "a", PR: "o", CR: "a", EC: "o",
};
const ES: Record<string, "el" | "los" | "la"> = { GB: "el", NL: "los", AE: "los", PH: "la", IN: "la", CA: "el", BR: "el", JP: "el", PE: "el", UY: "el", EC: "el", PY: "el" };
const EN = new Set(["GB", "US", "NL", "AE", "PH", "CZ", "BS", "GM", "MV", "DO", "CF", "KM", "SC", "SB", "MH"]);

const PT_IN: Record<Art, string> = { o: "no", a: "na", os: "nos", as: "nas" };
const PT_OF: Record<Art, string> = { o: "do", a: "da", os: "dos", as: "das" };

/** `bare`: article + name ("o Reino Unido", "the United Kingdom", "el Reino Unido"); `in` / `of`: with the preposition. */
export function countryPhrase(code: string, name: string, locale: string): { bare: string; in: string; of: string } {
  if (locale === "pt") {
    const a = PT[code];
    return a ? { bare: `${a} ${name}`, in: `${PT_IN[a]} ${name}`, of: `${PT_OF[a]} ${name}` } : { bare: name, in: `em ${name}`, of: `de ${name}` };
  }
  if (locale === "es") {
    const a = ES[code];
    if (!a) return { bare: name, in: `en ${name}`, of: `de ${name}` };
    return { bare: `${a} ${name}`, in: `en ${a} ${name}`, of: a === "el" ? `del ${name}` : `de ${a} ${name}` };
  }
  const the = EN.has(code) ? `the ${name}` : name;
  return { bare: the, in: `in ${the}`, of: `from ${the}` };
}

/** "os Estados Unidos e o Canadá" / "the United States and Canada" / "Estados Unidos y el Canadá". */
export function countryList(codes: string[], nameOf: (c: string) => string, locale: string): string {
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
  return new Intl.ListFormat(intl, { type: "conjunction" }).format(codes.map((c) => countryPhrase(c, nameOf(c), locale).bare));
}
