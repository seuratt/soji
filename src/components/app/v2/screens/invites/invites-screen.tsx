"use client";

import * as React from "react";
import { BadgeCheck, CircleSlash, Clock, Gift, Sparkles, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { StatStrip } from "@/components/app/v2/ui/stat-strip";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { fmtDate } from "@/lib/app/format";
import { appLocale } from "@/lib/app/copy";
import { INVITES_COPY, type InvitesCopy } from "@/lib/app/copy-invites";
import type { InviteListRow, InvitePageData } from "@/lib/app/invites/service";
import { InviteShare } from "./invite-share";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** Title, meta line and icon of one invite. Never the friend's name or e-mail: only the state and the sign-up day. */
export function inviteRowView(r: InviteListRow, c: InvitesCopy["page"], locale: string, timeZone?: string) {
  const date = fill(c.signedUpOn, { date: fmtDate(r.createdAt, "list", locale, { timeZone }) });
  switch (r.state) {
    case "signed_up":
      return { label: c.states.signedUp, meta: [date], icon: <UserPlus />, tone: "neutral" as const };
    case "paid":
      return { label: c.states.paid, meta: [c.states.paidWaiting, date], icon: <Clock />, tone: "warn" as const };
    case "rewarded":
      return r.days != null
        ? { label: fill(c.states.rewardedDays, { days: r.days }), meta: [date], icon: <BadgeCheck />, tone: "ok" as const }
        : { label: c.states.rewarded, meta: [r.applied ? c.states.rewardedApplied : c.states.rewardedKept, date], icon: <Gift />, tone: "ok" as const };
    case "not_counted":
      return { label: c.states.notCounted, meta: [c.reasons[r.reason], date], icon: <CircleSlash />, tone: "neutral" as const };
  }
}

/**
 * Convidar amigos (spec ESPECIFICACAO_CONVITES_2026-12-07): the link to copy and share (WhatsApp, LinkedIn, e-mail, the
 * native share sheet), the months earned, each invite's state and the rules. While payments are not live the page only
 * says invites start with the launch.
 */
export function InvitesScreen({ data, locale, origin, timeZone }: { data: InvitePageData; locale: string; origin: string; timeZone?: string }) {
  const c = INVITES_COPY[appLocale(locale)].page;
  if (data.mode !== "live") {
    return (
      <>
        <PageHeader title={c.title} description={c.description} />
        <Panel>
          <EmptyState title={c.launchTitle} body={c.launch} headingLevel={2} />
        </Panel>
        <Rules c={c} />
      </>
    );
  }
  const total = data.rows.length;
  return (
    <>
      <PageHeader title={c.title} description={c.description} />
      <Section title={c.linkTitle} id="link">
        <Panel className="v2-invite-panel">
          <InviteShare code={data.code} locale={locale} origin={origin} c={c} />
        </Panel>
      </Section>
      <StatStrip
        aria-label={c.statsLabel}
        items={[
          { label: c.earned, value: data.months.earned, sub: fill(c.earnedSub, { applied: data.months.applied, kept: data.months.kept }) },
          { label: c.thisMonth, value: fill(c.thisMonthValue, { n: data.rewardedThisMonth, limit: data.limit }) },
        ]}
      />
      <p className="v2-body text-v2-fg-2">{data.cancelling ? c.cancelling : data.paying ? c.paying : c.notPaying}</p>
      <Section title={c.listTitle} meta={total ? c.listMeta : undefined} id="convites">
        {total ? (
          <List>
            {data.rows.map((r, i) => {
              const v = inviteRowView(r, c, locale, timeZone);
              return <Row key={r.id} leading={<RowIcon icon={v.icon} tone={v.tone} />} title={`${fill(c.rowTitle, { n: total - i })} · ${v.label}`} meta={v.meta} />;
            })}
          </List>
        ) : (
          <EmptyState title={c.emptyTitle} body={c.empty} headingLevel={3} />
        )}
      </Section>
      <Rules c={c} />
    </>
  );
}

function Rules({ c }: { c: InvitesCopy["page"] }) {
  return (
    <Section title={c.howTitle} id="regras">
      <Panel>
        <ul className="v2-invite-rules">
          {c.rules.map((r, i) => (
            <li key={i} className="v2-body">
              <Sparkles aria-hidden="true" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </Section>
  );
}
