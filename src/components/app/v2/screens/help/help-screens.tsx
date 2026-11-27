import { Search } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Panel } from "@/components/app/v2/ui/panel";
import { Row } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Input } from "@/components/app/v2/ui/field";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { fmtDate, fmtTime } from "@/lib/app/format";
import type { AppLocale } from "@/lib/app/copy";
import type { SupportCopy } from "@/lib/app/copy-support";
import type { SecondaryV2Copy } from "@/lib/app/copy-secondary-v2";
import type { HelpArticle } from "@/lib/app/help-articles";
import { SupportFormV2, type SupportFormV2Props } from "./support-form-v2";

type HelpUi = { heading: string; intro: string; search: string; searchButton: string; noResults: string; categories: string; still: string; open: string; publicOpen: string; reviewed: string; back: string; results: string };
type Status = keyof SupportCopy["statuses"];
type ChipTone = "neutral" | "ok" | "warn" | "no" | "brand";

/** Request status → chip tone: brand for a new one, warn while the team waits for the person, ok when resolved. */
export const STATUS_TONE: Record<Status, ChipTone> = { NEW: "brand", IN_PROGRESS: "neutral", WAITING_CUSTOMER: "warn", WAITING_TEAM: "neutral", RESOLVED: "ok" };
export function statusOf(s: string): Status {
  return Object.hasOwn(STATUS_TONE, s) ? (s as Status) : "NEW";
}

export type TicketRowV2 = { id: string; subject: string; status: string; lastPublicAt: Date };

/** "12 nov, 15:00" in the person's language. */
function when(d: Date, locale: AppLocale, timeZone?: string) {
  return `${fmtDate(d, "list", locale, { timeZone })}, ${fmtTime(d, locale, { timeZone })}`;
}

/**
 * Ajuda v2 home (APP-532 part A): articles first (search is a plain GET form, works without JavaScript), then the
 * person's requests as a List. One primary: "Novo pedido" (only while intake is open).
 */
export function HelpHomeV2({
  locale,
  title,
  ui,
  c,
  v,
  query,
  action,
  found,
  groups,
  articleHref,
  newHref,
  intakeOpen,
  tickets,
  ticketHref,
  timeZone,
}: {
  locale: AppLocale;
  title: string;
  ui: HelpUi;
  c: SupportCopy;
  v: SecondaryV2Copy["help"];
  query: string;
  action: string;
  found: HelpArticle[];
  groups: { category: string; name: string; articles: HelpArticle[] }[];
  articleHref: (slug: string) => string;
  newHref: string;
  intakeOpen: boolean;
  tickets: TicketRowV2[];
  ticketHref: (id: string) => string;
  timeZone?: string;
}) {
  const searching = query.trim().length > 0;
  const row = (a: HelpArticle) => <Row key={a.slug} title={a.body[locale].title} meta={a.body[locale].summary} href={articleHref(a.slug)} chevron />;
  return (
    <>
      <PageHeader title={title} description={intakeOpen ? c.intro : c.intakePaused} primary={intakeOpen ? { label: c.newTicket, href: newHref } : undefined} />

      <Section title={ui.heading} meta={ui.intro}>
        <form action={action} method="get" role="search" className="v2-help-search">
          <Input name="q" type="text" role="searchbox" defaultValue={query} maxLength={80} placeholder={ui.search} aria-label={ui.search} icon={<Search aria-hidden="true" />} />
          <Button type="submit" variant="secondary">
            {ui.searchButton}
          </Button>
        </form>
        {searching ? (
          <div aria-live="polite" className="v2-help-results">
            <p className="v2-meta v2-help-results-h">
              {ui.results} · <a href={action}>{v.clear}</a>
            </p>
            {found.length ? (
              <List>{found.map(row)}</List>
            ) : (
              <p className="v2-body">
                {ui.noResults}
                {intakeOpen && (
                  <>
                    {" "}
                    <a href={newHref}>{ui.open}</a>
                  </>
                )}
              </p>
            )}
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.category} className="v2-help-group">
              <h3 className="v2-caption v2-help-group-h">{g.name}</h3>
              <List>{g.articles.map(row)}</List>
            </div>
          ))
        )}
      </Section>

      <Section title={c.title}>
        {tickets.length === 0 ? (
          <Panel>
            <EmptyState title={v.noRequests} body={v.noRequestsBody} headingLevel={3} />
          </Panel>
        ) : (
          <List>
            {tickets.map((t) => {
              const st = statusOf(t.status);
              return (
                <Row
                  key={t.id}
                  title={t.subject}
                  meta={[`SA-${t.id.slice(-8)}`, when(t.lastPublicAt, locale, timeZone)]}
                  trailing={
                    <Chip tone={STATUS_TONE[st]} size="sm">
                      {c.statuses[st]}
                    </Chip>
                  }
                  href={ticketHref(t.id)}
                  chevron
                />
              );
            })}
          </List>
        )}
      </Section>
    </>
  );
}

/** One help article: measure 65–75 characters, numbered steps, who reviewed it, then the way to the team. */
export function HelpArticleV2({ locale, article, ui, backHref, supportHref, intakeOpen }: { locale: AppLocale; article: HelpArticle; ui: HelpUi; backHref: string; supportHref: string; intakeOpen: boolean }) {
  const b = article.body[locale];
  const date = fmtDate(new Date(`${article.reviewedAt}T12:00:00Z`), "full", locale, { timeZone: "UTC" });
  return (
    <article className="v2-help-article">
      <PageHeader title={b.title} description={b.summary} back={{ href: backHref, label: ui.back }} />
      <ol className="v2-help-steps v2-body">
        {b.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
      <p className="v2-caption">{ui.reviewed.replace("{owner}", article.owner).replace("{date}", date)}</p>
      {intakeOpen && (
        <Section title={ui.still} headingLevel={2}>
          <Button asChild>
            <a href={supportHref}>{ui.open}</a>
          </Button>
        </Section>
      )}
    </article>
  );
}

export type ConversationV2 = {
  id: string;
  subject: string;
  status: string;
  category: string;
  events: { id: string; actorKind: string; createdAt: Date; body: string | null }[];
};

/** A request and its messages, newest last, with the reply form (or the way to a related request once closed). */
export function SupportConversationV2({
  locale,
  c,
  v,
  ticket,
  backHref,
  sent,
  nextStep,
  followUpHref,
  form,
  timeZone,
}: {
  locale: AppLocale;
  c: SupportCopy;
  v: SecondaryV2Copy["help"];
  ticket: ConversationV2;
  backHref: string;
  sent: boolean;
  nextStep: string;
  /** Set when the request is closed and can no longer be reopened (and intake is open). */
  followUpHref: string | null;
  /** Reply form props, or null when replying is no longer possible. */
  form: SupportFormV2Props | null;
  timeZone?: string;
}) {
  const st = statusOf(ticket.status);
  const category = Object.hasOwn(c.categoryNames, ticket.category) ? c.categoryNames[ticket.category as keyof typeof c.categoryNames] : c.categoryNames.OTHER;
  return (
    <>
      <PageHeader title={ticket.subject} description={`SA-${ticket.id.slice(-8)} · ${category}`} back={{ href: backHref, label: v.requests }} />
      <div className="v2-help-status">
        <Chip tone={STATUS_TONE[st]}>{c.statuses[st]}</Chip>
        {sent && (
          <p role="status" className="v2-meta">
            {c.sentOpening}
          </p>
        )}
      </div>
      <ol className="v2-thread" aria-label={c.queue}>
        {ticket.events.map((e) => {
          const mine = e.actorKind === "ACCOUNT";
          return (
            <li key={e.id} className={mine ? "v2-msg v2-msg--mine" : "v2-msg"}>
              <p className="v2-caption v2-msg-who">
                {mine ? c.you : c.team} · <time dateTime={e.createdAt.toISOString()}>{when(e.createdAt, locale, timeZone)}</time>
              </p>
              <p className="v2-body v2-msg-body">{e.body}</p>
            </li>
          );
        })}
      </ol>
      <Section title={nextStep} headingLevel={2} className="v2-help-reply">
        {form ? (
          <SupportFormV2 {...form} />
        ) : followUpHref ? (
          <Button variant="secondary" asChild>
            <a href={followUpHref}>{c.followUp}</a>
          </Button>
        ) : null}
      </Section>
    </>
  );
}

/** "Novo pedido" page. */
export function NewRequestV2({ title, backHref, backLabel, form }: { title: string; backHref: string; backLabel: string; form: SupportFormV2Props }) {
  return (
    <>
      <PageHeader title={title} back={{ href: backHref, label: backLabel }} />
      <Panel className="v2-help-form">
        <SupportFormV2 {...form} />
      </Panel>
    </>
  );
}

