import { RetrySupportEmail } from "./retry-support-email";
import Link from "next/link";
import { ArrowLeft, Inbox, MessageSquareText } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { inboxAccountHref, subscriberFromInboxHref } from "@/lib/admin/account-support-navigation";
import { readSupportInbox } from "@/lib/admin/support-inbox";
import { categories, inboxHref, label, languages, priorities, reopenReasons, resolveReasons, states, views, type InboxParams } from "@/lib/admin/support-inbox-config";
import { cn } from "@/lib/utils";
import { AppTabs } from "../app-tabs";
import { SupportComposer, SupportTicketActions } from "./ticket-controls";

type InboxData = Awaited<ReturnType<typeof readSupportInbox>>;
type Ticket = NonNullable<InboxData["ticket"]>;

const tones: Record<string, Tone> = {
  NEW: "info", IN_PROGRESS: "neutral", WAITING_CUSTOMER: "warning", WAITING_TEAM: "warning", RESOLVED: "success",
};
const ticketTime = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short" });
const queueTime = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", timeStyle: "short" });

function State({ value }: { value: string }) {
  return <StatusPill tone={tones[value]} className={value === "RESOLVED" ? "text-green-800 dark:text-green-300" : undefined}>{label(states, value)}</StatusPill>;
}

function FilterSelect({ title, name, value, options, all }: {
  title: string; name: string; value?: string; options: Record<string, string>; all?: string;
}) {
  return (
    <div className="grid min-w-0 gap-1 text-xs font-medium">
      <label htmlFor={`support-filter-${name}`}>{title}</label>
      <select className="min-h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
        id={`support-filter-${name}`} name={name} defaultValue={value ?? ""}>
        {all && <option value="">{all}</option>}
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </div>
  );
}

function SupportQueue({ data }: { data: InboxData }) {
  const { filters, ticket, rows, pages, total } = data;
  const assignees: Record<string, string> = { none: "Sem responsável", ...Object.fromEntries(data.assignable.map((person) => [person.id, person.label])) };
  if (filters.assignee && !Object.hasOwn(assignees, filters.assignee)) assignees[filters.assignee] = "Responsável indisponível";
  const prev = inboxAccountHref({ ...filters, page: filters.page - 1 }, ticket?.id, data.accountsReturn);
  const next = inboxAccountHref({ ...filters, page: filters.page + 1 }, ticket?.id, data.accountsReturn);
  return (
    <Card aria-label="Fila de suporte" className={cn("min-w-0 gap-0 overflow-hidden py-0", ticket && "hidden lg:flex")}>
      <div className="grid gap-3 px-4 pt-4 pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <h2 className="text-sm font-semibold">{views[filters.view]}</h2>
          {filters.account && <span className="text-xs text-muted-foreground">Pedidos de uma conta</span>}
          <span className="text-xs text-muted-foreground">{total} {total === 1 ? "pedido" : "pedidos"}</span>
        </div>
        <form method="get" action="/admin/app" key={inboxHref(filters)} className="grid gap-2.5">
          <input name="tab" type="hidden" value="support" />
          {filters.account && <input name="account" type="hidden" value={filters.account} />}
          {data.accountsReturn && <input name="accountsReturn" type="hidden" value={data.accountsReturn} />}
          <Input name="q" type="search" aria-label="Pesquisar pedidos" placeholder="Pesquisar pedidos"
            defaultValue={filters.q} maxLength={160} className="w-full" />
          <FilterSelect title="Vista" name="view" value={filters.view} options={views} />
          <div className="grid grid-cols-2 gap-2">
            <FilterSelect title="Estado" name="status" value={filters.status} options={states} all="Todos" />
            <FilterSelect title="Tema" name="category" value={filters.category} options={categories} all="Todos" />
            <FilterSelect title="Idioma" name="locale" value={filters.locale} options={languages} all="Todos" />
            <FilterSelect title="Responsável" name="assignee" value={filters.assignee} options={assignees} all="Todos" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button size="sm" type="submit">Aplicar filtros</Button>
            <Link href={inboxHref()} prefetch={false} className="text-xs text-muted-foreground underline">Limpar</Link>
          </div>
        </form>
      </div>
      <ul className="divide-y border-t">
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={inboxAccountHref(filters, row.id, data.accountsReturn)} prefetch={false} aria-current={row.id === ticket?.id ? "page" : undefined}
              className={cn("grid gap-1 px-4 py-3 outline-offset-[-3px] hover:bg-muted focus-visible:outline-ring",
                row.id === ticket?.id && "bg-muted shadow-[inset_2px_0_var(--foreground)]")}>
              <span className="text-xs text-muted-foreground">
                <span title={`SA-${row.id}`}>SA-{row.id.slice(-8)}</span> · {queueTime.format(row.firstUnansweredAt ?? row.lastPublicAt)}
              </span>
              <strong className="text-sm leading-snug wrap-anywhere">{row.subject}</strong>
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground wrap-anywhere">{row.externalRequestId ? "Externo · email confirmado" : row.account?.name || "Conta SOJI"}</span>
                <State value={row.status} />
                {row.firstUnansweredAt && row.status !== "WAITING_CUSTOMER" && <StatusPill tone="warning">Por responder</StatusPill>}
                {(row.priority === "HIGH" || row.priority === "URGENT") && <StatusPill tone="warning">{label(priorities, row.priority)}</StatusPill>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!rows.length && <p className="border-t px-4 py-6 text-center text-sm text-muted-foreground">Sem pedidos nesta vista.</p>}
      {pages > 1 && (
        <nav aria-label="Páginas da fila" className="flex items-center justify-between gap-2 border-t p-3 text-xs">
          {filters.page > 1 ? <Link href={prev} prefetch={false} className="underline">Anterior</Link> : <span />}
          <span>{filters.page} / {pages}</span>
          {filters.page < pages ? <Link href={next} prefetch={false} className="underline">Seguinte</Link> : <span />}
        </nav>
      )}
    </Card>
  );
}

function AccountContext({ data, ticket }: { data: InboxData; ticket: Ticket }) {
  const { account, external } = data;
  const contextName = ticket.contextKind && label({
    APPLICATION: "Candidatura", MARKET_MATCH: "Market Match", CV_REQUEST: "Pedido de CV",
  }, ticket.contextKind);
  return (
    <div className="grid gap-4 text-sm">
      {account ? (
        <>
          <div>
            <p className="font-semibold wrap-anywhere">{account.name || "Conta SOJI"}</p>
            <p className="text-xs text-muted-foreground wrap-anywhere">{account.email}</p>
          </div>
          <dl className="grid gap-2">
            <div><dt className="text-xs text-muted-foreground">Identidade</dt><dd>{account.verified ? "Email confirmado" : "Email por confirmar"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Acesso atual</dt><dd>{account.access}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Cobrança</dt><dd>{account.billing}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Idioma</dt><dd>{Object.hasOwn(languages, account.locale) ? label(languages, account.locale) : languages.unknown}</dd></div>
          </dl>
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href={subscriberFromInboxHref(account.id, data.filters, ticket.id, data.accountsReturn)} prefetch={false}>Abrir ficha</Link>
          </Button>
        </>
      ) : external ? (
        <div className="grid gap-2">
          <StatusPill tone="info">Externo · email confirmado</StatusPill>
          <p className="text-xs text-muted-foreground wrap-anywhere">{external.email}</p>
          <p className="text-xs text-muted-foreground">Para alterar uma conta ou partilhar dados, pede à pessoa que entre ou recupere o acesso e valida a identidade pelo processo da conta.</p>
        </div>
      ) : <p className="text-muted-foreground">{ticket.accountId ? "Conta indisponível." : "Pedido externo sem conta associada."}</p>}
      {contextName && ticket.contextId && <p className="border-t pt-3 wrap-anywhere"><span className="block text-xs text-muted-foreground">{contextName}</span>{ticket.contextId}</p>}
    </div>
  );
}

const eventNames: Record<string, string> = {
  REOPEN: "Reabriu o pedido", OWNER_REOPEN: "Reabriu o pedido", RESOLVE: "Resolveu o pedido",
  ASSIGN: "Alterou o responsável", SET_PRIORITY: "Alterou a prioridade",
};

const emailStates: Record<string, string> = {
  PENDING: "Email pendente", SENDING: "Email em envio", SENT: "Email enviado",
  FAILED: "Falha no envio de email", SKIPPED: "Sem destinatário elegível", UNKNOWN: "Envio de email por confirmar",
};

function Conversation({ data, ticket }: { data: InboxData; ticket: Ticket }) {
  const { filters, account, staff, deliveries } = data;
  const deliveryByEvent = new Map(deliveries.map((delivery) => [delivery.eventId, delivery]));
  const people = new Map(staff.map((person) => [person.id, person.label]));
  const assignee = ticket.assigneeId ? { id: ticket.assigneeId, label: people.get(ticket.assigneeId) ?? "Operador" } : null;
  const resolved = ticket.status === "RESOLVED";
  return (
    <Card aria-labelledby="support-ticket-title" className="min-w-0 gap-0 overflow-hidden py-0">
      <header className="grid gap-2.5 border-b px-4 py-4">
        <Link href={inboxAccountHref(filters, undefined, data.accountsReturn)} prefetch={false} className="flex w-fit items-center gap-2 text-sm underline lg:hidden">
          <ArrowLeft className="size-4" aria-hidden /> Voltar aos pedidos
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-xs text-muted-foreground wrap-anywhere">SA-{ticket.id} · {label(categories, ticket.category)}</p>
          <div className="flex flex-wrap gap-2">{ticket.externalRequestId && <StatusPill tone="info">Pedido externo</StatusPill>}<State value={ticket.status} /></div>
        </div>
        <h2 id="support-ticket-title" tabIndex={-1} className="text-lg leading-tight font-semibold wrap-anywhere">{ticket.subject}</h2>
        {data.writable && <SupportTicketActions key={ticket.id} ticketId={ticket.id} version={ticket.version} resolved={resolved}
          assignee={assignee} priority={ticket.priority} currentOperatorId={data.operatorId} operators={data.assignable} />}
        <Sheet>
          <SheetTrigger asChild><Button variant="outline" size="sm" className="w-fit xl:hidden">Ver contexto</Button></SheetTrigger>
          <SheetContent className="w-[min(90vw,24rem)] overflow-y-auto">
            <SheetHeader><SheetTitle>Contexto da conta</SheetTitle><SheetDescription className="sr-only">Identidade, acesso e cobrança</SheetDescription></SheetHeader>
            <div className="px-4 pb-4"><AccountContext data={data} ticket={ticket} /></div>
          </SheetContent>
        </Sheet>
      </header>

      <ScrollArea className="min-w-0" viewportProps={{
        tabIndex: 0, role: "region", "aria-label": "Histórico da conversa",
        className: "max-h-[27rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
      }}>
        <ol aria-label="Histórico do pedido" className="grid min-w-0 gap-3 px-4 py-4">
          {ticket.events.map((event) => {
            const staffMessage = event.actorKind === "OPERATOR";
            const actor = staffMessage ? people.get(event.operatorId ?? "") ?? "Equipa SOJI" : account?.name || (ticket.accountId ? "Titular" : "Pedido externo");
            const internal = event.message?.visibility === "INTERNAL";
            const delivery = deliveryByEvent.get(event.id);
            const detail = event.assigneeId ? people.get(event.assigneeId) ?? "Operador"
              : event.priority ? label(priorities, event.priority)
                : event.reason ? label({ ...resolveReasons, ...reopenReasons }, event.reason) : null;
            return (
              <li key={event.id} className={cn("grid min-w-0 max-w-full gap-1", internal ? "rounded-md border bg-warning/10 p-3"
                : event.message ? staffMessage ? "w-fit justify-self-end sm:max-w-[85%]" : "w-fit sm:max-w-[85%]" : "rounded-md bg-muted/60 px-3 py-2")}>
                <p className="text-xs text-muted-foreground wrap-anywhere">
                  {internal && <strong className="text-warning">{event.kind === "ESCALATE" ? "Escalado · Nota interna" : "Nota interna"} · </strong>}
                  <strong className="text-foreground">{actor}</strong> · <time dateTime={event.createdAt.toISOString()}>{ticketTime.format(event.createdAt)}</time>
                </p>
                {event.message && <p className={cn("text-sm wrap-anywhere whitespace-pre-wrap",
                  !internal && "rounded-md border px-3 py-2", staffMessage && !internal && "bg-muted")}>{event.message.body}</p>}
                {delivery && <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={delivery.emailState === "FAILED" || delivery.emailState === "UNKNOWN" ? "warning" : "neutral"}>{emailStates[delivery.emailState] ?? emailStates.PENDING}</StatusPill>
                  {delivery.emailState === "FAILED" && data.writable && <RetrySupportEmail ticketId={ticket.id} eventId={event.id} />}
                </div>}
                {(!event.message || event.kind === "OWNER_REOPEN" || event.kind === "ESCALATE") &&
                  <p className="text-xs wrap-anywhere">{eventNames[event.kind]}{detail && (eventNames[event.kind] ? ` · ${detail}` : detail)}</p>}
              </li>
            );
          })}
        </ol>
      </ScrollArea>
      {data.writable ? <SupportComposer key={ticket.id} ticketId={ticket.id} version={ticket.version} resolved={resolved} />
        : <p className="border-t p-4 text-sm text-muted-foreground">A conversa está disponível para consulta.</p>}
    </Card>
  );
}

export async function SupportInbox({ params }: { params: InboxParams }) {
  const data = await readSupportInbox(params);
  const { ticket, filters } = data;
  return (
    <div lang="pt-PT" className="flex min-w-0 flex-col gap-4">
      <PageHeader title="Suporte" description="Pedidos de ajuda na SOJI App." actions={<Link href="/admin/app/incidents" prefetch={false} className="text-sm underline underline-offset-4">Incidentes</Link>} />
      <AppTabs current="support" canViewSupport canViewAccounts={data.canViewAccounts} canViewSubscriptions={data.canViewSubscriptions} canConfigure={data.canConfigure} />
      <div className={cn("grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(220px,258px)_minmax(0,1fr)]",
        ticket && "xl:grid-cols-[minmax(220px,258px)_minmax(0,1fr)_minmax(190px,224px)]")}>
        <SupportQueue data={data} />
        {ticket ? <Conversation data={data} ticket={ticket} />
          : <Card className={cn("min-w-0 items-center gap-2 px-4 py-12 text-center text-sm text-muted-foreground", !data.requested && "hidden lg:flex")}>
            {data.requested ? <Inbox className="size-5" aria-hidden /> : <MessageSquareText className="size-5" aria-hidden />}
            <p>{data.requested ? "Pedido indisponível." : "Seleciona um pedido para ver a conversa."}</p>
            {data.requested && <Link href={inboxAccountHref(filters, undefined, data.accountsReturn)} prefetch={false} className="underline">Voltar aos pedidos</Link>}
          </Card>}
        {ticket && <aside className="hidden min-w-0 xl:block"><SectionCard title="Contexto da conta" className="gap-3 py-4">
          <AccountContext data={data} ticket={ticket} />
        </SectionCard></aside>}
      </div>
    </div>
  );
}
