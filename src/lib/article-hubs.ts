import { ROLE_BY_SLUG, matchesRole, type JobRole } from "./job-roles";

/**
 * Articles that rank for list-intent searches ("virtual assistant jobs") show, at the top, how many matching roles are open
 * now and link to the hub (traffic plan S1). The map lives in code, not in the article content: article slug -> hub.
 */
export const ARTICLE_HUBS: Record<string, { kind: "role"; slug: string; messageKey?: string }> = {
  // The VA hub is mostly customer-support AI-training roles: the block says so (blog.hubBannerVa).
  "virtual-assistant-jobs-where-to-find-and-how-to-land-one-1": { kind: "role", slug: "virtual-assistant", messageKey: "hubBannerVa" },
};

type BannerJob = { englishTitle: string };

/** The block to show, or null when the article has no hub or the hub has no open role right now. */
export function articleHubBanner(articleSlug: string, jobs: BannerJob[]): { role: JobRole; count: number; href: string; messageKey: string } | null {
  const hub = ARTICLE_HUBS[articleSlug];
  const role = hub ? ROLE_BY_SLUG.get(hub.slug) : undefined;
  if (!role) return null;
  const count = jobs.filter((j) => matchesRole(role, j.englishTitle)).length;
  return count >= 1 ? { role, count, href: `/jobs/role/${role.slug}`, messageKey: hub.messageKey ?? "hubBanner" } : null;
}
