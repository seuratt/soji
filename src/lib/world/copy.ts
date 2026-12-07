import { techCopy } from "@/lib/tech-jobs/copy";

/** Interface copy of Worldwide Jobs: the Tech & Startups copy (same cards, filters and role page) with its own words. EN, PT, ES. */
const en = {
  badge: "Worldwide Jobs",
  listTitle: "Jobs worldwide: remote, hybrid and on-site",
  // Meta titles follow plan §2.2; the intro names visa sponsorship because the list can filter on it (SEO-22).
  listMetaTitle: "Jobs Worldwide with Visa Sponsorship — Hybrid, On-site & Remote",
  // While no open role offers sponsorship (QA final F-17), the title does not promise it (Q-D1-1 option b wording).
  listMetaTitleNoVisa: "Jobs Worldwide — Hybrid, On-site & Remote",
  listMetaDescription: "Hybrid, on-site and remote jobs in every country, from the companies' own career sites and checked every 2 days. Filter by visa sponsorship, country and mode.",
  listIntro: "Hybrid, on-site and remote jobs in every country, including roles whose posting offers visa sponsorship, read from the companies' own career sites (Workday, Greenhouse, Lever and Ashby) and checked at least every 2 days. You apply on the company's site.",
  // Shown instead while no open role offers sponsorship (QA D4 F-6: e.g. right after deploy, before the cron backfill).
  listIntroNoVisa: "Hybrid, on-site and remote jobs in every country, read from the companies' own career sites (Workday, Greenhouse, Lever and Ashby) and checked at least every 2 days. You apply on the company's site.",
  listMetaDescriptionNoVisa: "Hybrid, on-site and remote jobs in every country, from the companies' own career sites and checked every 2 days. Filter by country, mode and area.",
  listHow: "Each role appears once, even when the company posts it on several sites or once per city. A role that disappears from the company's site is removed here.",
  mode: "Work mode",
  modes: { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } as Record<string, string>,
  country: "Country",
  locPlaceholder: "City or country",
  placeTitle: "Where the job is",
  placeHybrid: "Hybrid: part of the week at the office in",
  placeOnsite: "On-site at",
  remoteNote: "Remote roles open in Tech & Startups, with the countries each one accepts.",
  // List FAQ (SEO-09), with the list's live numbers; the "how often" answer comes from the Tech & Startups copy.
  worldCountQ: "How many jobs worldwide are open?",
  worldCountA: (n: string, date: string, hybrid: string, onsite: string, remote: string) => `${n} roles are open, last checked on ${date}: ${hybrid} hybrid, ${onsite} on-site and ${remote} remote.`,
  worldSourceQ: "Where do these jobs come from?",
  worldSourceA: "From the companies' own career sites (Workday, Greenhouse, Lever and Ashby) in every country. Each role appears once, even when the company posts it in several places, and you apply on the company's site.",
  worldCountriesQ: "Which countries have the most open roles?",
  // `list` items carry their own preposition and article ("in the United States (90)"), from visa-copy inCountry (QA D4 F-7).
  worldCountriesA: (list: string) => `Right now most open roles are ${list}.`,
  worldVisaQ: "Do these jobs offer visa sponsorship?",
  worldVisaA: (n: string, list: string) => `${n} open roles say in the posting that the employer sponsors the visa${list ? `, most of them ${list}` : ""}. Use the "Visa sponsorship" filter to see them. SOJI marks a role only when its text clearly offers sponsorship; confirm with the employer before you apply.`,
};
type WorldCopy = typeof en;
const pt: WorldCopy = {
  badge: "Vagas internacionais",
  listTitle: "Vagas no exterior e internacionais: híbridas, presenciais e remotas",
  listMetaTitle: "Vagas no exterior e internacionais — com visto, híbridas e presenciais",
  listMetaTitleNoVisa: "Vagas no exterior e internacionais — híbridas, presenciais e remotas",
  listMetaDescription: "Vagas híbridas, presenciais e remotas em todos os países, dos sites de carreiras das empresas e verificadas de 2 em 2 dias. Filtra por visto, país e tipo.",
  listIntro: "Vagas híbridas, presenciais e remotas em todos os países, incluindo vagas cujo anúncio oferece visto, lidas nos sites de carreiras das próprias empresas (Workday, Greenhouse, Lever e Ashby) e verificadas pelo menos de 2 em 2 dias. A candidatura é feita no site da empresa.",
  listIntroNoVisa: "Vagas híbridas, presenciais e remotas em todos os países, lidas nos sites de carreiras das próprias empresas (Workday, Greenhouse, Lever e Ashby) e verificadas pelo menos de 2 em 2 dias. A candidatura é feita no site da empresa.",
  listMetaDescriptionNoVisa: "Vagas híbridas, presenciais e remotas em todos os países, dos sites de carreiras das empresas e verificadas de 2 em 2 dias. Filtra por país e tipo.",
  listHow: "Cada vaga aparece uma só vez, mesmo quando a empresa a publica em vários sites ou uma vez por cidade. Uma vaga que desaparece do site da empresa sai daqui.",
  mode: "Tipo de trabalho",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
  country: "País",
  locPlaceholder: "Cidade ou país",
  placeTitle: "Onde é o trabalho",
  placeHybrid: "Híbrido: parte da semana no escritório em",
  placeOnsite: "Presencial em",
  remoteNote: "As vagas remotas abrem no Tech & Startups, com os países que cada uma aceita.",
  worldCountQ: "Quantas vagas internacionais estão abertas?",
  worldCountA: (n, date, hybrid, onsite, remote) => `${n} vagas estão abertas, verificadas pela última vez a ${date}: ${hybrid} híbridas, ${onsite} presenciais e ${remote} remotas.`,
  worldSourceQ: "De onde vêm estas vagas?",
  worldSourceA: "Dos sites de carreiras das próprias empresas (Workday, Greenhouse, Lever e Ashby) em todos os países. Cada vaga aparece uma só vez, mesmo quando a empresa a publica em vários sítios, e candidatas-te no site da empresa.",
  worldCountriesQ: "Que países têm mais vagas abertas?",
  worldCountriesA: (list) => `Neste momento, a maioria das vagas abertas está ${list}.`,
  worldVisaQ: "Estas vagas oferecem visto?",
  worldVisaA: (n, list) => `${n} vagas abertas dizem no anúncio que a empresa patrocina o visto${list ? `, sobretudo ${list}` : ""}. Usa o filtro "Patrocínio de visto" para as veres. A SOJI só marca uma vaga quando o texto oferece claramente o patrocínio; confirma com a empresa antes de te candidatares.`,
};
const es: WorldCopy = {
  badge: "Trabajos en el extranjero",
  listTitle: "Trabajos en el extranjero: híbridos, presenciales y remotos",
  listMetaTitle: "Trabajos en el extranjero — con visa, híbridos y presenciales",
  listMetaTitleNoVisa: "Trabajos en el extranjero — híbridos, presenciales y remotos",
  listMetaDescription: "Trabajos híbridos, presenciales y remotos en todos los países, de las webs de empleo de cada empresa y revisados cada 2 días. Filtra por visa, país y modalidad.",
  listIntro: "Trabajos híbridos, presenciales y remotos en todos los países, incluidos los que ofrecen visa en el anuncio, leídos en las webs de empleo de las propias empresas (Workday, Greenhouse, Lever y Ashby) y revisados al menos cada 2 días. Te postulas en la web de la empresa.",
  listIntroNoVisa: "Trabajos híbridos, presenciales y remotos en todos los países, leídos en las webs de empleo de las propias empresas (Workday, Greenhouse, Lever y Ashby) y revisados al menos cada 2 días. Te postulas en la web de la empresa.",
  listMetaDescriptionNoVisa: "Trabajos híbridos, presenciales y remotos en todos los países, de las webs de empleo de cada empresa y revisados cada 2 días. Filtra por país y modalidad.",
  listHow: "Cada vacante aparece una sola vez, aunque la empresa la publique en varias webs o una vez por ciudad. Si desaparece de la web de la empresa, sale de aquí.",
  mode: "Modalidad",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
  country: "País",
  locPlaceholder: "Ciudad o país",
  placeTitle: "Dónde es el trabajo",
  placeHybrid: "Híbrido: parte de la semana en la oficina en",
  placeOnsite: "Presencial en",
  remoteNote: "Las vacantes remotas se abren en Tech & Startups, con los países que acepta cada una.",
  worldCountQ: "¿Cuántos trabajos en el extranjero hay abiertos?",
  worldCountA: (n, date, hybrid, onsite, remote) => `${n} ofertas están abiertas, revisadas por última vez el ${date}: ${hybrid} híbridas, ${onsite} presenciales y ${remote} remotas.`,
  worldSourceQ: "¿De dónde vienen estas ofertas?",
  worldSourceA: "De las webs de empleo de las propias empresas (Workday, Greenhouse, Lever y Ashby) en todos los países. Cada oferta aparece una sola vez, aunque la empresa la publique en varios sitios, y te postulas en la web de la empresa.",
  worldCountriesQ: "¿Qué países tienen más ofertas abiertas?",
  worldCountriesA: (list) => `Ahora mismo, la mayoría de las ofertas abiertas están ${list}.`,
  worldVisaQ: "¿Estos trabajos ofrecen visa?",
  worldVisaA: (n, list) => `${n} ofertas abiertas dicen en el anuncio que la empresa patrocina la visa${list ? `, sobre todo ${list}` : ""}. Usa el filtro "Patrocinio de visa" para verlas. SOJI solo marca una oferta cuando el texto ofrece claramente el patrocinio; confírmalo con la empresa antes de postularte.`,
};

export const WORLD_LIST_INDEXED = ["en", "pt", "es"];

/** Short name in the site menu (plan §2.1: the words people search; the other site locales keep the English name). */
/**
 * The section's name, list title and list meta title in fr/de/it/hi (Pedro 2026-12-05: the name is translated everywhere,
 * the same words as the hubs' breadcrumbs). The rest of the list copy stays EN there (noindex). en/pt/es come from their own copy.
 */
const SECTION_WORDS: Record<string, { badge: string; listTitle: string; listMetaTitle: string; listMetaTitleNoVisa: string }> = {
  fr: {
    badge: "Emplois dans le monde",
    listTitle: "Emplois dans le monde : à distance, en hybride ou sur site",
    listMetaTitle: "Emplois dans le monde avec parrainage de visa — hybride, sur site et à distance",
    listMetaTitleNoVisa: "Emplois dans le monde — hybride, sur site et à distance",
  },
  de: {
    badge: "Jobs weltweit",
    listTitle: "Jobs weltweit: remote, hybrid und vor Ort",
    listMetaTitle: "Jobs weltweit mit Visa-Sponsoring — hybrid, vor Ort und remote",
    listMetaTitleNoVisa: "Jobs weltweit — hybrid, vor Ort und remote",
  },
  it: {
    badge: "Lavoro nel mondo",
    listTitle: "Lavoro nel mondo: da remoto, ibrido e in sede",
    listMetaTitle: "Lavoro nel mondo con sponsorizzazione del visto — ibrido, in sede e da remoto",
    listMetaTitleNoVisa: "Lavoro nel mondo — ibrido, in sede e da remoto",
  },
  hi: {
    badge: "दुनिया भर की नौकरियाँ",
    listTitle: "दुनिया भर की नौकरियाँ: रिमोट, हाइब्रिड और ऑफ़िस से",
    listMetaTitle: "वीज़ा स्पॉन्सरशिप वाली दुनिया भर की नौकरियाँ — हाइब्रिड, ऑफ़िस से और रिमोट",
    listMetaTitleNoVisa: "दुनिया भर की नौकरियाँ — हाइब्रिड, ऑफ़िस से और रिमोट",
  },
};

export const worldNavLabel = (locale: string) =>
  locale === "pt" ? "Vagas internacionais" : locale === "es" ? "Trabajos en el extranjero" : (SECTION_WORDS[locale]?.badge ?? "Worldwide jobs");

/**
 * Filter-bar words of the list in the languages the section copy does not cover (QA D4 F-10): these lists are noindex, but
 * a French page should not mix "Parrainage de visa" with "Work mode / Salary shown".
 */
const FILTER_WORDS: Record<string, { mode: string; modes: Record<string, string>; country: string; area: string; region: string; all: string; clear: string; filters: string; close: string; search: string; searchButton: string; locPlaceholder: string; areas: Record<string, string>; regions: Record<string, string>; results: (n: number) => string }> = {
  fr: {
    mode: "Mode de travail", modes: { remote: "À distance", hybrid: "Hybride", onsite: "Sur site" }, country: "Pays", area: "Domaine", region: "Travailler depuis", all: "Tous",
    clear: "Effacer les filtres", filters: "Filtrer les postes", close: "Fermer", search: "Rechercher un poste ou une entreprise", searchButton: "Rechercher", locPlaceholder: "Ville ou pays",
    areas: { engineering: "Ingénierie", data: "Données et IA", product: "Produit et design", sales: "Ventes et marketing", operations: "Opérations et RH", support: "Support client", other: "Autres" },
    regions: { WW: "N'importe où", EU: "Europe", NA: "États-Unis et Canada", LATAM: "Amérique latine", APAC: "Asie-Pacifique", MEA: "Moyen-Orient et Afrique" },
    results: (n) => (n === 1 ? "1 poste ouvert" : `${n} postes ouverts`),
  },
  de: {
    mode: "Arbeitsmodell", modes: { remote: "Remote", hybrid: "Hybrid", onsite: "Vor Ort" }, country: "Land", area: "Bereich", region: "Arbeiten von", all: "Alle",
    clear: "Filter löschen", filters: "Stellen filtern", close: "Schließen", search: "Stelle oder Unternehmen suchen", searchButton: "Suchen", locPlaceholder: "Stadt oder Land",
    areas: { engineering: "Engineering", data: "Daten & KI", product: "Produkt & Design", sales: "Vertrieb & Marketing", operations: "Operations & Personal", support: "Kundensupport", other: "Sonstige" },
    regions: { WW: "Überall", EU: "Europa", NA: "USA & Kanada", LATAM: "Lateinamerika", APAC: "Asien-Pazifik", MEA: "Naher Osten & Afrika" },
    results: (n) => (n === 1 ? "1 offene Stelle" : `${n} offene Stellen`),
  },
  it: {
    mode: "Modalità di lavoro", modes: { remote: "Da remoto", hybrid: "Ibrido", onsite: "In sede" }, country: "Paese", area: "Area", region: "Lavorare da", all: "Tutti",
    clear: "Cancella filtri", filters: "Filtra posizioni", close: "Chiudi", search: "Cerca ruolo o azienda", searchButton: "Cerca", locPlaceholder: "Città o paese",
    areas: { engineering: "Ingegneria", data: "Dati e IA", product: "Prodotto e design", sales: "Vendite e marketing", operations: "Operazioni e persone", support: "Assistenza clienti", other: "Altro" },
    regions: { WW: "Ovunque", EU: "Europa", NA: "USA e Canada", LATAM: "America Latina", APAC: "Asia-Pacifico", MEA: "Medio Oriente e Africa" },
    results: (n) => (n === 1 ? "1 posizione aperta" : `${n} posizioni aperte`),
  },
  hi: {
    mode: "काम का तरीका", modes: { remote: "रिमोट", hybrid: "हाइब्रिड", onsite: "ऑफ़िस से" }, country: "देश", area: "क्षेत्र", region: "कहाँ से काम", all: "सभी",
    clear: "फ़िल्टर हटाएँ", filters: "नौकरियाँ फ़िल्टर करें", close: "बंद करें", search: "रोल या कंपनी खोजें", searchButton: "खोजें", locPlaceholder: "शहर या देश",
    areas: { engineering: "इंजीनियरिंग", data: "डेटा और AI", product: "प्रोडक्ट और डिज़ाइन", sales: "सेल्स और मार्केटिंग", operations: "ऑपरेशंस और HR", support: "कस्टमर सपोर्ट", other: "अन्य" },
    regions: { WW: "कहीं से भी", EU: "यूरोप", NA: "अमेरिका और कनाडा", LATAM: "लैटिन अमेरिका", APAC: "एशिया-प्रशांत", MEA: "मध्य पूर्व और अफ़्रीका" },
    results: (n) => (n === 1 ? "1 खुली नौकरी" : `${n} खुली नौकरियाँ`),
  },
};

export function worldCopy(locale: string) {
  const own = locale === "pt" ? pt : locale === "es" ? es : en;
  return { ...techCopy(locale), ...own, ...(FILTER_WORDS[locale] ?? {}), ...(SECTION_WORDS[locale] ?? {}) };
}

const prefix = (locale: string) => (locale === "en" ? "" : `/${locale}`);
export const WORLD_LIST = "/jobs/worldwide";
export const worldListPath = (locale: string) => `${prefix(locale)}${WORLD_LIST}`;
export const worldPath = (locale: string, slug: string) => `${prefix(locale)}${WORLD_LIST}/${slug}`;
