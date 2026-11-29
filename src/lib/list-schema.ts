/**
 * JSON-LD for the Tech & Startups and Worldwide lists (SEO-09): CollectionPage + ItemList of the roles on the page, and a
 * FAQPage built from the same question/answer pairs the page prints (the markup must equal the visible text).
 */
export type ListItem = { url: string; name: string };
export type Faq = { q: string; a: string };

export function collectionPageJsonLd(p: { name: string; url: string; total: number; page: number; pageSize: number; items: ListItem[]; dateModified: Date | null }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: p.name,
    url: p.url,
    ...(p.dateModified && { dateModified: p.dateModified.toISOString() }),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: p.total,
      itemListElement: p.items.map((it, i) => ({ "@type": "ListItem", position: (p.page - 1) * p.pageSize + i + 1, url: it.url, name: it.name })),
    },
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
  const parts = items.map((x) => `${x.label} (${x.n})`);
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(parts);
  } catch {
    return parts.join(", ");
  }
}

type TechFaqCopy = { qCount: string; aCount: (n: number, date: string) => string; qSource: string; aSource: string; qChecked: string; aChecked: (date: string) => string; qRegions: string; aRegions: (ww: number, latam: number, eu: number) => string };

/** Tech & Startups list FAQ: open count, sources, checking cadence and regions; questions needing a missing number are left out. */
export function techListFaq(c: TechFaqCopy, d: { total: number; checked: string | null; region: Record<string, number> }): Faq[] {
  const out: Faq[] = [];
  if (d.checked && d.total > 0) out.push({ q: c.qCount, a: c.aCount(d.total, d.checked) });
  out.push({ q: c.qSource, a: c.aSource });
  if (d.checked) out.push({ q: c.qChecked, a: c.aChecked(d.checked) });
  if ((d.region.WW ?? 0) > 0) out.push({ q: c.qRegions, a: c.aRegions(d.region.WW ?? 0, d.region.LATAM ?? 0, d.region.EU ?? 0) });
  return out;
}

type WorldFaqCopy = Pick<TechFaqCopy, "qChecked" | "aChecked"> & {
  worldCountQ: string; worldCountA: (n: number, date: string, hybrid: number, onsite: number, remote: number) => string;
  worldSourceQ: string; worldSourceA: string; worldCountriesQ: string; worldCountriesA: (list: string) => string;
};

/** Worldwide list FAQ: open count by work mode, sources, checking cadence and the top three countries. */
export function worldListFaq(c: WorldFaqCopy, d: { total: number; checked: string | null; mode: Record<string, number>; topCountries: { label: string; n: number }[] }, locale: string): Faq[] {
  const out: Faq[] = [];
  if (d.checked && d.total > 0) out.push({ q: c.worldCountQ, a: c.worldCountA(d.total, d.checked, d.mode.hybrid ?? 0, d.mode.onsite ?? 0, d.mode.remote ?? 0) });
  out.push({ q: c.worldSourceQ, a: c.worldSourceA });
  if (d.checked) out.push({ q: c.qChecked, a: c.aChecked(d.checked) });
  if (d.topCountries.length > 0) out.push({ q: c.worldCountriesQ, a: c.worldCountriesA(countedList(d.topCountries.slice(0, 3), locale)) });
  return out;
}
