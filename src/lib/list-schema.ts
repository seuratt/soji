import { formatCount } from "./tech-jobs/copy";

/**
 * JSON-LD for the Tech & Startups and Worldwide lists (SEO-09): CollectionPage + ItemList of the roles on the page, and a
 * FAQPage built from the same question/answer pairs the page prints (the markup must equal the visible text).
 */
export type ListItem = { url: string; name: string };
export type Faq = { q: string; a: string };

/** `items: null` leaves out the ItemList (switch role_pages_noindex: no role URLs in the lists' structured data). */
export function collectionPageJsonLd(p: { name: string; url: string; total: number; page: number; pageSize: number; items: ListItem[] | null; dateModified: Date | null }) {
  const items = p.items;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: p.name,
    url: p.url,
    ...(p.dateModified && { dateModified: p.dateModified.toISOString() }),
    ...(items && {
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: p.total,
        itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: (p.page - 1) * p.pageSize + i + 1, url: it.url, name: it.name })),
      },
    }),
  };
}

export function faqPageJsonLd(faq: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** "A (3), B (2) and C (1)" in the page language. */
export function countedList(items: { label: string; n: number }[], locale: string) {
  const parts = items.map((x) => `${x.label} (${formatCount(x.n, locale)})`);
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(parts);
  } catch {
    return parts.join(", ");
  }
}

type TechFaqCopy = { qCount: string; aCount: (n: string, date: string) => string; qSource: string; aSource: string; qChecked: string; aChecked: (date: string) => string; qRegions: string; aRegions: (ww: string, latam: string, eu: string) => string };

/**
 * Tech & Startups list FAQ: open count, sources, checking cadence and regions; questions needing a missing number are left out.
 * `locale` is the language of the copy (techCopyLocale), so numbers, dates and lists never mix languages in one sentence.
 */
export function techListFaq(c: TechFaqCopy, d: { total: number; checked: string | null; region: Record<string, number> }, locale: string): Faq[] {
  const n = (x: number) => formatCount(x, locale);
  const out: Faq[] = [];
  if (d.checked && d.total > 0) out.push({ q: c.qCount, a: c.aCount(n(d.total), d.checked) });
  out.push({ q: c.qSource, a: c.aSource });
  if (d.checked) out.push({ q: c.qChecked, a: c.aChecked(d.checked) });
  if ((d.region.WW ?? 0) > 0) out.push({ q: c.qRegions, a: c.aRegions(n(d.region.WW ?? 0), n(d.region.LATAM ?? 0), n(d.region.EU ?? 0)) });
  return out;
}

type WorldFaqCopy = Pick<TechFaqCopy, "qChecked" | "aChecked"> & {
  worldCountQ: string; worldCountA: (n: string, date: string, hybrid: string, onsite: string, remote: string) => string;
  worldSourceQ: string; worldSourceA: string; worldCountriesQ: string; worldCountriesA: (list: string) => string;
  worldVisaQ: string; worldVisaA: (n: string, list: string) => string;
};

/** Worldwide list FAQ: open count by work mode, sources, checking cadence and the top three countries. */
export function worldListFaq(
  c: WorldFaqCopy,
  d: { total: number; checked: string | null; mode: Record<string, number>; topCountries: { label: string; n: number }[]; visa?: number; topVisaCountries?: { label: string; n: number }[] },
  locale: string,
): Faq[] {
  const n = (x: number) => formatCount(x, locale);
  const out: Faq[] = [];
  if (d.checked && d.total > 0) out.push({ q: c.worldCountQ, a: c.worldCountA(n(d.total), d.checked, n(d.mode.hybrid ?? 0), n(d.mode.onsite ?? 0), n(d.mode.remote ?? 0)) });
  out.push({ q: c.worldSourceQ, a: c.worldSourceA });
  if (d.checked) out.push({ q: c.qChecked, a: c.aChecked(d.checked) });
  if (d.topCountries.length > 0) out.push({ q: c.worldCountriesQ, a: c.worldCountriesA(countedList(d.topCountries.slice(0, 3), locale)) });
  // SEO-09/22: the visa question only when the live count has roles to point to.
  if (d.visa) out.push({ q: c.worldVisaQ, a: c.worldVisaA(n(d.visa), countedList((d.topVisaCountries ?? []).slice(0, 3), locale)) });
  return out;
}
