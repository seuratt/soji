/**
 * APP-536 · first-visit tips. What the account already saw lives in `AcademyLearner.uiTips` (JSON):
 * `{ seen: string[], celebrated: string[] }` — `celebrated` is filled by the celebrations (APP-535).
 * Visit and session counters are per-browser conveniences (localStorage), so they never need a write per page view.
 */

/** The only tip ids the server accepts (markTip). Adding a tip = add the id here + copy + where it shows. */
export const TIP_IDS = ["capture-key", "compare-jobs", "status-menu", "paste-sheet", "cmdk"] as const;
export type TipId = (typeof TIP_IDS)[number];

export const isTipId = (v: unknown): v is TipId => typeof v === "string" && (TIP_IDS as readonly string[]).includes(v);

/** Tips that teach a keyboard shortcut: only on a desktop with a fine pointer (never on touch). */
export const KEYBOARD_TIPS: ReadonlySet<TipId> = new Set<TipId>(["capture-key", "cmdk"]);

export type UiTips = { seen: string[]; celebrated: string[] };

const MAX_ITEMS = 200;
const ITEM = /^[a-z0-9][a-z0-9:._-]{0,79}$/i;

function list(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === "string" && ITEM.test(x) && !out.includes(x)) out.push(x);
  return out.slice(-MAX_ITEMS);
}

/** Reads the stored JSON defensively (null, wrong shapes and junk become empty lists). */
export function readUiTips(raw: unknown): UiTips {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      v = null;
    }
  }
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const seen = list(o.seen);
  return { seen, celebrated: capCelebrated(list(o.celebrated), seen.length) };
}

/**
 * At most 200 entries in all (APP-535 QA M4): tips seen are a small fixed set and never pruned; when the total would
 * pass 200 the oldest celebrated keys go first.
 */
function capCelebrated(celebrated: string[], seenCount: number): string[] {
  const room = Math.max(0, MAX_ITEMS - seenCount);
  return celebrated.length > room ? celebrated.slice(celebrated.length - room) : celebrated;
}

/** Adds one entry to a list, keeping order, no repeats and at most 200 entries (oldest dropped). */
function add(items: string[], item: string): string[] {
  if (items.includes(item)) return items;
  return [...items, item].slice(-MAX_ITEMS);
}

export const withSeen = (t: UiTips, id: TipId): UiTips => ({ ...t, seen: add(t.seen, id) });
export const withCelebrated = (t: UiTips, key: string): UiTips =>
  ITEM.test(key) ? { ...t, celebrated: capCelebrated(t.celebrated.includes(key) ? t.celebrated : [...t.celebrated, key], t.seen.length) } : t;

/** Browser counters (localStorage), read by the tip rules. */
export type TipCounters = { todayVisits: number; sessions: number };

export type TipContext = {
  /** Desktop with a fine pointer and a keyboard (not touch, not narrow). */
  keyboard: boolean;
  counters: TipCounters;
  /** How many jobs the Vagas list shows (compare tip needs ≥ 3) and whether rows can be ticked. */
  jobsVisible?: number;
  jobsSelectable?: boolean;
  /** How many application rows the list shows (status tip needs ≥ 1). */
  applications?: number;
};

/** Whether a tip may show now (before the "one per visit" rule and the seen list). Pure, tested. */
export function tipEligible(id: TipId, c: TipContext): boolean {
  if (KEYBOARD_TIPS.has(id) && !c.keyboard) return false;
  switch (id) {
    case "capture-key":
      return c.counters.todayVisits >= 2;
    case "compare-jobs":
      return c.jobsSelectable === true && (c.jobsVisible ?? 0) >= 3;
    case "status-menu":
      return (c.applications ?? 0) >= 1;
    case "paste-sheet":
      return true;
    case "cmdk":
      return c.counters.sessions >= 3;
  }
}

/** Order when two tips could show on the same visit: the page's own tip wins over the shell-wide ⌘K one. */
export const TIP_PRIORITY: Record<TipId, number> = { "compare-jobs": 0, "status-menu": 0, "paste-sheet": 0, "capture-key": 1, cmdk: 2 };
