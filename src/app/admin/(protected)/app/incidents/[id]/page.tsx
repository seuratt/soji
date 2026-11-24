import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INCIDENT_STATES, readIncident } from "@/lib/admin/incidents";
import { inboxHref, label, states } from "@/lib/admin/support-inbox-config";
import { linkTicketAction, resendIncidentAction, unlinkTicketAction, updateIncidentAction } from "../../../../incident-actions";

export const dynamic = "force-dynamic";
const pill = (resolved: boolean) => resolved ? "text-neutral-700 dark:text-neutral-300" : "text-amber-900 dark:text-amber-300";
const when = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });
const ref = (id: string) => `SA-${id.slice(-8)}`;
const feedback: Record<string, string> = {
  created: "Incidente aberto.", linked: "Pedido associado.", unlinked: "Pedido retirado do incidente.",
  not_found: "Pedido não encontrado. Usa a referência SA-xxxxxxxx.", other_incident: "Esse pedido já pertence a outro incidente.",
  closed: "O incidente está resolvido: o histórico fica, mas já não aceita alterações.", invalid: "Confirma o estado e, para publicar, pelo menos uma mensagem.",
  changed: "O incidente mudou entretanto.",
};
const area = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export default async function IncidentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ r?: string; n?: string; f?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const incident = await readIncident(id);
  if (!incident) notFound();
  const open = incident.status !== "RESOLVED";
  const message = q.r === "saved" ? `Atualização registada.${q.n ? ` Avisos enviados: ${q.n}.` : ""}${q.f && q.f !== "0" ? ` Falharam ${q.f}; usa «Reenviar» mais tarde.` : ""}` : q.r ? feedback[q.r] : undefined;
  return (
    <div lang="pt-PT" className="flex flex-col gap-6">
      <Link href="/admin/app/incidents" prefetch={false} className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm underline underline-offset-4">
        <ArrowLeft className="size-4" aria-hidden /> Voltar a Incidentes
      </Link>
      <PageHeader title={incident.title} description={`Responsável ${incident.ownerEmail} · início ${when.format(incident.startedAt)}${incident.resolvedAt ? ` · resolvido ${when.format(incident.resolvedAt)}` : ""}`}
        actions={<StatusPill tone={open ? "warning" : "neutral"} className={pill(!open)}>{INCIDENT_STATES[incident.status as keyof typeof INCIDENT_STATES] ?? incident.status}</StatusPill>} className="[&_h1]:wrap-anywhere" />
      {message && <p role="status" className="text-sm font-medium">{message}</p>}
      {incident.description && <SectionCard title="Descrição interna"><p className="whitespace-pre-wrap text-sm wrap-anywhere">{incident.description}</p></SectionCard>}

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Pedidos associados" description={`${incident.tickets.length} pedidos · ${incident.affected} pessoas com conta afetadas`}>
          {incident.tickets.length ? <ul className="divide-y text-sm">{incident.tickets.map((t) => <li key={t.ticketId} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="grid gap-0.5">
              <Link href={inboxHref(undefined, t.ticketId)} prefetch={false} className="font-medium underline underline-offset-4 wrap-anywhere">{ref(t.ticketId)} · {t.ticket.subject}</Link>
              <span className="text-xs text-muted-foreground">{label(states, t.ticket.status)}{t.ticket.accountId ? "" : " · pedido externo, sem aviso na App"}</span>
            </span>
            {open && <form action={unlinkTicketAction}><input type="hidden" name="id" value={incident.id} /><input type="hidden" name="ticket" value={t.ticketId} />
              <Button type="submit" variant="ghost" size="sm" className="min-h-10">Retirar</Button></form>}
          </li>)}</ul> : <p className="text-sm text-muted-foreground">Ainda sem pedidos associados.</p>}
          {open && <form action={linkTicketAction} className="mt-3 flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={incident.id} />
            <div className="grid gap-1.5"><Label htmlFor="inc-ticket">Referência do pedido</Label><Input id="inc-ticket" name="ticket" required placeholder="SA-1234abcd" className="w-48" /></div>
            <Button type="submit" variant="outline" className="min-h-10">Associar</Button>
          </form>}
        </SectionCard>

        {open && <SectionCard title="Nova atualização" description={incident.canPublish ? "A mensagem pública só chega a quem tem um pedido associado (aviso no topo da App e no sino). Nunca mostra outros pedidos." : "Podes mudar o estado e registar notas. Publicar para as pessoas afetadas precisa de pilot:admin."}>
          <form action={updateIncidentAction} className="grid gap-3">
            <input type="hidden" name="id" value={incident.id} />
            <div className="grid gap-1.5"><Label htmlFor="inc-status">Estado</Label>
              <select id="inc-status" name="status" defaultValue={incident.status} className="min-h-10 rounded-md border border-input bg-background px-2 text-sm">
                {Object.entries(INCIDENT_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></div>
            <div className="grid gap-1.5"><Label htmlFor="inc-note">Nota interna (opcional)</Label><Input id="inc-note" name="note" maxLength={500} /></div>
            {incident.canPublish && <fieldset className="grid gap-2 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">Mensagem pública (versão {incident.version + 1})</legend>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="publish" className="mt-0.5 size-4" /> Publicar e avisar as pessoas afetadas</label>
              {(["publicPt", "publicEn", "publicEs"] as const).map((k) => <div key={k} className="grid gap-1.5">
                <Label htmlFor={`inc-${k}`}>{{ publicPt: "Português", publicEn: "Inglês", publicEs: "Espanhol" }[k]}</Label>
                <textarea id={`inc-${k}`} name={k} maxLength={300} rows={2} defaultValue={incident[k] ?? ""} className={area} />
              </div>)}
            </fieldset>}
            <ConfirmSubmit message="Registar esta atualização? Se marcaste «Publicar», as pessoas afetadas recebem o aviso.">Guardar atualização</ConfirmSubmit>
          </form>
          {incident.canPublish && incident.version > 0 && <form action={resendIncidentAction} className="mt-3 border-t pt-3">
            <input type="hidden" name="id" value={incident.id} />
            <p className="mb-2 text-xs text-muted-foreground">Versão {incident.version}: {incident.noticesForVersion} de {incident.affected} pessoas avisadas. Reenviar só chega a quem ainda não recebeu esta versão.</p>
            <ConfirmSubmit message="Reenviar a versão atual a quem ainda não a recebeu?">Reenviar</ConfirmSubmit>
          </form>}
        </SectionCard>}
      </div>

      <SectionCard title="Histórico">
        <ul className="divide-y text-sm">{incident.updates.map((u) => <li key={u.id} className="grid gap-1 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={u.status === "RESOLVED" ? "neutral" : "warning"} className={pill(u.status === "RESOLVED")}>{INCIDENT_STATES[u.status as keyof typeof INCIDENT_STATES] ?? u.status}</StatusPill>
            {u.published && <span className="text-xs font-medium">Mensagem v{u.version} publicada · {u.notified} avisos</span>}
          </div>
          {u.note && <p className="wrap-anywhere">{u.note}</p>}
          <span className="text-xs text-muted-foreground">{u.byEmail} · <time dateTime={u.createdAt.toISOString()}>{when.format(u.createdAt)}</time></span>
        </li>)}</ul>
      </SectionCard>
    </div>
  );
}
