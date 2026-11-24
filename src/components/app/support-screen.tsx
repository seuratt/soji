import Link from "next/link";
import { ArrowLeft, LifeBuoy } from "lucide-react";
import { CardShell } from "@/components/app/card-shell";
import { EmptyState, Pill, type PillTone } from "@/components/app/states";
import { SupportForm } from "@/components/app/support-form";
import { Button } from "@/components/ui/button";
import { APP_COPY, appPath, type AppLocale } from "@/lib/app/copy";
import { SUPPORT_COPY, type SupportCopy } from "@/lib/app/copy-support";
import { listAccountSupportTickets, readAccountSupportTicket, SupportError } from "@/lib/app/support";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { canReopenSupportTicket } from "@/lib/app/support-data";

type Ticket = Awaited<ReturnType<typeof readAccountSupportTicket>>;
type TicketRow = Awaited<ReturnType<typeof listAccountSupportTickets>>[number];

const statusTones: Record<keyof SupportCopy["statuses"], PillTone> = {
  NEW: "brand",
  IN_PROGRESS: "info",
  WAITING_CUSTOMER: "warning",
  WAITING_TEAM: "info",
  RESOLVED: "success",
};

function statusOf(row: { status: string }) {
  return Object.hasOwn(statusTones, row.status) ? row.status as keyof typeof statusTones : "NEW";
}

function TicketList({ rows, current, base, copy: c, formatter }: {
  rows: TicketRow[];
  current?: string;
  base: string;
  copy: SupportCopy;
  formatter: Intl.DateTimeFormat;
}) {
  return (
    <CardShell title={c.queue} bodyClassName="p-0">
      <ul className="divide-y">
        {rows.map((row) => {
          const status = statusOf(row);
          return (
            <li key={row.id}>
              <Link href={`${base}/${encodeURIComponent(row.id)}`} aria-current={row.id === current ? "page" : undefined} className="grid min-h-14 gap-1 px-4 py-3 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-brand-soft">
                <span className="text-sm font-semibold wrap-anywhere">{row.subject}</span>
                <span className="text-xs text-muted-foreground">SA-{row.id.slice(-8)} · <time dateTime={row.lastPublicAt.toISOString()}>{formatter.format(row.lastPublicAt)}</time></span>
                <Pill tone={statusTones[status]} className="justify-self-start">{c.statuses[status]}</Pill>
              </Link>
            </li>
          );
        })}
      </ul>
    </CardShell>
  );
}

function Conversation({ ticket, locale, base, sent, formatter, intakeOpen }: {
  ticket: Ticket;
  locale: AppLocale;
  base: string;
  sent: boolean;
  intakeOpen: boolean;
  formatter: Intl.DateTimeFormat;
}) {
  const c = SUPPORT_COPY[locale];
  const status = statusOf(ticket);
  const resolved = status === "RESOLVED";
  const canReopen = resolved && canReopenSupportTicket(ticket.resolvedAt, new Date());
  const nextStep = resolved ? (canReopen ? c.reopen : intakeOpen ? c.closed : c.intakePaused) : (status === "WAITING_CUSTOMER" ? c.waitingYou : c.waitingTeam);
  const category = Object.hasOwn(c.categoryNames, ticket.category) ? c.categoryNames[ticket.category as keyof typeof c.categoryNames] : c.categoryNames.OTHER;
  const conversationPath = `${base}/${encodeURIComponent(ticket.id)}`;

  return (
    <CardShell
      title={ticket.subject}
      titleClassName="line-clamp-none wrap-anywhere"
      subtitle={`SA-${ticket.id.slice(-8)} · ${category}`}
      bodyClassName="p-0"
    >
      <div className="grid gap-3 p-4 sm:p-5">
        <Pill tone={statusTones[status]} className="justify-self-start">{c.statuses[status]}</Pill>
        {sent && <p role="status" className="text-sm text-success">{c.sentOpening}</p>}
        <ol className="grid gap-4">
          {ticket.events.map((event) => {
            const mine = event.actorKind === "ACCOUNT";
            return (
              <li key={event.id} className={`grid min-w-0 max-w-[90%] gap-1 ${mine ? "justify-self-end" : "justify-self-start"}`}>
                <p className={`text-xs text-muted-foreground ${mine ? "text-right" : ""}`}>
                  {mine ? c.you : c.team} · <time dateTime={event.createdAt.toISOString()}>{formatter.format(event.createdAt)}</time>
                </p>
                <p className={`rounded-xl border px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere ${mine ? "border-transparent bg-brand-soft" : "bg-background"}`}>{event.message?.body}</p>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="grid gap-3 border-t p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">{nextStep}</p>
        {resolved && !canReopen
          ? (intakeOpen && <Button asChild variant="outline" className="min-h-11 w-fit"><Link href={`${base}/new?previous=${encodeURIComponent(ticket.id)}`}>{c.followUp}</Link></Button>)
          : <SupportForm key={ticket.id} copy={c} base={base} ticketId={ticket.id} signInHref={appPath(locale, `/login?next=${encodeURIComponent(conversationPath)}`)} />}
      </div>
    </CardShell>
  );
}

export async function SupportScreen({ locale, ticketId, sent = false, before }: { locale: AppLocale; ticketId?: string; sent?: boolean; before?: React.ReactNode }) {
  const c = SUPPORT_COPY[locale];
  const base = appPath(locale, "/help");
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  let rows: TicketRow[];
  let ticket: Ticket | undefined;
  let intakeOpen: boolean;
  try {
    [rows, ticket, intakeOpen] = await Promise.all([
      listAccountSupportTickets(),
      ticketId === undefined ? undefined : readAccountSupportTicket(ticketId).catch((error: unknown) => {
        if (error instanceof SupportError && error.code === "NOT_FOUND") return undefined;
        throw error;
      }),
      isSupportPilotIntakeOpen(),
    ]);
  } catch (error) {
    // The authenticated layout owns the redirect and keeps the full incoming path.
    if (error instanceof SupportError && error.code === "SIGNED_OUT") return null;
    throw error;
  }

  const newButton = intakeOpen && <Button asChild className="min-h-11 w-fit bg-brand-button text-white hover:bg-brand-button/90"><Link href={`${base}/new`}>{c.newTicket}</Link></Button>;
  if (ticketId !== undefined && !ticket) {
    return (
      <EmptyState icon={<LifeBuoy />} title={c.missing} body={c.unavailable}
        action={<Button asChild variant="outline" className="min-h-11"><Link href={base}>{APP_COPY[locale].nav.help}</Link></Button>}
      />
    );
  }

  return (
    <div className="grid min-w-0 gap-5">
      {ticket && <Link href={base} className="flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-brand lg:hidden"><ArrowLeft className="size-4" aria-hidden />{c.title}</Link>}
      <header className={`${ticket ? "sr-only lg:not-sr-only lg:flex" : "flex"} flex-wrap items-center justify-between gap-3`}>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          {intakeOpen && <p className="mt-1 text-sm text-muted-foreground">{c.intro}</p>}
        </div>
        {rows.length > 0 && <div className={ticket ? "hidden lg:block" : undefined}>{newButton}</div>}
      </header>
      {!intakeOpen && !ticket && <p className="text-sm text-muted-foreground">{c.intakePaused}</p>}
      {!ticket && before}
      {rows.length === 0
        ? <EmptyState icon={<LifeBuoy />} title={c.empty} action={newButton} />
        : <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className={ticket ? "hidden lg:block" : undefined}>
              <TicketList rows={rows} current={ticket?.id} base={base} copy={c} formatter={formatter} />
            </div>
            {ticket
              ? <Conversation ticket={ticket} base={base} locale={locale} sent={sent} formatter={formatter} intakeOpen={intakeOpen} />
              : <EmptyState icon={<LifeBuoy />} title={c.choose} className="hidden lg:grid" />}
          </div>}
    </div>
  );
}
