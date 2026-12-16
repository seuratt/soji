"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { toast } from "@/components/app/v2/ui/toast";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { acceptFriendInvite } from "@/app/actions/app-avi-social";
import { AVI_SOCIAL_COPY, fillS } from "@/lib/app/copy-avi-social";
import type { AppLocale } from "@/lib/app/copy";
import type { InviteInfo } from "@/lib/app/avi/social-server";

/** Avi fase 6 · accept a friend-streak invite. The why-not cases are plain sentences; nothing about the inviter but the first name. */
export function FriendAccept({ locale, code, info, homeHref }: { locale: AppLocale; code: string; info: InviteInfo; homeHref: string }) {
  const c = AVI_SOCIAL_COPY[locale].friend;
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const why = (w: string) => (w === "self" ? c.page.self : w === "mine_paired" ? c.page.minePaired : w === "their_paired" ? c.page.theirPaired : c.page.invalid);
  const accept = async () => {
    setBusy(true);
    try {
      const r = await acceptFriendInvite(code);
      if (r.ok) {
        playConfetti();
        setDone(true);
        router.refresh();
      } else toast.error(r.why === "off" ? c.error : why(r.why));
    } catch {
      toast.error(c.error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-[560px] min-w-0 flex-col gap-4">
      <PageHeader title={c.page.title} />
      {done ? (
        <MascotSay pose="celebrar" live>{c.page.accepted}</MascotSay>
      ) : info.ok ? (
        <>
          <MascotSay pose="acenar">{fillS(c.page.say, { name: info.name ?? c.someone })}</MascotSay>
          <p className="v2-meta">{c.page.privacy}</p>
        </>
      ) : (
        <MascotSay pose="pensar" live>{why(info.why)}</MascotSay>
      )}
      <div className="flex flex-wrap gap-2">
        {info.ok && !done && (
          <Button loading={busy} onClick={accept}>{c.page.accept}</Button>
        )}
        <Button variant={info.ok && !done ? "ghost" : "primary"} asChild>
          <Link href={homeHref}>{c.page.open}</Link>
        </Button>
      </div>
    </div>
  );
}
