import type { CvFills, ScoutState } from "./schema";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * The search for more roles (Market Match). The sources we know cover remote employer boards; for other countries or preferences a separate routine
 * (the scout) searches the web and proposes roles, which the server checks by its own rules. Switched off by default: until the scout runs, a request
 * with few roles is delivered with those few, as before.
 */
export const SCOUT = {
  /** Fewer verified roles than this before the analysis asks the scout first. */
  minPool: 8,
  /** Rounds asked for at once, right after one another. */
  immediateRounds: 2,
  /** How long a request waits for the scout before it goes on without it. */
  waitMs: 3 * HOUR,
  /** Later rounds, spread out as new roles appear. */
  retryGapMs: DAY,
  /** The search stops this long after payment. */
  maxMs: 7 * DAY,
  /** Roles the customer should get at least. */
  minPicks: 3,
};

export const scoutOf = (fills: unknown): ScoutState | undefined => ((fills ?? {}) as CvFills).scout;
export const withScout = (fills: unknown, scout: ScoutState): CvFills => ({ ...((fills ?? {}) as CvFills), scout });

const ms = (iso: string | undefined) => (iso ? new Date(iso).getTime() : NaN);

/** The time the current round may start: the scheduled retry, or when it was asked for. */
const startsAt = (s: ScoutState) => (Number.isFinite(ms(s.nextAt)) ? ms(s.nextAt) : Number.isFinite(ms(s.wantedAt)) ? ms(s.wantedAt) : 0);

export type Gate = { wait: boolean; /** A new state to store. */ state?: ScoutState };

/** Before the analysis: wait for the scout, or go on. A request that has the roles it needs is never held. */
export function gateBeforeAnalysis(state: ScoutState | undefined, poolSize: number, now: Date, enabled: boolean): Gate {
  if (!enabled) return { wait: false };
  const t = now.getTime();
  if (state?.status === "wanted") {
    if (t < startsAt(state) + SCOUT.waitMs) return { wait: true };
    // The scout did not answer in time: go on with what there is, and do not wait again for this round.
    return { wait: false, state: { ...state, status: "served" } };
  }
  const round = state?.round ?? 0;
  if (poolSize < SCOUT.minPool && round < SCOUT.immediateRounds && !state?.gaveUpAt) {
    return { wait: true, state: { round: round + 1, status: "wanted", wantedAt: now.toISOString(), added: state?.added ?? 0 } };
  }
  return { wait: false };
}

export type After = { action: "deliver" | "retry" | "give_up"; state?: ScoutState };

/** After the analysis picked its roles: enough, or ask for another round, or stop and deliver what there is. */
export function afterAnalysis(state: ScoutState | undefined, picks: number, now: Date, paidAt: Date | null, enabled: boolean): After {
  if (!enabled || picks >= SCOUT.minPicks || state?.gaveUpAt) return { action: "deliver" };
  const t = now.getTime();
  const round = state?.round ?? 0;
  const added = state?.added ?? 0;
  if (round < SCOUT.immediateRounds) return { action: "retry", state: { round: round + 1, status: "wanted", wantedAt: now.toISOString(), added } };
  if (paidAt && t + SCOUT.retryGapMs <= paidAt.getTime() + SCOUT.maxMs) {
    const next = new Date(t + SCOUT.retryGapMs).toISOString();
    return { action: "retry", state: { round: round + 1, status: "wanted", nextAt: next, wantedAt: next, added } };
  }
  return { action: "give_up", state: { round, status: "served", added, gaveUpAt: now.toISOString() } };
}

/** The scout may be given this round: it is wanted and its start has come. */
export const scoutWants = (state: ScoutState | undefined, now: Date) => state?.status === "wanted" && now.getTime() >= startsAt(state);
