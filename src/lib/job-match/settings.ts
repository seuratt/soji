import { prisma } from "@/lib/prisma";

/**
 * Switch for the "Your match with this job" card and its line in the apply popup (IDEIAS_MARKETING_DO_CONSELHO_2026-12-05 §2).
 * AppSetting row, like the site's other switches; OFF unless the row says "true", so the code can deploy dark.
 * Read at most once a minute per server process: job pages render on every request (Worldwide, Tech) and must not gain a
 * database read per view for it.
 */
export const JOB_MATCH_KEY = "job_match_card";

export const isMatchOn = (value: string | null | undefined) => value === "true";

const TTL = 60_000;
let cached: { at: number; on: Promise<boolean> } | null = null;

export function jobMatchEnabled(now = Date.now()): Promise<boolean> {
  if (cached && now - cached.at < TTL) return cached.on;
  const on = prisma.appSetting
    .findUnique({ where: { key: JOB_MATCH_KEY }, select: { value: true } })
    .then((r) => isMatchOn(r?.value))
    .catch(() => false);
  cached = { at: now, on };
  return on;
}

/** After the admin flips the switch: this process reads it again on the next request. */
export function forgetJobMatchSetting() {
  cached = null;
}
