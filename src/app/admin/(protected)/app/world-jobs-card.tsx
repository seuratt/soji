import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { worldEnabled, wdb } from "@/lib/world/db";
import { openWorldCountCached, worldFacetCounts, worldLastChecked } from "@/lib/world/queries";
import { WORLD_LIST } from "@/lib/world/copy";
import { BigStats, Facts, PassList, lisbonWhen } from "./jobs-card-parts";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT").format(n);

/**
 * Worldwide Jobs at a glance, beside Tech & Startups: open roles, by work mode, last check and crawl passes. Every number is
 * read from the snapshots the VPS writes every 10 minutes (one primary-key lookup each): never a count of the world table
 * from a page (2026-11-30 / 12-01 incidents). Clicks come in from the caller (same TechJobApply rows as Tech & Startups).
 */
export async function WorldJobsCard({ clicks }: { clicks: { week: number; total: number; roles: number; weekKey: string; truncated: boolean } }) {
  const on = worldEnabled();
  const [open, facets, checked, states] = on
    ? await Promise.all([
      openWorldCountCached().catch(() => null),
      worldFacetCounts().catch(() => null),
      worldLastChecked().catch(() => null),
      wdb().worldCrawlState.findMany({ where: { lastPassAt: { not: null } }, select: { source: true, lastPassAt: true }, orderBy: { source: "asc" }, take: 20 }).catch(() => []),
    ])
    : [null, null, null, []];
  return <section id="world-jobs" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Worldwide"
    description="Vagas remotas, híbridas e presenciais de todo o mundo, numa base própria na VPS. Os números vêm dos resumos que a VPS calcula de 10 em 10 minutos."
    action={<StatusPill tone={on ? "success" : "warning"}>{on ? "Ligado" : "Base indisponível"}</StatusPill>}>
    <BigStats items={[
      { label: "Vagas abertas", value: open == null ? "—" : fmt(open), note: open == null ? "resumo ainda não calculado" : undefined },
      { label: `Cliques ${clicks.weekKey}`, value: clicks.week, note: `total ${clicks.total}${clicks.truncated ? "+" : ""} em ${clicks.roles} vagas` },
      { label: "Com salário", value: facets ? fmt(facets.salary) : "—", note: facets ? `${fmt(facets.visa)} com visto` : undefined },
    ]} />
    <Facts items={[
      { label: "Remotas · híbridas · presenciais", value: facets ? `${fmt(facets.mode.remote ?? 0)} · ${fmt(facets.mode.hybrid ?? 0)} · ${fmt(facets.mode.onsite ?? 0)}` : "—" },
      { label: "Última vaga confirmada no site da empresa", value: lisbonWhen(checked) },
    ]} />
    <PassList states={states} />
    <p className="border-t pt-3 text-sm"><a href={WORLD_LIST} target="_blank" rel="noreferrer" className="underline underline-offset-4">Ver todas as vagas no site</a></p>
  </SectionCard></section>;
}
