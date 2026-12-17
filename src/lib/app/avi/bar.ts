import type { Account } from "@/lib/app/account";
import type { Entitlement } from "@/lib/app/entitlements";
import { appDb } from "@/lib/app/db";
import { appPath, type AppLocale } from "@/lib/app/copy";
import { aiCreditState } from "@/lib/app/ai/quota";
import { creditCost } from "@/lib/app/ai/credits";
import type { MatchLevel } from "@/lib/app/onda-a";
import { AVI_LIMITS } from "./core";
import { aviFor } from "./service";

/** Data of the Avi bar on Hoje (moves to Caminho when gamification merges). Null while the switch is off for this account. */
export type AviBarData = {
  locale: AppLocale;
  pro: boolean;
  credits: number;
  searchCost: number;
  linksLeft: number;
  follows: { id: string; company: string }[];
  followsMax: number;
  weekly: boolean;
  running: string | null;
  finds: { jobRef: string; title: string; company: string; level: MatchLevel | null; why: string | null; href: string; origin: string }[];
  billingHref: string;
  jobsHref: string;
};

export async function loadAviBar(account: Account, ent: Entitlement, l: AppLocale, now = new Date()): Promise<AviBarData | null> {
  if (!(await aviFor(account))) return null;
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [credits, links, follows, prefs, running, finds] = await Promise.all([
    aiCreditState(account.id, ent, now).then((s) => s.left).catch(() => 0),
    appDb().aviFind.count({ where: { accountId: account.id, origin: "link", createdAt: { gte: day } } }),
    appDb().aviFollow.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, select: { id: true, company: true } }),
    appDb().aviPrefs.findUnique({ where: { accountId: account.id }, select: { weeklySearch: true } }),
    appDb().aviSearch.findFirst({ where: { accountId: account.id, status: { in: ["QUEUED", "RUNNING"] } }, select: { id: true } }),
    appDb().aviFind.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const jobs = appPath(l, "/jobs");
  return {
    locale: l,
    pro: ent.paid && !ent.readOnly,
    credits,
    searchCost: creditCost("SEARCH"),
    linksLeft: Math.max(0, AVI_LIMITS.linksPerDay - links),
    follows,
    followsMax: AVI_LIMITS.follows,
    weekly: !!prefs?.weeklySearch,
    running: running?.id ?? null,
    finds: finds.map((f) => ({ jobRef: f.jobRef, title: f.title, company: f.company, level: (f.level as MatchLevel | null) ?? null, why: f.why, origin: f.origin, href: `${jobs}?job=${encodeURIComponent(f.jobRef)}` })),
    billingHref: appPath(l, "/billing"),
    jobsHref: jobs,
  };
}
