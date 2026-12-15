/**
 * Avi · fase 2 "O Caminho" (docs/AVI_FASE2_CAMINHO.md). Pure: no database, no clock of its own.
 *
 * Hoje becomes a path of short steps the person controls (Pedro, poll 2026-12-15). Every node is derived from real, dated
 * facts (never from a page view), so the path is the same on every device and an older account simply enters further along.
 *
 * - Units 1–3 are fixed: "Pronto para descolar" (profile, CV, 5 saved jobs), "Primeiras candidaturas" (5 applications),
 *   "Seguimento" (a follow-up, a recorded answer, an interview practice when that tool is on, 3 follow-ups).
 * - Fase 4 (poll 15/12): unit 4 "Entrevista" holds the 8 micro-lessons (lessons-content.ts), chests after the 4th and 8th.
 * - Then a weekly unit repeats ("Semana"): the weekly goal split into up to 5 nodes, a chest at the end.
 * - Chests give 1 AI credit each (poll), at most 5 a month (`PATH_CREDITS_MONTH`), and only once the person has a real
 *   application. A chest reached before the switch went on (`since`) opens without credit ("old", poll: only from now on).
 */

export const PATH_CREDITS_MONTH = 5;
export const PATH_CREDIT_PER_CHEST = 1;
export const PATH_WEEK_NODES_MAX = 5;
/** Fase 4: lesson ids in path order (same order as MICRO_LESSONS; kept here so the engine stays free of content). */
export const PATH_LESSONS = ["star-basics", "star-practice", "about-you", "hard-questions", "your-questions", "interview-english", "remote-interview", "selection-tests"] as const;

export type PathNodeKey =
  | "profile"
  | "cv"
  | "save5"
  | "apply1"
  | "apply2"
  | "apply3"
  | "apply4"
  | "apply5"
  | "followup1"
  | "answer1"
  | "practice1"
  | "followup3"
  | `week${number}`
  | `lesson:${string}`;
export type PathUnitKey = "takeoff" | "first" | "follow" | "interview" | "week";
export type NodeState = "done" | "current" | "todo";
export type ChestState = "locked" | "ready" | "opened" | "old";

/** Where each step is done (the screen turns these into App links). */
export type PathDest = "profile" | "cv" | "jobs" | "applications" | "interview" | "lesson";

export type PathFacts = {
  /** Profile wizard finished (no reliable time: never used to date a chest). */
  profileDone: boolean;
  /** First CV on the account (imported file or a saved version). */
  cvAt: Date | null;
  /** createdAt of the person's applications (any status), oldest first. */
  saves: Date[];
  /** appliedAt of applications past "Guardada", oldest first. */
  applied: Date[];
  /** Follow-ups recorded by the game ledger, oldest first. */
  followups: Date[];
  /** First recorded answer (a move to TEST, INTERVIEW, OFFER, REJECTED or NO_REPLY). */
  answerAt: Date | null;
  /** First interview practice handed in; null = none. `practiceOn` false = the tool is off and the node is left out. */
  practiceAt: Date | null;
  practiceOn: boolean;
  /** This week (the person's Monday as YYYY-MM-DD), its goal and the quality actions done so far. */
  week: { key: string; goal: number; done: number };
  /** When the path switch went on (chests reached before it open without credit). null = no cut-off (development). */
  since: Date | null;
  /** Chest keys already opened (ProGameEvent kind "path_chest"). */
  opened: ReadonlySet<string>;
  /** Fase 4 · micro-lessons done: lesson id → first time done (ProGameEvent kind "lesson_done"). */
  lessons: ReadonlyMap<string, Date>;
};

export type PathNodeView = {
  key: PathNodeKey;
  state: NodeState;
  dest: PathDest;
  /** progress words, e.g. 3 of 5 */ count?: { done: number; target: number };
  /** Fase 4 · the micro-lesson id of a lesson node. */
  lesson?: string;
};
export type PathChestView = { key: string; state: ChestState };
export type PathItem = { type: "node"; node: PathNodeView } | { type: "chest"; chest: PathChestView };
export type PathUnitView = { key: PathUnitKey; index: number; state: "done" | "current" | "todo"; items: PathItem[] };
export type PathView = { units: PathUnitView[]; current: PathNodeView | null; readyChests: string[]; hasApplied: boolean };

type NodeDef = { key: PathNodeKey; dest: PathDest; done: boolean; at: Date | null; count?: { done: number; target: number }; lesson?: string };
type ChestDef = { key: string; after: number };
type UnitDef = { key: PathUnitKey; nodes: NodeDef[]; chests: ChestDef[] };

const nth = (xs: Date[], n: number): Date | null => (xs.length >= n ? xs[n - 1] : null);
const latest = (ds: (Date | null)[]): Date | null => {
  let m: Date | null = null;
  for (const d of ds) if (d && (!m || d > m)) m = d;
  return m;
};

/** Up to 5 nodes for the weekly goal; node i is done once `done` reaches round(goal·i/n). */
export function weekSteps(goal: number, done: number): { target: number; done: boolean }[] {
  const g = Math.max(1, Math.round(goal));
  const n = Math.min(g, PATH_WEEK_NODES_MAX);
  return Array.from({ length: n }, (_, i) => {
    const target = Math.round((g * (i + 1)) / n);
    return { target, done: done >= target };
  });
}

function unitDefs(f: PathFacts): UnitDef[] {
  const apply = (n: number): NodeDef => ({ key: `apply${n}` as PathNodeKey, dest: "jobs", done: f.applied.length >= n, at: nth(f.applied, n) });
  const follow: NodeDef[] = [
    { key: "followup1", dest: "applications", done: f.followups.length >= 1, at: nth(f.followups, 1) },
    { key: "answer1", dest: "applications", done: !!f.answerAt, at: f.answerAt },
    ...(f.practiceOn ? [{ key: "practice1" as const, dest: "interview" as const, done: !!f.practiceAt, at: f.practiceAt }] : []),
    { key: "followup3", dest: "applications", done: f.followups.length >= 3, at: nth(f.followups, 3), count: { done: Math.min(3, f.followups.length), target: 3 } },
  ];
  // Weekly nodes have no per-node time: the week itself is the date (a chest of a week that started after `since`).
  const weekStart = new Date(`${f.week.key}T12:00:00Z`);
  const week: NodeDef[] = weekSteps(f.week.goal, f.week.done).map((s, i) => ({
    key: `week${i + 1}` as PathNodeKey,
    dest: "jobs",
    done: s.done,
    at: s.done ? weekStart : null,
    count: { done: Math.min(f.week.done, s.target), target: s.target },
  }));
  return [
    {
      key: "takeoff",
      nodes: [
        { key: "profile", dest: "profile", done: f.profileDone, at: null },
        { key: "cv", dest: "cv", done: !!f.cvAt, at: f.cvAt },
        { key: "save5", dest: "jobs", done: f.saves.length >= 5, at: nth(f.saves, 5), count: { done: Math.min(5, f.saves.length), target: 5 } },
      ],
      chests: [{ key: "takeoff", after: 3 }],
    },
    { key: "first", nodes: [1, 2, 3, 4, 5].map(apply), chests: [{ key: "first-3", after: 3 }, { key: "first-5", after: 5 }] },
    { key: "follow", nodes: follow, chests: [{ key: "follow", after: follow.length }] },
    {
      key: "interview",
      nodes: PATH_LESSONS.map((id) => ({ key: `lesson:${id}` as PathNodeKey, dest: "lesson" as const, done: f.lessons.has(id), at: f.lessons.get(id) ?? null, lesson: id })),
      chests: [{ key: "lessons-4", after: 4 }, { key: "lessons-8", after: PATH_LESSONS.length }],
    },
    { key: "week", nodes: week, chests: [{ key: `week:${f.week.key}`, after: week.length }] },
  ];
}

/**
 * The whole path. The first unfinished node is "current" (only one in the path); nodes after it are "todo" even when their
 * fact is already true (a later unit never shows done before an earlier one is finished, except the weekly unit, which only
 * opens after unit 3). A chest is "ready" when every node before it in its unit is done, the person has applied at least
 * once, it was not opened yet and it was reached on or after `since`.
 */
export function buildPath(f: PathFacts): PathView {
  const defs = unitDefs(f);
  const hasApplied = f.applied.length > 0;
  const firstAppliedAt = nth(f.applied, 1);
  let current: PathNodeView | null = null;
  let blocked = false;
  const readyChests: string[] = [];
  const units: PathUnitView[] = defs.map((u, ui) => {
    const items: PathItem[] = [];
    let unitDone = true;
    u.nodes.forEach((n, i) => {
      let state: NodeState;
      if (!blocked && n.done) state = "done";
      else if (!blocked) {
        state = "current";
        blocked = true;
      } else state = "todo";
      if (state !== "done") unitDone = false;
      const view: PathNodeView = { key: n.key, state, dest: n.dest, ...(n.count ? { count: n.count } : {}), ...(n.lesson ? { lesson: n.lesson } : {}) };
      if (state === "current") current = view;
      items.push({ type: "node", node: view });
      for (const c of u.chests.filter((c) => c.after === i + 1)) {
        const before = u.nodes.slice(0, c.after);
        const reached = before.every((b) => b.done) && items.every((it) => it.type !== "node" || it.node.state === "done");
        let state: ChestState;
        if (f.opened.has(c.key)) state = "opened";
        else if (!reached || !hasApplied) state = "locked";
        else {
          const at = latest([...before.map((b) => b.at), firstAppliedAt]);
          state = f.since && at && at < f.since ? "old" : "ready";
        }
        if (state === "ready") readyChests.push(c.key);
        items.push({ type: "chest", chest: { key: c.key, state } });
      }
    });
    const anyCurrent = items.some((it) => it.type === "node" && it.node.state === "current");
    return { key: u.key, index: ui + 1, state: unitDone ? "done" : anyCurrent ? "current" : "todo", items };
  });
  return { units, current, readyChests, hasApplied };
}

/** Months are counted in Lisbon time (same as offered Pro credits): YYYY-MM of `now`. */
export function lisbonMonthStart(now: Date): Date {
  const ym = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit" }).format(now); // "2026-12"
  const [y, m] = ym.split("-").map(Number);
  // Midnight in Lisbon on the 1st: Lisbon is UTC+0 (winter) or UTC+1 (summer); read the offset at that instant.
  const utc = Date.UTC(y, m - 1, 1);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", hourCycle: "h23" }).format(new Date(utc)));
  return new Date(utc - hour * 3_600_000);
}

/** Credit a chest gives now: 1 while the month's path credits are under the cap, else 0 (the chest still opens). */
export const chestCredit = (usedThisMonth: number) => (usedThisMonth + PATH_CREDIT_PER_CHEST <= PATH_CREDITS_MONTH ? PATH_CREDIT_PER_CHEST : 0);

/** The ProCredit ref of a chest's credit (AI_CREDIT, qty 1). */
export const chestCreditRef = (key: string) => `path:${key}`;
export const isChestKey = (v: unknown): v is string => typeof v === "string" && /^(takeoff|first-3|first-5|follow|lessons-4|lessons-8|week:\d{4}-\d{2}-\d{2})$/.test(v);
