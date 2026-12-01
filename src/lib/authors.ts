import { SITE_NAME, SITE_URL, absoluteUrl } from "./site";
import { localizedUrl } from "./seo";

/**
 * The person who writes and reviews SOJI's guides (SEO-17, E-E-A-T). One author for now.
 * Photo: there is none yet, so pages show the initials. To use the photo, add public/authors/pedro-serra.jpg (square, at least
 * 400 px) and set `photo` to "/authors/pedro-serra.jpg": the avatar and the JSON-LD `image` pick it up.
 */
export const AUTHOR = {
  slug: "pedro-serra",
  name: "Pedro Serra",
  initials: "PS",
  photo: null as string | null,
  /** Public profiles for `sameAs` (LinkedIn when Pedro wants it shown). */
  sameAs: [] as string[],
} as const;

export const AUTHOR_PATH = `about/${AUTHOR.slug}`;

/** schema.org Person for Article.author / WebPage.reviewedBy / ProfilePage.mainEntity. `jobTitle` is the localised role. */
export function authorPerson(locale: string, jobTitle: string) {
  return {
    "@type": "Person",
    name: AUTHOR.name,
    url: localizedUrl(locale, AUTHOR_PATH),
    jobTitle,
    worksFor: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    ...(AUTHOR.photo ? { image: absoluteUrl(AUTHOR.photo) } : {}),
    ...(AUTHOR.sameAs.length ? { sameAs: AUTHOR.sameAs } : {}),
  };
}

/**
 * WebPage node naming Pedro as author and reviewer of a page, with the date the byline shows (articles, platform pages,
 * comparisons). `reviewedBy` belongs to WebPage, not Article, so it validates.
 */
export function reviewedPageJsonLd(locale: string, jobTitle: string, url: string, name: string, reviewed: Date) {
  const person = authorPerson(locale, jobTitle);
  return { "@context": "https://schema.org", "@type": "WebPage", url, name, author: person, reviewedBy: person, lastReviewed: reviewed.toISOString() };
}
