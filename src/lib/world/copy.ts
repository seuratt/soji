import { techCopy } from "@/lib/tech-jobs/copy";

/** Interface copy of Worldwide Jobs: the Tech & Startups copy (same cards, filters and role page) with its own words. EN, PT, ES. */
const en = {
  badge: "Worldwide Jobs",
  listTitle: "Jobs worldwide: remote, hybrid and on-site",
  // Meta titles follow plan §2.2; the intro names visa sponsorship because the list can filter on it (SEO-22).
  listMetaTitle: "Jobs Worldwide with Visa Sponsorship — Hybrid, On-site & Remote",
  listMetaDescription: "Hybrid, on-site and remote jobs in every country, from the companies' own career sites and checked every 2 days. Filter by visa sponsorship, country and mode.",
  listIntro: "Hybrid, on-site and remote jobs in every country, including roles whose posting offers visa sponsorship, read from the companies' own career sites (Workday, Greenhouse, Lever and Ashby) and checked at least every 2 days. You apply on the company's site.",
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
  worldCountriesA: (list: string) => `Right now the most open roles are in ${list}.`,
  worldVisaQ: "Do these jobs offer visa sponsorship?",
  worldVisaA: (n: string, list: string) => `${n} open roles say in the posting that the employer sponsors the visa${list ? `, most of them in ${list}` : ""}. Use the "Visa sponsorship" filter to see them. SOJI marks a role only when its text clearly offers sponsorship; confirm with the employer before you apply.`,
};
type WorldCopy = typeof en;
const pt: WorldCopy = {
  badge: "Vagas internacionais",
  listTitle: "Vagas no exterior e internacionais: híbridas, presenciais e remotas",
  listMetaTitle: "Vagas no exterior e internacionais — com visto, híbridas e presenciais",
  listMetaDescription: "Vagas híbridas, presenciais e remotas em todos os países, dos sites de carreiras das empresas e verificadas de 2 em 2 dias. Filtra por visto, país e tipo.",
  listIntro: "Vagas híbridas, presenciais e remotas em todos os países, incluindo vagas cujo anúncio oferece visto, lidas nos sites de carreiras das próprias empresas (Workday, Greenhouse, Lever e Ashby) e verificadas pelo menos de 2 em 2 dias. A candidatura é feita no site da empresa.",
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
  worldCountriesA: (list) => `Neste momento, os países com mais vagas abertas são ${list}.`,
  worldVisaQ: "Estas vagas oferecem visto?",
  worldVisaA: (n, list) => `${n} vagas abertas dizem no anúncio que a empresa patrocina o visto${list ? `, sobretudo em ${list}` : ""}. Usa o filtro "Patrocínio de visto" para as veres. A SOJI só marca uma vaga quando o texto oferece claramente o patrocínio; confirma com a empresa antes de te candidatares.`,
};
const es: WorldCopy = {
  badge: "Trabajos en el extranjero",
  listTitle: "Trabajos en el extranjero: híbridos, presenciales y remotos",
  listMetaTitle: "Trabajos en el extranjero — con visa, híbridos y presenciales",
  listMetaDescription: "Trabajos híbridos, presenciales y remotos en todos los países, de las webs de empleo de cada empresa y revisados cada 2 días. Filtra por visa, país y modalidad.",
  listIntro: "Trabajos híbridos, presenciales y remotos en todos los países, incluidos los que ofrecen visa en el anuncio, leídos en las webs de empleo de las propias empresas (Workday, Greenhouse, Lever y Ashby) y revisados al menos cada 2 días. Te postulas en la web de la empresa.",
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
  worldCountriesA: (list) => `Ahora mismo, los países con más ofertas abiertas son ${list}.`,
  worldVisaQ: "¿Estos trabajos ofrecen visa?",
  worldVisaA: (n, list) => `${n} ofertas abiertas dicen en el anuncio que la empresa patrocina la visa${list ? `, sobre todo en ${list}` : ""}. Usa el filtro "Patrocinio de visa" para verlas. SOJI solo marca una oferta cuando el texto ofrece claramente el patrocinio; confírmalo con la empresa antes de postularte.`,
};

export const WORLD_LIST_INDEXED = ["en", "pt", "es"];

/** Short name in the site menu (plan §2.1: the words people search; the other site locales keep the English name). */
export const worldNavLabel = (locale: string) => (locale === "pt" ? "Vagas internacionais" : locale === "es" ? "Trabajos en el extranjero" : "Worldwide jobs");

export function worldCopy(locale: string) {
  const own = locale === "pt" ? pt : locale === "es" ? es : en;
  return { ...techCopy(locale), ...own };
}

const prefix = (locale: string) => (locale === "en" ? "" : `/${locale}`);
export const WORLD_LIST = "/jobs/worldwide";
export const worldListPath = (locale: string) => `${prefix(locale)}${WORLD_LIST}`;
export const worldPath = (locale: string, slug: string) => `${prefix(locale)}${WORLD_LIST}/${slug}`;
