import { HelpArticleV2, HelpHomeV2, NewRequestV2, SupportConversationV2 } from "./help-screens";
import { APP_COPY, appPath, type AppLocale } from "@/lib/app/copy";
import { SUPPORT_COPY } from "@/lib/app/copy-support";
import { SECONDARY_V2_COPY } from "@/lib/app/copy-secondary-v2";
import { HELP_ARTICLES, HELP_UI, searchHelp, type HelpArticle } from "@/lib/app/help-articles";
import { listAccountSupportTickets, readAccountSupportTicket, SupportError } from "@/lib/app/support";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { canReopenSupportTicket } from "@/lib/app/support-data";
import { currentAccess } from "@/lib/app/entitlements-server";
import { ondaCFor } from "@/lib/app/onda-c-server";
import { ONDA_C_COPY } from "@/lib/app/copy-onda-c";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import type { SupportFormV2Props } from "./support-form-v2";

/**
 * Server halves of Ajuda v2 (APP-532 part A): they load the help and support data and hand it to the v2 screens. The
 * /app/help route pages render them.
 */
/** Onda C: the support texts signed by Pedro, with the response time, while Onda C is on for this account. */
async function supportCopy(locale: AppLocale) {
  const base = SUPPORT_COPY[locale];
  const { account } = await currentAccess();
  return (await ondaCFor(account)) ? { ...base, ...ONDA_C_COPY[locale].support } : base;
}

async function timeZone() {
  const { account } = await currentAccess();
  return account?.timezone || "Europe/Lisbon";
}

export async function HelpHomePage({ locale, query }: { locale: AppLocale; query: string }) {
  const c = await supportCopy(locale);
  const base = appPath(locale, "/help");
  let tickets: Awaited<ReturnType<typeof listAccountSupportTickets>>;
  let intakeOpen: boolean;
  try {
    [tickets, intakeOpen] = await Promise.all([listAccountSupportTickets(), isSupportPilotIntakeOpen()]);
  } catch (error) {
    if (error instanceof SupportError && error.code === "SIGNED_OUT") return null;
    throw error;
  }
  const names = c.categoryNames;
  const groups = [...new Set(HELP_ARTICLES.map((a) => a.category))].map((category) => ({
    category,
    name: names[category as keyof typeof names] ?? category,
    articles: HELP_ARTICLES.filter((a) => a.category === category),
  }));
  return (
    <HelpHomeV2
      locale={locale}
      title={APP_COPY[locale].nav.help}
      ui={HELP_UI[locale]}
      c={c}
      v={SECONDARY_V2_COPY[locale].help}
      query={query}
      action={base}
      found={query.trim() ? searchHelp(locale, query) : []}
      groups={groups}
      articleHref={(slug) => `${base}/artigo/${slug}`}
      newHref={`${base}/new`}
      intakeOpen={intakeOpen}
      tickets={tickets}
      ticketHref={(id) => `${base}/${encodeURIComponent(id)}`}
      timeZone={await timeZone()}
    />
  );
}

export async function HelpArticlePage({ locale, article }: { locale: AppLocale; article: HelpArticle }) {
  const base = appPath(locale, "/help");
  return (
    <HelpArticleV2
      locale={locale}
      article={article}
      ui={HELP_UI[locale]}
      backHref={base}
      supportHref={`${base}/new?category=${article.category}`}
      intakeOpen={await isSupportPilotIntakeOpen()}
    />
  );
}

export async function SupportConversationPage({ locale, ticketId, sent }: { locale: AppLocale; ticketId: string; sent: boolean }) {
  const c = await supportCopy(locale);
  const v = SECONDARY_V2_COPY[locale].help;
  const base = appPath(locale, "/help");
  let ticket: Awaited<ReturnType<typeof readAccountSupportTicket>> | undefined;
  let intakeOpen: boolean;
  try {
    [ticket, intakeOpen] = await Promise.all([
      readAccountSupportTicket(ticketId).catch((error: unknown) => {
        if (error instanceof SupportError && error.code === "NOT_FOUND") return undefined;
        throw error;
      }),
      isSupportPilotIntakeOpen(),
    ]);
  } catch (error) {
    if (error instanceof SupportError && error.code === "SIGNED_OUT") return null;
    throw error;
  }
  if (!ticket) {
    return (
      <>
        <PageHeader title={APP_COPY[locale].nav.help} back={{ href: base, label: APP_COPY[locale].nav.help }} />
        <EmptyState title={c.missing} body={c.unavailable} primary={{ label: APP_COPY[locale].nav.help, href: base }} />
      </>
    );
  }
  const resolved = ticket.status === "RESOLVED";
  const canReopen = resolved && canReopenSupportTicket(ticket.resolvedAt, new Date());
  const waitingYou = ticket.status === "WAITING_CUSTOMER";
  const nextStep = resolved ? (canReopen ? c.reopen : intakeOpen ? c.closed : c.intakePaused) : waitingYou ? c.waitingYou : c.waitingTeam;
  const path = `${base}/${encodeURIComponent(ticket.id)}`;
  const form: SupportFormV2Props | null = resolved && !canReopen ? null : { copy: c, base, ticketId: ticket.id, signInHref: appPath(locale, `/login?next=${encodeURIComponent(path)}`) };
  return (
    <SupportConversationV2
      locale={locale}
      c={c}
      v={v}
      ticket={{ id: ticket.id, subject: ticket.subject, status: ticket.status, category: ticket.category, events: ticket.events.map((e) => ({ id: e.id, actorKind: e.actorKind, createdAt: e.createdAt, body: e.message?.body ?? null })) }}
      backHref={base}
      sent={sent}
      nextStep={nextStep}
      followUpHref={resolved && !canReopen && intakeOpen ? `${base}/new?previous=${encodeURIComponent(ticket.id)}` : null}
      form={form}
      timeZone={await timeZone()}
    />
  );
}

export function NewRequestPage({ locale, form }: { locale: AppLocale; form: SupportFormV2Props }) {
  const c = SUPPORT_COPY[locale];
  return <NewRequestV2 title={c.newTicket} backHref={appPath(locale, "/help")} backLabel={APP_COPY[locale].nav.help} form={form} />;
}
