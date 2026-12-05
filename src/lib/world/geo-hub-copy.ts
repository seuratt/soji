import { countryName, inCountry } from "./visa-copy";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Copy of the Worldwide country and city hubs (geo-hub-paths.ts) in every live locale. EN/PT/ES written first, FR/DE/IT/HI
 * with the same structure. `n` is a whole number already formatted for the locale.
 */
type GeoCopy = {
  section: string;
  countries: string;
  cities: string;
  countryTitle: (code: string, name: string) => string;
  cityTitle: (city: string) => string;
  /** `modes`: the work modes the hub lists, already written as a list (modeList); "" leaves the phrase out. */
  countryAnswer: (n: string, code: string, date: string | null, modes: string) => string;
  cityAnswer: (n: string, city: string, country: string, date: string | null) => string;
  countryMeta: (n: string, code: string, modes: string) => string;
  cityMeta: (n: string, city: string) => string;
  newest: string;
  seeAll: (n: string) => string;
  visa: (code: string) => string;
  tech: (city: string) => string;
  /** Link to the AI-training projects page of the country (/jobs/country/{slug}). */
  ai: (code: string) => string;
  citiesIn: (code: string) => string;
  countriesTitle: string;
  countriesIntro: string;
  citiesTitle: string;
  citiesIntro: string;
  /** A–Z pages: the row of biggest hubs above the letters. */
  topRow: string;
  /** Thin hubs: heading of the fallback links. */
  moreWays: string;
  /** A card standing for copies of one role in several places. */
  moreLocations: (n: number) => string;
};

const en: GeoCopy = {
  section: "Worldwide jobs",
  countries: "Countries",
  cities: "Cities",
  countryTitle: (code) => `Jobs ${inCountry(code, "en")}`,
  cityTitle: (city) => `Jobs in ${city}`,
  countryAnswer: (n, code, date, modes) => `${n} open roles ${inCountry(code, "en")} from company career sites and public job boards${date ? `, checked ${date}` : ""}. ${modes ? `${cap(modes)}; each` : "Each"} role links to the employer's own page.`,
  cityAnswer: (n, city, country, date) => `${n} open roles in ${city}, ${country}, from company career sites and public job boards${date ? `, checked ${date}` : ""}. Each role links to the employer's own page.`,
  countryMeta: (n, code, modes) => `${n} open jobs ${inCountry(code, "en")}: ${modes ? `${modes} roles` : "roles"} from company career sites, updated every day.`,
  cityMeta: (n, city) => `${n} open jobs in ${city}: roles from company career sites and job boards, updated every day.`,
  newest: "Newest roles",
  seeAll: (n) => `See all ${n} roles`,
  visa: (code) => `Visa sponsorship jobs ${inCountry(code, "en")}`,
  tech: (city) => `Tech & startup roles in ${city}`,
  ai: (code) => `AI training projects ${inCountry(code, "en")}`,
  citiesIn: (code) => `Cities ${inCountry(code, "en")}`,
  countriesTitle: "Jobs by country",
  countriesIntro: "Every country with open roles in Worldwide jobs, from A to Z.",
  citiesTitle: "Jobs by city",
  citiesIntro: "The cities with the most open roles in Worldwide jobs, from A to Z.",
  topRow: "Most roles",
  moreWays: "More places to look",
  moreLocations: (n) => (n === 1 ? "+1 location" : `+${n} locations`),
};

const pt: GeoCopy = {
  section: "Vagas internacionais",
  countries: "Países",
  cities: "Cidades",
  countryTitle: (code) => `Vagas ${inCountry(code, "pt")}`,
  cityTitle: (city) => `Vagas em ${city}`,
  countryAnswer: (n, code, date, modes) => `${n} vagas abertas ${inCountry(code, "pt")} de sites de carreira das empresas e portais públicos de emprego${date ? `, verificadas a ${date}` : ""}. ${modes ? `Em regime ${modes}; cada` : "Cada"} vaga leva à página do próprio empregador.`,
  cityAnswer: (n, city, country, date) => `${n} vagas abertas em ${city}, ${country}, de sites de carreira das empresas e portais públicos de emprego${date ? `, verificadas a ${date}` : ""}. Cada vaga leva à página do próprio empregador.`,
  countryMeta: (n, code, modes) => `${n} vagas abertas ${inCountry(code, "pt")}: ${modes ? `em regime ${modes}, dos` : "vagas dos"} sites de carreira das empresas, atualizadas todos os dias.`,
  cityMeta: (n, city) => `${n} vagas abertas em ${city}: ofertas dos sites de carreira das empresas e portais de emprego, atualizadas todos os dias.`,
  newest: "Vagas mais recentes",
  seeAll: (n) => `Ver as ${n} vagas`,
  visa: (code) => `Vagas com patrocínio de visto ${inCountry(code, "pt")}`,
  tech: (city) => `Vagas em tecnologia e startups em ${city}`,
  ai: (code) => `Projetos de treino de IA ${inCountry(code, "pt")}`,
  citiesIn: (code) => `Cidades ${inCountry(code, "pt")}`,
  countriesTitle: "Vagas por país",
  countriesIntro: "Todos os países com vagas internacionais abertas, de A a Z.",
  citiesTitle: "Vagas por cidade",
  citiesIntro: "As cidades com mais vagas internacionais abertas, de A a Z.",
  topRow: "Com mais vagas",
  moreWays: "Mais sítios onde procurar",
  moreLocations: (n) => (n === 1 ? "+1 local" : `+${n} locais`),
};

const es: GeoCopy = {
  section: "Trabajos en el extranjero",
  countries: "Países",
  cities: "Ciudades",
  countryTitle: (code) => `Empleos ${inCountry(code, "es")}`,
  cityTitle: (city) => `Empleos en ${city}`,
  countryAnswer: (n, code, date, modes) => `${n} ofertas abiertas ${inCountry(code, "es")} de webs de empleo de las empresas y portales públicos${date ? `, revisadas el ${date}` : ""}. ${modes ? `En modalidad ${modes}; cada` : "Cada"} oferta enlaza a la página del propio empleador.`,
  cityAnswer: (n, city, country, date) => `${n} ofertas abiertas en ${city}, ${country}, de webs de empleo de las empresas y portales públicos${date ? `, revisadas el ${date}` : ""}. Cada oferta enlaza a la página del propio empleador.`,
  countryMeta: (n, code, modes) => `${n} ofertas de empleo ${inCountry(code, "es")}: ${modes ? `en modalidad ${modes}, de` : "puestos de"} las webs de empleo de las empresas, actualizadas cada día.`,
  cityMeta: (n, city) => `${n} ofertas de empleo en ${city}: puestos de las webs de empleo de las empresas y portales, actualizados cada día.`,
  newest: "Ofertas más recientes",
  seeAll: (n) => `Ver las ${n} ofertas`,
  visa: (code) => `Empleos con patrocinio de visado ${inCountry(code, "es")}`,
  tech: (city) => `Empleos en tecnología y startups en ${city}`,
  ai: (code) => `Proyectos de entrenamiento de IA ${inCountry(code, "es")}`,
  citiesIn: (code) => `Ciudades ${inCountry(code, "es")}`,
  countriesTitle: "Empleos por país",
  countriesIntro: "Todos los países con ofertas abiertas en Trabajos en el extranjero, de la A a la Z.",
  citiesTitle: "Empleos por ciudad",
  citiesIntro: "Las ciudades con más ofertas abiertas en Trabajos en el extranjero, de la A a la Z.",
  topRow: "Con más empleos",
  moreWays: "Más lugares donde buscar",
  moreLocations: (n) => (n === 1 ? "+1 ubicación" : `+${n} ubicaciones`),
};

const fr: GeoCopy = {
  section: "Emplois dans le monde",
  countries: "Pays",
  cities: "Villes",
  countryTitle: (code) => `Emplois ${inCountry(code, "fr")}`,
  cityTitle: (city) => `Emplois à ${city}`,
  countryAnswer: (n, code, date, modes) => `${n} offres d'emploi ouvertes ${inCountry(code, "fr")}, issues des sites carrière des entreprises et des portails publics d'emploi${date ? `, vérifiées le ${date}` : ""}. ${modes ? `${cap(modes)} ; chaque` : "Chaque"} offre renvoie à la page de l'employeur.`,
  cityAnswer: (n, city, country, date) => `${n} offres d'emploi ouvertes à ${city} (${country}), issues des sites carrière des entreprises et des portails publics d'emploi${date ? `, vérifiées le ${date}` : ""}. Chaque offre renvoie à la page de l'employeur.`,
  countryMeta: (n, code, modes) => `${n} offres d'emploi ${inCountry(code, "fr")}${modes ? `, ${modes},` : ""} issues des sites carrière des entreprises et mises à jour chaque jour.`,
  cityMeta: (n, city) => `${n} offres d'emploi à ${city} : postes issus des sites carrière et des portails d'emploi, mis à jour chaque jour.`,
  newest: "Offres les plus récentes",
  seeAll: (n) => `Voir les ${n} offres`,
  visa: (code) => `Emplois avec parrainage de visa ${inCountry(code, "fr")}`,
  tech: (city) => `Emplois tech et startups à ${city}`,
  ai: (code) => `Projets d'entraînement d'IA ${inCountry(code, "fr")}`,
  citiesIn: (code) => `Villes ${inCountry(code, "fr")}`,
  countriesTitle: "Emplois par pays",
  countriesIntro: "Tous les pays qui ont des offres ouvertes dans la rubrique Emplois dans le monde, de A à Z.",
  citiesTitle: "Emplois par ville",
  citiesIntro: "Les villes qui comptent le plus d'offres ouvertes dans la rubrique Emplois dans le monde, de A à Z.",
  topRow: "Le plus d'offres",
  moreWays: "Où chercher aussi",
  moreLocations: (n) => (n === 1 ? "+1 lieu" : `+${n} lieux`),
};

const de: GeoCopy = {
  section: "Jobs weltweit",
  countries: "Länder",
  cities: "Städte",
  countryTitle: (code) => `Jobs ${inCountry(code, "de")}`,
  cityTitle: (city) => `Jobs in ${city}`,
  countryAnswer: (n, code, date, modes) => `${n} offene Stellen ${inCountry(code, "de")} von den Karriereseiten der Unternehmen und aus öffentlichen Jobbörsen${date ? `, geprüft am ${date}` : ""}. ${modes ? `${cap(modes)}; jede` : "Jede"} Stelle verlinkt auf die Seite des Arbeitgebers.`,
  cityAnswer: (n, city, country, date) => `${n} offene Stellen in ${city} (${country}) von den Karriereseiten der Unternehmen und aus öffentlichen Jobbörsen${date ? `, geprüft am ${date}` : ""}. Jede Stelle verlinkt auf die Seite des Arbeitgebers.`,
  countryMeta: (n, code, modes) => `${n} offene Jobs ${inCountry(code, "de")}: ${modes ? `${modes}, von` : "Stellen von"} den Karriereseiten der Unternehmen, täglich aktualisiert.`,
  cityMeta: (n, city) => `${n} offene Jobs in ${city}: Stellen von Karriereseiten und Jobbörsen, täglich aktualisiert.`,
  newest: "Neueste Stellen",
  seeAll: (n) => `Alle ${n} Stellen ansehen`,
  visa: (code) => `Jobs mit Visa-Sponsoring ${inCountry(code, "de")}`,
  tech: (city) => `Tech- und Startup-Jobs in ${city}`,
  ai: (code) => `KI-Trainingsprojekte ${inCountry(code, "de")}`,
  citiesIn: (code) => `Städte ${inCountry(code, "de")}`,
  countriesTitle: "Jobs nach Land",
  countriesIntro: "Alle Länder mit offenen Stellen im Bereich „Jobs weltweit“, von A bis Z.",
  citiesTitle: "Jobs nach Stadt",
  citiesIntro: "Die Städte mit den meisten offenen Stellen im Bereich „Jobs weltweit“, von A bis Z.",
  topRow: "Die meisten Jobs",
  moreWays: "Weitere Suchmöglichkeiten",
  moreLocations: (n) => (n === 1 ? "+1 Standort" : `+${n} Standorte`),
};

const it: GeoCopy = {
  section: "Lavoro nel mondo",
  countries: "Paesi",
  cities: "Città",
  countryTitle: (code) => `Lavoro ${inCountry(code, "it")}`,
  cityTitle: (city) => `Lavoro a ${city}`,
  countryAnswer: (n, code, date, modes) => `${n} offerte di lavoro aperte ${inCountry(code, "it")}, dai siti carriere delle aziende e dai portali pubblici per l'impiego${date ? `, verificate il ${date}` : ""}. ${modes ? `${cap(modes)}; ogni` : "Ogni"} offerta rimanda alla pagina del datore di lavoro.`,
  cityAnswer: (n, city, country, date) => `${n} offerte di lavoro aperte a ${city} (${country}), dai siti carriere delle aziende e dai portali pubblici per l'impiego${date ? `, verificate il ${date}` : ""}. Ogni offerta rimanda alla pagina del datore di lavoro.`,
  countryMeta: (n, code, modes) => `${n} offerte di lavoro ${inCountry(code, "it")}: ${modes ? `${modes}, dai` : "posizioni dai"} siti carriere delle aziende, aggiornate ogni giorno.`,
  cityMeta: (n, city) => `${n} offerte di lavoro a ${city}: posizioni dai siti carriere e dai portali di lavoro, aggiornate ogni giorno.`,
  newest: "Offerte più recenti",
  seeAll: (n) => `Vedi tutte le ${n} offerte`,
  visa: (code) => `Lavoro con sponsorizzazione del visto ${inCountry(code, "it")}`,
  tech: (city) => `Lavoro tech e startup a ${city}`,
  ai: (code) => `Progetti di addestramento IA ${inCountry(code, "it")}`,
  citiesIn: (code) => `Città ${inCountry(code, "it")}`,
  countriesTitle: "Lavoro per paese",
  countriesIntro: "Tutti i paesi con offerte aperte nella sezione Lavoro nel mondo, dalla A alla Z.",
  citiesTitle: "Lavoro per città",
  citiesIntro: "Le città con più offerte aperte nella sezione Lavoro nel mondo, dalla A alla Z.",
  topRow: "Con più offerte",
  moreWays: "Altri posti dove cercare",
  moreLocations: (n) => (n === 1 ? "+1 sede" : `+${n} sedi`),
};

const hi: GeoCopy = {
  section: "दुनिया भर की नौकरियाँ",
  countries: "देश",
  cities: "शहर",
  countryTitle: (code) => `${inCountry(code, "hi")} नौकरियाँ`,
  cityTitle: (city) => `${city} में नौकरियाँ`,
  countryAnswer: (n, code, date, modes) => `${inCountry(code, "hi")} ${n} खुली नौकरियाँ, कंपनियों की करियर साइटों और सार्वजनिक जॉब बोर्ड से${date ? `, ${date} को जाँची गईं` : ""}। ${modes ? `${modes}; ` : ""}हर नौकरी नियोक्ता के अपने पेज पर ले जाती है।`,
  cityAnswer: (n, city, country, date) => `${city} (${country}) में ${n} खुली नौकरियाँ, कंपनियों की करियर साइटों और सार्वजनिक जॉब बोर्ड से${date ? `, ${date} को जाँची गईं` : ""}। हर नौकरी नियोक्ता के अपने पेज पर ले जाती है।`,
  countryMeta: (n, code, modes) => `${inCountry(code, "hi")} ${n} खुली नौकरियाँ: ${modes ? `${modes}, ` : ""}कंपनियों की करियर साइटों से, हर दिन अपडेट।`,
  cityMeta: (n, city) => `${city} में ${n} खुली नौकरियाँ: करियर साइटों और जॉब बोर्ड से, हर दिन अपडेट।`,
  newest: "सबसे नई नौकरियाँ",
  seeAll: (n) => `सभी ${n} नौकरियाँ देखें`,
  visa: (code) => `${inCountry(code, "hi")} वीज़ा स्पॉन्सरशिप वाली नौकरियाँ`,
  tech: (city) => `${city} में टेक और स्टार्टअप नौकरियाँ`,
  ai: (code) => `${inCountry(code, "hi")} AI ट्रेनिंग प्रोजेक्ट`,
  citiesIn: (code) => `${countryName(code, "hi")} के शहर`,
  countriesTitle: "देश के अनुसार नौकरियाँ",
  countriesIntro: "‘दुनिया भर की नौकरियाँ’ सेक्शन में खुली नौकरियों वाले सभी देश, A से Z तक।",
  citiesTitle: "शहर के अनुसार नौकरियाँ",
  citiesIntro: "‘दुनिया भर की नौकरियाँ’ सेक्शन में सबसे ज़्यादा खुली नौकरियों वाले शहर, A से Z तक।",
  topRow: "सबसे ज़्यादा नौकरियाँ",
  moreWays: "और कहाँ खोजें",
  moreLocations: (n) => `+${n} स्थान`,
};

const COPY: Record<string, GeoCopy> = { en, pt, es, fr, de, it, hi };

/**
 * Work-mode words per locale, as the hub copy wrote them before (QA B round 3: name only the modes the hub lists). pt/es
 * follow "em regime" / "en modalidad" in the copy, so they agree whatever the count (es feminine for "modalidad").
 */
const MODE_WORDS: Record<string, Record<"remote" | "hybrid" | "onsite", string>> = {
  en: { remote: "remote", hybrid: "hybrid", onsite: "on-site" },
  pt: { remote: "remoto", hybrid: "híbrido", onsite: "presencial" },
  es: { remote: "remota", hybrid: "híbrida", onsite: "presencial" },
  fr: { remote: "à distance", hybrid: "en hybride", onsite: "sur site" },
  de: { remote: "remote", hybrid: "hybrid", onsite: "vor Ort" },
  it: { remote: "da remoto", hybrid: "in modalità ibrida", onsite: "in sede" },
  hi: { remote: "रिमोट", hybrid: "हाइब्रिड", onsite: "ऑन-साइट" },
};
/**
 * The work modes present among a hub's roles, as a list in the page language ("remote and on-site"); "" when none is known.
 * Always in the order remote, hybrid, on-site. French keeps "ou" as before.
 */
export function modeList(locale: string, workModes: string[]): string {
  const words = MODE_WORDS[locale] ?? MODE_WORDS.en;
  const present = (["remote", "hybrid", "onsite"] as const).filter((m) => workModes.includes(m)).map((m) => words[m]);
  if (!present.length) return "";
  const lf = new Intl.ListFormat(locale === "en" ? "en-GB" : locale, { type: locale === "fr" ? "disjunction" : "conjunction" });
  // Hindi lists take no comma before और ("रिमोट, हाइब्रिड और ऑन-साइट"); Intl adds one.
  return locale === "hi" ? lf.format(present).replace(", और ", " और ") : lf.format(present);
}
export const geoHubCopy = (locale: string): GeoCopy => COPY[locale] ?? en;
export const GEO_HUB_COPY_LOCALES = Object.keys(COPY);
