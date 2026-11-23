import Link from "next/link";
import { cookies } from "next/headers";
import { CardShell } from "@/components/app/card-shell";
import { ReplyExternalSupport, SupportFallback } from "@/components/app/external-support-forms";
import { appLocale } from "@/lib/app/copy";
import { SUPPORT_COPY } from "@/lib/app/copy-support";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { intlLocale } from "@/lib/app/money";
import { readVerifiedExternalSupportTicket, SupportError } from "@/lib/app/support";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { canReopenSupportTicket } from "@/lib/app/support-data";
import { readExternalSupportSession } from "@/lib/app/support-external";
import { SUPPORT_SESSION_COOKIE } from "@/lib/app/support-external-keys";
import { externalSupportPath, supportReference } from "@/lib/app/support-mail";

export default async function ExternalConversationPage({ params }: { params: Promise<{ locale: string; ticketId: string }> }) {
  const { locale: raw, ticketId } = await params;
  const locale = appLocale(raw);
  const c = EXTERNAL_SUPPORT_COPY[locale];
  const support = SUPPORT_COPY[locale];
  const base = externalSupportPath(locale);
  const cookie = (await cookies()).get(SUPPORT_SESSION_COOKIE)?.value;
  const denied = (message: string) => (
    <CardShell title={c.title} bodyClassName="grid gap-3">
      <p>{message}</p>
      <Link href={base} className="w-fit text-sm text-brand underline">{c.back}</Link>
      <SupportFallback copy={c} />
    </CardShell>
  );
  let ticket;
  try {
    const owner = await readExternalSupportSession(cookie, ticketId);
    if (!owner) return denied(c.session);
    ticket = await readVerifiedExternalSupportTicket(owner.id, ticketId);
  } catch (error) {
    return denied(error instanceof SupportError && error.code === "NOT_FOUND" ? c.session : c.unavailable);
  }
  const time = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" });
  const canReply = ticket.status !== "RESOLVED" || canReopenSupportTicket(ticket.resolvedAt, new Date());
  const closedMessage = !canReply && (await isSupportPilotIntakeOpen() ? c.resolved : c.intakePaused);
  return (
    <>
      <header>
        <Link href={base} className="inline-flex min-h-11 items-center text-sm text-brand underline">{c.back}</Link>
        <h1 className="text-2xl font-semibold wrap-anywhere">{ticket.subject}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{supportReference(ticket.id)} · {c.keepReference}</p>
      </header>
      <CardShell title={support.team} bodyClassName="grid gap-4">
        <ol className="grid gap-4">
          {ticket.events.map((event) => {
            const mine = event.actorKind === "EXTERNAL";
            return (
              <li key={event.id} className={`grid min-w-0 max-w-[90%] gap-1 ${mine ? "justify-self-end" : "justify-self-start"}`}>
                <p className="text-xs text-muted-foreground">{mine ? support.you : support.team} · <time dateTime={event.createdAt.toISOString()}>{time.format(event.createdAt)}</time></p>
                <p className={`rounded-xl border px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere ${mine ? "border-transparent bg-brand-soft" : "bg-background"}`}>{event.message?.body}</p>
              </li>
            );
          })}
        </ol>
        <div className="border-t pt-4">{canReply ? <ReplyExternalSupport ticketId={ticket.id} base={base} copy={c} button={support.sendReply} /> : <p className="text-sm text-muted-foreground">{closedMessage}</p>}</div>
      </CardShell>
    </>
  );
}
