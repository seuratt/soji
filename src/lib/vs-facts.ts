import { PLATFORMS, type Platform } from "@/lib/platforms";
import { platformOf, type PayIndex } from "@/lib/pay-index";

/**
 * Live data block for "X vs Y" articles (traffic plan P4 #14): open roles on SOJI today, how many accept any country,
 * and the median listed pay, only from the site's own data. A platform SOJI does not list says so instead of a number.
 */
export function vsPlatformsOf(slug: string): Platform[] {
  if (!/-vs-/.test(slug)) return [];
  const found = PLATFORMS.filter((p) => p.slug.test(slug));
  return found.length >= 2 ? found : [];
}

type FactJob = { company: string; remote: boolean; worldwide: boolean };

export type VsRow = { name: string; listed: boolean; roles: number; worldwide: number; median: number | null; n: number };

export function vsFacts(platforms: Platform[], jobs: FactJob[], payIndex: Pick<PayIndex, "platforms"> | null): VsRow[] {
  return platforms.map((p) => {
    if (!p.company) return { name: p.name, listed: false, roles: 0, worldwide: 0, median: null, n: 0 };
    const mine = jobs.filter((j) => platformOf(j.company) === p.company);
    const stat = payIndex?.platforms.find((x) => x.name === p.company)?.stat;
    return { name: p.name, listed: true, roles: mine.length, worldwide: mine.filter((j) => j.remote && j.worldwide).length, median: stat?.median ?? null, n: stat?.n ?? 0 };
  });
}

const COPY = {
  en: { title: "Live data on SOJI today", roles: "Open roles", worldwide: "Open to any country", median: "Median listed pay", notListed: "SOJI does not list this platform's roles, so there is no live data for it.", note: "Counted from the roles SOJI lists right now; pay is what each listing shows, not guaranteed earnings." },
  pt: { title: "Dados de hoje no SOJI", roles: "Vagas abertas", worldwide: "Abertas a qualquer país", median: "Pagamento mediano anunciado", notListed: "O SOJI não lista vagas desta plataforma, por isso não há dados ao vivo dela.", note: "Contado a partir das vagas que o SOJI lista neste momento; o pagamento é o que cada anúncio mostra, não um rendimento garantido." },
  es: { title: "Datos de hoy en SOJI", roles: "Ofertas abiertas", worldwide: "Abiertas a cualquier país", median: "Pago mediano anunciado", notListed: "SOJI no lista ofertas de esta plataforma, así que no hay datos en vivo de ella.", note: "Contado a partir de las ofertas que SOJI lista ahora; el pago es el que muestra cada anuncio, no un ingreso garantizado." },
};
export const vsCopy = (locale: string) => COPY[locale as keyof typeof COPY] ?? COPY.en;
