import { cache } from "react";
import { prisma } from "@/lib/prisma";

/**
 * Tech & Startups switches (AppSetting in MySQL, like the site's other switches). Both OFF by default:
 * - tech_jobs_public: the section and its pages exist for the public (otherwise 404 except for a signed-in admin preview).
 * - tech_jobs_limit: the soft weekly counter shows its screens (spec §15: only once Pro payments are live).
 */
export const TECH_PUBLIC_KEY = "tech_jobs_public";
export const TECH_LIMIT_KEY = "tech_jobs_limit";

export const getTechSettings = cache(async () => {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: [TECH_PUBLIC_KEY, TECH_LIMIT_KEY] } } }).catch(() => []);
  const on = (k: string) => rows.find((r) => r.key === k)?.value === "true";
  return { publicOn: on(TECH_PUBLIC_KEY), limitOn: on(TECH_LIMIT_KEY) };
});

/** Weekly soft limits (spec §15): anonymous 3, free account 5, Pro unlimited. Past the limit the link still works. */
export const TECH_LIMITS = { anon: 3, free: 5 } as const;
