import { appDb } from "@/lib/app/db";
import { getAppSettings } from "@/lib/app/settings";
import { PULSE_PLATFORMS, pulseWeek, summarize, type PulseSummary } from "./pulse";
import { loadPlatforms } from "./platforms-load";
import { accountMonth } from "./periods";
import type { PanelRow } from "./platforms";

export type PulseRowV2 = { platform: string; mine: { hadTasks: string; paidOnTime: string } | null; summary: PulseSummary };

/**
 * Data for Dinheiro › Plataformas (APP-528): the same rows as the Resumo €/h list (`loadPlatforms`, APP-524: one rule,
 * the current month in the account's time zone), the works without a platform (they need a home now that `/work` is part
 * of this tab) and the weekly pulse (pilot switch on, paid plans that can edit; results only in aggregate, summarize()).
 */
export async function loadMoneyPlatforms(
  account: { id: string; timezone: string },
  canEdit: boolean,
  now = new Date(),
): Promise<{ rows: PanelRow[]; base: string; month: string; noPlatformWorks: number; platforms: string[]; pulse: PulseRowV2[] | null }> {
  const [{ rows, baseCurrency }, works, settings] = await Promise.all([
    loadPlatforms(account.id, account.timezone, now),
    appDb().proWork.findMany({ where: { accountId: account.id }, select: { company: true } }),
    getAppSettings(),
  ]);
  let pulse: PulseRowV2[] | null = null;
  if (settings.pulseEnabled && canEdit) {
    const week = pulseWeek(now, account.timezone);
    const answers = await appDb().platformPulse.findMany({ where: { week, platform: { in: [...PULSE_PLATFORMS] } }, select: { accountId: true, platform: true, hadTasks: true, paidOnTime: true } });
    pulse = PULSE_PLATFORMS.map((p) => {
      const of = answers.filter((a) => a.platform === p);
      const mine = of.find((a) => a.accountId === account.id);
      // Only the person's own answer and the aggregate leave the server (never other accounts' rows).
      return { platform: p, mine: mine ? { hadTasks: mine.hadTasks, paidOnTime: mine.paidOnTime } : null, summary: summarize(of) };
    });
  }
  return {
    rows,
    base: baseCurrency,
    month: accountMonth(account.timezone, now),
    noPlatformWorks: works.filter((w) => !w.company || !w.company.trim()).length,
    platforms: rows.map((r) => r.name),
    pulse,
  };
}
