import type { ApplicationStatus } from "./profile-schema";
import { isStatus } from "./applications";

/**
 * Candidaturas v2 (APP-519, PLANO §6, decision R3.2): pure rules of the grouped list, tested on their own.
 *
 * - Funnel chips: the 6 live stages, in pipeline order, each a filter (`?st=`).
 * - Groups in order of urgency: Entrevista, Oferta, Candidatada, Teste, Guardada, A trabalhar, then one "Encerradas"
 *   group (rejected, no reply, withdrawn) that starts collapsed. Empty groups are not shown.
 * - "Mover para": the other live stages, then the closed outcomes.
 */
export const FUNNEL_CHIPS: ApplicationStatus[] = ["SAVED", "APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"];
export const GROUP_ORDER: ApplicationStatus[] = ["INTERVIEW", "OFFER", "APPLIED", "TEST", "SAVED", "WORKING"];
export const CLOSED_GROUP: ApplicationStatus[] = ["REJECTED", "NO_REPLY", "WITHDRAWN"];
export type GroupKey = ApplicationStatus | "CLOSED";
/** Groups that start collapsed until the person opens them. */
export const COLLAPSED_BY_DEFAULT: GroupKey[] = ["CLOSED"];

/** Days without reply after which an "Applied" row shows the warning note. */
export const NO_REPLY_WARN_DAYS = 7;
export const APPS_Q_MAX = 80;

export type AppsRow = {
  id: string;
  title: string;
  company: string | null;
  status: ApplicationStatus;
  lastChangeAt: string;
  appliedAt: string | null;
  eventAt: string | null;
  eventKind: string | null;
  preparedAt: string | null;
};

export type AppsQuery = { st: ApplicationStatus | null; q: string };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** `?st=` (one funnel stage) and `?q=` (≤ 80 characters, spaces collapsed); anything else is ignored. */
export function parseAppsQuery(params: URLSearchParams | { get(k: string): string | null }): AppsQuery {
  const st = params.get("st");
  const q = (params.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, APPS_Q_MAX);
  return { st: st && isStatus(st) && FUNNEL_CHIPS.includes(st) ? st : null, q };
}

/** The search part of the URL after a change, keeping every other parameter (`app`, `v2ready`, …). */
export function writeAppsQuery(search: string, next: AppsQuery): string {
  const p = new URLSearchParams(search);
  if (next.st) p.set("st", next.st);
  else p.delete("st");
  const q = next.q.replace(/\s+/g, " ").trim().slice(0, APPS_Q_MAX);
  if (q) p.set("q", q);
  else p.delete("q");
  return p.toString();
}

/** Counts per funnel stage (each application once, at its current status). */
export function funnelChipCounts(rows: { status: string }[]): Record<ApplicationStatus, number> {
  const out = Object.fromEntries(FUNNEL_CHIPS.map((s) => [s, 0])) as Record<ApplicationStatus, number>;
  for (const r of rows) if ((FUNNEL_CHIPS as string[]).includes(r.status)) out[r.status as ApplicationStatus]++;
  return out;
}

export const groupOf = (s: ApplicationStatus): GroupKey => (CLOSED_GROUP.includes(s) ? "CLOSED" : s);

/**
 * Rows filtered by stage and search, grouped in the order of urgency. Inside a group the most recently changed comes
 * first. With a stage filter only that group is returned; groups without rows are left out.
 */
export function groupApplications<T extends AppsRow>(rows: T[], query: AppsQuery): { key: GroupKey; rows: T[] }[] {
  const q = fold(query.q);
  const shown = rows.filter((r) => (!query.st || r.status === query.st) && (!q || fold(`${r.title} ${r.company ?? ""}`).includes(q)));
  const keys: GroupKey[] = [...GROUP_ORDER, "CLOSED"];
  return keys
    .map((key) => ({
      key,
      rows: shown.filter((r) => groupOf(r.status) === key).sort((a, b) => Date.parse(b.lastChangeAt) - Date.parse(a.lastChangeAt)),
    }))
    .filter((g) => g.rows.length > 0);
}

/**
 * Board columns (APP-520): the live stages in pipeline order (Guardada → A trabalhar), each with its rows (most recently
 * changed first). Closed applications are not on the board (they stay in the list). With a stage filter only that column.
 * The rows given are already filtered by search.
 */
export function boardColumns<T extends AppsRow>(rows: T[], stage: ApplicationStatus | null): { status: ApplicationStatus; rows: T[] }[] {
  const stages = stage ? FUNNEL_CHIPS.filter((s) => s === stage) : FUNNEL_CHIPS;
  return stages.map((status) => ({ status, rows: rows.filter((r) => r.status === status).sort((a, b) => Date.parse(b.lastChangeAt) - Date.parse(a.lastChangeAt)) }));
}

/** Rows matching the search (accents and case ignored), any stage. */
export function searchApplications<T extends AppsRow>(rows: T[], q: string): T[] {
  const f = fold(q);
  return f ? rows.filter((r) => fold(`${r.title} ${r.company ?? ""}`).includes(f)) : rows;
}

/** Lista or Quadro (APP-520), remembered per account in this browser; the board only exists at ≥ 900 px. */
export type AppsView = "list" | "board";
export const viewKey = (accountKey: string) => `soji.apps.view.${accountKey}`;
export const readView = (raw: string | null): AppsView => (raw === "board" ? "board" : "list");

/** "Mover para": the other live stages, then the closed outcomes (the current one is left out). */
export function moveTargets(current: ApplicationStatus): { live: ApplicationStatus[]; closed: ApplicationStatus[] } {
  return { live: FUNNEL_CHIPS.filter((s) => s !== current), closed: CLOSED_GROUP.filter((s) => s !== current) };
}

export type StatusNote = { kind: "noReply"; days: number } | { kind: "event"; at: string; event: "INTERVIEW" | "TEST" } | { kind: "prepared" } | null;

/**
 * The third item of a row's meta, by priority:
 * 1. a future interview or test (Entrevista/Teste stages, or any stage with one booked) → "Entrevista · ter 1 dez, 15:00";
 * 2. Applied and no reply for ≥ 7 days → "Sem resposta há 19 dias" (warn);
 * 3. CV and message prepared with AI → "Preparação pronta".
 */
export function statusNote(r: Pick<AppsRow, "status" | "appliedAt" | "eventAt" | "eventKind" | "preparedAt">, now: Date): StatusNote {
  if (r.eventAt && Date.parse(r.eventAt) >= now.getTime() && !CLOSED_GROUP.includes(r.status) && r.status !== "WORKING") {
    return { kind: "event", at: r.eventAt, event: r.eventKind === "TEST" ? "TEST" : "INTERVIEW" };
  }
  if (r.status === "APPLIED" && r.appliedAt) {
    const days = Math.floor((now.getTime() - Date.parse(r.appliedAt)) / 86_400_000);
    if (days >= NO_REPLY_WARN_DAYS) return { kind: "noReply", days };
  }
  if (r.preparedAt && (r.status === "SAVED" || r.status === "APPLIED")) return { kind: "prepared" };
  return null;
}

/** Collapsed groups, kept per account in localStorage (`soji.apps.collapsed.<account>`). Unknown keys are dropped. */
export function readCollapsed(raw: string | null): GroupKey[] | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return null;
    return v.filter((k): k is GroupKey => k === "CLOSED" || (typeof k === "string" && isStatus(k)));
  } catch {
    return null;
  }
}
export const collapsedKey = (accountKey: string) => `soji.apps.collapsed.${accountKey}`;

/**
 * Fired on window when an application reaches Oferta in the v2 list (APP-519 → APP-535 celebration). Detail:
 * `{ id, title, company }`. No UI here; the celebration listens for it.
 */
export const APPLICATION_OFFER_EVENT = "applications:offer";
export type ApplicationOfferDetail = { id: string; title: string; company: string | null };

/** The stage dot tone of a status (decorative; the name is always next to it). */
export const STATUS_DOT: Record<ApplicationStatus, "guardada" | "candidatada" | "teste" | "entrevista" | "oferta" | "trabalhar" | "closed"> = {
  SAVED: "guardada",
  APPLIED: "candidatada",
  TEST: "teste",
  INTERVIEW: "entrevista",
  OFFER: "oferta",
  WORKING: "trabalhar",
  REJECTED: "closed",
  NO_REPLY: "closed",
  WITHDRAWN: "closed",
};
