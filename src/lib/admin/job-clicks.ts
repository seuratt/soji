import { prisma } from "@/lib/prisma";
import { worldEnabled, wdb } from "@/lib/world/db";
import { lisbonWeekKey } from "@/lib/tech-jobs/week";

/**
 * "Apply on the company's site" clicks per role, for the admin Vagas tab. Tech & Startups (/go/tech) and Worldwide (/go/world)
 * both record into TechJobApply (one row per person, role and Lisbon week; a repeat in the same week is not stored again).
 * The jobId is a TechJob id or a WorldJob id: the row tells which by where the id is found. Only roles with clicks are listed;
 * the Worldwide store has millions of roles, so "all roles" stays on the public list.
 */
export type JobClickRow = {
  id: string;
  section: "tech" | "world" | "unknown";
  title: string;
  company: string;
  slug: string | null;
  closed: boolean;
  total: number;
  week: number;
  accounts: number;
};

/** Roles read per call: the most clicked first. Enough for an admin table; the totals above it count every row. */
const TOP = 300;

export async function jobClickStats(now = new Date()) {
  const week = lisbonWeekKey(now);
  const [all, thisWeek, withAccount] = await Promise.all([
    prisma.techJobApply.groupBy({ by: ["jobId"], _count: { _all: true }, orderBy: { _count: { jobId: "desc" } }, take: TOP }),
    prisma.techJobApply.groupBy({ by: ["jobId"], where: { weekKey: week }, _count: { _all: true } }),
    prisma.techJobApply.groupBy({ by: ["jobId"], where: { accountId: { not: null } }, _count: { _all: true } }),
  ]);
  const ids = all.map((r) => r.jobId);
  const weekBy = new Map(thisWeek.map((r) => [r.jobId, r._count._all]));
  const accBy = new Map(withAccount.map((r) => [r.jobId, r._count._all]));

  const tech = ids.length
    ? await prisma.techJob.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, title: true, company: true, closedAt: true } })
    : [];
  const techIds = new Set(tech.map((t) => t.id));
  const rest = ids.filter((id) => !techIds.has(id));
  // Primary-key lookups only (never a scan of the world table); an unreachable world store leaves those rows "unknown".
  let world: { id: string; slug: string; title: string; company: string; closedAt: Date | null }[] = [];
  let worldOk = true;
  if (rest.length && worldEnabled()) {
    world = await wdb().worldJob.findMany({ where: { id: { in: rest } }, select: { id: true, slug: true, title: true, company: true, closedAt: true } })
      .catch(() => { worldOk = false; return []; });
  }
  const meta = new Map<string, { section: JobClickRow["section"]; slug: string; title: string; company: string; closedAt: Date | null }>();
  for (const t of tech) meta.set(t.id, { section: "tech", ...t });
  for (const w of world) meta.set(w.id, { section: "world", ...w });

  const rows: JobClickRow[] = all.map((r) => {
    const m = meta.get(r.jobId);
    return {
      id: r.jobId,
      section: m?.section ?? "unknown",
      title: m?.title ?? "Vaga apagada ou indisponível",
      company: m?.company ?? "—",
      slug: m?.slug ?? null,
      closed: Boolean(m?.closedAt),
      total: r._count._all,
      week: weekBy.get(r.jobId) ?? 0,
      accounts: accBy.get(r.jobId) ?? 0,
    };
  });

  const sum = (section: JobClickRow["section"], k: "total" | "week") => rows.filter((r) => r.section === section).reduce((n, r) => n + r[k], 0);
  return {
    week,
    rows,
    worldOk,
    /** True when more roles have clicks than the table reads. */
    truncated: all.length >= TOP,
    totals: {
      tech: { total: sum("tech", "total"), week: sum("tech", "week"), roles: rows.filter((r) => r.section === "tech").length },
      world: { total: sum("world", "total"), week: sum("world", "week"), roles: rows.filter((r) => r.section === "world").length },
    },
  };
}
