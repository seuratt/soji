import type { AppSettings } from "@/lib/app/settings";

/**
 * Avi agent (SPEC_AVI_AGENTE_2026-12-17, Pedro's polls of 17/12): the Avi finds jobs and prepares applications; it never
 * applies for anyone. v1: paste a job link (Pro, 30 a day), follow companies (Pro, 25), web search outside our base
 * (2 credits on every plan, back on a technical failure or fewer than 3 good matches) and assisted applying (answers come
 * with the letter + message, same credit). Switch `avi_agent` (off · preview e-mails · on). Pure rules here; DB in service.ts.
 */
export const AVI_LIMITS = { linksPerDay: 30, follows: 25, minGood: 3 } as const;

export function aviOn(
  settings: Pick<AppSettings, "aviAgent" | "aviAgentPreview">,
  account: { email?: string | null } | null,
  opts: { env?: string } = {},
): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && process.env.SOJI_DEV_AVI === "on") return true;
  if (settings.aviAgent === "on") return true;
  if (settings.aviAgent === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return !!email && settings.aviAgentPreview.includes(email);
  }
  return false;
}

/** A search gives its 2 credits back when fewer than `AVI_LIMITS.minGood` jobs reach a good match. */
export const searchRefunds = (good: number) => good < AVI_LIMITS.minGood;

/** Next weekly search: 7 days after the last one (the cron runs it at the first tick after this). */
export const nextWeekly = (from: Date) => new Date(from.getTime() + 7 * 86_400_000);
