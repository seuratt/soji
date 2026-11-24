import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { StatusPill } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INCIDENT_STATES, listIncidents } from "@/lib/admin/incidents";
import { inboxHref } from "@/lib/admin/support-inbox-config";
import { createIncidentAction } from "../../../incident-actions";

export const dynamic = "force-dynamic";
const pill = (resolved: boolean) => resolved ? "text-neutral-700 dark:text-neutral-300" : "text-amber-900 dark:text-amber-300";
const when = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });

export default async function IncidentsPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const [incidents, { r }] = await Promise.all([listIncidents(), searchParams]);
  return (
    <div lang="pt-PT" className="flex flex-col gap-6">
      <Link href={inboxHref()} prefetch={false} className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm underline underline-offset-4">
        <ArrowLeft className="size-4" aria-hidden /> Voltar a Suporte
      </Link>
      <PageHeader title="Incidentes" description="Agrupa pedidos sobre o mesmo problema e comunica só com quem foi afetado." />
      <SectionCard title="Abrir incidente">
        <form action={createIncidentAction} className="grid gap-3">
          <div className="grid gap-1.5"><Label htmlFor="inc-title">Título interno</Label><Input id="inc-title" name="title" required minLength={3} maxLength={160} /></div>
          <div className="grid gap-1.5"><Label htmlFor="inc-desc">Descrição interna (opcional)</Label>
            <textarea id="inc-desc" name="description" maxLength={4000} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
          {r === "invalid" && <p role="alert" className="text-sm font-medium text-destructive">Indica um título entre 3 e 160 caracteres.</p>}
          <Button type="submit" className="justify-self-start">Abrir incidente</Button>
        </form>
      </SectionCard>
      <SectionCard title="Incidentes recentes">
        <ResponsiveTable data={incidents} rowKey={(i) => i.id} empty="Sem incidentes." columns={[
          { key: "title", header: "Incidente", primary: true, className: "whitespace-normal", cell: (i) => <span className="font-medium wrap-anywhere">{i.title}</span> },
          { key: "status", header: "Estado", cell: (i) => <StatusPill tone={i.status === "RESOLVED" ? "neutral" : "warning"} className={pill(i.status === "RESOLVED")}>{INCIDENT_STATES[i.status as keyof typeof INCIDENT_STATES] ?? i.status}</StatusPill> },
          { key: "tickets", header: "Pedidos", cell: (i) => i._count.tickets },
          { key: "started", header: "Início", cell: (i) => <time dateTime={i.startedAt.toISOString()}>{when.format(i.startedAt)}</time> },
        ]} actionHeader="Ações" actions={(i) => <Button asChild variant="outline" className="min-h-11"><Link href={`/admin/app/incidents/${i.id}`} prefetch={false}>Abrir</Link></Button>} />
      </SectionCard>
    </div>
  );
}
