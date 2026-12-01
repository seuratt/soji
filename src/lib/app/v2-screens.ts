import type { DestinationKey } from "@/components/app/v2/shell/nav-config";

/**
 * Which of the five destinations already render their v2 screen (PLANO_REDESIGN_UX_UI.md §5, APP-512).
 *
 * All five are live (jobs APP-518, applications APP-520, today APP-523, money APP-528, profile APP-530) and, since
 * APP-539 removed v1, there is nothing else to show. Kept only because the v2 shell still reads it (`ready`/`sectionNav`
 * props of AppShellV2, now always live); remove together with those props once the parallel shell work has merged.
 */
export const V2_SCREENS: Readonly<Record<DestinationKey, boolean>> = {
  today: true, // APP-523: Hoje v2 complete (top, week, for you, Academy, free plan)
  jobs: true, // APP-518: Vagas v2 complete (list, bar, panel, compare)
  applications: true, // APP-520: Candidaturas v2 complete (list, board, panel, import)
  money: true, // APP-528: Dinheiro v2 complete (Resumo, Movimentos, Plataformas with panel and works)
  profile: true, // APP-530: Perfil v2 complete (header, completeness, editor, CV check, CV versions)
};

export type V2Ready = Partial<Record<DestinationKey, boolean>>;

export function screenReady(key: DestinationKey | null, ready: V2Ready = V2_SCREENS): boolean {
  return key != null && ready[key] === true;
}

/** Dinheiro's Ferramentas pages (APP-525): they show "← Dinheiro" in v2 once the Dinheiro page is live. */
const MONEY_TOOLS = /^(?:\/(?:pt|es|en))?\/app\/(vault|report|year|calculator|payouts|finance\/statement)(?:\/|$)/;
export function isMoneyToolPath(path: string): boolean {
  return MONEY_TOOLS.test(path);
}
