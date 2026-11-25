/** Public paths of the Tech & Startups section ("en" has no prefix, like the rest of the site). */
const prefix = (locale: string) => (locale === "en" ? "" : `/${locale}`);
export const TECH_LIST = "/jobs/tech-startups";
export const techListPath = (locale: string) => `${prefix(locale)}${TECH_LIST}`;
export const techPath = (locale: string, slug: string) => `${prefix(locale)}${TECH_LIST}/${slug}`;
