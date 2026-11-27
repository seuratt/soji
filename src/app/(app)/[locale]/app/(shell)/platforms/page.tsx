import Link from "next/link";
import { appDb } from "@/lib/app/db";
import { Layers } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { loadPlatforms } from "@/lib/app/platforms-load";
import { PlatformsBoard } from "@/components/app/platforms-board";
import { LockedPreview } from "@/components/app/states";
import { PulseCard, type PulseRow } from "@/components/app/pulse-card";
import { getAppSettings } from "@/lib/app/settings";
import { PULSE_PLATFORMS, pulseWeek, summarize } from "@/lib/app/pulse";
import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: PLATFORMS_COPY[appLocale((await params).locale)].title };
}

/** Platforms panel (spec PRO v2 §5–6). Same access as finance: paid edit, downgraded read, others a locked preview. */
export default async function PlatformsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // APP-512: v2 accounts move to the new home of this route once that v2 screen is live (V2_SCREENS).
  await v2Redirect("platforms", (await params).locale, searchParams);
  const l = appLocale((await params).locale);
  const c = PLATFORMS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!ent.can("finance", "view")) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} cta={c.locked.cta} href={appPath(l, "/billing")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {["Outlier · 25 $/h", "Mercor · 40 $/h", "Prolific · 9 £/h"].map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <Layers className="size-5 text-muted-foreground" />
                {t}
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }
  const now = new Date();
  const { rows, baseCurrency, sessions } = await loadPlatforms(account.id, account.timezone, now);
  // Platform status pilot (spec 2026-11-18 §3): this week's answers, shown only in aggregate.
  let pulse: PulseRow[] | null = null;
  if ((await getAppSettings()).pulseEnabled && ent.can("finance", "edit")) {
    const week = pulseWeek(now);
    const answers = await appDb().platformPulse.findMany({ where: { week, platform: { in: [...PULSE_PLATFORMS] } }, select: { accountId: true, platform: true, hadTasks: true, paidOnTime: true } });
    pulse = PULSE_PLATFORMS.map((p) => {
      const of = answers.filter((a) => a.platform === p);
      const mine = of.find((a) => a.accountId === account.id);
      return { platform: p, mine: mine ? { hadTasks: mine.hadTasks, paidOnTime: mine.paidOnTime } : null, summary: summarize(of) };
    });
  }
  return (
    <div className="flex flex-col gap-6">
      <PlatformsBoard rows={rows} sessions={sessions} base={baseCurrency} c={c} locale={l} readOnly={!ent.can("finance", "edit")} />
      <Link href={appPath(l, "/payouts")} className="self-start text-sm font-medium text-brand hover:underline">
        {APP_COPY[l].nav.payouts} →
      </Link>
      {pulse && <PulseCard rows={pulse} c={c.pulse} />}
    </div>
  );
}
