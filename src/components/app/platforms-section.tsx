import Link from "next/link";
import { appDb } from "@/lib/app/db";
import { APP_COPY, appPath, type AppLocale } from "@/lib/app/copy";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { loadPlatforms } from "@/lib/app/platforms-load";
import { PlatformsBoard } from "@/components/app/platforms-board";
import { PulseCard, type PulseRow } from "@/components/app/pulse-card";
import { getAppSettings } from "@/lib/app/settings";
import { PULSE_PLATFORMS, pulseWeek, summarize } from "@/lib/app/pulse";
import type { Account } from "@/lib/app/account";

/**
 * The Platforms board with its data and the weekly pulse (moved out of platforms/page.tsx in APP-525 so the v1 page and
 * the v2 Dinheiro › Plataformas tab render the same thing). The caller has already checked `finance:view`.
 * `embedded` (v2): no h1, "+ Plataforma" as a secondary, and no loose "Formas de receber" link (it is in Ferramentas).
 */
export async function PlatformsSection({ account, l, canEdit, embedded = false }: { account: Account; l: AppLocale; canEdit: boolean; embedded?: boolean }) {
  const c = PLATFORMS_COPY[l];
  const now = new Date();
  const { rows, baseCurrency, sessions } = await loadPlatforms(account.id, account.timezone, now);
  // Platform status pilot (spec 2026-11-18 §3): this week's answers, shown only in aggregate.
  let pulse: PulseRow[] | null = null;
  if ((await getAppSettings()).pulseEnabled && canEdit) {
    const week = pulseWeek(now, account.timezone);
    const answers = await appDb().platformPulse.findMany({ where: { week, platform: { in: [...PULSE_PLATFORMS] } }, select: { accountId: true, platform: true, hadTasks: true, paidOnTime: true } });
    pulse = PULSE_PLATFORMS.map((p) => {
      const of = answers.filter((a) => a.platform === p);
      const mine = of.find((a) => a.accountId === account.id);
      return { platform: p, mine: mine ? { hadTasks: mine.hadTasks, paidOnTime: mine.paidOnTime } : null, summary: summarize(of) };
    });
  }
  return (
    <div className="flex flex-col gap-6">
      <PlatformsBoard rows={rows} sessions={sessions} base={baseCurrency} c={c} locale={l} readOnly={!canEdit} embedded={embedded} />
      {!embedded && (
        <Link href={appPath(l, "/payouts")} className="self-start text-sm font-medium text-brand hover:underline">
          {APP_COPY[l].nav.payouts} →
        </Link>
      )}
      {pulse && <PulseCard rows={pulse} c={c.pulse} />}
    </div>
  );
}
