import { techCopy } from "@/lib/tech-jobs/copy";

/** Interface copy of Worldwide Jobs: the Tech & Startups copy (same cards, filters and role page) with its own words. EN, PT, ES. */
const en = {
  badge: "Worldwide Jobs",
  listTitle: "Jobs worldwide: remote, hybrid and on-site",
  // Meta titles follow plan §2.2. The visible intro does not promise visa sponsorship until the visa filter exists (SEO-22).
  listMetaTitle: "Jobs Worldwide with Visa Sponsorship — Hybrid, On-site & Remote",
  listIntro: "Hybrid, on-site and remote jobs in every country, read from the companies' own career sites (Workday, Greenhouse, Lever and Ashby) and checked at least every 2 days. You apply on the company's site.",
  listHow: "Each role appears once, even when the company posts it on several sites or once per city. A role that disappears from the company's site is removed here.",
  mode: "Work mode",
  modes: { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } as Record<string, string>,
  country: "Country",
  locPlaceholder: "City or country",
  placeTitle: "Where the job is",
  placeHybrid: "Hybrid: part of the week at the office in",
  placeOnsite: "On-site at",
  remoteNote: "Remote roles open in Tech & Startups, with the countries each one accepts.",
};
type WorldCopy = typeof en;
const pt: WorldCopy = {
  badge: "Vagas internacionais",
  listTitle: "Vagas no exterior e internacionais: híbridas, presenciais e remotas",
  listMetaTitle: "Vagas no exterior e internacionais — com visto, híbridas e presenciais",
  listIntro: "Vagas híbridas, presenciais e remotas em todos os países, lidas nos sites de carreiras das próprias empresas (Workday, Greenhouse, Lever e Ashby) e verificadas pelo menos de 2 em 2 dias. A candidatura é feita no site da empresa.",
  listHow: "Cada vaga aparece uma só vez, mesmo quando a empresa a publica em vários sites ou uma vez por cidade. Uma vaga que desaparece do site da empresa sai daqui.",
  mode: "Tipo de trabalho",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
  country: "País",
  locPlaceholder: "Cidade ou país",
  placeTitle: "Onde é o trabalho",
  placeHybrid: "Híbrido: parte da semana no escritório em",
  placeOnsite: "Presencial em",
  remoteNote: "As vagas remotas abrem no Tech & Startups, com os países que cada uma aceita.",
};
const es: WorldCopy = {
  badge: "Trabajos en el extranjero",
  listTitle: "Trabajos en el extranjero: híbridos, presenciales y remotos",
  listMetaTitle: "Trabajos en el extranjero — con visa, híbridos y presenciales",
  listIntro: "Trabajos híbridos, presenciales y remotos en todos los países, leídos en las webs de empleo de las propias empresas (Workday, Greenhouse, Lever y Ashby) y revisados al menos cada 2 días. Te postulas en la web de la empresa.",
  listHow: "Cada vacante aparece una sola vez, aunque la empresa la publique en varias webs o una vez por ciudad. Si desaparece de la web de la empresa, sale de aquí.",
  mode: "Modalidad",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
  country: "País",
  locPlaceholder: "Ciudad o país",
  placeTitle: "Dónde es el trabajo",
  placeHybrid: "Híbrido: parte de la semana en la oficina en",
  placeOnsite: "Presencial en",
  remoteNote: "Las vacantes remotas se abren en Tech & Startups, con los países que acepta cada una.",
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
