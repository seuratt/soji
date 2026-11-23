import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parsePrefs, type CvPrefs } from "./prefs";
import { parseWizard } from "./wizard";
import { packJobs, summarize, visibleJobs } from "./pack";
import { searchKeywords } from "./market/pool";
import { ingestCandidates, type ScoutCandidate } from "./market/scout-intake";
import { scoutOf, scoutWants, withScout } from "./scout";
import type { CvFills, ScoutState } from "./schema";

const LEASE_MS = 30 * 60_000;
/** The most roles one request keeps (the analyst is given at most this many). */
const MAX_POOL = 40;

/** What the scout is told: the kind of work, the places and the languages. No text from the CV, no name, no contact. */
export type ScoutItem = {
  id: string;
  round: number;
  brief: { field: string; searchTerms: string[]; roleTypes: string[]; countries: string[]; languages: string[]; englishLevel: string | null; workplaces: string[]; jobTypes: string[]; goal: string };
  /** Roles we already have (title and company only), so the scout looks for others. */
  have: { title: string; company: string }[];
  leaseExpiresAt: string;
};

const briefOf = (field: string, prefs: CvPrefs, workplaces: string[]): ScoutItem["brief"] => ({
  field,
  searchTerms: searchKeywords(prefs),
  roleTypes: prefs.roleTypes,
  countries: prefs.countries,
  languages: prefs.languages as string[],
  englishLevel: prefs.englishLevel,
  workplaces,
  jobTypes: prefs.jobTypes as string[],
  goal: prefs.goal,
});

/** Rounds the scout may take now. Each is leased for half an hour so a second run does not repeat the work. */
export async function claimScout(limit: number, now = new Date()): Promise<ScoutItem[]> {
  const rows = await prisma.cvReview.findMany({ where: { status: "QUEUED_PAID", tier: 2 }, select: { id: true, fills: true, prefs: true, wizard: true, targetField: true }, orderBy: { createdAt: "asc" }, take: 20 });
  const items: ScoutItem[] = [];
  for (const r of rows) {
    const state = scoutOf(r.fills);
    if (items.length >= Math.min(Math.max(limit, 1), 2) || !state || !scoutWants(state, now)) continue;
    if (state.leaseUntil && new Date(state.leaseUntil) > now) continue;
    const prefs = parsePrefs(r.prefs as Record<string, unknown> | null);
    if (!prefs) continue;
    const lease = new Date(now.getTime() + LEASE_MS);
    await prisma.cvReview.update({ where: { id: r.id }, data: { fills: withScout(r.fills, { ...state, leaseUntil: lease.toISOString() }) as unknown as Prisma.InputJsonValue } });
    const pack = await prisma.cvPack.findUnique({ where: { cvId: r.id } });
    items.push({
      id: r.id,
      round: state.round,
      brief: briefOf(r.targetField, prefs, parseWizard(r.wizard).jobTypes),
      have: visibleJobs(pack).slice(0, MAX_POOL).map((j) => ({ title: j.title, company: j.company })),
      leaseExpiresAt: lease.toISOString(),
    });
  }
  return items;
}

/** The scout's answer: its candidates go through our rules, what passes joins the request's roles, and the round is marked answered. */
export async function receiveScout(id: string, candidates: ScoutCandidate[]): Promise<{ ok: boolean; status: number; added?: number; rejected?: Record<string, number> }> {
  const row = await prisma.cvReview.findUnique({ where: { id }, select: { status: true, tier: true, fills: true, prefs: true, wizard: true, targetField: true, extractedText: true } });
  const state = scoutOf(row?.fills);
  if (!row || row.tier !== 2 || row.status !== "QUEUED_PAID" || state?.status !== "wanted") return { ok: false, status: 409 };
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  const pack = await prisma.cvPack.findUnique({ where: { cvId: id } });
  if (!prefs || !pack) return { ok: false, status: 409 };

  const existing = packJobs(pack);
  const { accepted, rejected } = await ingestCandidates({ prefs, targetField: row.targetField, profileText: row.extractedText ?? "", types: parseWizard(row.wizard).jobTypes, existing, candidates });
  const jobs = [...existing, ...accepted].slice(0, MAX_POOL + existing.filter((j) => j.hidden).length);
  if (accepted.length > 0) {
    await prisma.cvPack.update({ where: { cvId: id }, data: { jobs: jobs as unknown as Prisma.InputJsonValue, summary: summarize(visibleJobs({ jobs }), row.extractedText ?? "") as unknown as Prisma.InputJsonValue } });
  }
  const next: ScoutState = { ...state, status: "served", leaseUntil: undefined, added: state.added + accepted.length, rejected };
  await prisma.cvReview.update({ where: { id }, data: { fills: withScout(row.fills as CvFills, next) as unknown as Prisma.InputJsonValue } });
  return { ok: true, status: 200, added: accepted.length, rejected };
}
