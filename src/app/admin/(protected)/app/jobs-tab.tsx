import Link from "next/link";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { StatusPill } from "@/components/admin/status-pill";
import { jobClickStats, type JobClickRow } from "@/lib/admin/job-clicks";
import { techPath } from "@/lib/tech-jobs/paths";
import { worldPath } from "@/lib/world/copy";
import { cn } from "@/lib/utils";
import { TechJobsCard } from "./tech-jobs-card";
import { WorldJobsCard } from "./world-jobs-card";
import { JobMatchCard } from "./job-match-card";
import { RoleNoindexCard } from "./role-noindex-card";
import { ApplyViaAppCard } from "./apply-via-app-card";

const FILTERS = [
  { id: "all", label: "Todas" },
  { id: "tech", label: "Tech & Startups" },
  { id: "world", label: "Worldwide" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];
const SECTION_LABEL: Record<JobClickRow["section"], string> = { tech: "Tech", world: "Worldwide", unknown: "—" };

/** Vagas tab: Tech & Startups and Worldwide side by side, then every role that had clicks ("Candidatar no site da empresa"). */
export async function JobsTab({ section }: { section?: string }) {
  const filter: Filter = section === "tech" || section === "world" ? section : "all";
  const stats = await jobClickStats().catch(() => null);
  const rows = (stats?.rows ?? []).filter((r) => filter === "all" || r.section === filter);
  const href = (r: JobClickRow) => (r.slug ? (r.section === "tech" ? techPath("en", r.slug) : worldPath("en", r.slug)) : null);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <TechJobsCard />
        <WorldJobsCard clicks={{ weekKey: stats?.week ?? "", week: stats?.totals.world.week ?? 0, total: stats?.totals.world.total ?? 0, roles: stats?.totals.world.roles ?? 0, truncated: stats?.truncated ?? false }} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <RoleNoindexCard />
        <ApplyViaAppCard />
      </div>

      <section id="job-clicks" lang="pt-PT" className="scroll-mt-24">
        <SectionCard title="Cliques por vaga"
          description={`Cliques em «Candidatar no site da empresa». Cada pessoa conta uma vez por vaga e por semana. Só aparecem vagas com cliques${stats?.truncated ? ", as 300 mais clicadas" : ""}.`}
          action={<nav aria-label="Secção" className="inline-flex rounded-lg bg-muted p-0.5 text-sm">
            {FILTERS.map((f) => <Link key={f.id} href={`/admin/app?tab=jobs${f.id === "all" ? "" : `&section=${f.id}`}#job-clicks`} prefetch={false} aria-current={f.id === filter ? "page" : undefined}
              className={cn("rounded-md px-3 py-1 font-medium", f.id === filter ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{f.label}</Link>)}
          </nav>}>
          {!stats ? <p role="status" className="text-sm">Não foi possível ler os cliques agora.</p> : <>
            {!stats.worldOk && <p role="status" className="text-sm font-medium text-amber-900 dark:text-amber-300">A base Worldwide não respondeu: as vagas dela aparecem sem nome.</p>}
            <ResponsiveTable data={rows} rowKey={(r) => r.id} empty="Ainda sem cliques nesta secção."
              columns={[
                { key: "title", header: "Vaga", primary: true, cell: (r) => {
                  const url = href(r);
                  return <span className="grid min-w-0">
                    {url ? <a href={url} target="_blank" rel="noreferrer" className="break-words font-medium underline-offset-4 hover:underline">{r.title}</a> : <span className="break-words font-medium">{r.title}</span>}
                    <span className="text-xs text-muted-foreground">{r.company}</span>
                  </span>;
                } },
                { key: "section", header: "Secção", hideOnCard: filter !== "all", cell: (r) => SECTION_LABEL[r.section] },
                { key: "state", header: "Estado", cell: (r) => <StatusPill tone={r.closed ? "neutral" : "success"}>{r.closed ? "Fechada" : "Aberta"}</StatusPill> },
                { key: "week", header: `Semana ${stats.week}`, align: "right", className: "tabular-nums", cell: (r) => r.week || "—" },
                { key: "total", header: "Total", align: "right", className: "tabular-nums font-semibold", cell: (r) => r.total },
                { key: "accounts", header: "Com conta", align: "right", className: "tabular-nums", cell: (r) => r.accounts || "—" },
              ]} />
          </>}
        </SectionCard>
      </section>

      <JobMatchCard />
    </div>
  );
}
