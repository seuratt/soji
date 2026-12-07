import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { accountsHref, parseAccountsParams } from "@/lib/admin/app-accounts-config";
import { inboxAccountHref, parseAccountsReturn } from "@/lib/admin/account-support-navigation";
import { readSubscriberFile } from "@/lib/admin/subscriber-file";
import { categories, label, languages, parseInboxParams, reopenReasons, resolveReasons, states, type InboxParams } from "@/lib/admin/support-inbox-config";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InvitationPill, InvitationTimestamp } from "../invitation-presentation";
import { editSubscriber, forceDowngrade, giveCredit, grantPro, grantTestPlan, revokePro } from "../../../subscriber-actions";
import { sendServiceMessageAction } from "../../../service-message-actions";
import { weeklyAction } from "../../../app-actions";
import { applySubscriptionChangeAction } from "../../../subscription-change-actions";
import { CHANGE_KINDS, previewSubscriptionChange, type ChangeKind } from "@/lib/app/subscription-changes";

export const dynamic = "force-dynamic";
const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "—");
const eur = (c: number | null) => (c == null ? "—" : new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(c / 100));
const dateTime = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });
const contrast: Partial<Record<Tone, string>> = {
  neutral: "text-neutral-700 dark:text-neutral-300",
  info: "text-blue-800 dark:text-blue-300", success: "text-green-800 dark:text-green-300",
  warning: "text-amber-900 dark:text-amber-300",
};
const statusTone: Record<string, Tone> = {
  NEW: "info", IN_PROGRESS: "neutral", WAITING_CUSTOMER: "warning", WAITING_TEAM: "warning", RESOLVED: "success",
};
const auditActions: Record<string, string> = {
  VIEW: "Consulta", EDIT: "Edição", CREDIT: "Crédito", DOWNGRADE: "Alteração de acesso",
  TEST_ACCESS: "Acesso de teste", SUPPORT_CHANGE: "Alteração no pedido", INVITE: "Convite",
  PRO_GRANT: "PRO oferecido", PRO_REVOKE: "PRO revogado", SERVICE_MESSAGE: "Comunicação de serviço", SUBSCRIPTION: "Alteração de subscrição",
};
const auditReasons: Record<string, string> = {
  SUBSCRIBER_FILE: "Ficha da conta", SUPPORT_CONVERSATION: "Conversa de suporte", ACCOUNT_CORRECTION: "Correção da conta",
  SUBSCRIPTION_CREDIT: "Crédito de subscrição", MANUAL_DOWNGRADE: "Mudança para gratuito", INTERNAL_TEST: "Teste interno",
  REPLY: "Resposta pública", NOTE: "Nota interna", ESCALATE: "Escalamento", ASSIGN: "Atribuição", SET_PRIORITY: "Alteração de prioridade",
  INVITE_ISSUED: "Convite emitido", INVITE_RESENT: "Convite reenviado", INVITE_SENT: "Email enviado",
  INVITE_FAILED: "Falha no envio", INVITE_UNKNOWN: "Envio por confirmar", INVITE_ACCEPTED: "Convite aceite", INVITE_FILE: "Ficha do convite",
  PRO_OFFERED: "PRO oferecido na ficha", PRO_REVOKED: "Revogação", INVITE_OFFER: "PRO oferecido no convite",
  INVITE_OFFER_APPLIED: "PRO aplicado na aceitação", INVITE_OFFER_WITHDRAWN: "Oferta retirada",
  PAYMENT_INSTRUCTIONS: "Instruções de pagamento", VERIFY_EMAIL: "Confirmação de email",
  TO_YEARLY: "Passar a anual", TO_MONTHLY: "Passar a mensal", CANCEL_AT_END: "Cancelar no fim do período", UNDO_CANCEL: "Retirar cancelamento",
  ...resolveReasons, ...reopenReasons,
};
const ticketRef = (id: string) => `SA-${id.slice(-8)}`;
const changeLabels: Record<string, string> = {
  TO_YEARLY: "Passar a anual", TO_MONTHLY: "Passar a mensal no fim do ano", CANCEL_AT_END: "Cancelar no fim do período", UNDO_CANCEL: "Retirar o cancelamento",
};
const changeOutcomes: Record<string, string> = {
  confirmed: "Alteração confirmada pelo Stripe. O estado acima atualiza com a sincronização.",
  unknown: "O Stripe não respondeu. Repetir a mesma confirmação não cria uma segunda operação.",
  failed: "O Stripe recusou a alteração. Nada mudou na cobrança.", stale: "A subscrição mudou depois da pré-visualização (portal ou outro operador). Foi sincronizada; volta a pré-visualizar.",
  invalid: "Indica um motivo entre 3 e 200 caracteres.", no_subscription: "Não há subscrição Stripe associada.",
  unavailable: "A subscrição não está ativa.", not_monthly: "A subscrição já não é mensal.", not_yearly: "A subscrição já não é anual.",
  cancel_pending: "Há um cancelamento agendado. Retira-o primeiro.", not_cancelling: "Não há cancelamento agendado.",
  pending_change: "Já há uma mudança agendada nesta subscrição.", past_due: "Pagamento em atraso: regulariza antes de mudar a cadência.",
  no_price: "Não existe o preço equivalente do mesmo grupo no Stripe.",
};
const changeStates: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Por confirmar", tone: "warning" }, CONFIRMED: { label: "Confirmada", tone: "success" },
  FAILED: { label: "Falhou", tone: "warning" }, STALE: { label: "Desatualizada", tone: "neutral" },
};
const queueStates: Record<string, string> = {
  QUEUED: "Em fila", CLAIMED: "Em processamento", READY: "Pronto a entregar", DELIVERED: "Entregue", FAILED: "Falhou",
  SKIPPED: "Saltado", DONE: "Concluído", REQUESTED: "Pedido", IN_PROGRESS: "Em curso", CANCELLED: "Cancelado",
};
const queueTone = (status: string, flagged: boolean): Tone => flagged || status === "FAILED" ? "warning"
  : ["DELIVERED", "DONE", "READY"].includes(status) ? "success" : status === "SKIPPED" || status === "CANCELLED" ? "neutral" : "info";
const serviceKinds: Record<string, string> = { PAYMENT_INSTRUCTIONS: "Instruções de pagamento", VERIFY_EMAIL: "Confirmação de email" };
const serviceStates: Record<string, { label: string; tone: Tone }> = {
  QUEUED: { label: "Em fila", tone: "info" }, ACCEPTED: { label: "Aceite pelo fornecedor", tone: "success" },
  DELIVERED: { label: "Entregue", tone: "success" }, FAILED: { label: "Falhou", tone: "warning" },
  UNKNOWN: { label: "Por confirmar", tone: "warning" }, BOUNCED: { label: "Devolvido", tone: "warning" },
  CANCELED: { label: "Cancelado: já não era preciso", tone: "neutral" },
};
const serviceRefusals: Record<string, string> = {
  sent: "Mensagem aceite pelo fornecedor de email.", failed: "O fornecedor recusou o envio. Podes tentar outra vez.",
  unknown: "O fornecedor não confirmou o envio. Confirma o histórico antes de repetir.",
  canceled: "A fatura foi paga entretanto. Nada foi enviado.", settled: "A fatura já não está por pagar.",
  no_invoice: "Não há fatura de subscrição por pagar.", verified: "O email já está confirmado.",
  duplicate: "Já foi enviada uma mensagem igual nas últimas 24 horas.", unavailable: "A conta já não está disponível.",
  invalid: "Indica um motivo entre 3 e 200 caracteres.",
};
const automaticKinds: Record<string, string> = {
  app_billing_failed: "Aviso automático: pagamento falhou", app_billing_paid: "Aviso automático: subscrição ativa",
  app_billing_canceled: "Aviso automático: cancelamento", app_billing_ended: "Aviso automático: fim do PRO",
  app_verify_email: "Confirmação de email (registo ou pedido)",
};
const subEventLabels: Record<string, string> = {
  TRIAL_START: "Início do trial", SUBSCRIBED: "Subscrição iniciada", PAID: "Fatura paga", PAYMENT_FAILED: "Pagamento falhou",
  PAST_DUE: "Pagamento em atraso", CANCELED: "Cancelamento agendado", ENDED: "Subscrição terminada", REACTIVATED: "Reativada",
  REFUND: "Reembolso", CREDIT: "Crédito", DATA_EXPORT: "Exportou os dados", ACCOUNT_DELETED: "Conta apagada a pedido",
  INVITE_EARNED: "Convite: mês ganho", INVITE_APPLIED: "Convite: mês aplicado na fatura", INVITE_VOIDED: "Convite: mês anulado",
  INVITE_KEPT: "Convite: mês mantido (já usado ou fora do prazo)",
};
const cadences: Record<string, string> = { MONTHLY: "Mensal", YEARLY: "Anual", OTHER: "Outra periodicidade" };
const stripeStatuses: Record<string, string> = {
  active: "Ativa", trialing: "Em período experimental", past_due: "Pagamento em atraso", unpaid: "Por pagar", canceled: "Cancelada",
  incomplete: "Primeiro pagamento por concluir", incomplete_expired: "Expirou sem pagamento", paused: "Em pausa",
};
const invoiceKinds: Record<string, string> = {
  PAID: "Paga", ZERO: "Fatura de 0", RECOVERED: "Paga após falha", FAILED: "Falhou", RETRY: "Nova tentativa falhou",
  ONE_OFF: "Cobrança avulsa", OPEN: "Em aberto",
};
const money = (cents: number | null, currency: string | null) => cents == null || !currency ? "—"
  : new Intl.NumberFormat("pt-PT", { style: "currency", currency }).format(cents / 100);
const grantOrigins: Record<string, string> = { ADMIN: "Ficha da conta", INVITE: "Convite", TEST: "Teste interno" };
const grantStates: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Em curso", tone: "success" }, ENDED: { label: "Terminado", tone: "neutral" },
  REVOKED: { label: "Revogado", tone: "warning" }, SCHEDULED: { label: "Agendado", tone: "info" },
};
const grantFeedback: Record<string, string> = {
  granted: "PRO oferecido registado. O acesso começou agora.", revoked: "PRO oferecido terminado. Os dados continuam consultáveis.",
  full: "Não há lugares livres. Nada foi alterado.", invalid: "Indica um motivo entre 3 e 200 caracteres.",
  none: "Não há PRO oferecido em curso.", unavailable: "A conta já não está disponível.",
  unverified: "O email da conta ainda não foi confirmado.", trial: "A conta está em trial. Espera pelo fim do trial.",
  subscription: "A conta tem uma subscrição Stripe vigente ou em atraso, que tem precedência. Encaminha compensações para Faturação.",
  checkout: "A conta tem um pagamento pendente.", granted_already: "A conta já tem PRO oferecido em curso.",
  offered: "Já existe um convite com PRO oferecido para este endereço.",
};

export default async function SubscriberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<InboxParams> }) {
  const [{ id }, origin] = await Promise.all([params, searchParams]);
  const fromSupport = origin.from === "support";
  const {
    account: acc, accessSummary, profile, events, apps, weekly, audit, conversations, conversationCount,
    sourceTicketId, invitation, canManage, canEdit, canCredit, canSupport, canReadBilling, canReadAudit, subscription, proGrant, billing, service, diagnostics, canRequeue, canChangeBilling, subscriptionChanges,
  } = await readSubscriberFile(id, fromSupport ? origin.ticket : undefined);
  // APP-555 (M5): the founder free month shows as Stripe "trialing"; name it for what it is.
  const ext = billing ? (await import("@/lib/app/founder-bonus").then((m) => m.extensionInfoFor([{ id, email: acc.email, subscriptionId: billing.subscriptionId, periodEnd: billing.periodEnd }]))).get(id) : undefined;
  const founderPhase = billing && ext ? (await import("@/lib/app/founder-bonus")).billingPhase({ status: billing.status, ...ext }) : null;
  const inviteDays = ext?.inviteDays ?? 0;
  const changeKind = typeof origin.change === "string" && (CHANGE_KINDS as readonly string[]).includes(origin.change) ? origin.change as ChangeKind : null;
  const changePreview = canChangeBilling && changeKind ? await previewSubscriptionChange(id, changeKind).catch(() => null) : null;
  const subOutcome = typeof origin.sub === "string" && Object.hasOwn(changeOutcomes, origin.sub) ? changeOutcomes[origin.sub] : undefined;
  const serviceOutcome = typeof origin.msg === "string" && Object.hasOwn(serviceRefusals, origin.msg) ? serviceRefusals[origin.msg] : undefined;
  const proOutcome = typeof origin.pro === "string" ? origin.pro : undefined;
  const proMessage = proOutcome && Object.hasOwn(grantFeedback, proOutcome) ? grantFeedback[proOutcome] : undefined;
  const accountsBack = canManage
    ? origin.from === "accounts" ? accountsHref(parseAccountsParams(origin)) : parseAccountsReturn(origin.accountsReturn)
    : undefined;
  const inboxFilters = parseInboxParams(fromSupport ? origin : { view: "all" });
  const supportBack = canSupport && fromSupport ? inboxAccountHref(inboxFilters, sourceTicketId, accountsBack) : undefined;
  const accountConversationsHref = inboxAccountHref({ ...parseInboxParams({ view: "all" }), account: id }, undefined, accountsBack);
  const ticketHref = (ticket: string) => inboxAccountHref(inboxFilters, ticket, accountsBack);
  const subscriptionInProgress = subscription.associated || subscription.checkoutPending;
  const roles = Array.isArray(profile?.targetRoles) ? profile.targetRoles.filter((role): role is string => typeof role === "string").join(", ") : "—";
  const fact = (k: string, v: React.ReactNode) => (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{v}</dd>
    </div>
  );
  return (
    <div className="flex flex-col gap-6">
      {(supportBack || accountsBack) && <nav aria-label="Voltar à origem" className="flex flex-wrap gap-x-4">
        {supportBack && <Link href={supportBack} prefetch={false} className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm font-medium underline underline-offset-4">
          <ArrowLeft className="size-4" aria-hidden /> {sourceTicketId ? "Voltar ao pedido" : "Voltar a Suporte"}
        </Link>}
        {accountsBack && <Link href={accountsBack} prefetch={false} className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm font-medium underline underline-offset-4">
          <ArrowLeft className="size-4" aria-hidden /> Voltar a Contas
        </Link>}
      </nav>}
      <PageHeader title={acc.name || acc.email} description={acc.email} className="[&_h1]:wrap-anywhere [&_p]:wrap-anywhere" actions={
        <StatusPill tone={acc.emailVerifiedAt ? "success" : "warning"} className={contrast[acc.emailVerifiedAt ? "success" : "warning"]}>
          {acc.emailVerifiedAt ? "Email confirmado" : "Email por confirmar"}
        </StatusPill>
      } />

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SectionCard title="Conta e acesso">
          <dl className="grid gap-2">
            {fact("Acesso efetivo", <StatusPill tone={accessSummary.tone} className={`whitespace-normal ${contrast[accessSummary.tone] ?? ""}`}>{accessSummary.label}</StatusPill>)}
            {fact("Motivo", accessSummary.reason)}
            {fact("Cobrança", subscription.associated ? (accessSummary.plan === "PAST_DUE" ? "Pagamento em atraso" : "Subscrição associada") : "Sem subscrição")}
            {fact("Conta criada", day(acc.createdAt))}
            {fact("Email confirmado em", day(acc.emailVerifiedAt))}
            {fact("Fim do trial", day(acc.trialEndsAt))}
            {fact("Fim do período", day(acc.currentPeriodEnd))}
            {canManage && fact("Onboarding", `${Math.min(acc.onboardingStep ?? 0, 5)}/5`)}
            {canManage && fact("Lista de espera", day(acc.waitlistAt))}
            {fact("Idioma", label(languages, acc.locale))}
            {canManage && fact("Fuso horário", acc.timezone)}
            {canReadBilling && fact("Meses de crédito", acc.creditMonths)}
            {canReadBilling && fact("Referência Stripe", subscription.reference ?? "—")}
          </dl>
        </SectionCard>

        {conversationCount !== null && <SectionCard title="Conversas de suporte" description={
          conversationCount === 1 ? "1 pedido em aberto" : `${conversationCount} pedidos em aberto`
        }>
          {canSupport && <>
            {conversations.length ? <ul className="divide-y">
              {conversations.map(conversation => {
                const tone = statusTone[conversation.status] ?? "neutral";
                return <li key={conversation.id} className="grid gap-1 py-2 first:pt-0">
                  <Link href={ticketHref(conversation.id)} prefetch={false} className="w-fit max-w-full rounded-sm text-sm font-medium underline underline-offset-4 wrap-anywhere">
                    {ticketRef(conversation.id)} · {conversation.subject}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <StatusPill tone={tone} className={contrast[tone]}>{label(states, conversation.status)}</StatusPill>
                    <span>{label(categories, conversation.category)}</span>
                    <time dateTime={conversation.lastPublicAt.toISOString()}>{dateTime.format(conversation.lastPublicAt)}</time>
                  </div>
                </li>;
              })}
            </ul> : <p className="text-sm text-muted-foreground">Sem conversas associadas.</p>}
            <Button asChild variant="outline" size="sm" className="mt-3 min-h-10">
              <Link href={accountConversationsHref} prefetch={false}>Ver todos os pedidos da conta</Link>
            </Button>
          </>}
        </SectionCard>}
      </div>

      {canReadBilling && <section id="billing" className="scroll-mt-24"><SectionCard title="Subscrição Stripe" description={billing
        ? `Origem: ${billing.source} · atualizado ${dateTime.format(billing.syncedAt)}`
        : "Ainda sem dados do Stripe para esta conta."} action={billing && !billing.confirmed
          ? <StatusPill tone="warning" className={contrast.warning}>Por confirmar</StatusPill> : undefined}>
        {billing?.subscriptionId ? <dl className="grid gap-2">
          {fact("Estado no Stripe", founderPhase === "free" ? "Mês grátis de fundador (0 € este mês)" : founderPhase === "paid" ? "Ativa (mês grátis de fundador a seguir)" : founderPhase === "removed" ? "Ativa (mês grátis de fundador retirado)" : founderPhase === "invite" ? `Dias de convite (+${inviteDays}, 0 € até à renovação)` : billing.status ? stripeStatuses[billing.status] ?? billing.status : "—")}
          {inviteDays > 0 && fact("Dias de convite", `+${inviteDays} na renovação`)}
          {fact("Periodicidade", billing.cadence ? cadences[billing.cadence] ?? billing.cadence : "—")}
          {fact("Valor", money(billing.amountCents, billing.currency))}
          {fact("Período", `${day(billing.periodStart)} → ${day(billing.periodEnd)}`)}
          {fact(billing.cancelAtPeriodEnd ? "Termina em" : "Renova em", day(billing.periodEnd))}
          {fact("Última fatura", billing.invoiceKind ? `${invoiceKinds[billing.invoiceKind] ?? billing.invoiceKind} · ${money(billing.invoiceAmountCents, billing.invoiceCurrency)} · ${day(billing.invoiceAt)}` : "—")}
          {billing.nextAttemptAt && fact("Próxima tentativa", dateTime.format(billing.nextAttemptAt))}
          {!billing.confirmed && fact("Aviso", billing.syncError ?? "A última sincronização não chegou ao Stripe.")}
        </dl> : <p className="text-sm text-muted-foreground">{subscription.associated ? "Cobrança por confirmar: a conta tem uma subscrição associada, mas o Stripe ainda não enviou o estado." : "Sem cobrança programada."}</p>}
        <p className="mt-3 text-xs text-muted-foreground">O acesso efetivo segue as regras da App, indicadas em «Conta e acesso».</p>
        {subOutcome && <p role="status" className="mt-3 text-sm font-medium">{subOutcome}</p>}
        {canChangeBilling && <div className="mt-3 grid gap-3 border-t pt-3">
          <p className="text-sm font-semibold">Alterar a subscrição</p>
          <div className="flex flex-wrap gap-2">
            {CHANGE_KINDS.map((k) => <Button key={k} asChild size="sm" variant={k === changeKind ? "default" : "outline"} className="min-h-10">
              <Link href={`/admin/app/${id}?change=${k}#billing`} prefetch={false}>{changeLabels[k]}</Link>
            </Button>)}
          </div>
          {changeKind && changePreview && (changePreview.ok ? <form action={applySubscriptionChangeAction} className="grid gap-2 rounded-lg border p-3">
            <input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value={changeKind} />
            <input type="hidden" name="fingerprint" value={changePreview.fingerprint} /><input type="hidden" name="prorationDate" value={changePreview.prorationDate} />
            <p className="text-sm">{changeKind === "TO_YEARLY"
              ? `Passa de ${money(changePreview.fromAmount, "EUR")}/mês a ${money(changePreview.toAmount, "EUR")}/ano (mesmo grupo). Cobrado hoje: ${money(changePreview.amountDueCents, changePreview.currency)}, já descontada a parte do mês por usar. O ano começa hoje.`
              : changeKind === "TO_MONTHLY"
                ? `Mantém ${money(changePreview.fromAmount, "EUR")}/ano até ${day(changePreview.effectiveAt ? new Date(changePreview.effectiveAt) : null)}; depois passa a ${money(changePreview.toAmount, "EUR")}/mês (mesmo grupo). Sem créditos nem reembolsos.`
                : changeKind === "CANCEL_AT_END"
                  ? `Mantém o PRO até ${day(changePreview.effectiveAt ? new Date(changePreview.effectiveAt) : null)} e não renova. Sem reembolso. Pode ser retirado até lá; se terminar, um lugar de fundador perde-se.`
                  : `A subscrição volta a renovar em ${day(changePreview.effectiveAt ? new Date(changePreview.effectiveAt) : null)}, com o mesmo preço.`}</p>
            <Label htmlFor="chg-reason">Motivo (obrigatório)</Label>
            <Input id="chg-reason" name="reason" required minLength={3} maxLength={200} />
            <Label htmlFor="chg-ticket">Referência do pedido (opcional)</Label>
            <Input id="chg-ticket" name="ticket" maxLength={191} placeholder="SA-1234abcd" />
            <ConfirmSubmit message={`Confirmar «${changeLabels[changeKind]}» no Stripe?`}>Confirmar no Stripe</ConfirmSubmit>
          </form> : <p className="text-sm text-muted-foreground">{changeOutcomes[changePreview.refusal]}</p>)}
          {subscriptionChanges.length > 0 && <ul className="divide-y text-sm">{subscriptionChanges.map((c) => <li key={c.id} className="grid gap-1 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={changeStates[c.state]?.tone ?? "neutral"} className={contrast[changeStates[c.state]?.tone ?? "neutral"]}>{changeStates[c.state]?.label ?? c.state}</StatusPill>
              <span>{changeLabels[c.kind] ?? c.kind}</span>
            </div>
            <span className="text-xs text-muted-foreground wrap-anywhere">{c.operatorEmail} · {c.reason}{c.ticketRef ? ` · ${c.ticketRef}` : ""} · {dateTime.format(c.createdAt)}{c.error ? ` · ${c.error}` : ""}</span>
          </li>)}</ul>}
        </div>}
      </SectionCard></section>}

      {(canManage || canCredit || canReadBilling) && <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        {canManage && <SectionCard title="Profile" description="Each change is logged.">
          <dl className="mb-3 grid gap-1.5">
            {fact("Country", profile?.country ?? "—")}
            {fact("Field", profile?.targetField ?? "—")}
            {fact("Target roles", roles)}
          </dl>
          {canEdit && <form action={editSubscriber} className="grid gap-3">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={acc.name} maxLength={120} />
            </div>
            {profile && (
              <div className="grid gap-1.5">
                <Label htmlFor="headline">Headline</Label>
                <Input id="headline" name="headline" defaultValue={profile.headline ?? ""} maxLength={160} />
              </div>
            )}
            <Button type="submit" size="sm" variant="outline" className="justify-self-start">
              Save
            </Button>
          </form>}
        </SectionCard>}

        {(canEdit || canCredit || canReadBilling) && <SectionCard title="Actions" description="Each one asks for confirmation and is logged.">
          {canCredit && <form action={giveCredit} className="grid gap-2">
            <input type="hidden" name="id" value={id} />
            <Label htmlFor="months">Give free months</Label>
            <div className="flex gap-2">
              <Input id="months" name="months" type="number" min={1} max={12} defaultValue={1} className="w-20" />
              <Input name="note" placeholder="Reason (internal)" maxLength={200} />
            </div>
            <p className="text-xs text-muted-foreground">Recorded on the account. The Stripe coupon is applied once billing is live (APP-042).</p>
            <ConfirmSubmit message="Give these free months to this person?">Give months</ConfirmSubmit>
          </form>}
          {canEdit && <form action={grantTestPlan} className="grid gap-2 border-t pt-3">
            <input type="hidden" name="id" value={id} />
            <p className="text-sm">Acesso de teste interno (30 dias, sem Stripe)</p>
            <p className="text-xs text-muted-foreground">Registado como PRO oferecido com origem «Teste interno». Não altera o plano nem conta como pagante.</p>
            <ConfirmSubmit message="Dar 30 dias de acesso de teste interno a esta conta?" disabled={subscriptionInProgress || proGrant.active}>
              Dar acesso de teste
            </ConfirmSubmit>
          </form>}
          {canEdit && <form action={forceDowngrade} className="grid gap-2 border-t pt-3">
            <input type="hidden" name="id" value={id} />
            <p className="text-sm">Force read-only (plan FREE)</p>
            <p className="text-xs text-muted-foreground">{subscriptionInProgress ? "This account has a subscription or a pending checkout." : "Only for accounts without a Stripe subscription."}</p>
            <ConfirmSubmit message="Move this account to FREE (read-only) now?" variant="destructive" disabled={subscriptionInProgress || acc.plan === "FREE"}>
              Force downgrade
            </ConfirmSubmit>
          </form>}
          {canReadBilling && <div className="grid gap-1 border-t pt-3">
            <p className="text-sm">Refund</p>
            <p className="text-xs text-muted-foreground">Needs Stripe (APP-004). Until then, refunds are done in the Stripe dashboard.</p>
          </div>}
        </SectionCard>}
      </div>}

      {canManage && <section id="pro" className="scroll-mt-24">
        <SectionCard title="PRO oferecido" description="Acesso PRO base com prazo, separado do Stripe: sem fatura, sem renovação e sem contar como pagante.">
          {proMessage && <p role="status" className="mb-3 text-sm font-medium">{proMessage}</p>}
          <dl className="mb-3 grid gap-2">
            {fact("Cobrança Stripe", subscription.associated ? (accessSummary.plan === "PAST_DUE" ? "Pagamento em atraso (tem precedência)" : "Subscrição associada (tem precedência)") : subscription.checkoutPending ? "Pagamento pendente" : "Sem cobrança programada")}
            {fact("Impacto financeiro", "Nenhum. Não cria fatura nem altera preços, trial futuro ou janela de fundador.")}
            {proGrant.pendingInvite && fact("Convite pendente", <Link href={`/admin/app/invites/${proGrant.pendingInvite}`} prefetch={false} className="underline underline-offset-4">Oferta a aguardar aceitação</Link>)}
          </dl>
          {proGrant.rows.length ? <ul className="mb-3 divide-y">
            {proGrant.rows.map((g) => <li key={g.id} className="grid gap-1 py-2 text-sm first:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={grantStates[g.status].tone} className={contrast[grantStates[g.status].tone]}>{grantStates[g.status].label}</StatusPill>
                <span>{grantOrigins[g.origin] ?? g.origin}</span>
                <span className="text-muted-foreground"><time dateTime={g.startsAt.toISOString()}>{dateTime.format(g.startsAt)}</time> → <time dateTime={(g.revokedAt ?? g.endsAt).toISOString()}>{dateTime.format(g.revokedAt ?? g.endsAt)}</time></span>
              </div>
              <p className="text-xs text-muted-foreground wrap-anywhere">{g.reason === "INTERNAL_TEST" ? "Teste interno" : g.reason}{g.ticketRef ? ` · ${g.ticketRef}` : ""} · {g.grantedBy || "Convite"}</p>
              {g.revokedAt && <p className="text-xs text-muted-foreground wrap-anywhere">Revogado por {g.revokedBy} · {g.revokeReason}</p>}
            </li>)}
          </ul> : <p className="mb-3 text-sm text-muted-foreground">Sem PRO oferecido nesta conta.</p>}
          {canEdit && (proGrant.active ? <form action={revokePro} className="grid gap-2 border-t pt-3">
            <input type="hidden" name="id" value={id} />
            <Label htmlFor="pro-revoke-reason">Motivo da revogação (obrigatório)</Label>
            <Input id="pro-revoke-reason" name="reason" required minLength={3} maxLength={200} />
            <p className="text-xs text-muted-foreground">O acesso PRO termina de imediato. Os dados ficam consultáveis e exportáveis, como no fim de um trial. O lugar fica livre.</p>
            <ConfirmSubmit message="Terminar já o PRO oferecido desta conta?" variant="destructive">Revogar PRO oferecido</ConfirmSubmit>
          </form> : <form action={grantPro} className="grid gap-2 border-t pt-3">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-1.5">
              <Label htmlFor="pro-reason">Motivo (obrigatório)</Label>
              <Input id="pro-reason" name="reason" required minLength={3} maxLength={200} disabled={!!proGrant.conflict} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pro-ticket">Referência do pedido (opcional)</Label>
              <Input id="pro-ticket" name="ticket" maxLength={191} placeholder="SA-1234abcd" disabled={!!proGrant.conflict} />
            </div>
            <p className="text-xs text-muted-foreground">{proGrant.conflict ? grantFeedback[proGrant.conflict] : "30 dias de 24 h a partir da confirmação. Ocupa um lugar enquanto durar."}</p>
            <ConfirmSubmit message="Oferecer 30 dias de PRO a esta conta, sem cobrança?" disabled={!!proGrant.conflict}>Oferecer PRO</ConfirmSubmit>
          </form>)}
        </SectionCard>
      </section>}

      {diagnostics && <section id="diagnostics" className="scroll-mt-24">
        <SectionCard title="Diagnóstico dos módulos" description="Estado das filas desta conta. Sem conteúdo de CV, respostas ou vagas; o ID técnico serve para escalar.">
          <div className="grid gap-4 xl:grid-cols-3">
            <div className="grid content-start gap-2">
              <h3 className="text-sm font-semibold">Market Match semanal</h3>
              {diagnostics.weekly.length ? <ul className="grid gap-2">{diagnostics.weekly.map((w) => <li key={w.id} className="grid gap-1 rounded-lg border p-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={queueTone(w.status, w.late || w.stuck)} className={contrast[queueTone(w.status, w.late || w.stuck)]}>{queueStates[w.status] ?? w.status}</StatusPill>
                  <span>Semana de {day(w.weekOf)}</span>
                  {w.late && <span className="font-medium text-amber-900 dark:text-amber-300">Atrasado</span>}
                  {w.stuck && <span className="font-medium text-amber-900 dark:text-amber-300">Processamento parado</span>}
                </div>
                <span className="text-muted-foreground">{w.items} vagas · {w.attempts} tentativas · aviso {w.noticeSent ? "enviado" : "não enviado"}{w.deliveredAt ? ` · entregue ${dateTime.format(w.deliveredAt)}` : ""}</span>
                {w.error && <span className="wrap-anywhere text-muted-foreground">Erro: {w.error}</span>}
                <code className="text-[11px] text-muted-foreground">{w.id}</code>
                {canRequeue && (w.status === "FAILED" || w.stuck) && <form action={weeklyAction}>
                  <input type="hidden" name="id" value={w.id} /><input type="hidden" name="op" value="requeue" />
                  <ConfirmSubmit message="Voltar a pôr este Market Match na fila? Fica registado.">Voltar a pôr na fila</ConfirmSubmit>
                </form>}
              </li>)}</ul> : <p className="text-xs text-muted-foreground">Sem Market Match.</p>}
            </div>
            <div className="grid content-start gap-2">
              <h3 className="text-sm font-semibold">CV com IA <span className="font-normal text-muted-foreground">· IA (todos os tipos) {diagnostics.cvAi.usedThisWeek}/{diagnostics.cvAi.quota} esta semana</span></h3>
              {diagnostics.cvAi.rows.length ? <ul className="grid gap-2">{diagnostics.cvAi.rows.map((r) => <li key={r.id} className="grid gap-1 rounded-lg border p-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={queueTone(r.status, r.stuck)} className={contrast[queueTone(r.status, r.stuck)]}>{queueStates[r.status] ?? r.status}</StatusPill>
                  <span>{r.kind === "LANGUAGE" ? `Outra língua (${r.targetLocale})` : "Revisão"}</span>
                </div>
                <span className="text-muted-foreground">{r.attempts} tentativas · pedido {dateTime.format(r.createdAt)}{r.finishedAt ? ` · fim ${dateTime.format(r.finishedAt)}` : ""}</span>
                {r.error && <span className="wrap-anywhere text-muted-foreground">Erro: {r.error}</span>}
                {!!r.redactions && <span className="text-muted-foreground">{r.redactions} contacto(s) retirado(s) do texto enviado à IA</span>}
                {r.injection && <span className="text-muted-foreground">Possíveis instruções ao modelo (só monitorização) · hash {r.injection}</span>}
                <code className="text-[11px] text-muted-foreground">{r.id}</code>
              </li>)}</ul> : <p className="text-xs text-muted-foreground">Sem pedidos.</p>}
            </div>
            <div className="grid content-start gap-2">
              <h3 className="text-sm font-semibold">Preparações com IA</h3>
              {diagnostics.jobPreps.length ? <ul className="grid gap-2">{diagnostics.jobPreps.map((r) => <li key={r.id} className="grid gap-1 rounded-lg border p-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={queueTone(r.status, r.stuck)} className={contrast[queueTone(r.status, r.stuck)]}>{queueStates[r.status] ?? r.status}</StatusPill>
                  <span>{r.kind === "LETTER" ? "Carta" : r.kind === "MESSAGE" ? "Só mensagem" : "CV + mensagem"}</span>
                </div>
                <span className="text-muted-foreground">{r.attempts} tentativas · pedido {dateTime.format(r.createdAt)}{r.finishedAt ? ` · fim ${dateTime.format(r.finishedAt)}` : ""}</span>
                {r.error && <span className="wrap-anywhere text-muted-foreground">Erro: {r.error}</span>}
                {!!r.redactions && <span className="text-muted-foreground">{r.redactions} contacto(s) retirado(s) do texto enviado à IA</span>}
                {r.injection && <span className="text-muted-foreground">Possíveis instruções ao modelo (só monitorização) · hash {r.injection}</span>}
                <code className="text-[11px] text-muted-foreground">{r.id}</code>
              </li>)}</ul> : <p className="text-xs text-muted-foreground">Sem preparações.</p>}
            </div>
            <div className="grid content-start gap-2">
              <h3 className="text-sm font-semibold">Entrevistas <span className="font-normal text-muted-foreground">· {diagnostics.interviews.usedThisWeek}/{diagnostics.interviews.quota} esta semana</span></h3>
              {diagnostics.interviews.rows.length ? <ul className="grid gap-2">{diagnostics.interviews.rows.map((r) => <li key={r.id} className="grid gap-1 rounded-lg border p-2 text-xs">
                <StatusPill tone={queueTone(r.status, r.stuck)} className={cn("w-fit", contrast[queueTone(r.status, r.stuck)])}>{queueStates[r.status] ?? r.status}</StatusPill>
                <span className="text-muted-foreground">{r.attempts} tentativas{r.submittedAt ? ` · enviada ${dateTime.format(r.submittedAt)}` : ""}{r.doneAt ? ` · fim ${dateTime.format(r.doneAt)}` : ""}</span>
                {r.error && <span className="wrap-anywhere text-muted-foreground">Erro: {r.error}</span>}
                <code className="text-[11px] text-muted-foreground">{r.id}</code>
              </li>)}</ul> : <p className="text-xs text-muted-foreground">Sem entrevistas submetidas.</p>}
            </div>
          </div>
          <dl className="mt-4 grid gap-2 border-t pt-3 sm:grid-cols-3">
            {fact("Revisões humanas", diagnostics.reviews.length ? diagnostics.reviews.map((r) => queueStates[r.status] ?? r.status).join(", ") : "Nenhuma")}
            {fact("Academy", `${diagnostics.academy.modulesDone} módulos · ${diagnostics.academy.certificates} certificados`)}
            {fact("Notificações recentes", diagnostics.notifications.length ? `${diagnostics.notifications.filter((n) => !n.readAt).length} por ler de ${diagnostics.notifications.length}` : "Nenhuma")}
          </dl>
          {canRequeue && <Link href="/admin/app/weekly" prefetch={false} className="mt-3 inline-block text-sm underline underline-offset-4">Abrir a fila do Market Match</Link>}
        </SectionCard>
      </section>}

      {service && <section id="service" className="scroll-mt-24">
        <SectionCard title="Comunicações de serviço" description="Envio controlado pelos circuitos existentes. Destinatário, idioma, modelo e motivo ficam registados.">
          {serviceOutcome && <p role="status" className="mb-3 text-sm font-medium">{serviceOutcome}</p>}
          <div className="grid gap-4 lg:grid-cols-2">
            {service.previews.map((p) => <form key={p.kind} action={sendServiceMessageAction} className="grid content-start gap-2 rounded-lg border p-3">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="kind" value={p.kind} />
              <p className="text-sm font-semibold">{serviceKinds[p.kind]}</p>
              {"recipient" in p && <dl className="grid gap-1 text-xs">
                {fact("Destinatário", p.recipient)}
                {fact("Idioma", label(languages, p.locale ?? ""))}
                {fact("Modelo", `${p.template} · ${p.subject}`)}
                {p.reference && fact("Fatura", p.reference)}
              </dl>}
              {p.refusal ? <p className="text-xs text-muted-foreground">{serviceRefusals[p.refusal]}</p> : <>
                <Label htmlFor={`svc-reason-${p.kind}`}>Motivo (obrigatório)</Label>
                <Input id={`svc-reason-${p.kind}`} name="reason" required minLength={3} maxLength={200} />
                <Label htmlFor={`svc-ticket-${p.kind}`}>Referência do pedido (opcional)</Label>
                <Input id={`svc-ticket-${p.kind}`} name="ticket" maxLength={191} placeholder="SA-1234abcd" />
                {p.kind === "PAYMENT_INSTRUCTIONS" && <p className="text-xs text-muted-foreground">{"checksStripe" in p && p.checksStripe ? "Antes de enviar, confirmamos no Stripe que a fatura continua por pagar." : "Sem ligação ao Stripe: usa o último estado recebido pelo webhook."}</p>}
                <ConfirmSubmit message={`Enviar «${serviceKinds[p.kind]}» para ${"recipient" in p ? p.recipient : "esta conta"}?`}>Enviar</ConfirmSubmit>
              </>}
            </form>)}
          </div>
          <h3 className="mt-4 text-sm font-semibold">Histórico</h3>
          {service.history.manual.length || service.history.automatic.length ? <ul className="mt-2 divide-y text-sm">
            {[...service.history.manual.map((m) => ({ key: m.id, at: m.createdAt, node: <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={serviceStates[m.state]?.tone ?? "neutral"} className={contrast[serviceStates[m.state]?.tone ?? "neutral"]}>{serviceStates[m.state]?.label ?? m.state}</StatusPill>
                <span>{serviceKinds[m.kind] ?? m.kind}</span>
              </div>
              <p className="text-xs text-muted-foreground wrap-anywhere">{m.operatorEmail} · {m.reason}{m.ticketRef ? ` · ${m.ticketRef}` : ""}{m.reference ? ` · ${m.reference}` : ""}{m.provider ? ` · ${m.provider}` : ""}{m.error ? ` · ${m.error}` : ""}</p>
            </div> })), ...service.history.automatic.map((a) => ({ key: a.id, at: a.createdAt, node: <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={a.status === "SENT" ? "success" : "warning"} className={contrast[a.status === "SENT" ? "success" : "warning"]}>{a.status === "SENT" ? "Aceite pelo fornecedor" : "Falhou"}</StatusPill>
              <span>{automaticKinds[a.kind] ?? a.kind}</span>
            </div> }))].sort((x, y) => y.at.getTime() - x.at.getTime()).map((row) => <li key={row.key} className="grid gap-1 py-2">
              {row.node}<time className="text-xs text-muted-foreground" dateTime={row.at.toISOString()}>{dateTime.format(row.at)}</time>
            </li>)}
          </ul> : <p className="mt-2 text-sm text-muted-foreground">Sem comunicações de serviço.</p>}
        </SectionCard>
      </section>}

      {invitation && <SectionCard title="Convite" action={<InvitationPill state={invitation.state} />}>
        <dl className="grid gap-2">
          {fact("Última tentativa", <InvitationTimestamp value={invitation.attemptedAt} />)}
          {fact("Aceite em", <InvitationTimestamp value={invitation.acceptedAt} />)}
        </dl>
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/app/invites/${invitation.id}`} prefetch={false}>Abrir convite</Link>
        </Button>
      </SectionCard>}

      {canManage && <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Applications by status">
          {apps.length ? (
            <ul className="grid gap-1.5 text-sm">
              {apps.map((a) => (
                <li key={a.status} className="flex justify-between">
                  <span>{a.status}</span>
                  <span className="tabular-nums">{a._count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No applications.</p>
          )}
        </SectionCard>
        <SectionCard title="Weekly Market Match" action={canReadAudit ? <Link className="text-sm underline" href="/admin/app/weekly">Queue</Link> : undefined}>
          <ResponsiveTable data={weekly} rowKey={(w) => w.id} columns={[{ key: "w", header: "Week", primary: true, cell: (w) => day(w.weekOf) }, { key: "s", header: "Status", cell: (w) => w.status }]} empty="None yet." />
        </SectionCard>
      </div>}

      {canReadBilling && <SectionCard title="Cronologia de cobrança" description="Faturas e mudanças de subscrição escritas pelo webhook Stripe e pelas ações acima. Uma tentativa repetida não cria nova linha.">
        <ResponsiveTable data={events} rowKey={(e) => e.id} columns={[
          { key: "at", header: "Data", primary: true, cell: (e) => <time dateTime={e.at.toISOString()}>{dateTime.format(e.at)}</time> },
          { key: "t", header: "Evento", cell: (e) => subEventLabels[e.type] ?? e.type },
          { key: "a", header: "Valor", cell: (e) => eur(e.amountCents) },
          { key: "m", header: "Referência Stripe", cell: (e) => <span className="text-xs text-muted-foreground break-all">{e.stripeRef ?? "—"}</span> },
        ]} empty="Sem eventos de cobrança." />
      </SectionCard>}

      {canReadAudit && <SectionCard title="Auditoria" description="Últimos 30 acessos e alterações à conta e aos pedidos e convites associados.">
        <ResponsiveTable data={audit} rowKey={(entry) => entry.id} columns={[
          { key: "at", header: "Data", primary: true, cell: (entry) => <time dateTime={entry.at.toISOString()}>{dateTime.format(entry.at)}</time> },
          { key: "actor", header: "Operador", cell: (entry) => <span className="wrap-anywhere">{entry.adminEmail || "Titular do email"}
            {entry.capability && <span className="block text-xs text-muted-foreground">{entry.capability}</span>}
          </span> },
          { key: "target", header: "Objeto", cell: (entry) => entry.targetType === "ACCOUNT" ? "Conta"
            : entry.targetType === "APP_INVITE" ? canManage
              ? <Link prefetch={false} href={`/admin/app/invites/${entry.accountId}`} className="rounded-sm underline underline-offset-4">Convite</Link>
              : "Convite"
            : canSupport
            ? <Link prefetch={false} href={ticketHref(entry.accountId)} className="rounded-sm underline underline-offset-4">{ticketRef(entry.accountId)}</Link>
            : `Pedido ${ticketRef(entry.accountId)}` },
          { key: "action", header: "Ação", cell: (entry) => <>{auditActions[entry.action] ?? entry.action}
            {entry.field && <span className="block text-xs text-muted-foreground wrap-anywhere">{entry.field}</span>}
          </> },
          { key: "reason", header: "Motivo", cell: (entry) => entry.reason ? auditReasons[entry.reason] ?? entry.reason : "—" },
          { key: "outcome", header: "Resultado", cell: (entry) => ({ APPLIED: "Registado", FAILED: "Falhou", UNKNOWN: "Por confirmar" }[entry.outcome ?? ""] ?? entry.outcome ?? "—") },
        ]} empty="Sem registos de auditoria." />
      </SectionCard>}
    </div>
  );
}
