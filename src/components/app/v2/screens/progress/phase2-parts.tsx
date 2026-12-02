"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck, Users } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Button } from "@/components/app/v2/ui/button";
import { Mascot, type MascotPose } from "@/components/app/v2/ui/mascot";
import { LeagueTable } from "@/components/app/v2/ui/league-table";
import { InviteLink } from "@/components/app/v2/ui/invite-link";
import { toast } from "@/components/app/v2/ui/toast";
import { createInviteLink, joinGameLeague, leaveGameLeague } from "@/app/actions/app-gamification";
import { GAME2_COPY } from "@/lib/app/copy-gamification-2";
import { pluralGame } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";
import { bandRange, type WeekSummary } from "@/lib/app/gamification/phase2";
import type { InviteView, LeagueView, PeerView } from "@/lib/app/gamification/phase2-service";

/** APP-554 phase 2 · Progresso sections (league, comparison, invites) and the Monday summary card (Hoje). */
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const num = (n: number, locale: string) => new Intl.NumberFormat(locale === "en" ? "en-GB" : locale === "es" ? "es-ES" : "pt-PT", { maximumFractionDigits: 1 }).format(n);

export function LeagueSection({ league, locale, qualityThisWeek = 0 }: { league: LeagueView; locale: string; qualityThisWeek?: number }) {
  const c = GAME2_COPY[appLocale(locale)].league;
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const act = async (join: boolean) => {
    setPending(true);
    const r = await (join ? joinGameLeague() : leaveGameLeague()).catch(() => null);
    setPending(false);
    if (!r || !r.ok) return void toast.error(c.error);
    toast.success(join ? c.joined : c.left);
    router.refresh();
  };
  if (!league.joined) {
    return (
      <Section title={c.title} meta={c.meta} id="liga">
        <Panel className="v2-league-intro">
          <p className="v2-body">{c.intro}</p>
          <p className="v2-meta">{c.rules}</p>
          <Button loading={pending} onClick={() => void act(true)}>
            <Users aria-hidden="true" />
            {c.join}
          </Button>
        </Panel>
      </Section>
    );
  }
  const tierName = c.tierNames[Math.max(0, Math.min(c.tierNames.length - 1, league.tier - 1))]!;
  return (
    <Section
      title={c.title}
      meta={fill(c.tier, { tier: league.tier, name: tierName })}
      id="liga"
      action={
        <Button variant="link" size="sm" loading={pending} onClick={() => void act(false)}>
          {c.leave}
        </Button>
      }
    >
      <details className="v2-game-rules v2-league-how">
        <summary className="v2-meta">{c.howLabel}</summary>
        <p className="v2-meta">{c.how}</p>
      </details>
      {league.pending ? (
        <p className="v2-body">{c.pending}</p>
      ) : (
        <>
          {league.meRank != null && <p className="v2-body v2-league-you">{fill(c.you, { rank: fill(c.place, { rank: league.meRank }), xp: league.meXp })}</p>}
          {league.meXp === 0 && qualityThisWeek > 0 && <p className="v2-meta v2-league-hint">{c.hint}</p>}
          <LeagueTable
            caption={c.caption}
            cols={c.cols}
            meLabel={c.me}
            pausedLabel={c.paused}
            rows={league.members.map((m, i) => ({ key: `${i}-${m.pseudonym}`, place: m.rank != null ? fill(c.place, { rank: m.rank }) : "", pseudonym: m.pseudonym, avatar: m.avatar as MascotPose, xp: String(m.xp), me: m.me, paused: m.paused }))}
          />
        </>
      )}
      <p className="v2-meta v2-league-rules">{c.rules}</p>
    </Section>
  );
}

/** "Pessoas com um perfil como o teu": only rendered with a snapshot of k ≥ 20 (the server returns null otherwise). */
export function PeerCard({ peers, locale }: { peers: NonNullable<PeerView>; locale: string }) {
  const l = appLocale(locale);
  const c = GAME2_COPY[l].peers;
  return (
    <Section title={c.title} id="comparacao">
      <Panel className="v2-peers">
        <p className="v2-label">{fill(c.line, { n: num(peers.appsPerWeek, l) })}</p>
        <p className="v2-body">{(() => {
          const r = bandRange(peers.interviewBand);
          return r ? fill(c.interview, { lo: r[0], hi: r[1] }) : c.rare;
        })()}</p>
        <p className="v2-meta">
          {pluralGame(peers.people, c.base, l)} {c.note}
        </p>
      </Panel>
    </Section>
  );
}

export function InviteSection({ invite, locale, origin }: { invite: InviteView; locale: string; origin: string }) {
  const l = appLocale(locale);
  const c = GAME2_COPY[l].invite;
  const router = useRouter();
  const [code, setCode] = React.useState(invite.code);
  const [pending, setPending] = React.useState(false);
  const device = () => {
    try {
      let d = window.localStorage.getItem("soji.dev");
      if (!d) {
        d = crypto.randomUUID();
        window.localStorage.setItem("soji.dev", d);
      }
      return d;
    } catch {
      return null;
    }
  };
  const create = async () => {
    setPending(true);
    const r = await createInviteLink(device()).catch(() => null);
    setPending(false);
    if (!r || !r.ok) return void toast.error(c.error);
    setCode(r.code);
    router.refresh();
  };
  const url = code ? `${origin}/${l === "en" ? "" : `${l}/`}app/register?ref=${code}` : null;
  return (
    <Section title={c.title} id="convidar">
      <Panel className="v2-invite-panel">
        <p className="v2-body">{c.intro}</p>
        {url ? (
          <InviteLink url={url} label={c.label} copyLabel={c.copy} onCopy={() => { void createInviteLink(device()); toast.success(c.copied); }} />
        ) : (
          <Button loading={pending} onClick={() => void create()}>
            {c.create}
          </Button>
        )}
        {/* F2-I5: say exactly what happens for subscribers and while payments are off (no false promise). */}
        {!invite.billing ? <p className="v2-body">{c.billingOff}</p> : invite.subscriber ? <p className="v2-body">{c.subscriber}</p> : null}
        <p className="v2-meta">{fill(c.stats, { pending: invite.pending, rewarded: invite.rewarded })}</p>
        <p className="v2-meta">{c.rules}</p>
      </Panel>
    </Section>
  );
}

/** Monday card (Hoje): last week in numbers, met or not without guilt, and one next step. */
export function SummaryCard({ summary, locale, progressHref }: { summary: WeekSummary; locale: string; progressHref: string }) {
  const l = appLocale(locale);
  const c = GAME2_COPY[l].summary;
  return (
    <Section title={c.title} id="resumo">
      <div className="v2-summary">
        <Mascot pose={summary.met ? "celebrar" : "lembrar"} size="sm" />
        <div className="v2-summary-text">
          <p className="v2-label">
            <CalendarCheck aria-hidden="true" className="v2-summary-icon" />
            {fill(c.done, { done: summary.done, goal: summary.goal })} · {pluralGame(summary.activeDays, c.days, l)}
          </p>
          <p className="v2-body">{summary.paused ? c.paused : summary.met ? c.met : c.notMet}</p>
          {!summary.paused && <p className="v2-body">{c.next[summary.next]}</p>}
          <Button variant="link" size="sm" asChild>
            <Link href={progressHref}>{c.cta}</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}
