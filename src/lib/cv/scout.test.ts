import { describe, expect, it } from "vitest";
import { afterAnalysis, gateBeforeAnalysis, SCOUT, scoutWants } from "./scout";
import type { ScoutState } from "./schema";

const T0 = new Date("2026-11-10T10:00:00Z");
const at = (ms: number) => new Date(T0.getTime() + ms);
const wanted = (over: Partial<ScoutState> = {}): ScoutState => ({ round: 1, status: "wanted", wantedAt: T0.toISOString(), added: 0, ...over });

describe("gate before the analysis", () => {
  it("never holds anything when the scout is off", () => {
    expect(gateBeforeAnalysis(undefined, 0, T0, false)).toEqual({ wait: false });
  });
  it("asks the scout first when there are few roles, and waits", () => {
    const g = gateBeforeAnalysis(undefined, 3, T0, true);
    expect(g.wait).toBe(true);
    expect(g.state).toMatchObject({ round: 1, status: "wanted" });
  });
  it("goes on when the pool is big enough", () => {
    expect(gateBeforeAnalysis(undefined, SCOUT.minPool, T0, true)).toEqual({ wait: false });
  });
  it("keeps waiting for a round, then goes on without it once the wait is over", () => {
    expect(gateBeforeAnalysis(wanted(), 3, at(SCOUT.waitMs - 1), true).wait).toBe(true);
    const late = gateBeforeAnalysis(wanted(), 3, at(SCOUT.waitMs + 1), true);
    expect(late.wait).toBe(false);
    expect(late.state?.status).toBe("served");
  });
  it("waits for a scheduled retry date, not from the day it was asked for", () => {
    const retry = wanted({ round: 3, nextAt: at(24 * 3_600_000).toISOString(), wantedAt: at(24 * 3_600_000).toISOString() });
    expect(gateBeforeAnalysis(retry, 3, at(3_600_000), true).wait).toBe(true);
    expect(scoutWants(retry, at(3_600_000))).toBe(false);
    expect(scoutWants(retry, at(24 * 3_600_000 + 1))).toBe(true);
  });
  it("asks at most the immediate rounds before the analysis", () => {
    expect(gateBeforeAnalysis({ round: SCOUT.immediateRounds, status: "served", added: 0 }, 2, T0, true).wait).toBe(false);
  });
});

describe("after the analysis", () => {
  const paid = T0;
  it("delivers when three roles fit, or when the scout is off", () => {
    expect(afterAnalysis(undefined, 3, T0, paid, true).action).toBe("deliver");
    expect(afterAnalysis(undefined, 0, T0, paid, false).action).toBe("deliver");
  });
  it("asks again at once for the first rounds", () => {
    const a = afterAnalysis(undefined, 1, T0, paid, true);
    expect(a.action).toBe("retry");
    expect(a.state).toMatchObject({ round: 1, status: "wanted" });
    expect(afterAnalysis({ round: 1, status: "served", added: 2 }, 1, T0, paid, true).state?.round).toBe(2);
  });
  it("then spreads retries one day apart, until seven days after payment", () => {
    const a = afterAnalysis({ round: 2, status: "served", added: 2 }, 2, at(3_600_000), paid, true);
    expect(a.action).toBe("retry");
    expect(a.state?.nextAt).toBe(at(3_600_000 + SCOUT.retryGapMs).toISOString());
    expect(afterAnalysis({ round: 5, status: "served", added: 2 }, 2, at(6.5 * 24 * 3_600_000), paid, true).action).toBe("give_up");
  });
  it("gives up once, and never asks again after that", () => {
    const g = afterAnalysis({ round: 5, status: "served", added: 2 }, 2, at(7 * 24 * 3_600_000), paid, true);
    expect(g.action).toBe("give_up");
    expect(g.state?.gaveUpAt).toBeTruthy();
    expect(afterAnalysis(g.state, 2, at(8 * 24 * 3_600_000), paid, true).action).toBe("deliver");
  });
});
