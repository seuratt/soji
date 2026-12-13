/**
 * App v3 · keyboard shortcuts beyond N and ⌘K (Pedro, 2026-12-13, OpenBot's shortcut sheet). Pure, unit tested:
 * the shell reads the key, this says what it means.
 *
 * - G then H / V / C / D / P / A → Hoje, Vagas, Candidaturas, Dinheiro, Perfil, Calendário ("go to", within 1.5 s).
 * - ? → the Atalhos page. / → search (⌘K). [ → hide / show the side panel.
 */
import type { DestinationKey } from "./nav-config";

export const GO_WINDOW_MS = 1500;
export const GO_KEYS: Record<string, DestinationKey> = { h: "today", v: "jobs", c: "applications", d: "money", p: "profile", a: "calendar" };

export type KeyAction = { kind: "go"; to: DestinationKey } | { kind: "shortcuts" } | { kind: "search" } | { kind: "panel" } | { kind: "armed" } | null;

/**
 * `armedAt` = when G was pressed (null = not armed). Modifier keys never count (⌘K etc. stay theirs).
 * Letters in English layout terms; Shift only for "?".
 */
export function readKey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }, armedAt: number | null, now: number): KeyAction {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (armedAt != null && now - armedAt <= GO_WINDOW_MS && GO_KEYS[k]) return { kind: "go", to: GO_KEYS[k]! };
  if (k === "g") return { kind: "armed" };
  if (k === "?") return { kind: "shortcuts" };
  if (k === "/") return { kind: "search" };
  if (k === "[") return { kind: "panel" };
  return null;
}
