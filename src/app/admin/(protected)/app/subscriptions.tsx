import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  readAppSubscriptions, stripeDashboard, subscriptionsHref, subscriptionViews, type SubscriptionsParams, type SubscriptionView,
} from "@/lib/admin/app-subscriptions";
import { AppTabs } from "./app-tabs";

const day = new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeZone: "Europe/Lisbon" });
const when = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });
const money = (cents: number | null, currency: string | null) => cents == null || !currency ? "—"
  : new Intl.NumberFormat("pt-PT", { style: "currency", currency }).format(cents / 100);
const cadences: Record<string, string> = { MONTHLY: "Mensal", YEARLY: "Anual", OTHER: "Outra" };
const statuses: Record<string, { label: string; tone: Tone }> = {
  active: { label: "Ativa", tone: "success" }, trialing: { label: "Experimental", tone: "info" },
  past_due: { label: "Em atraso", tone: "warning" }, unpaid: { label: "Por pagar", tone: "warning" },
  canceled: { label: "Cancelada", tone: "neutral" }, incomplete: { label: "Incompleta", tone: "warning" },
  incomplete_expired: { label: "Expirada", tone: "neutral" }, paused: { label: "Em pausa", tone: "neutral" },
};
const invoiceKinds: Record<string, string> = {
  PAID: "Paga", ZERO: "Fatura de 0", RECOVERED: "Paga após falha", FAILED: "Falhou", RETRY: "Nova tentativa falhou",
  ONE_OFF: "Cobrança avulsa", OPEN: "Em aberto",
};
const contrast: Partial<Record<Tone, string>> = {
  neutral: "text-neutral-700 dark:text-neutral-300", info: "text-blue-800 dark:text-blue-300",
  success: "text-green-800 dark:text-green-300", warning: "text-amber-900 dark:text-amber-300",
};

export async function AppSubscriptions({ params, canViewSupport, canViewAccounts, canConfigure = false }: { params: SubscriptionsParams; canViewSupport: boolean; canViewAccounts: boolean; canConfigure?: boolean }) {
  const data = await readAppSubscriptions(params);
  const { filters } = data;
  return (
    <div lang="pt-PT" className="flex min-w-0 flex-col gap-4">
      <PageHeader title="Subscrições e pagamentos" description="Estado vindo do Stripe (webhook). PRO oferecido, trials e acessos de teste não aparecem aqui." />
      <AppTabs current="subscriptions" canViewSupport={canViewSupport} canViewAccounts={canViewAccounts} canViewSubscriptions canConfigure={canConfigure} />
      <nav aria-label="Filas de subscrições" className="flex flex-wrap gap-2">
        {(Object.keys(subscriptionViews) as SubscriptionView[]).map((v) => (
          <Button key={v} asChild variant={v === filters.view ? "default" : "outline"} size="sm" className="min-h-10">
            <Link href={subscriptionsHref({ view: v })} prefetch={false} aria-current={v === filters.view ? "page" : undefined}>
              {subscriptionViews[v]} <span className="tabular-nums opacity-80">{data.counts[v]}</span>
            </Link>
          </Button>
        ))}
      </nav>
      <SectionCard title="Equivalente mensal" description="Soma das subscrições ativas: mensais pelo valor do preço, anuais a dividir por 12. Por moeda, sem converter. Fonte: projeção Stripe.">
        {data.monthlyEquivalent.length
          ? <p className="text-lg font-semibold tabular-nums">{data.monthlyEquivalent.map((m) => money(m.cents, m.currency)).join(" · ")}</p>
          : <p className="text-sm text-muted-foreground">Sem subscrições ativas.</p>}
      </SectionCard>
      <SectionCard title={subscriptionViews[filters.view]} action={<span className="text-sm tabular-nums text-muted-foreground">{data.total} {data.total === 1 ? "subscrição" : "subscrições"}</span>}>
        <ResponsiveTable data={data.rows} rowKey={(r) => r.accountId} empty="Nenhuma subscrição nesta fila." columns={[
          { key: "person", header: "Pessoa", primary: true, className: "min-w-40 whitespace-normal", cell: (r) => (
            <div className="grid max-w-72 gap-0.5 wrap-anywhere">
              {r.account.name && <span className="font-semibold">{r.account.name}</span>}
              <span className="text-xs text-muted-foreground">{r.account.email}</span>
            </div>
          ) },
          { key: "status", header: "Stripe", cell: (r) => {
            // APP-555 (M5): Stripe's "trialing" here is the founder bonus, never a trial.
            const s = r.founderBonus === "free" ? { label: "Mês grátis", tone: "info" as Tone }
              : r.founderBonus === "invite" ? { label: `Dias de convite (+${r.inviteDays})`, tone: "info" as Tone }
              : r.founderBonus === "paid" || r.founderBonus === "removed" ? statuses.active
              : statuses[r.status ?? ""] ?? { label: r.status ?? "—", tone: "neutral" as Tone };
            return <div className="grid gap-1">
              <StatusPill tone={s.tone} className={cn("w-fit", contrast[s.tone])}>{s.label}</StatusPill>
              {r.cancelAtPeriodEnd && <span className="text-xs text-muted-foreground">Cancelamento agendado</span>}
              {r.inviteDays > 0 && r.founderBonus !== "invite" && <span className="text-xs text-muted-foreground">+{r.inviteDays} dias de convite na renovação</span>}
              {r.syncState !== "CONFIRMED" && <span className="text-xs font-medium text-amber-900 dark:text-amber-300">Por confirmar</span>}
            </div>;
          } },
          { key: "cadence", header: "Cadência", cell: (r) => <div className="grid gap-0.5"><span>{r.cadence ? cadences[r.cadence] ?? r.cadence : "—"}</span><span className="text-xs tabular-nums text-muted-foreground">{money(r.amountCents, r.currency)}</span></div> },
          { key: "period", header: "Fim do período", cell: (r) => r.periodEnd ? <time dateTime={r.periodEnd.toISOString()}>{day.format(r.periodEnd)}</time> : "—" },
          { key: "invoice", header: "Última fatura", cell: (r) => r.invoiceKind ? <div className="grid gap-0.5">
            <span>{invoiceKinds[r.invoiceKind] ?? r.invoiceKind} · <span className="tabular-nums">{money(r.invoiceAmountCents, r.invoiceCurrency)}</span></span>
            {r.nextAttemptAt && <span className="text-xs text-muted-foreground">Próxima tentativa {when.format(r.nextAttemptAt)}</span>}
          </div> : "—" },
          { key: "access", header: "Acesso efetivo", cell: (r) => r.access.paid ? (r.access.plus ? "PRO+" : "PRO") : "Sem acesso pago" },
          { key: "synced", header: "Atualizado", cell: (r) => <time dateTime={r.syncedAt.toISOString()}>{when.format(r.syncedAt)}</time> },
        ]} actionHeader="Ações" actions={(r) => <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11"><Link href={`/admin/app/${r.account.id}`} prefetch={false}>Abrir ficha</Link></Button>
          {data.canManage && r.subscriptionId && <Button asChild variant="ghost" className="min-h-11">
            <a href={stripeDashboard("subscriptions", r.subscriptionId)} target="_blank" rel="noreferrer noopener">Stripe<span className="sr-only"> (abre noutro separador)</span></a>
          </Button>}
          {data.canManage && r.invoiceId && <Button asChild variant="ghost" className="min-h-11">
            <a href={stripeDashboard("invoices", r.invoiceId)} target="_blank" rel="noreferrer noopener">Fatura<span className="sr-only"> no Stripe (abre noutro separador)</span></a>
          </Button>}
        </div>} />
        {data.pages > 1 && <nav className="mt-3 flex flex-wrap gap-2" aria-label="Paginação das subscrições">
          {filters.page > 1 && <Button asChild variant="outline" className="min-h-11"><Link href={subscriptionsHref({ ...filters, page: filters.page - 1 })} prefetch={false}><ArrowLeft aria-hidden /> Anterior</Link></Button>}
          {filters.page < data.pages && <Button asChild variant="outline" className="min-h-11"><Link href={subscriptionsHref({ ...filters, page: filters.page + 1 })} prefetch={false}>Seguinte <ArrowRight aria-hidden /></Link></Button>}
        </nav>}
      </SectionCard>
    </div>
  );
}
