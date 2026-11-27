import type { DestinationKey } from "@/components/app/v2/shell/nav-config";

/**
 * Which of the five destinations already render their v2 screen (PLANO_REDESIGN_UX_UI.md §5, APP-512).
 *
 * One switch per destination, flipped to `true` by the ticket that ships that screen:
 * - jobs → APP-515/516/517; applications → APP-519/520; today → APP-521/522/523;
 *   money → APP-525 (with 526–528); profile → APP-529/530.
 *
 * While a destination is `false`, the v2 shell keeps the v1 section tabs above its v1 pages (otherwise sub-pages such as
 * Platforms, Vault or CV check would lose their only visible entry point), and the v2 redirects that point into that
 * destination stay off (their targets, e.g. `/finance?tab=platforms`, only exist in the v2 screen).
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

const KEYS: DestinationKey[] = ["today", "jobs", "applications", "money", "profile"];

/**
 * Development-only override for QA and the screenshot bank: `?v2ready=all` or `?v2ready=money,profile` marks those
 * destinations as ready for one request. Ignored outside `NODE_ENV=development`.
 */
export function readyOverride(search: string | URLSearchParams | null | undefined, env: string | undefined = process.env.NODE_ENV): V2Ready | undefined {
  if (env !== "development" || search == null) return undefined;
  const raw = (typeof search === "string" ? new URLSearchParams(search) : search).get("v2ready");
  if (!raw) return undefined;
  const wanted = raw === "all" ? KEYS : raw.split(",").map((s) => s.trim());
  const out: V2Ready = { ...V2_SCREENS };
  for (const k of wanted) if ((KEYS as string[]).includes(k)) out[k as DestinationKey] = true;
  return out;
}

/** Dinheiro's Ferramentas pages (APP-525): they show "← Dinheiro" in v2 once the Dinheiro page is live. */
const MONEY_TOOLS = /^(?:\/(?:pt|es|en))?\/app\/(vault|report|year|calculator|payouts|finance\/statement)(?:\/|$)/;
export function isMoneyToolPath(path: string): boolean {
  return MONEY_TOOLS.test(path);
}

/** The V2_PAGES key of a Ferramentas page ("/pt/app/finance/statement" → "statement"), or null. */
export function moneyToolKey(path: string): V2PageKey | null {
  const m = MONEY_TOOLS.exec(path);
  if (!m) return null;
  return (m[1] === "finance/statement" ? "statement" : m[1]) as V2PageKey;
}

/**
 * Secondary pages that are not one of the five destinations (APP-531, then APP-532). `true` once the v2 page is complete;
 * development: `?v2ready=billing`.
 */
export type V2PageKey = "billing" | "settings" | "help" | "calendar" | "vault" | "report" | "year" | "calculator" | "payouts" | "statement" | "interview" | "scamCheck" | "humanReview" | "academy" | "matchFeedback" | "onboarding" | "auth";
export const V2_PAGES: Readonly<Record<V2PageKey, boolean>> = {
  billing: true, // APP-531: Plano v2 (plan block by state, subscribe, founder seat, Pro+ and packs, last invoice)
  settings: true, // APP-532 A: Definições v2
  help: true, // APP-532 A: Ajuda v2 (articles, requests, conversation, new request)
  calendar: true, // APP-532 A: Agenda v2 (month grid, list, reminders)
  // APP-532 B: the Dinheiro Ferramentas pages in v2 (own header with "← Dinheiro", library layout, same data and actions).
  vault: true,
  report: true,
  year: true,
  calculator: true,
  payouts: true,
  statement: true,
  // APP-532 C: the remaining secondary pages in v2.
  interview: true,
  scamCheck: true,
  humanReview: true,
  academy: true,
  matchFeedback: true,
  onboarding: true, // APP-533: Onboarding v2 (FlowShell, one question per screen, ?step=)
  auth: true, // APP-534: sign-in pages v2 (login, register, forgot, reset, verify-email, invite) in AuthShell
};

export function pageReady(key: V2PageKey, search?: string | URLSearchParams | null, env: string | undefined = process.env.NODE_ENV): boolean {
  if (V2_PAGES[key]) return true;
  if (env !== "development" || search == null) return false;
  const raw = (typeof search === "string" ? new URLSearchParams(search) : search).get("v2ready");
  return !!raw && (raw === "all" || raw.split(",").map((s) => s.trim()).includes(key));
}
