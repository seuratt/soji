import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { worldEnabled, wdb } from "@/lib/world/db";
import { openWorldCountCached, worldFacetCounts, worldLastChecked } from "@/lib/world/queries";
import { WORLD_LIST } from "@/lib/world/copy";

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
  const when = (d: Date | null) => (d ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(d) : "nunca");
  return <section id="world-jobs" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Worldwide"
    description="Vagas remotas, híbridas e presenciais de todo o mundo, numa base própria na VPS. Os números vêm dos resumos que a VPS calcula de 10 em 10 minutos."
    action={<StatusPill tone={on ? "success" : "warning"}>{on ? "Ligado" : "Base indisponível"}</StatusPill>}>
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      <div><dt className="text-muted-foreground">Vagas abertas</dt><dd className="font-medium">{open == null ? "— (resumo ainda não calculado)" : fmt(open)}</dd></div>
      <div><dt className="text-muted-foreground">Por modo</dt><dd className="font-medium">{facets ? `${fmt(facets.mode.remote ?? 0)} remotas · ${fmt(facets.mode.hybrid ?? 0)} híbridas · ${fmt(facets.mode.onsite ?? 0)} presenciais` : "—"}</dd></div>
      <div><dt className="text-muted-foreground">Cliques esta semana ({clicks.weekKey})</dt><dd className="font-medium">{clicks.week} · total {clicks.total}{clicks.truncated ? "+" : ""} em {clicks.roles} vagas</dd></div>
      <div><dt className="text-muted-foreground">Última vaga confirmada no site da empresa</dt><dd className="font-medium">{when(checked)}</dd></div>
      {facets && <div><dt className="text-muted-foreground">Com salário · com visto</dt><dd className="font-medium">{fmt(facets.salary)} · {fmt(facets.visa)}</dd></div>}
      <div><dt className="text-muted-foreground">Última passagem completa</dt><dd className="font-medium">{states.map((s) => `${s.source}: ${when(s.lastPassAt)}`).join(" · ") || "nunca"}</dd></div>
    </dl>
    <p className="border-t pt-3 text-sm"><a href={WORLD_LIST} target="_blank" rel="noreferrer" className="underline underline-offset-4">Ver todas as vagas no site</a></p>
  </SectionCard></section>;
}
