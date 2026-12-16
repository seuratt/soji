"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Share2, Trophy, Users } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { AlertDialog } from "@/components/app/v2/ui/alert-dialog";
import { StreakFlame } from "@/components/app/v2/ui/streak-flame";
import { toast } from "@/components/app/v2/ui/toast";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { ackFriendStreakMilestone, friendLink, joinLeagueFromToday, leaveFriendStreak, shareLink } from "@/app/actions/app-avi-social";
import { AVI_SOCIAL_COPY, fillS } from "@/lib/app/copy-avi-social";
import { appLocale } from "@/lib/app/copy";
import { SOCIAL_SNOOZE_DAYS, type ShareKind } from "@/lib/app/avi/social";
import type { FriendView, LeagueCard } from "@/lib/app/avi/social-server";

/**
 * Avi fase 6 · social on Hoje (docs/AVI_FASE6_SOCIAL.md): the league card (or Avi's invite to join), the two-person streak
 * (or Avi's invite to start one), and the Share button used by the ceremony, the lesson end and friend milestones.
 * Only one invite shows at a time (league first); "Agora não" hides it for 14 days on this device.
 */
const SNOOZE_KEY = (k: string) => `soji-avi-social-${k}`;
const snoozeSubs = new Set<() => void>();
/** Snapshot is a boolean (stable between renders): still put off on this device? */
const isSnoozed = (key: string) => {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY(key)) ?? 0) > Date.now();
  } catch {
    return false;
  }
};
function useSnooze(key: string): [boolean, () => void] {
  // Server render and first paint: hidden (no flash of an invite the person already put off).
  const hidden = React.useSyncExternalStore(
    (cb) => {
      snoozeSubs.add(cb);
      return () => snoozeSubs.delete(cb);
    },
    () => isSnoozed(key),
    () => true,
  );
  return [
    hidden,
    () => {
      try {
        localStorage.setItem(SNOOZE_KEY(key), String(Date.now() + SOCIAL_SNOOZE_DAYS * 86_400_000));
      } catch {}
      snoozeSubs.forEach((cb) => cb());
    },
  ];
}

export function AviSocial({ locale, league, friend, leagueHref, canInviteFriend }: { locale: string; league: LeagueCard; friend: FriendView; leagueHref: string; canInviteFriend: boolean }) {
  const [leagueHidden, snoozeLeague] = useSnooze("league");
  const [friendHidden, snoozeFriend] = useSnooze("friend");
  const leagueInvite = league.state === "invite" && !leagueHidden;
  return (
    <div className="v2-social">
      {league.state === "in" && <LeagueBox locale={locale} league={league} href={leagueHref} />}
      {leagueInvite && <LeagueInvite locale={locale} onLater={snoozeLeague} />}
      {friend.state === "paired" && <FriendBox locale={locale} friend={friend} />}
      {friend.state === "none" && canInviteFriend && !leagueInvite && !friendHidden && <FriendInvite locale={locale} onLater={snoozeFriend} />}
    </div>
  );
}

function LeagueBox({ locale, league, href }: { locale: string; league: Extract<LeagueCard, { state: "in" }>; href: string }) {
  const c = AVI_SOCIAL_COPY[appLocale(locale)].league;
  return (
    <Link href={href} className="v2-social-card" data-kind="league">
      <Trophy className="v2-social-icon" aria-hidden />
      <span className="v2-social-main">
        <span className="v2-social-title">{c.title}</span>
        <span className="v2-social-sub">{league.pending ? c.pending : league.rank ? `${fillS(c.place, { rank: league.rank, size: league.size })} · ${fillS(c.xp, { n: league.xp })}` : c.noPlace}</span>
      </span>
      <span className="v2-social-go">{c.open}</span>
    </Link>
  );
}

function LeagueInvite({ locale, onLater }: { locale: string; onLater: () => void }) {
  const c = AVI_SOCIAL_COPY[appLocale(locale)].league;
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const join = async () => {
    setBusy(true);
    try {
      const r = await joinLeagueFromToday();
      if (r.ok) {
        toast.success(c.joined);
        router.refresh();
      } else toast.error(c.error);
    } catch {
      toast.error(c.error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="v2-social-invite">
      <MascotSay pose="celebrar" size="sm">{c.inviteSay}</MascotSay>
      <div className="v2-social-actions">
        <Button size="sm" loading={busy} onClick={join}>{c.join}</Button>
        <Button size="sm" variant="ghost" onClick={onLater}>{c.later}</Button>
      </div>
    </div>
  );
}

function FriendInvite({ locale, onLater }: { locale: string; onLater: () => void }) {
  const c = AVI_SOCIAL_COPY[appLocale(locale)].friend;
  const [busy, setBusy] = React.useState(false);
  const invite = async () => {
    setBusy(true);
    try {
      const r = await friendLink();
      if (!r.ok) return void toast.error(c.error);
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: c.title, text: c.shareText, url: r.url });
          return;
        } catch (e) {
          if ((e as Error)?.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(`${c.shareText} ${r.url}`);
      toast.success(c.copied);
    } catch {
      toast.error(c.error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="v2-social-invite">
      <MascotSay pose="acenar" size="sm">{c.inviteSay}</MascotSay>
      <div className="v2-social-actions">
        <Button size="sm" loading={busy} onClick={invite}>
          <Users aria-hidden /> {c.invite}
        </Button>
        <Button size="sm" variant="ghost" onClick={onLater}>{c.later}</Button>
      </div>
    </div>
  );
}

function FriendBox({ locale, friend }: { locale: string; friend: Extract<FriendView, { state: "paired" }> }) {
  const l = appLocale(locale);
  const c = AVI_SOCIAL_COPY[l].friend;
  const router = useRouter();
  const name = friend.name ?? c.someone;
  const [leaving, setLeaving] = React.useState(false);
  const [milestone, setMilestone] = React.useState<number | null>(friend.milestone);
  const label = fillS(c.days[friend.days === 1 ? 0 : 1]!, { n: friend.days });
  const state = friend.todayMe && friend.todayFriend ? "done" : "pending";
  React.useEffect(() => {
    if (friend.milestone) playConfetti();
  }, [friend.milestone]);
  const ack = async () => {
    if (milestone) await ackFriendStreakMilestone(milestone).catch(() => null);
    setMilestone(null);
  };
  return (
    <div className="v2-social-card" data-kind="friend">
      <StreakFlame days={friend.days} state={state} label={`${c.title}: ${label}`} />
      <span className="v2-social-main">
        <span className="v2-social-title">{c.title}</span>
        <span className="v2-social-sub">{label}</span>
        <span className="v2-social-who">
          <span data-done={friend.todayMe ? "" : undefined}>{c.me}: {friend.todayMe ? c.done : c.notYet}</span>
          <span data-done={friend.todayFriend ? "" : undefined}>{fillS(c.them, { name })}: {friend.todayFriend ? c.done : c.notYet}</span>
        </span>
      </span>
      <AlertDialog
        open={leaving}
        onOpenChange={setLeaving}
        trigger={<Button size="sm" variant="link">{c.leave}</Button>}
        title={c.leave}
        description={fillS(c.leaveConfirm, { name })}
        confirmLabel={c.leave}
        onConfirm={async () => {
          const r = await leaveFriendStreak().catch(() => ({ ok: false }));
          if (r.ok) {
            toast.success(c.left);
            router.refresh();
          } else toast.error(c.error);
        }}
      />
      {milestone && (
        <div className="v2-social-milestone" role="status">
          <MascotSay pose="celebrar" size="sm">{fillS(c.milestone, { n: milestone })}</MascotSay>
          <div className="v2-social-actions">
            <Button size="sm" onClick={ack}>{c.nice}</Button>
            <ShareButton locale={locale} kind="friend" />
          </div>
        </div>
      )}
    </div>
  );
}

/** "Partilhar": the server draws the card from the person's own numbers; the invite link goes along only when invites are on. */
export function ShareButton({ locale, kind, variant = "secondary" }: { locale: string; kind: ShareKind; variant?: "secondary" | "ghost" }) {
  const l = appLocale(locale);
  const c = AVI_SOCIAL_COPY[l].share;
  const [busy, setBusy] = React.useState(false);
  const share = async () => {
    setBusy(true);
    try {
      const [img, link] = await Promise.all([fetch(`/${l === "en" ? "" : `${l}/`}app/share/card?kind=${kind}${new URLSearchParams(location.search).get("game") === "on" ? "&game=on" : ""}`, { cache: "no-store" }), shareLink().catch(() => ({ url: null }))]);
      if (!img.ok) throw new Error("card");
      const file = new File([await img.blob()], "soji.png", { type: "image/png" });
      const text = link.url ? `${c.text} ${link.url}` : c.text;
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text });
          return;
        } catch (e) {
          if ((e as Error)?.name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = "soji.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      await navigator.clipboard.writeText(text).catch(() => null);
      toast.success(c.copied);
    } catch {
      toast.error(c.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button size="sm" variant={variant} loading={busy} loadingLabel={c.busy} onClick={share}>
      <Share2 aria-hidden /> {c.button}
    </Button>
  );
}
