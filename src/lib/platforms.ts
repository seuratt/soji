/**
 * The AI-training platforms the site writes about. One registry for the article template (S2-02), the
 * /platforms hub (S3-02) and the AI layer (S4-03). Add a platform here and its articles pick it up by slug.
 */
export type Platform = {
  id: string;
  name: string;
  /** Matched against an article slug. */
  slug: RegExp;
  /** Name used in jobs' `company` when SOJI lists roles from this platform (also the Pay Index platform name). */
  company?: string;
};

export const PLATFORMS: Platform[] = [
  { id: "handshake-ai", name: "Handshake AI", slug: /handshake/ },
  { id: "alignerr", name: "Alignerr", slug: /alignerr/ },
  { id: "dataannotation", name: "DataAnnotation", slug: /data-?annotation/ },
  { id: "outlier", name: "Outlier", slug: /outlier/ },
  { id: "mercor", name: "Mercor", slug: /mercor/, company: "Mercor" },
  { id: "micro1", name: "Micro1", slug: /micro1/, company: "Micro1" },
  { id: "prolific", name: "Prolific", slug: /prolific/ },
  { id: "remotasks", name: "Remotasks", slug: /remotasks/ },
  { id: "appen", name: "Appen", slug: /appen/ },
  { id: "toloka", name: "Toloka", slug: /toloka/ },
];

/** The platform an article is about; null for articles that cover several (or none). */
export function platformForSlug(slug: string): Platform | null {
  const hits = PLATFORMS.filter((p) => p.slug.test(slug));
  return hits.length === 1 ? hits[0] : null;
}

/** Slugs of the "is X legit"-type review articles. */
export const REVIEW_SLUG = /(legit|confiable|confiavel|scam|golpe|avis|recensioni)/;
