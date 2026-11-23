import { describeLocation } from "./location";

/**
 * Showcase = the jobs shown first on the home page and at the top of /jobs. Deterministic and auditable:
 * no manual weekly work, and a single company or field can no longer fill the whole block.
 * Tune DEMAND (what visitors search for) and the caps below; everything else is derived from the jobs.
 */
export const SHOWCASE_CONFIG = {
  /** At most this many jobs per company / per category inside the showcase. */
  perCompany: 1,
  perCategory: 2,
  /** Categories limited to one slot. */
  limited: ["defense-public-safety"],
  /** Manually featured jobs keep priority, up to this many slots. */
  maxFeatured: 2,
  /** 0..1 demand per category (search interest in Search Console / GA4). Unlisted categories get `defaultDemand`. */
  defaultDemand: 0.4,
  demand: {
    "healthcare-medicine": 1,
    "writing-editing": 0.9,
    "languages-translation": 0.9,
    "finance-accounting": 0.8,
    legal: 0.8,
    "admin-support": 0.8,
    "data-collection-annotation": 0.8,
    "ai-evaluator": 0.7,
    education: 0.7,
    "software-engineering": 0.7,
    "ai-ml-data-science": 0.7,
    "design-creative": 0.6,
    "sales-marketing": 0.6,
    "consulting-business": 0.5,
    "mental-health-psychology": 0.6,
    "recruiting-hr": 0.5,
    "ai-safety-red-teaming": 0.4,
    robotics: 0.3,
    "engineering-science": 0.4,
    "defense-public-safety": 0.2,
  } as Record<string, number>,
  /** Countries that make a job relevant for a visitor language, besides "worldwide". */
  localeCountries: {
    pt: ["Brazil", "Portugal"],
    es: ["Spain", "Mexico", "Argentina", "Colombia", "Chile", "Peru", "Latin America"],
    hi: ["India"],
  } as Record<string, string[]>,
};

type ShowcaseJob = {
  slug: string;
  company: string;
  featured: boolean;
  location: string;
  remote: boolean;
  createdAt: Date;
  verifiedAt: Date | null;
  categories: string[];
};

const DAY = 86_400_000;

function score(job: ShowcaseJob, locale: string, now: number) {
  const cat = job.categories[0];
  const demand = SHOWCASE_CONFIG.demand[cat] ?? SHOWCASE_CONFIG.defaultDemand;
  const age = (now - job.createdAt.getTime()) / DAY;
  const fresh = Math.max(0, 1 - age / 30);
  const verified = job.verifiedAt && now - job.verifiedAt.getTime() <= 72 * 3_600_000 ? 1 : 0;
  const info = describeLocation(job.location, job.remote, locale);
  const wanted = SHOWCASE_CONFIG.localeCountries[locale];
  const local = wanted && info.explicitCountries.some((c) => wanted.includes(c)) ? 1 : info.worldwide ? 0.6 : 0;
  return 0.45 * demand + 0.25 * fresh + 0.2 * local + 0.1 * verified;
}

/** The showcase picks, in display order. */
export function pickShowcase<J extends ShowcaseJob>(jobs: J[], locale: string, limit: number, now = Date.now()): J[] {
  const c = SHOWCASE_CONFIG;
  const ranked = [...jobs].sort((a, b) => score(b, locale, now) - score(a, locale, now) || a.slug.localeCompare(b.slug));
  const picked: J[] = [];
  const perCompany = new Map<string, number>();
  const perCat = new Map<string, number>();
  const catOf = (j: J) => j.categories[0] ?? "other";

  const take = (j: J) => {
    picked.push(j);
    perCompany.set(j.company, (perCompany.get(j.company) ?? 0) + 1);
    perCat.set(catOf(j), (perCat.get(catOf(j)) ?? 0) + 1);
  };

  for (const j of ranked.filter((x) => x.featured).slice(0, c.maxFeatured)) if (picked.length < limit) take(j);
  // Passes from strict to lenient: the caps hold while enough variety exists, and loosen (company first)
  // only when the catalogue is too small to fill the block otherwise.
  const passes = [
    { company: c.perCompany, category: c.perCategory },
    { company: c.perCompany + 1, category: c.perCategory },
    { company: c.perCompany + 2, category: c.perCategory },
    { company: Infinity, category: Infinity },
  ];
  for (const pass of passes) {
    for (const j of ranked) {
      if (picked.length >= limit || picked.includes(j)) continue;
      const cat = catOf(j);
      const catCap = c.limited.includes(cat) ? Math.min(1, pass.category) : pass.category;
      if ((perCompany.get(j.company) ?? 0) >= pass.company || (perCat.get(cat) ?? 0) >= catCap) continue;
      take(j);
    }
  }
  return picked;
}

/** Whole list with the showcase picks first, the rest in its original order. */
export function withShowcaseFirst<J extends ShowcaseJob>(jobs: J[], locale: string, limit = 6): J[] {
  const top = pickShowcase(jobs, locale, limit);
  const set = new Set(top);
  return [...top, ...jobs.filter((j) => !set.has(j))];
}
