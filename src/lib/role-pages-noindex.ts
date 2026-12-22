import { prisma } from "@/lib/prisma";

/**
 * Switch "role_pages_noindex" (PLANO_NOINDEX_VAGAS_WORLD_TECH_2026-12-14, phase 1; Pedro's poll 14/12).
 * On: every individual Worldwide and Tech & Startups role page is `noindex, follow` in every language, carries no JobPosting,
 * the two lists' ItemList names no role URLs, and the sitemaps drop the world-N files, the Tech role URLs and (2026-12-22) the
 * Worldwide and Tech lists with their country/city/visa hubs. Those lists and hubs keep their own robots rules; role/category/company
 * pages, the blog and /jobs stay as they are.
 * AppSetting row like the site's other switches; OFF unless the row says "true", so the code can deploy dark.
 * Read at most once a minute per server process: role pages render on every request and must not gain a database read per view.
 */
export const ROLE_NOINDEX_KEY = "role_pages_noindex";

export const isRoleNoindexOn = (value: string | null | undefined) => value === "true";

const TTL = 60_000;
let cached: { at: number; on: Promise<boolean> } | null = null;

export function rolePagesNoindex(now = Date.now()): Promise<boolean> {
  if (cached && now - cached.at < TTL) return cached.on;
  const on = prisma.appSetting
    .findUnique({ where: { key: ROLE_NOINDEX_KEY }, select: { value: true } })
    .then((r) => isRoleNoindexOn(r?.value))
    .catch(() => false);
  cached = { at: now, on };
  return on;
}

/** After the admin flips the switch: this process reads it again on the next request. */
export function forgetRoleNoindexSetting() {
  cached = null;
}

/** A role page is indexable (and carries JobPosting) only if its own rules allow it and the switch is off. */
export const roleIndexable = (ownRules: boolean, noindexOn: boolean) => ownRules && !noindexOn;

/**
 * Avi agent (2026-12-17): roles the Avi read from a pasted link or a web search ("web" source) join the base but are
 * never indexed, carry no JobPosting and stay out of the sitemap until they are validated (Pedro's poll 17/12).
 */
export const UNVALIDATED_SOURCES: readonly string[] = ["web"];
export const sourceIndexable = (source: string) => !UNVALIDATED_SOURCES.includes(source);

/** Robots for a role page: nothing (index) or `noindex, follow`, so links on the page are still followed. */
export const roleRobots = (indexable: boolean) => (indexable ? undefined : { index: false, follow: true });

/** Role URLs for a list's ItemList: none while the switch is on (the list page itself stays indexed). */
export const listRoleItems = <T>(items: () => T[], noindexOn: boolean): T[] | null => (noindexOn ? null : items());

/** The world-N child sitemaps named in the sitemap index: none while the switch is on. */
export const worldSitemapNames = (files: number, noindexOn: boolean) => (noindexOn ? [] : Array.from({ length: files }, (_, i) => `world-${i + 1}`));
