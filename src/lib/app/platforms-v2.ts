/**
 * Dinheiro › Plataformas v2 (APP-528). Pure helpers shared by the screen, the panel action and the tests.
 */
import { platformKey, type PanelRow, type PlatformStage } from "./platforms";

/** Panel key for the works that have no platform or client written (they still need a home in v2: `/work` is gone). */
export const NO_PLATFORM_KEY = "__none";

export type PanelWork = {
  id: string;
  title: string;
  company: string | null;
  payType: string;
  fixedPeriod: string | null;
  rateCents: number | null;
  currency: string;
  startDate: string | null;
  endDate: string | null;
  status: "ACTIVE" | "PAUSED" | "ENDED";
  notes: string | null;
  /** Linked income this month / in total, base currency cents (incomes without an FX value are left out). */
  monthCents: number;
  totalCents: number;
  /** Linked incomes left out of the totals because they have no value in the base currency (QA M5). */
  missingFx: number;
};

export type PanelSession = { id: string; date: string; minutes: number; note: string | null };

export type PlatformPanelData = {
  base: string;
  platform: { id: string; name: string; stage: string | null; rateCents: number | null; currency: string; payCadence: string | null; payDay: string | null; notes: string | null } | null;
  works: PanelWork[];
  sessions: PanelSession[];
};

/** Works that belong to a panel: same platform key as the company, or no company for NO_PLATFORM_KEY. Active first. */
export function panelWorks<W extends { company: string | null; status: string }>(works: W[], key: string): W[] {
  const order: Record<string, number> = { ACTIVE: 0, PAUSED: 1, ENDED: 2 };
  const mine = works.filter((w) => (key === NO_PLATFORM_KEY ? !w.company || !platformKey(w.company) : !!w.company && platformKey(w.company) === key));
  return mine.map((w, i) => ({ w, i })).sort((a, b) => (order[a.w.status] ?? 3) - (order[b.w.status] ?? 3) || a.i - b.i).map((x) => x.w);
}

/** Chip tone for a stage (PLANO §6 Plataformas: Ativo ok, Avaliação brand, Por começar neutral). */
export function stageTone(stage: PlatformStage | null): "ok" | "brand" | "warn" | "neutral" {
  if (stage === "ACTIVE") return "ok";
  if (stage === "ASSESSMENT" || stage === "APPLYING") return "brand";
  if (stage === "WAITLIST" || stage === "PAUSED") return "warn";
  return "neutral";
}

/** Total logged minutes this month over the rows (for the list caption). */
export const monthMinutes = (rows: Pick<PanelRow, "minutes">[]) => rows.reduce((s, r) => s + r.minutes, 0);

/** The week's pulse state for the single survey row: how many platforms still to answer. */
export function pulsePending(rows: { mine: unknown }[]): number {
  return rows.filter((r) => !r.mine).length;
}

/**
 * `?platform=` → the panel to open (APP-528 QA B1). The value is normalised with platformKey (a link with "Mercor" or
 * "MERCOR" opens "mercor"); NO_PLATFORM_KEY only when that row exists; anything else is "unknown" (the screen says so and
 * drops the parameter). null = no parameter.
 */
export function resolvePlatformParam(value: string | null, keys: readonly string[], hasNoPlatform: boolean): string | null | "unknown" {
  if (value === null) return null;
  if (value === NO_PLATFORM_KEY) return hasNoPlatform ? NO_PLATFORM_KEY : "unknown";
  const k = platformKey(value.slice(0, 120));
  return k && keys.includes(k) ? k : "unknown";
}
