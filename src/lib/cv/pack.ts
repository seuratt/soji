import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parsePrefs } from "./prefs";
import { parseWizard } from "./wizard";
import { profileTerms } from "./relevance";
import { buildMarketPool } from "./market/pool";
import { verifyTop } from "./market/pool";

/** A verified role outside SOJI, as kept in the pack. `verifiedAt` is the moment the live check passed; `hidden` is set by the owner in the admin. */
export type PackJob = {
  id: string;
  source: string;
  title: string;
  company: string;
  url: string;
  applyUrl?: string;
  location: string;
  workplace?: "remote" | "hybrid" | "onsite";
  countries: string[] | "worldwide";
  postedAt: string | null;
  description: string;
  salary?: string;
  attribution: { name: string; url: string };
  verifiedAt: string;
  hidden?: boolean;
};

/** Facts computed from the verified roles. Nothing here comes from a model. */
export type PackSummary = {
  checkedAt: string;
  total: number;
  worldwide: number;
  sources: { name: string; url: string; count: number }[];
  /** Words of the person's own CV that appear in these roles, most frequent first. */
  topTerms: { term: string; count: number }[];
  salaries: { title: string; company: string; salary: string; source: string }[];
};

export const PACK_STATUS = ["BUILDING", "READY", "DELIVERED", "REJECTED"] as const;
export const PACK_DAYS_TO_REPORT = 7;
const DAY = 86_400_000;

export const packJobs = (pack: { jobs: unknown } | null): PackJob[] => (Array.isArray(pack?.jobs) ? (pack!.jobs as PackJob[]) : []);
export const visibleJobs = (pack: { jobs: unknown } | null) => packJobs(pack).filter((j) => !j.hidden);
/** The roles to show: the ones the analysis picked, in its order and with its reason, or (no analysis yet) the best 20 by score. */
export function shownJobs(pack: { jobs: unknown } | null, selection: { jobId: string; fit: number; why: string }[] | undefined) {
  const jobs = visibleJobs(pack);
  // No analysis yet (admin preview): the best 20 by score. An analysis that picked nothing means nothing fits.
  if (!selection) return jobs.slice(0, 20).map((job) => ({ job, fit: null as number | null, why: null as string | null }));
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return selection.flatMap((x) => (byId.has(x.jobId) ? [{ job: byId.get(x.jobId) as PackJob, fit: x.fit, why: x.why as string | null }] : [])).slice(0, 20);
}

export const reportDeadline = (deliveredAt: Date) => new Date(deliveredAt.getTime() + PACK_DAYS_TO_REPORT * DAY);

/** The compact facts about the verified roles. Counts and quotes only; a salary is shown only when the source published one. */
export function summarize(jobs: PackJob[], profileText: string, now = new Date()): PackSummary {
  const terms = profileTerms(profileText);
  const counts = new Map<string, number>();
  for (const j of jobs) {
    const words = new Set(`${j.title} ${j.description}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) ?? []);
    for (const w of words) {
      const stem = w.replace(/(ing|ers|er|ed|es|s)$/, "");
      if (terms.has(stem)) counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }
  const bySource = new Map<string, { name: string; url: string; count: number }>();
  for (const j of jobs) {
    const cur = bySource.get(j.attribution.name) ?? { name: j.attribution.name, url: j.attribution.url, count: 0 };
    cur.count += 1;
    bySource.set(j.attribution.name, cur);
  }
  return {
    checkedAt: now.toISOString(),
    total: jobs.length,
    worldwide: jobs.filter((j) => j.countries === "worldwide").length,
    sources: [...bySource.values()].sort((a, b) => b.count - a.count),
    topTerms: [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([term, count]) => ({ term, count })),
    salaries: jobs.filter((j) => j.salary).slice(0, 8).map((j) => ({ title: j.title, company: j.company, salary: j.salary as string, source: j.attribution.name })),
  };
}

/**
 * Builds (or rebuilds) the Market Match pack of a request: public sources -> only roles open to the chosen countries and about the CV's
 * subjects -> each one checked live. A failure never throws: the pack is left READY with whatever was verified and the reason in `sources`.
 */
export async function buildPack(cvId: string, opts: { rebuild?: boolean } = {}) {
  const row = await prisma.cvReview.findUnique({ where: { id: cvId } });
  if (!row) return null;
  let pack = await prisma.cvPack.findUnique({ where: { cvId } });
  if (pack && !opts.rebuild) return pack;
  pack = pack
    ? await prisma.cvPack.update({ where: { cvId }, data: { status: "BUILDING", jobs: Prisma.DbNull, summary: Prisma.DbNull, sources: Prisma.DbNull, verifiedAt: null, deliveredAt: null } })
    : await prisma.cvPack.create({ data: { cvId, token: randomBytes(24).toString("hex"), status: "BUILDING" } });

  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  const profile = row.extractedText ?? "";
  try {
    if (!prefs) throw new Error("no wizard answers: the countries and roles are unknown");
    const types = parseWizard(row.wizard).jobTypes;
    const pool = await buildMarketPool({ prefs, targetField: row.targetField, profileText: profile, types });
    const verified = await verifyTop(pool.candidates, { max: 40, concurrency: 4 });
    const jobs: PackJob[] = verified.map((v) => ({
      id: v.job.id,
      source: v.job.source,
      title: v.job.title,
      company: v.job.company,
      url: v.job.url,
      applyUrl: v.job.applyUrl,
      location: v.job.location,
      workplace: v.job.workplace ?? "remote",
      countries: v.job.countries,
      postedAt: v.job.postedAt,
      description: v.job.description.slice(0, 4000),
      salary: v.job.salary,
      attribution: v.job.attribution,
      verifiedAt: v.check.checkedAt,
    }));
    return await prisma.cvPack.update({
      where: { cvId },
      data: { status: "READY", jobs: jobs as unknown as Prisma.InputJsonValue, sources: pool.perSource as unknown as Prisma.InputJsonValue, summary: summarize(jobs, profile) as unknown as Prisma.InputJsonValue, verifiedAt: new Date() },
    });
  } catch (e) {
    const why = e instanceof Error ? e.message : "unknown";
    console.error("cv pack build failed", why);
    return prisma.cvPack.update({ where: { cvId }, data: { status: "READY", jobs: [] as unknown as Prisma.InputJsonValue, sources: { error: why.slice(0, 300) } } });
  }
}

/** What the runner gets: every verified role (short text, no links, no verification details) to compare with the CV, rank and write messages for. */
export function agentMarket(pack: { jobs: unknown } | null) {
  return { jobs: visibleJobs(pack).slice(0, 40).map((j) => ({ id: j.id, title: j.title, company: j.company, location: `${j.location}${j.workplace && j.workplace !== "remote" ? ` (${j.workplace === "hybrid" ? "hybrid" : "on-site"})` : ""}`, description: j.description.slice(0, 3500) })) };
}

/** Extra facts for validateAnalysis in the admin: the roles the messages were written for. */
export async function packValidationCtx(cvId: string) {
  const given = visibleJobs(await prisma.cvPack.findUnique({ where: { cvId } })).slice(0, 40);
  return { extraSourceText: given.map((j) => `${j.title} ${j.company} ${j.description}`).join("\n"), allowedJobIds: given.map((j) => j.id) };
}

export async function deliverPack(cvId: string) {
  const r = await prisma.cvPack.updateMany({ where: { cvId, status: "READY" }, data: { status: "DELIVERED", deliveredAt: new Date() } });
  return r.count > 0;
}
