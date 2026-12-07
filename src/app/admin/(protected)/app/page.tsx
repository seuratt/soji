import { requireAppAdmin } from "@/lib/admin/app-access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accountsHref, parseAccountsParams, type AccountsParams } from "@/lib/admin/app-accounts-config";
import { CreditCard, Hourglass, ListChecks, LogOut, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getAppSettings, readRetiredUiSwitch } from "@/lib/app/settings";
import { aiSpend } from "@/lib/app/ai/cost";
import { AI_PRICES, eurPerUsd } from "@/lib/app/ai/pricing";
import { appAdminStats } from "@/lib/app/admin-stats";
import { gamificationAdminStats } from "@/lib/app/gamification/admin-stats";
import { saveAppSettings, setAppMaintenance } from "../../app-actions";
import { convertLegacyTestPlansAction } from "../../subscriber-actions";
import { countLegacyTestPlans } from "@/lib/app/pro-grant";
import { readMaintenance } from "@/lib/app/maintenance";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { plusCapacity } from "@/lib/app/plus";
import { AppTabs } from "./app-tabs";
import { CutoverCard } from "./cutover-card";
import { TechJobsCard } from "./tech-jobs-card";
import { JobMatchCard } from "./job-match-card";
import { PilotIntakeControl } from "./support/pilot-intake-control";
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
    return <AppSubscriptions params={params} canViewSupport={actor.capabilities.has("support:operate")} canViewAccounts={actor.capabilities.has("accounts:manage")} />;
  }
  const canManage = actor.capabilities.has("accounts:manage");
  const canSupport = actor.capabilities.has("support:operate");
  const canConfigure = actor.capabilities.has("pilot:admin");
  const query = parseAccountsParams({ q: params.q }).q;
  if (canManage && query) redirect(accountsHref({ q: query }));
  const days = parsePeriod(params.days, 28);
  const maintenance = canConfigure ? await readMaintenance(0) : null;
  const legacyTestPlans = canConfigure ? await countLegacyTestPlans() : 0;
  const mxMessage = { on: "Manutenção ligada. Este browser continua a ver a App para verificares antes de reabrir.", off: "Manutenção desligada: a App e a Academy voltaram ao normal.", invalid: "Indica entre 5 e 720 minutos." }[String(params.mx ?? "")];
  const showMetrics = canSupport || canConfigure;
  const [settings, s, plusCap, metrics] = await Promise.all([getAppSettings(), appAdminStats(), plusCapacity(), showMetrics ? readSupportMetrics(days) : null]);
  const retiredUi = await readRetiredUiSwitch();
  const h = (v: number | null) => (v == null ? "—" : `${v} h`);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SOJI App"
        description="Subscription app at /app. Money figures come from Stripe webhook events (none until billing is live)."
        actions={
          <>
            {canConfigure && <Link href="/admin/app/weekly" className="text-sm underline">Weekly Market Match queue</Link>}
            {canManage && <Link href="/admin/app/pro-list" className="text-sm underline">SOJI Pro founder list</Link>}
            <StatusPill tone={settings.enabled ? "success" : "neutral"}>{settings.enabled ? "App on" : "App off (404 for the public)"}</StatusPill>
          </>
        }
      />

      {(canSupport || canManage || canBilling) && <AppTabs current="overview" canViewSupport={canSupport} canViewAccounts={canManage} canViewSubscriptions={canBilling} />}

      {maintenance && <section id="maintenance" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Manutenção da App e da Academy"
        description="Para o corte para o Supabase ou uma reversão. Páginas, ações e APIs da App e da Academy respondem «Voltamos por volta das…» (503); os eventos Stripe da App esperam e o Stripe repete-os depois. O site público não muda."
        action={<StatusPill tone={maintenance.on ? "warning" : "success"} className={maintenance.on ? "text-amber-900 dark:text-amber-300" : "text-green-800 dark:text-green-300"}>{maintenance.on ? "Em manutenção" : "Normal"}</StatusPill>}>
        {mxMessage && <p role="status" className="mb-3 text-sm font-medium">{mxMessage}</p>}
        {maintenance.on ? <form action={setAppMaintenance} className="grid gap-2">
          <input type="hidden" name="mode" value="off" />
          <p className="text-sm">Regresso anunciado: {maintenance.until ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(maintenance.until) : "sem hora"}.</p>
          <ConfirmSubmit message="Reabrir a App e a Academy a toda a gente?">Terminar manutenção</ConfirmSubmit>
        </form> : <form action={setAppMaintenance} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="mode" value="on" />
          <label className="grid gap-1.5 text-sm font-medium">Duração anunciada (minutos)
            <Input name="minutes" type="number" min={5} max={720} defaultValue={60} className="w-32" />
          </label>
          <ConfirmSubmit message="Pôr a App e a Academy em manutenção agora? As pessoas deixam de as poder usar até terminares." variant="destructive">Ligar manutenção</ConfirmSubmit>
        </form>}
      </SectionCard></section>}

      {maintenance && <CutoverCard maintenanceOn={maintenance.on} fresh={params.cutover !== undefined} />}

      {canConfigure && <TechJobsCard />}
      {canConfigure && <JobMatchCard />}

      {canConfigure && (legacyTestPlans > 0 || params.legacy !== undefined) && <section id="legacy-test-plans" lang="pt-PT" className="scroll-mt-24">
        <SectionCard title="Planos de teste antigos" description="Contas com plano ativo sem subscrição Stripe, criadas pelo antigo «plano de teste». Contavam como pagantes. Passam a PRO oferecido (origem teste) com a mesma data de fim.">
          {params.legacy !== undefined && <p role="status" className="mb-3 text-sm font-medium">{`Convertidas: ${params.legacy}.`}</p>}
          {legacyTestPlans > 0 ? <form action={convertLegacyTestPlansAction} className="flex flex-wrap items-center gap-3">
            <p className="text-sm">{legacyTestPlans === 1 ? "1 conta por converter." : `${legacyTestPlans} contas por converter.`}</p>
            <ConfirmSubmit message="Converter estas contas para PRO oferecido (origem teste), mantendo a data de fim?">Converter para PRO oferecido</ConfirmSubmit>
          </form> : <p className="text-sm text-muted-foreground">Nenhuma conta por converter.</p>}
        </SectionCard>
      </section>}

      {canConfigure && <SectionCard title="Entradas do piloto" description="Dois interruptores independentes. Nenhum fecha conversas, contas ou sessões que já existem.">
        <PilotIntakeControl which="support" open={settings.supportPilotIntakeOpen} />
        <PilotIntakeControl which="admissions" open={settings.appAdmissionsOpen} />
      </SectionCard>}

      {metrics && <section id="support-metrics" aria-labelledby="support-metrics-title" lang="pt-PT" className="grid scroll-mt-24 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="support-metrics-title" className="text-lg font-semibold">Indicadores de suporte</h2>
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Seats in use" value={`${s.seatsUsed} / ${settings.seatCap}`} icon={<Users />} info="Trial, paying, pending checkout, offered PRO and invitations that still hold an offer, against the seat cap (spec §9.7, APP-136)." progress={settings.seatCap ? (s.seatsUsed / settings.seatCap) * 100 : 0} />
        <KpiCard label="Received, last 30 days" value={eur(s.revenue30Cents)} icon={<CreditCard />} footer={`${s.payments30} payments · from SubEvent PAID`} />
        <KpiCard label="Trials started, 7 days" value={s.trials7} icon={<UserPlus />} />
        <KpiCard label="Cancellations, 30 days" value={s.cancels30} icon={<LogOut />} />
        <KpiCard label="App accounts" value={s.appAccounts} icon={<Users />} footer={`${s.onboarded} finished onboarding`} />
        <KpiCard label="Waiting list" value={s.waitlist} icon={<Hourglass />} />
        <KpiCard label="Active / past due" value={`${s.plans.ACTIVE} / ${s.plans.PAST_DUE}`} icon={<ListChecks />} footer={`Ending at period end: ${s.plans.CANCELED_UNTIL_END}`} />
        <KpiCard label="Free accounts" value={s.plans.FREE} icon={<Users />} footer={`Includes Academy-only accounts · ${s.offered} with offered PRO (not paying)`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {canConfigure && <SectionCard title="Switches" description="Turning the app on opens /app to everyone. Only with the owner's decision (spec §6).">
          <form action={saveAppSettings} className="grid gap-4">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>App enabled</b>
                <span className="block text-muted-foreground">Off: /app answers 404 (a signed-in admin still sees it).</span>
              </span>
              <Switch name="enabled" defaultChecked={settings.enabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Public launch on the site</b>
                <span className="block text-muted-foreground">
                  On: /pro drops the founder list (e-mail form, seat counter, founder groups) and shows &quot;Sign in&quot; and &quot;Create account&quot;; the home band, header, announcement bar and the Apply popup advertise the App, and new accounts pay the normal price (founders keep theirs with the same e-mail). Effective only while &quot;App enabled&quot; is on AND App admissions are open (otherwise the waitlist stays). Sends no e-mail. Turn on at the opening, with the owner&apos;s decision.
                </span>
                {settings.publicLaunch && (!settings.enabled || !settings.appAdmissionsOpen) && (
                  <span className="block font-medium text-amber-900 dark:text-amber-300">
                    Saved as on, but not visible: {[!settings.enabled && "App enabled is off", !settings.appAdmissionsOpen && "App admissions are paused"].filter(Boolean).join(" and ")}. The site keeps the waitlist.
                  </span>
                )}
              </span>
              <Switch name="publicLaunch" defaultChecked={settings.publicLaunch} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Sign-up open</b>
                <span className="block text-muted-foreground">Off: new trials go to the waiting list.</span>
              </span>
              <Switch name="signupOpen" defaultChecked={settings.signupOpen} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>CV AI (review + other language)</b>
                <span className="block text-muted-foreground">Off: the buttons say &quot;coming soon&quot; and no request is queued. Turn on only with the CV AI routine tested and the privacy text approved.</span>
              </span>
              <Switch name="cvAiEnabled" defaultChecked={settings.cvAiEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>AI preparation per role (CV + message)</b>
                <span className="block text-muted-foreground">Off: the job panel hides the button and no request runs. Needs the AI worker running (or, in Needs ANTHROPIC_API_KEY on the host and the privacy text naming Anthropic. Pro 10/week, trial 1, shared with CV AI.quot;appNeeds ANTHROPIC_API_KEY on the host and the privacy text naming Anthropic. Pro 10/week, trial 1, shared with CV AI.quot; mode below, ANTHROPIC_API_KEY on this host) and the privacy text naming Anthropic. Pro 10/week, trial 1, shared with CV AI.</span>
              </span>
              <Switch name="jobPrepEnabled" defaultChecked={settings.jobPrepEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>AI consent naming OpenAI (Codex)</b>
                <span className="block text-muted-foreground">Off (default): the consent texts, their versions and the privacy notice stay as today (Anthropic only) and every AI item runs on the Claude API. On: the job-prep and CV AI consents name Anthropic and OpenAI (new versions 2026-12-08, everyone is asked again), the privacy notice names OpenAI, and items with the new consent may run on Codex. Turn on together with AI_PROVIDER=codex on the worker, after the Codex login.</span>
              </span>
              <Switch name="aiCodexConsent" defaultChecked={settings.aiCodexConsent} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Payments (Stripe checkout + portal)</b>
                <span className="block text-muted-foreground">Off: the Plan page says &quot;payments open soon&quot;. On: real charges with the live SOJI Pro product. Turn on only with VAT/invoicing and the legal texts settled.</span>
              </span>
              <Switch name="billingEnabled" defaultChecked={settings.billingEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Platform status pilot (Outlier, Mercor, micro1)</b>
                <span className="block text-muted-foreground">Closed weekly questions in the app; results only with 5+ answers a week. Turn on when there are users to answer.</span>
              </span>
              <Switch name="pulseEnabled" defaultChecked={settings.pulseEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Interview simulator</b>
                <span className="block text-muted-foreground">Needs the interview routine running (soji-interview-agent). Pro: 3 a week.</span>
              </span>
              <Switch name="interviewEnabled" defaultChecked={settings.interviewEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Public expert profiles</b>
                <span className="block text-muted-foreground">Opt-in profiles at /p/(name). Turn on when there are paying subscribers.</span>
              </span>
              <Switch name="publicProfileEnabled" defaultChecked={settings.publicProfileEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Pro+ plan (human review)</b>
                <span className="block text-muted-foreground">Shows Pro+ on the Plan page. Needs payments on, the Stripe price and your monthly review capacity.</span>
              </span>
              <Switch name="plusEnabled" defaultChecked={settings.plusEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>One-off packs</b>
                <span className="block text-muted-foreground">Interview, CV review, extra Market Match and human review packs. Needs payments on and the Stripe prices.</span>
              </span>
              <Switch name="packsEnabled" defaultChecked={settings.packsEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Free-week e-mails + founder 3-day window</b>
                <span className="block text-muted-foreground">E-mails 2 days before the free week ends and on days 7–10. Founders who do not pay within 3 days lose the seat (it is never given to anyone else). Off: no e-mails and founders keep their price.</span>
              </span>
              <Switch name="trialEmailsEnabled" defaultChecked={settings.trialEmailsEnabled} />
            </label>
            <div className="grid gap-1.5">
              <Label htmlFor="seatCap">Seat cap (while the weekly Market Match runs on the Claude routine)</Label>
              <Input id="seatCap" name="seatCap" type="number" min={0} defaultValue={settings.seatCap} className="max-w-32" />
            </div>
            <div className="grid gap-1 text-sm">
              <b>App redesign v2</b>
              <span className="text-muted-foreground">
                v2 is the only App UI (APP-539). The old switch is ignored. Stored: app_v2 = {retiredUi.appV2 ?? "nothing stored"}, app_v2_preview ={" "}
                {retiredUi.appV2Preview == null ? "nothing stored" : `${retiredUi.appV2Preview.split(",").filter((x) => x.trim()).length} e-mail(s)`}.
              </span>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="gamification">Gamification: streak, weekly goal, XP, missions, Progresso (APP-554)</Label>
              <select id="gamification" name="gamification" defaultValue={settings.gamification} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: the App looks as before</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone on v2</option>
              </select>
              <Label htmlFor="gamificationPreview" className="mt-2">Gamification preview e-mails (comma separated)</Label>
              <Input id="gamificationPreview" name="gamificationPreview" defaultValue={settings.gamificationPreview.join(", ")} placeholder="you@example.com" />
            </div>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Full-week chest: 1 extra AI preparation</b>
                <span className="block text-muted-foreground">At most once a week, paid plans only, logged. Leave off until billing and AI preparations are live.</span>
              </span>
              <Switch name="gamificationChestReward" defaultChecked={settings.gamificationChestReward} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Anonymous comparison (k ≥ 20)</b>
                <span className="block text-muted-foreground">&quot;People with a profile like yours…&quot; on Progresso. Review the privacy text (legal draft §B) before turning it on.</span>
              </span>
              <Switch name="gamificationPeers" defaultChecked={settings.gamificationPeers} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Invites: 1 free month per paying friend (app_invites)</b>
                <span className="block text-muted-foreground">Own switch, independent of the gamification. On: &quot;Convidar amigos&quot; in the account menu, a closable card on Hoje and the page /app/referrals. The inviter gets 1 free month when the friend&apos;s first invoice is paid (max 3 a month, same IP/device never, refund or dispute within 14 days voids an unused month). With payments off the page only says invites start at launch. Off: nothing shows and nothing is recorded.</span>
              </span>
              <Switch name="appInvites" defaultChecked={settings.appInvites} />
            </label>
            <div className="grid gap-1.5">
              <Label htmlFor="plusCapacity">Pro+ human reviews you can do per month</Label>
              <Input id="plusCapacity" name="plusCapacity" type="number" min={0} max={1000} defaultValue={plusCap} className="max-w-32" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aiDailyAlertEur">AI spend: e-mail me when one day passes (€, 0 = never)</Label>
              <Input id="aiDailyAlertEur" name="aiDailyAlertEur" inputMode="decimal" defaultValue={String(settings.aiDailyAlertEur)} className="max-w-32" />
              <Label htmlFor="aiMonthlyCapEur" className="mt-2">AI spend: monthly cap (€, 0 = no cap)</Label>
              <Input id="aiMonthlyCapEur" name="aiMonthlyCapEur" inputMode="decimal" defaultValue={String(settings.aiMonthlyCapEur)} className="max-w-32" />
              <span className="text-sm text-muted-foreground">At the cap the worker gets no work and new requests say the AI is paused; nobody&apos;s allowance is used.</span>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aiExecutor">Who runs AI job preparations</Label>
              <select id="aiExecutor" name="aiExecutor" defaultValue={settings.aiExecutor} className="max-w-72 rounded-md border bg-background px-2 py-1.5 text-sm">
                <option value="worker">Worker on the VPS (or the routine), via the agent API</option>
                <option value="app">This web app (needs ANTHROPIC_API_KEY on the host)</option>
              </select>
              <span className="text-sm text-muted-foreground">Only one runs. CV AI always goes through the agent API. The cap and the spend record apply to both.</span>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aiSoftFlagsMode">Unknown company names in AI text</Label>
              <select id="aiSoftFlagsMode" name="aiSoftFlagsMode" defaultValue={settings.aiSoftFlagsMode} className="max-w-72 rounded-md border bg-background px-2 py-1.5 text-sm">
                <option value="soft">Accept and ask the person to confirm (default)</option>
                <option value="hard">Reject the answer (the worker tries again)</option>
              </select>
              <span className="text-sm text-muted-foreground">Soft: the review marks each name the checker could not find in the CV and asks the person (Está certo / Editar); nothing is blocked.</span>
            </div>
            <Button type="submit" className="justify-self-start">
              Save
            </Button>
          </form>
        </SectionCard>}

        <AiSpendCard capEur={settings.aiMonthlyCapEur} alertEur={settings.aiDailyAlertEur} />
        {settings.gamification !== "off" && <GamificationStats />}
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

    </div>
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
