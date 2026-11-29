import { VISA_AREA_NAMES } from "@/lib/world/visa-copy";

/**
 * Words of the Tech & Startups city hubs (SEO-24). EN/PT/ES written by hand (the section's indexed languages); FR/DE/IT/HI
 * translated from EN with the same structure (noindex, like the rest of the section in those languages).
 */
type Facts = { city: string; n: number; remote: number; hybrid: number; onsite: number; areas: string; date: string };
type Copy = {
  title: (city: string) => string;
  meta: (f: Facts) => string;
  answer: (f: Facts) => string;
  listHeading: string;
  seeAll: string;
  byCity: string;
  variousFields: string;
  modes: Record<string, string>;
};

const en: Copy = {
  title: (city) => `Startup jobs in ${city} — remote, hybrid and on-site`,
  meta: (f) => `${f.n} open roles at startups and tech companies in ${f.city}: ${f.remote} remote, ${f.hybrid} hybrid and ${f.onsite} on-site, read from their own career sites. Updated ${f.date}.`,
  answer: (f) =>
    `${f.n} open roles at startups and tech companies in ${f.city}: ${f.remote} remote, ${f.hybrid} hybrid and ${f.onsite} on-site, mostly in ${f.areas}. Updated ${f.date}. Each role is read from the company's own careers site (Greenhouse, Lever, Ashby and more), checked at least every 2 days, and you apply there.`,
  listHeading: "Newest roles",
  seeAll: "See every role in this city with filters",
  byCity: "Startup jobs by city",
  variousFields: "various fields",
  modes: { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" },
};
const pt: Copy = {
  title: (city) => `Vagas em startups em ${city} — remotas, híbridas e presenciais`,
  meta: (f) => `${f.n} vagas abertas em startups e empresas tech em ${f.city}: ${f.remote} remotas, ${f.hybrid} híbridas e ${f.onsite} presenciais, lidas nos sites de carreiras das próprias empresas. Atualizado a ${f.date}.`,
  answer: (f) =>
    `${f.n} vagas abertas em startups e empresas tech em ${f.city}: ${f.remote} remotas, ${f.hybrid} híbridas e ${f.onsite} presenciais, sobretudo em ${f.areas}. Atualizado a ${f.date}. Cada vaga é lida no site de carreiras da própria empresa (Greenhouse, Lever, Ashby e outros), verificada pelo menos de 2 em 2 dias, e a candidatura é feita lá.`,
  listHeading: "Vagas mais recentes",
  seeAll: "Ver todas as vagas desta cidade, com filtros",
  byCity: "Vagas em startups por cidade",
  variousFields: "várias áreas",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
};
const es: Copy = {
  title: (city) => `Empleos en startups en ${city}: remotos, híbridos y presenciales`,
  meta: (f) => `${f.n} vacantes abiertas en startups y empresas tech en ${f.city}: ${f.remote} remotas, ${f.hybrid} híbridas y ${f.onsite} presenciales, leídas en las webs de empleo de las propias empresas. Actualizado el ${f.date}.`,
  answer: (f) =>
    `${f.n} vacantes abiertas en startups y empresas tech en ${f.city}: ${f.remote} remotas, ${f.hybrid} híbridas y ${f.onsite} presenciales, sobre todo en ${f.areas}. Actualizado el ${f.date}. Cada vacante se lee en la web de empleo de la propia empresa (Greenhouse, Lever, Ashby y otras), se revisa al menos cada 2 días y te postulas allí.`,
  listHeading: "Vacantes más recientes",
  seeAll: "Ver todas las vacantes de esta ciudad, con filtros",
  byCity: "Empleos en startups por ciudad",
  variousFields: "varias áreas",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
};
const fr: Copy = {
  title: (city) => `Emplois en startup à ${city} — à distance, hybrides et sur site`,
  meta: (f) => `${f.n} postes ouverts dans des startups et entreprises tech à ${f.city} : ${f.remote} à distance, ${f.hybrid} hybrides et ${f.onsite} sur site, lus sur leurs sites carrières. Mis à jour le ${f.date}.`,
  answer: (f) =>
    `${f.n} postes ouverts dans des startups et entreprises tech à ${f.city} : ${f.remote} à distance, ${f.hybrid} hybrides et ${f.onsite} sur site, surtout en ${f.areas}. Mis à jour le ${f.date}. Chaque poste est lu sur le site carrières de l'entreprise (Greenhouse, Lever, Ashby et d'autres), vérifié au moins tous les 2 jours, et vous postulez là-bas.`,
  listHeading: "Postes les plus récents",
  seeAll: "Voir tous les postes de cette ville, avec filtres",
  byCity: "Emplois en startup par ville",
  variousFields: "plusieurs domaines",
  modes: { remote: "À distance", hybrid: "Hybride", onsite: "Sur site" },
};
const de: Copy = {
  title: (city) => `Startup-Jobs in ${city} — remote, hybrid und vor Ort`,
  meta: (f) => `${f.n} offene Stellen bei Startups und Tech-Unternehmen in ${f.city}: ${f.remote} remote, ${f.hybrid} hybrid und ${f.onsite} vor Ort, direkt von ihren Karriereseiten. Aktualisiert am ${f.date}.`,
  answer: (f) =>
    `${f.n} offene Stellen bei Startups und Tech-Unternehmen in ${f.city}: ${f.remote} remote, ${f.hybrid} hybrid und ${f.onsite} vor Ort, vor allem in ${f.areas}. Aktualisiert am ${f.date}. Jede Stelle stammt von der Karriereseite des Unternehmens (Greenhouse, Lever, Ashby und weitere), wird mindestens alle 2 Tage geprüft, und Sie bewerben sich dort.`,
  listHeading: "Neueste Stellen",
  seeAll: "Alle Stellen dieser Stadt mit Filtern ansehen",
  byCity: "Startup-Jobs nach Stadt",
  variousFields: "verschiedenen Bereichen",
  modes: { remote: "Remote", hybrid: "Hybrid", onsite: "Vor Ort" },
};
const it: Copy = {
  title: (city) => `Lavori in startup a ${city} — da remoto, ibridi e in sede`,
  meta: (f) => `${f.n} posizioni aperte in startup e aziende tech a ${f.city}: ${f.remote} da remoto, ${f.hybrid} ibride e ${f.onsite} in sede, lette sui loro siti carriere. Aggiornato il ${f.date}.`,
  answer: (f) =>
    `${f.n} posizioni aperte in startup e aziende tech a ${f.city}: ${f.remote} da remoto, ${f.hybrid} ibride e ${f.onsite} in sede, soprattutto in ${f.areas}. Aggiornato il ${f.date}. Ogni posizione è letta sul sito carriere dell'azienda (Greenhouse, Lever, Ashby e altri), verificata almeno ogni 2 giorni, e ti candidi lì.`,
  listHeading: "Posizioni più recenti",
  seeAll: "Vedi tutte le posizioni di questa città, con filtri",
  byCity: "Lavori in startup per città",
  variousFields: "vari ambiti",
  modes: { remote: "Da remoto", hybrid: "Ibrido", onsite: "In sede" },
};
const hi: Copy = {
  title: (city) => `${city} में स्टार्टअप नौकरियाँ — रिमोट, हाइब्रिड और ऑफ़िस से`,
  meta: (f) => `${f.city} में स्टार्टअप और टेक कंपनियों की ${f.n} खुली नौकरियाँ: ${f.remote} रिमोट, ${f.hybrid} हाइब्रिड और ${f.onsite} ऑफ़िस से, उनकी अपनी करियर साइटों से। ${f.date} को अपडेट किया गया।`,
  answer: (f) =>
    `${f.city} में स्टार्टअप और टेक कंपनियों की ${f.n} खुली नौकरियाँ: ${f.remote} रिमोट, ${f.hybrid} हाइब्रिड और ${f.onsite} ऑफ़िस से, ज़्यादातर ${f.areas} में। ${f.date} को अपडेट किया गया। हर नौकरी कंपनी की अपनी करियर साइट (Greenhouse, Lever, Ashby और अन्य) से पढ़ी जाती है, कम से कम हर 2 दिन जाँची जाती है, और आवेदन वहीं होता है।`,
  listHeading: "सबसे नई नौकरियाँ",
  seeAll: "इस शहर की सभी नौकरियाँ फ़िल्टर के साथ देखें",
  byCity: "शहर के अनुसार स्टार्टअप नौकरियाँ",
  variousFields: "कई क्षेत्रों",
  modes: { remote: "रिमोट", hybrid: "हाइब्रिड", onsite: "ऑफ़िस से" },
};

const COPY: Record<string, Copy> = { en, pt, es, fr, de, it, hi };
export const cityCopy = (locale: string) => COPY[locale] ?? en;

function listOf(items: string[], locale: string) {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
  } catch {
    return items.join(", ");
  }
}
function dateOf(d: Date, locale: string) {
  const o: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" };
  try {
    return new Intl.DateTimeFormat(locale === "pt" ? "pt-PT" : locale, o).format(d);
  } catch {
    return new Intl.DateTimeFormat("en", o).format(d);
  }
}

export type CityHubFacts = { total: number; modes: Record<string, number>; areas: Record<string, number>; updatedAt: Date | null };

/** Title/H1, meta and the answer block of one city hub, from its own open roles only. */
export function cityHubContent(locale: string, city: string, f: CityHubFacts, areaNames: Record<string, string>, now = new Date()) {
  const c = cityCopy(locale);
  const names = { ...areaNames, ...(VISA_AREA_NAMES[locale] ?? {}) };
  const top = Object.entries(f.areas).filter(([a]) => a !== "other" && names[a]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([a]) => names[a]);
  const facts: Facts = {
    city,
    n: f.total,
    remote: f.modes.remote ?? 0,
    hybrid: f.modes.hybrid ?? 0,
    onsite: f.modes.onsite ?? 0,
    areas: top.length ? listOf(top, locale) : c.variousFields,
    date: dateOf(f.updatedAt ?? now, locale),
  };
  return { title: c.title(city), meta: c.meta(facts), answer: c.answer(facts) };
}
