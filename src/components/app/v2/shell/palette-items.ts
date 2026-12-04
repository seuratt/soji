/**
 * ⌘K entries of the v2 shell (APP-514), as plain data so they are unit tested: the six destinations, the tools that
 * live inside them or in the account menu (PLANO §5.1/§5.2), and the quick-capture actions. Jobs and applications are
 * added by the palette from the data it fetches.
 */
import { destinations, type DestinationKey } from "./nav-config";
import type { CaptureType } from "../capture/capture-logic";
import type { SHELL_COPY } from "@/lib/app/copy-shell";

type Copy = (typeof SHELL_COPY)["en"];

export type PaletteEntry =
  | { id: string; group: "destinations" | "tools"; label: string; keywords: string; href: string; icon: string; keepQuery?: boolean; locked?: boolean }
  | { id: string; group: "actions"; label: string; keywords: string; capture: CaptureType; icon: string };

/** Tools: [key, href (under base), keywords]. Keys hidden by the account (`hidden`) are left out. */
const TOOLS: [keyof Copy["palette"]["tools"], string, string][] = [
  ["platforms", "platforms", "platforms plataformas horas hours"],
  ["work", "work", "work trabalhos projetos projects"],
  ["vault", "vault", "tax impostos iva vault cofre"],
  ["report", "report", "annual report relatório anual informe"],
  ["year", "year", "year ano card"],
  ["calculator", "calculator", "rate tarifa calculator calculadora"],
  // The calculator's tab compares offers by rate and fees ("Comparar propostas"); "Comparar vagas" is the Vagas tool (APP-518).
  ["compare", "calculator?tab=compare", "compare comparar propostas offers ofertas tarifa rate fees taxas"],
  ["compareJobs", "jobs", "compare comparar vagas jobs empleos vacantes lado a lado side"],
  ["payouts", "payouts", "payouts receber wise paypal cobrar"],
  ["statement", "finance/statement", "statement conferência extrato monthly"],
  ["interview", "interview", "interview entrevista treino practice"],
  ["scamCheck", "scam-check", "scam fraude segura safe offer proposta"],
  ["cvVersions", "cv", "cv curriculum resume versões versions"],
  ["cvCheck", "cv-check", "cv check verificar pontuação score"],
  ["humanReview", "human-review", "human review revisão humana pro+"],
  ["academy", "academy", "academy cursos courses aprender learn"],
  ["billing", "billing", "plan plano billing subscrição subscription faturação"],
  ["settings", "settings", "settings definições ajustes conta account"],
  ["help", "help", "help ajuda ayuda suporte support"],
];

/** Account-menu keys (APP-511 `hidden`) and the tool keys they switch off. */
const HIDDEN_TOOL: Record<string, keyof Copy["palette"]["tools"]> = { academy: "academy", interview: "interview", "human-review": "humanReview" };

const DEST_ICON: Record<DestinationKey, string> = { today: "sun", jobs: "search", applications: "layers", calendar: "calendar", money: "wallet", profile: "user" };
/** Extra search words per destination (the key is always one). Calendar is still found by "agenda" and "lembretes". */
const DEST_KEYWORDS: Partial<Record<DestinationKey, string>> = { calendar: "calendar calendário calendario agenda lembretes reminders recordatorios entrevistas interviews" };
/** Destinations a plan may not open (APP-523): the palette shows them with the lock, like the paid tools. */
const DEST_TOOL: Partial<Record<DestinationKey, keyof Copy["palette"]["tools"]>> = { calendar: "calendar" };
const ACTIONS: [keyof Copy["palette"]["actions"], CaptureType, string][] = [
  ["earning", "ganho", "earning ganho ingreso pagamento payment"],
  ["hours", "horas", "hours horas tempo time"],
  ["application", "candidatura", "application candidatura vaga job"],
  ["reminder", "lembrete", "reminder lembrete recordatorio"],
];

/**
 * Which plan feature opens each paid tool (APP-523). On a plan that cannot open it the tool stays in ⌘K with a lock and
 * "Pro", and choosing it opens the shared trial dialog (never hidden, never grey: PLANO §7). Tools not listed are free.
 * `calendar` is a destination now (not a tool row), but keeps its key here so the lock reaches the "Ir para" entry.
 */
export const TOOL_FEATURE: Partial<Record<keyof Copy["palette"]["tools"], "finance" | "reminders" | "aiTools" | "cvVersions" | "alerts">> = {
  platforms: "finance",
  work: "finance",
  vault: "finance",
  report: "finance",
  year: "finance",
  payouts: "finance",
  statement: "finance",
  calendar: "reminders",
  interview: "aiTools",
  cvVersions: "cvVersions",
  compareJobs: "alerts",
};

export function paletteEntries(c: Copy, base: string, hidden: string[] = [], locked: string[] = []): PaletteEntry[] {
  const off = new Set(hidden.map((h) => HIDDEN_TOOL[h]).filter(Boolean));
  const lock = new Set(locked);
  const dest: PaletteEntry[] = destinations(base).map((d) => ({
    id: `d-${d.key}`,
    group: "destinations",
    label: c.nav[d.key],
    keywords: DEST_KEYWORDS[d.key] ?? d.key,
    href: d.href,
    icon: DEST_ICON[d.key],
    ...(DEST_TOOL[d.key] && lock.has(DEST_TOOL[d.key]!) ? { locked: true } : {}),
  }));
  const tools: PaletteEntry[] = TOOLS.filter(([k]) => !off.has(k)).map(([k, path, kw]) => ({
    id: `t-${k}`,
    group: "tools",
    label: c.palette.tools[k],
    keywords: kw,
    href: `${base}/${path}`,
    icon: k,
    // "Comparar vagas" from Vagas itself keeps the current selection (`cmp`) and filters (APP-518 QA I1).
    ...(k === "compareJobs" ? { keepQuery: true } : {}),
    ...(lock.has(k) ? { locked: true } : {}),
  }));
  const actions: PaletteEntry[] = ACTIONS.map(([k, type, kw]) => ({ id: `a-${k}`, group: "actions", label: c.palette.actions[k], keywords: kw, capture: type, icon: k }));
  return [...dest, ...actions, ...tools];
}
