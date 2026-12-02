import type { FactFlag } from "@/lib/app/cv-ai/fact-mentions";

/**
 * APP-557/558 · names to confirm (soft flags from the worker, Lead 02/12). The validator is not sure a name is in the
 * person's CV; it is never a rejection. The person confirms each one ("Está certo") or edits the text. Pure.
 */
export type FlagView = { id: string; text: string; reason: FactFlag["reason"]; confirmed: boolean };

/** Stable id for a flag of one item: where it appears + the text (case and spaces ignored). FNV-1a, short. */
export function flagId(where: string, text: string): string {
  const s = `${where}|${text.replace(/\s+/g, " ").trim().toLocaleLowerCase()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `f${h.toString(36)}`;
}

/** Flags with a text to confirm: unknown names, organisations, and what the verifier could not support ("verifier"). */
const SPAN_REASONS = ["unknown_name", "unknown_org", "verifier"];
const isFlag = (x: unknown): x is FactFlag => !!x && typeof (x as FactFlag).text === "string" && SPAN_REASONS.includes((x as FactFlag).reason);
/** The verifier could not check the text at all ("not_verified"): a gentle line, never a name to confirm. */
export const notVerifiedIn = (flags: unknown): boolean => Array.isArray(flags) && flags.some((f) => !!f && (f as FactFlag).reason === "not_verified");

/** The item's flags (deduplicated) with the person's confirmations. Unknown shapes are dropped. */
export function flagViews(where: string, flags: unknown, confirmed: unknown): FlagView[] {
  const ok = new Set(Array.isArray(confirmed) ? confirmed.filter((x): x is string => typeof x === "string") : []);
  const seen = new Set<string>();
  const out: FlagView[] = [];
  for (const f of Array.isArray(flags) ? flags.filter(isFlag) : []) {
    const id = flagId(where, f.text);
    if (seen.has(id) || !f.text.trim()) continue;
    seen.add(id);
    out.push({ id, text: f.text.trim(), reason: f.reason, confirmed: ok.has(id) });
  }
  return out;
}

export const unconfirmed = (flags: FlagView[]) => flags.filter((f) => !f.confirmed);

/** The confirmation list after confirming `id` (only ids of the item's own flags; no duplicates). */
export function confirmFlagIn(where: string, flags: unknown, confirmed: unknown, id: string): string[] | null {
  const views = flagViews(where, flags, confirmed);
  if (!views.some((f) => f.id === id)) return null;
  return [...new Set([...views.filter((f) => f.confirmed).map((f) => f.id), id])];
}

/**
 * Splits a text into plain parts and flagged parts (first match of each unconfirmed flag, case-insensitive), so the UI can
 * mark them with <mark> plus words, never colour alone.
 */
export function splitFlagged(text: string, flags: FlagView[]): { text: string; flag?: FlagView }[] {
  const open = unconfirmed(flags).filter((f) => f.text);
  if (!open.length || !text) return [{ text }];
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(open.map((f) => esc(f.text)).join("|"), "gi");
  const out: { text: string; flag?: FlagView }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i) });
    out.push({ text: m[0], flag: open.find((f) => f.text.toLocaleLowerCase() === m[0].toLocaleLowerCase()) });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
