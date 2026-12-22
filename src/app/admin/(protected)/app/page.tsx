import { requireAppAdmin } from "@/lib/admin/app-access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accountsHref, parseAccountsParams, type AccountsParams } from "@/lib/admin/app-accounts-config";
import { CreditCard, Hourglass, ListChecks, LogOut, TriangleAlert, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAppSettings } from "@/lib/app/settings";
import { aiSpend } from "@/lib/app/ai/cost";
import { AI_PRICES, eurPerUsd } from "@/lib/app/ai/pricing";
import { appAdminStats, retentionFunnel } from "@/lib/app/admin-stats";
import { gamificationAdminStats } from "@/lib/app/gamification/admin-stats";
import { readMaintenance } from "@/lib/app/maintenance";
import { AppTabs } from "./app-tabs";
import { JobsTab } from "./jobs-tab";
import { ConfigTab } from "./config-tab";
import { AiRequestsCard } from "./ai-requests-card";
import { ProFunnelCard } from "./pro-funnel-card";
import { AppAccounts } from "./accounts";
import { SupportInbox } from "./support/inbox";
import { AppSubscriptions } from "./subscriptions";
import { readSupportMetrics } from "@/lib/admin/support-metrics";
import { parsePeriod, PERIODS } from "@/components/admin/period-switch";
import { categories, inboxHref, label as optionLabel } from "@/lib/admin/support-inbox-config";

export const dynamic = "force-dynamic";
const eur = (c: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(c / 100);

/** SOJI App overview for the owner (APP-120): switches, plans, money from Stripe events, cancellations. Subscriber detail = APP-121. */
export default async function AdminAppPage({ searchParams }: { searchParams: Promise<AccountsParams> }) {
  const params = await searchParams;
  if (params.tab === "accounts") return <AppAccounts params={params} />;
  if (params.tab === "support") return <SupportInbox params={params} />;
  const { actor } = await requireAppAdmin("accounts:manage", "support:operate", "billing:read", "pilot:admin");
  const canBilling = actor.capabilities.has("billing:read");
  if (params.tab === "subscriptions") {
    return <AppSubscriptions params={params} canViewSupport={actor.capabilities.has("support:operate")} canViewAccounts={actor.capabilities.has("accounts:manage")} canConfigure={actor.capabilities.has("pilot:admin")} />;
  }
  const canManage = actor.capabilities.has("accounts:manage");
  const canSupport = actor.capabilities.has("support:operate");
  const canConfigure = actor.capabilities.has("pilot:admin");
  const query = parseAccountsParams({ q: params.q }).q;
  if (canManage && query) redirect(accountsHref({ q: query }));
  const tab = params.tab === "jobs" && canConfigure ? "jobs" : params.tab === "config" && canConfigure ? "config" : "overview";
  const days = parsePeriod(params.days, 28);
  const showMetrics = tab === "overview" && (canSupport || canConfigure);
  const [settings, s, metrics, maintenance] = await Promise.all([
    getAppSettings(), tab === "overview" ? appAdminStats() : null, showMetrics ? readSupportMetrics(days) : null, canConfigure ? readMaintenance(0) : null,
  ]);
  const h = (v: number | null) => (v == null ? "—" : `${v} h`);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SOJI App"
        description="Subscription app at /app. Money figures come from Stripe webhook events (none until billing is live)."
        actions={
          <>
            {canConfigure && <Button asChild variant="outline" size="sm"><Link href="/admin/app/weekly" prefetch={false}>Weekly Market Match queue</Link></Button>}
            {canManage && <Button asChild variant="outline" size="sm"><Link href="/admin/app/pro-list" prefetch={false}>SOJI Pro founder list</Link></Button>}
            <StatusPill tone={settings.enabled ? "success" : "neutral"}>{settings.enabled ? "App on" : "App off (404 for the public)"}</StatusPill>
          </>
        }
      />

      <AppTabs current={tab} canViewSupport={canSupport} canViewAccounts={canManage} canViewSubscriptions={canBilling} canConfigure={canConfigure} />

      {maintenance?.on && tab !== "config" && <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium">
        A App e a Academy estão em manutenção. <Link href="/admin/app?tab=config#maintenance" prefetch={false} className="underline underline-offset-4">Terminar em Configuração</Link>
      </p>}

      {tab === "jobs" && <JobsTab section={typeof params.section === "string" ? params.section : undefined} />}
      {tab === "config" && <ConfigTab params={params} />}

      {tab === "overview" && s && <>
        <Attention items={[
          settings.publicLaunch && (!settings.enabled || !settings.appAdmissionsOpen) ? { text: "Lançamento público gravado como ligado mas invisível (App ou admissões desligadas).", href: "/admin/app?tab=config" } : null,
          s.plans.PAST_DUE > 0 ? { text: `${s.plans.PAST_DUE} subscrições com pagamento em atraso.`, href: "/admin/app?tab=subscriptions" } : null,
          metrics?.available && metrics.backlog.unanswered > 0 ? { text: `${metrics.backlog.unanswered} pedidos de suporte sem resposta.`, href: inboxHref() } : null,
        ]} />

        <section aria-labelledby="business-title" className="grid gap-3">
          <SectionHeading id="business-title">Negócio</SectionHeading>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Seats in use" value={`${s.seatsUsed} / ${settings.seatCap}`} icon={<Users />} info="Trial, paying, pending checkout, offered PRO and invitations that still hold an offer, against the seat cap (spec §9.7, APP-136)." progress={settings.seatCap ? (s.seatsUsed / settings.seatCap) * 100 : 0} />
            <KpiCard label="Received, last 30 days" value={eur(s.revenue30Cents)} icon={<CreditCard />} footer={`${s.payments30} payments · from SubEvent PAID`} />
            <KpiCard label="Trials started, 7 days" value={s.trials7} icon={<UserPlus />} />
            <KpiCard label="Cancellations, 30 days" value={s.cancels30} icon={<LogOut />} />
          </div>
          <Card className="p-0">
            <dl className="grid grid-cols-2 xl:grid-cols-4 xl:divide-x [&>div]:px-4 [&>div]:py-3">
              <MiniStat icon={<Users />} label="App accounts" value={s.appAccounts} note={`${s.onboarded} finished onboarding`} />
              <MiniStat icon={<Hourglass />} label="Waiting list" value={s.waitlist} />
              <MiniStat icon={<ListChecks />} label="Active / past due" value={`${s.plans.ACTIVE} / ${s.plans.PAST_DUE}`} note={`Ending at period end: ${s.plans.CANCELED_UNTIL_END}`} />
              <MiniStat icon={<Users />} label="Free accounts" value={s.plans.FREE} note={`Includes Academy-only accounts · ${s.offered} with offered PRO (not paying)`} />
            </dl>
          </Card>
        </section>

        {canBilling && <ProFunnelCard />}
        {(canConfigure || canManage) && <AiRequestsCard canOpenAccounts={canManage} />}

      {metrics && <section id="support-metrics" aria-labelledby="support-metrics-title" lang="pt-PT" className="grid scroll-mt-24 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeading id="support-metrics-title">Indicadores de suporte</SectionHeading>
          <nav aria-label="Período dos indicadores" className="inline-flex rounded-lg bg-muted p-0.5 text-sm">
            {PERIODS.map((p) => <Link key={p} href={`/admin/app?days=${p}#support-metrics`} prefetch={false} aria-current={p === days ? "page" : undefined}
              className={`rounded-md px-3 py-1 font-medium ${p === days ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{p} dias</Link>)}
          </nav>
        </div>
        {!metrics.available ? <p role="status" className="text-sm">Fonte indisponível: não foi possível ler os pedidos agora. Os números não são zero, estão por confirmar.</p> : <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Pedidos em aberto" value={<Link href={inboxHref()} prefetch={false} className="underline-offset-4 hover:underline">{metrics.backlog.open}</Link>}
              info="Pedidos que não estão resolvidos neste momento, em todas as categorias. Fonte: SupportTicket."
              footer={`${metrics.backlog.unanswered} ainda sem resposta da equipa`} />
            <KpiCard label="Primeira resposta (mediana)" value={h(metrics.firstResponse.medianHours)}
              info={`Pedidos abertos nos últimos ${days} dias: tempo até à primeira resposta pública de um operador (notas internas não contam). P90 só com ${5}+ casos.`}
              footer={metrics.firstResponse.opened ? `P90 ${h(metrics.firstResponse.p90Hours)} · ${metrics.firstResponse.answered}/${metrics.firstResponse.opened} respondidos` : "Sem pedidos neste período"} />
            <KpiCard label="Reaberturas" value={metrics.reopens.count}
              info="Reaberturas no período, sobre os pedidos resolvidos no mesmo período. Taxa só com 5+ resoluções."
              footer={metrics.reopens.rate == null ? `${metrics.reopens.resolved} resolvidos · taxa com poucos casos` : `${metrics.reopens.rate}% de ${metrics.reopens.resolved} resolvidos`} />
            <KpiCard label="Faturas recuperadas" value={metrics.recovery.invoices}
              info="Faturas que falharam e foram pagas neste período. «Com aviso antes» conta as que tiveram instruções de pagamento enviadas antes do pagamento: é uma associação, não prova que o aviso causou o pagamento."
              footer={`${metrics.recovery.withNoticeBefore} com aviso antes do pagamento`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Primeira resposta por categoria" description="Mediana em horas. Categorias com menos de 5 casos aparecem sem número.">
              {Object.keys(metrics.firstResponse.byCategory).length ? <ul className="grid gap-1.5 text-sm">
                {Object.entries(metrics.firstResponse.byCategory).map(([c, v]) => <li key={c} className="flex justify-between gap-3">
                  <span>{optionLabel(categories, c)}</span><span className="tabular-nums">{v.medianHours == null ? `— (${v.n} casos, poucos)` : `${v.medianHours} h · ${v.n} casos`}</span>
                </li>)}
              </ul> : <p className="text-sm text-muted-foreground">Sem pedidos respondidos neste período.</p>}
            </SectionCard>
            <SectionCard title="Avisos enviados pela equipa" description="Comunicações de serviço (APP-141) no período.">
              <dl className="grid gap-1.5 text-sm">
                <div className="flex justify-between"><dt>Enviados</dt><dd className="tabular-nums">{metrics.delivery.notices}</dd></div>
                <div className="flex justify-between"><dt>Aceites pelo fornecedor</dt><dd className="tabular-nums">{metrics.delivery.accepted}</dd></div>
                <div className="flex justify-between"><dt>Falhados ou por confirmar</dt><dd className="tabular-nums">{metrics.delivery.failed}</dd></div>
                <div className="flex justify-between"><dt>Taxa de devolução</dt><dd className="tabular-nums">{metrics.delivery.bounceRate == null ? "—" : `${metrics.delivery.bounceRate}%`}</dd></div>
              </dl>
              {!metrics.delivery.deliveryDataAvailable && <p className="mt-2 text-xs font-medium text-amber-900 dark:text-amber-300">O fornecedor de email ainda não informa entregas nem devoluções: a taxa de devolução não pode ser calculada.</p>}
            </SectionCard>
          </div>
        </>}
      </section>}

        <section aria-labelledby="costs-title" className="grid gap-3">
          <SectionHeading id="costs-title">Custos e cancelamentos</SectionHeading>
          <div className="grid items-start gap-4 lg:grid-cols-2">
          <AiSpendCard capEur={settings.aiMonthlyCapEur} alertEur={settings.aiDailyAlertEur} />
          <SectionCard title="Why people cancel" description="From the 2-click cancel dialog (APP-043).">
            {s.reasons.length ? (
              <ul className="grid gap-2 text-sm">
                {s.reasons.map((r) => (
                  <li key={r.reason} className="flex justify-between">
                    <span>{r.reason}</span>
                    <span className="tabular-nums">{r.n}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No cancellations yet.</p>
            )}
          </SectionCard>
          </div>
        </section>
        <RetentionFunnelCard />
        {settings.gamification !== "off" && <GamificationStats />}
      </>}
    </div>
  );
}

/** Section title shared by every block of the overview, so the page reads as a few labelled groups. */
function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} lang="pt-PT" className="text-base font-semibold tracking-tight">{children}</h2>;
}

/** Secondary figure in the compact strip under the main KPIs. */
function MiniStat({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="grid content-start gap-0.5">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground [&>svg]:size-3.5">{icon}{label}</dt>
      <dd className="text-xl font-semibold tabular-nums tracking-tight">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

/** Short list of things that need the owner now; hidden when there is nothing. */
function Attention({ items }: { items: ({ text: string; href: string } | null)[] }) {
  const list = items.filter((i): i is { text: string; href: string } => i !== null);
  if (!list.length) return null;
  return (
    <section aria-labelledby="attention-title" lang="pt-PT" className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
      <h2 id="attention-title" className="flex items-center gap-1.5 font-semibold"><TriangleAlert aria-hidden className="size-4 text-warning" />Precisa de atenção</h2>
      <ul className="mt-1 grid gap-1">
        {list.map((i) => <li key={i.text}><Link href={i.href} prefetch={false} className="underline underline-offset-4 decoration-foreground/30 hover:decoration-foreground">{i.text}</Link></li>)}
      </ul>
    </section>
  );
}

/** APP-559 · AI spend from AiUsage (every provider call, failed attempts included), today and this Lisbon month, per kind. */
async function AiSpendCard({ capEur, alertEur }: { capEur: number; alertEur: number }) {
  const s = await aiSpend().catch(() => null);
  if (!s) return null;
  const eur = (n: number) => `${n.toFixed(2)} €`;
  const k = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : String(n));
  return (
    <SectionCard title="AI spend (APP-559)" description={`Lisbon day and month. Prices in src/lib/app/ai/pricing.ts (${Object.keys(AI_PRICES).slice(0, 2).join(", ")}…), ${eurPerUsd()} € per $.`}>
      <div className="grid gap-3 text-sm">
        <p>
          Today <b className="tabular-nums">{eur(s.todayEur)}</b> ({s.todayCalls} calls{alertEur > 0 ? `, alert at ${eur(alertEur)}` : ""}) · This month{" "}
          <b className="tabular-nums">{eur(s.monthEur)}</b> ({s.monthCalls} calls{capEur > 0 ? `, cap ${eur(capEur)}` : ", no cap"})
          {capEur > 0 && s.monthEur >= capEur && <b className="text-destructive"> · paused: cap reached</b>}
        </p>
        {s.byKind.length ? (
          <table className="w-full text-left tabular-nums">
            <thead className="text-muted-foreground">
              <tr><th className="font-normal">Kind</th><th className="font-normal">Today</th><th className="font-normal">Month</th><th className="font-normal">Calls</th><th className="font-normal">Tokens in / out / cache read / write</th></tr>
            </thead>
            <tbody>
              {s.byKind.map((r) => (
                <tr key={r.kind}><td>{r.kind}</td><td>{eur(r.todayEur)}</td><td>{eur(r.monthEur)}</td><td>{r.calls}</td><td>{k(r.tokens.input)} / {k(r.tokens.output)} / {k(r.tokens.cacheRead)} / {k(r.tokens.cacheWrite)}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-muted-foreground">No AI calls this month.</p>
        )}
      </div>
    </SectionCard>
  );
}

/** APP-554 · gamification measurement (only while the switch is preview or on). */
async function RetentionFunnelCard() {
  const f = await retentionFunnel(30).catch(() => null);
  if (!f) return null;
  const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)} %` : "—");
  const step = (label: string, n: number, of = f.accounts) => (
    <li key={label}>
      {label}: <strong>{n}</strong> ({pct(n, of)})
    </li>
  );
  return (
    <SectionCard title="Retenção e ativação (Onda C)" description="Contas criadas nos últimos 30 dias. 'Voltou' usa a última visita à App, registada desde a Onda C (contas antigas aparecem como não voltaram).">
      <ul className="grid gap-1 text-sm">
        <li>Contas: <strong>{f.accounts}</strong></li>
        {step("Com perfil", f.profile)}
        {step("Com CV", f.cv)}
        {step("Fizeram uma preparação com IA", f.prep)}
        {step("Registaram uma candidatura", f.applied)}
        {step("Alertas ligados", f.alerts)}
        {step("Voltaram no dia 2+", f.back2, f.eligible2)}
        {step("Voltaram no dia 7+", f.back7, f.eligible7)}
        {step("Checkout (abandonado ou pago)", f.checkout)}
        {step("Pagaram", f.paid)}
      </ul>
    </SectionCard>
  );
}

async function GamificationStats() {
  const g = await gamificationAdminStats().catch(() => null);
  if (!g) return null;
  return (
    <SectionCard title="Gamification (APP-554)" description="Counts only. Compare confirmed applications per week with the preview cohort on and off.">
      <ul className="grid gap-1 text-sm">
        <li>People with progress: {g.people} ({g.hidden} hid it)</li>
        <li>Missions completed, last 7 days: {g.missions7} · freezes used: {g.freezes7} · weekly goals met (4 weeks): {g.goalsMet4w}</li>
        <li>Active in week 4: {g.week4.active} of {g.week4.cohort} · active person-days, last 7 days: {g.activeDays7}</li>
        <li>Confirmed applications per week: {g.confirmedPerWeek.map((w) => `${w.week}: ${w.n}`).join(" · ")}</li>
        <li>Leagues this week: {g.leagues.members} people in {g.leagues.leagues} leagues · comparison groups shown (k ≥ 20): {g.peerGroups}</li>
        <li>Invites: {Object.entries(g.referrals).map(([k, n]) => `${k.toLowerCase()} ${n}`).join(" · ") || "none yet"}</li>
      </ul>
    </SectionCard>
  );
}
