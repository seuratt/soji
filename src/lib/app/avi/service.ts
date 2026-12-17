import type { Account } from "@/lib/app/account";
import type { Entitlement } from "@/lib/app/entitlements";
import { appDb } from "@/lib/app/db";
import { getAppSettings } from "@/lib/app/settings";
import { matchLevel, type MatchLevel } from "@/lib/app/onda-a";
import { scoreWorldRow, worldTerms, hasWorldTerms } from "@/lib/app/world-score";
import { scoringProfile } from "@/lib/app/profession-text";
import { asSeniority, levelGap } from "@/lib/app/profile-wizard";
import { missingLanguages } from "@/lib/app/jobs-feed";
import { wdb } from "@/lib/world/db";
import { storeWorldRole, type WorldInput } from "@/lib/world/store";
import { AVI_LIMITS, aviOn } from "./core";
import { readJobLink, type AtsRef, type LinkError, type ReadDeps } from "./read-link";

/**
 * Avi agent · database side of "Colar link" (SPEC_AVI_AGENTE 2026-12-17). Pro only, 30 links a day. The role joins the
 * Worldwide base (source "web" roles stay noindex, see role-pages rules) and the person's Avi finds; the card shows the
 * free match level, the level and language notes, and whether the company can be followed.
 */
export type AviCard = {
  jobRef: string;
  slug: string;
  title: string;
  company: string;
  location: string;
  url: string;
  level: MatchLevel | null;
  levelGap: boolean;
  missingLangs: string[];
  follow: { ats: AtsRef["ats"]; board: string } | null;
};
export type PasteError = LinkError | "off" | "pro_only" | "daily_cap" | "store_full" | "invalid";

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export async function aviFor(account: Pick<Account, "email"> | null): Promise<boolean> {
  return aviOn(await getAppSettings(), account);
}

/** Lisbon is close enough to UTC for a daily cap: the day starts at 00:00 UTC. */
const dayStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** Stores the role (or finds its twin already stored) and returns its slug. */
async function storeRole(job: WorldInput, now: Date): Promise<string | "full"> {
  const outcome = await storeWorldRole({ primary: job, title: job.title, countries: job.countries, location: job.location, postedAt: job.postedAt ?? null, variants: null }, now);
  if (outcome === "full") return "full";
  const db = wdb();
  const own = await db.worldJob.findUnique({ where: { externalId: job.id }, select: { slug: true } });
  if (own) return own.slug;
  // "duplicate": the same role was already in the base under another address.
  const twin = await db.worldJob.findFirst({ where: { company: job.company.slice(0, 160), title: job.title.slice(0, 300), closedAt: null }, select: { slug: true }, orderBy: { lastSeenAt: "desc" } });
  return twin?.slug ?? "full";
}

/** The free match level and notes for one role, from the person's profile (null level without a usable profile). */
export async function fitFor(accountId: string, job: { title: string; company: string; description: string }) {
  const [p, skills] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().proSkill.findMany({ where: { accountId }, select: { name: true } }),
  ]);
  if (!p) return { level: null, levelGap: false, missingLangs: [] as string[] };
  const terms = worldTerms(scoringProfile(p), skills.map((s) => s.name));
  const score = hasWorldTerms(terms) ? scoreWorldRow({ title: job.title, company: job.company, translation: { description: job.description } }, terms) : null;
  const speaks = new Set(arr<{ code?: string }>(p.languages).map((l) => l.code).filter((c): c is string => !!c));
  return {
    level: hasWorldTerms(terms) ? (matchLevel(score) ?? "weak") : null,
    levelGap: !!levelGap(job.title, asSeniority(p.seniority)),
    missingLangs: missingLanguages(job.title, speaks),
  };
}

export async function pasteLink(
  account: Pick<Account, "id" | "email">,
  ent: Pick<Entitlement, "paid" | "readOnly">,
  raw: unknown,
  now = new Date(),
  deps: ReadDeps = {},
): Promise<{ ok: true; card: AviCard } | { ok: false; error: PasteError }> {
  if (!(await aviFor(account))) return { ok: false, error: "off" };
  if (!ent.paid || ent.readOnly) return { ok: false, error: "pro_only" };
  if (typeof raw !== "string" || raw.length > 1000 || !raw.trim()) return { ok: false, error: "invalid" };
  const today = await appDb().aviFind.count({ where: { accountId: account.id, origin: "link", createdAt: { gte: dayStart(now) } } });
  if (today >= AVI_LIMITS.linksPerDay) return { ok: false, error: "daily_cap" };
  const read = await readJobLink(raw, { ...deps, now });
  if (!read.ok) return { ok: false, error: read.error };
  const slug = await storeRole(read.job, now);
  if (slug === "full") return { ok: false, error: "store_full" };
  const jobRef = `world:${slug}`;
  const fit = await fitFor(account.id, read.job);
  const data = { title: read.job.title.slice(0, 300), company: read.job.company.slice(0, 160), url: read.job.url.slice(0, 1000), level: fit.level };
  await appDb().aviFind.upsert({
    where: { accountId_jobRef: { accountId: account.id, jobRef } },
    create: { accountId: account.id, origin: "link", jobRef, ...data },
    update: data,
  });
  return {
    ok: true,
    card: {
      jobRef, slug, title: read.job.title, company: read.job.company, location: read.job.location, url: read.job.url, ...fit,
      follow: read.ats ? { ats: read.ats.ats, board: read.ats.board } : null,
    },
  };
}
