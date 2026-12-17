"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Link2, Search } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { List } from "@/components/app/v2/ui/list";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { MatchLevel } from "@/components/app/v2/ui/match-level";
import { Row } from "@/components/app/v2/ui/row";
import { Section } from "@/components/app/v2/ui/section";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { StepProgress, type StepProgressItem } from "@/components/app/v2/ui/step-progress";
import { Switch } from "@/components/app/v2/ui/switch";
import { toast } from "@/components/app/v2/ui/toast";
import { aviFollow, aviPasteLink, aviSearchStatus, aviSetWeekly, aviStartSearch, aviUnfollow } from "@/app/actions/app-avi";
import { AVI_BAR, fillAvi } from "@/lib/app/copy-avi";
import type { AviBarData } from "@/lib/app/avi/bar";
import type { AviCard } from "@/lib/app/avi/service";

type Which = "link" | "follow" | "search" | null;
type C = (typeof AVI_BAR)["en"];
const POLL_MS = 3000;

/**
 * The Avi bar (SPEC_AVI_AGENTE 2026-12-17): Avi's bubble, three actions with their counters and the credit balance. Each
 * action opens a bottom sheet; there is no chat. The cost shows on the button before every click. Results come back as
 * cards under the bar ("O Avi encontrou").
 */
export function AviBar({ data }: { data: AviBarData }) {
  const c = AVI_BAR[data.locale];
  const [open, setOpen] = React.useState<Which>(null);
  const router = useRouter();
  const refresh = React.useCallback(() => router.refresh(), [router]);
  const close = (v: boolean) => !v && setOpen(null);
  return (
    <Section id="avi" title="Avi" action={<span className="v2-meta">{fillAvi(c.credits, { n: data.credits })}</span>}>
      <MascotSay pose="acenar">{c.hello}</MascotSay>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <ActionButton icon={<Link2 aria-hidden />} label={c.link.action} meta={fillAvi(c.link.count, { n: data.linksLeft })} onClick={() => setOpen("link")} />
        <ActionButton icon={<Building2 aria-hidden />} label={c.follow.action} meta={fillAvi(c.follow.count, { n: data.follows.length, max: data.followsMax })} onClick={() => setOpen("follow")} />
        <ActionButton icon={<Search aria-hidden />} label={c.search.action} meta={fillAvi(c.search.cost, { n: data.searchCost })} onClick={() => setOpen("search")} />
      </div>
      {data.finds.length > 0 && (
        <div className="mt-4 flex flex-col gap-2">
          <span className="v2-label">{c.recent}</span>
          <List>
            {data.finds.map((f) => (
              <Row key={f.jobRef} href={f.href} title={f.title} meta={[f.company]} chevron trailing={f.level ? <MatchLevel level={f.level} text={c.card.level[f.level]} label={c.card.level[f.level]} /> : undefined} />
            ))}
          </List>
        </div>
      )}
      <Sheet open={open === "link"} onOpenChange={close}>
        <LinkSheet c={c} data={data} onDone={refresh} />
      </Sheet>
      <Sheet open={open === "follow"} onOpenChange={close}>
        <FollowSheet c={c} data={data} onDone={refresh} />
      </Sheet>
      <Sheet open={open === "search"} onOpenChange={close}>
        <SearchSheet c={c} data={data} onDone={refresh} />
      </Sheet>
    </Section>
  );
}

function ActionButton({ icon, label, meta, onClick }: { icon: React.ReactNode; label: string; meta: string; onClick: () => void }) {
  return (
    <Button variant="secondary" className="h-auto flex-col items-start gap-0.5 py-3 text-left" onClick={onClick}>
      <span className="flex items-center gap-2">
        {icon} {label}
      </span>
      <span className="v2-meta">{meta}</span>
    </Button>
  );
}

function UpgradeLine({ c, href }: { c: C; href: string }) {
  return (
    <p className="v2-body">
      {c.errors.pro_only}{" "}
      <Link className="underline" href={href}>
        {c.upgrade}
      </Link>
    </p>
  );
}

function LinkSheet({ c, data, onDone }: { c: C; data: AviBarData; onDone: () => void }) {
  const [url, setUrl] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [card, setCard] = React.useState<AviCard | null>(null);
  const read = async () => {
    setBusy(true);
    setError(null);
    const r = await aviPasteLink(url.trim()).catch(() => ({ ok: false as const, error: "unreachable" as const }));
    setBusy(false);
    if (r.ok) {
      setCard(r.card);
      onDone();
    } else setError(c.errors[r.error] ?? c.errors.unreachable);
  };
  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{c.link.title}</SheetTitle>
        <SheetDescription>{c.link.desc}</SheetDescription>
      </SheetHeader>
      <SheetBody>
        {!data.pro ? (
          <UpgradeLine c={c} href={data.billingHref} />
        ) : card ? (
          <FoundCard c={c} card={card} jobsHref={data.jobsHref} />
        ) : (
          <Field label={c.link.label} error={error ?? undefined}>
            <Input type="url" inputMode="url" placeholder={c.link.placeholder} value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && url.trim() && !busy && void read()} />
          </Field>
        )}
      </SheetBody>
      {data.pro && !card && (
        <SheetFooter>
          <Button size="lg" block disabled={!url.trim() || busy} onClick={() => void read()}>
            {busy ? c.link.reading : c.link.go}
          </Button>
          <p className="v2-meta">{fillAvi(c.link.count, { n: data.linksLeft })}</p>
        </SheetFooter>
      )}
    </SheetContent>
  );
}

function FoundCard({ c, card, jobsHref }: { c: C; card: AviCard; jobsHref: string }) {
  const [following, setFollowing] = React.useState(false);
  const follow = async () => {
    if (!card.follow) return;
    const r = await aviFollow(card.follow).catch(() => ({ ok: false as const, error: "unreachable" as const }));
    if (r.ok) setFollowing(true);
    else toast.error(c.errors[r.error] ?? c.errors.unreachable);
  };
  return (
    <div className="flex flex-col gap-3 rounded-v2-md bg-v2-surface-2 p-4">
      <div>
        <p className="v2-label">{card.title}</p>
        <p className="v2-meta">{[card.company, card.location].filter(Boolean).join(" · ")}</p>
      </div>
      {card.level && <MatchLevel level={card.level} text={c.card.level[card.level]} label={c.card.level[card.level]} />}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link href={`${jobsHref}?job=${encodeURIComponent(card.jobRef)}`}>{c.card.open}</Link>
        </Button>
        {card.follow && (
          <Button size="sm" variant="secondary" disabled={following} onClick={() => void follow()}>
            <Building2 aria-hidden /> {following ? c.card.following : c.card.follow}
          </Button>
        )}
      </div>
    </div>
  );
}

function FollowSheet({ c, data, onDone }: { c: C; data: AviBarData; onDone: () => void }) {
  const [gone, setGone] = React.useState<Set<string>>(new Set());
  const remove = async (id: string) => {
    const r = await aviUnfollow(id).catch(() => ({ ok: false as const }));
    if (r.ok) {
      setGone((g) => new Set(g).add(id));
      onDone();
    }
  };
  const shown = data.follows.filter((f) => !gone.has(f.id));
  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{c.follow.title}</SheetTitle>
        <SheetDescription>{c.follow.desc}</SheetDescription>
      </SheetHeader>
      <SheetBody>
        {!data.pro ? (
          <UpgradeLine c={c} href={data.billingHref} />
        ) : shown.length === 0 ? (
          <p className="v2-body">{c.follow.none}</p>
        ) : (
          <List>
            {shown.map((f) => (
              <Row
                key={f.id}
                title={f.company}
                trailing={
                  <Button size="sm" variant="ghost" onClick={() => void remove(f.id)}>
                    {c.follow.remove}
                  </Button>
                }
              />
            ))}
          </List>
        )}
      </SheetBody>
    </SheetContent>
  );
}

type Status = Awaited<ReturnType<typeof aviSearchStatus>>;

function SearchSheet({ c, data, onDone }: { c: C; data: AviBarData; onDone: () => void }) {
  const [id, setId] = React.useState<string | null>(data.running);
  const [status, setStatus] = React.useState<Status>(null);
  const [weekly, setWeekly] = React.useState(data.weekly);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const finished = status?.status === "DONE" || status?.status === "REFUNDED" || status?.status === "FAILED";

  React.useEffect(() => {
    if (!id || finished) return;
    let stop = false;
    const tick = async () => {
      const s = await aviSearchStatus(id).catch(() => null);
      if (stop) return;
      setStatus(s);
      if (s && (s.status === "DONE" || s.status === "REFUNDED" || s.status === "FAILED")) onDone();
    };
    void tick();
    const t = setInterval(() => void tick(), POLL_MS);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id, finished, onDone]);

  const start = async () => {
    setBusy(true);
    setError(null);
    const r = await aviStartSearch({ weekly }).catch(() => ({ ok: false as const, error: "paused" as const }));
    setBusy(false);
    if (r.ok) setId(r.id);
    else setError(c.errors[r.error] ?? c.errors.paused);
  };
  const toggleWeekly = async (on: boolean) => {
    setWeekly(on);
    if (id) await aviSetWeekly(on).catch(() => undefined);
  };

  // The server counts steps from 1 (0 while queued).
  const step = Math.max(0, Math.min((status?.step ?? 1) - 1, c.search.steps.length - 1));
  const items: StepProgressItem[] = c.search.steps.map((label, i) => ({ key: String(i), label, state: finished || i < step ? "done" : i === step ? "active" : "todo" }));
  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{c.search.title}</SheetTitle>
        <SheetDescription>{c.search.desc}</SheetDescription>
      </SheetHeader>
      <SheetBody>
        {id ? (
          <div className="flex flex-col gap-3" aria-live="polite">
            {!finished && <p className="v2-label">{fillAvi(c.search.step, { i: step + 1, n: c.search.steps.length })}</p>}
            <StepProgress items={items} words={c.search.words} readyText={c.search.steps[3]} />
            {status?.status === "DONE" && <p className="v2-label">{fillAvi(c.search.done, { n: status.finds.length })}</p>}
            {status?.status === "REFUNDED" && <p className="v2-body">{c.search.refunded}</p>}
            {status?.status === "FAILED" && <p className="v2-body">{c.search.failed}</p>}
            {status && status.finds.length > 0 && (
              <List>
                {status.finds.map((f) => (
                  <Row key={f.jobRef} href={`${data.jobsHref}?job=${encodeURIComponent(f.jobRef)}`} title={f.title} meta={[f.company, f.why ?? ""].filter(Boolean)} chevron trailing={f.level ? <MatchLevel level={f.level} text={c.card.level[f.level]} label={c.card.level[f.level]} /> : undefined} />
                ))}
              </List>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Switch label={c.search.weekly} description={fillAvi(c.search.weeklyNote, { n: data.searchCost })} checked={weekly} onCheckedChange={(v) => void toggleWeekly(v)} />
            {error && (
              <p className="v2-body" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </SheetBody>
      {!id && (
        <SheetFooter>
          <Button size="lg" block disabled={busy || data.credits < data.searchCost} onClick={() => void start()}>
            {fillAvi(c.search.go, { n: data.searchCost })}
          </Button>
          <p className="v2-meta">{fillAvi(c.credits, { n: data.credits })}</p>
        </SheetFooter>
      )}
    </SheetContent>
  );
}
