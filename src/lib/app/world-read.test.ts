import { beforeEach, describe, expect, it, vi } from "vitest";

type Cand = { jobId: string; postedAt: Date | null; firstSeenAt: Date };
const state = { down: 0, error: null as unknown, steps: [] as Cand[][], rows: new Map<string, Record<string, unknown>>(), stepCalls: 0 };
vi.mock("@/lib/world/db", () => ({
  worldEnabled: () => true,
  markWorldDown: (e?: unknown) => {
    const msg = e instanceof Error ? e.message : "";
    const unreachable = e === undefined || /Can't reach database server|ECONNREFUSED/.test(msg);
    if (unreachable) state.down++;
    return unreachable;
  },
  wdb: () => ({
    $queryRawUnsafe: async () => {
      if (state.error) throw state.error;
      return state.steps[state.stepCalls++] ?? [];
    },
    worldJob: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const r = state.rows.get(where.id);
        return r ? { id: r.id, postedAt: r.postedAt, firstSeenAt: r.firstSeenAt } : null;
      },
      findMany: async ({ where }: { where: { AND: { id?: { in: string[] } }[] } }) => {
        if (state.error) throw state.error;
        const ids = where.AND.find((x) => x.id?.in)?.id?.in ?? [];
        return ids.map((id) => state.rows.get(id)).filter(Boolean);
      },
    },
  }),
}));

import { EMPTY_FILTERS } from "./job-filters";
import { pickDriver, postingStepSql, readWorldPage, worldAppWhere } from "./world-feed";

const day = (d: number) => new Date(Date.UTC(2026, 10, d));
function role(id: string, d: number, dedupKey = id) {
  return { id, slug: id, company: "Acme", title: "Backend Engineer", location: "Austin, TX", country: "US", workMode: "onsite", salary: null, summary: "", postedAt: day(d), firstSeenAt: day(d), facts: null, visa: null, salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null, appKinds: ",fulltime,", appAreas: ",backend,fullstack,", appSectors: "", appLevel: "", appCity: "Austin", appV: 3, appReg: 0, dedupKey };
}
const app = { ...EMPTY_FILTERS, rights: null };

beforeEach(() => {
  state.down = 0;
  state.error = null;
  state.steps = [];
  state.rows = new Map();
  state.stepCalls = 0;
});

describe("APP-553 B4 · a slow or failed App read never switches the Worldwide section off", () => {
  it("statement timeout → slow page, section stays on", async () => {
    state.error = new Error("Query execution was interrupted, maximum statement execution time exceeded");
    const page = await readWorldPage({ countries: ["PT"], modes: null, take: 30 }, { take: 30, after: null, exclude: new Set() });
    expect(page).toEqual({ rows: [], next: null, slow: true });
    expect(state.down).toBe(0);
  });
  it("unreachable database → marked down (the 12-01 classification)", async () => {
    state.error = new Error("Can't reach database server at localhost:3306");
    await readWorldPage({ countries: ["PT"], modes: null, take: 30 }, { take: 30, after: null, exclude: new Set() });
    expect(state.down).toBe(1);
  });
});

describe("APP-553 round 2 R1 · two values of one group never repeat a role", () => {
  it("the posting step is DISTINCT and the page keeps one row per id", async () => {
    const d = pickDriver({ countries: ["US"], app: { ...app, areas: ["backend", "fullstack"] } }, { "ar:backend": 10, "ar:fullstack": 10 })!;
    expect(postingStepSql(d, { countries: ["US"], modes: null, take: 3 }, null, 400).sql).toMatch(/SELECT (\/\*.*\*\/ )?DISTINCT `jobId`/);
    for (const r of [role("a", 9), role("b", 8), role("c", 7, "a"), role("d", 6), role("e", 5)]) state.rows.set(r.id, r);
    // The database could still hand the same id twice across a step boundary: the page must not.
    state.steps = [[{ jobId: "a", postedAt: day(9), firstSeenAt: day(9) }, { jobId: "a", postedAt: day(9), firstSeenAt: day(9) }, { jobId: "b", postedAt: day(8), firstSeenAt: day(8) }, { jobId: "c", postedAt: day(7), firstSeenAt: day(7) }, { jobId: "d", postedAt: day(6), firstSeenAt: day(6) }, { jobId: "e", postedAt: day(5), firstSeenAt: day(5) }]];
    const page = await readWorldPage({ countries: ["US"], modes: null, take: 3, app: { ...app, areas: ["backend", "fullstack"] } }, { take: 3, after: null, exclude: new Set(), estimates: { "ar:backend": 10, "ar:fullstack": 10 } });
    expect(page.rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(page.next).toBe("c");
  });
});

describe("APP-553 round 2 R3 · a missing estimate is large (date path)", () => {
  it("no estimate, a salary currency or a city outside the snapshot → no posting driver", () => {
    expect(pickDriver({ countries: null, app: { ...app, sectors: ["tech"] } }, {})).toBeNull();
    expect(pickDriver({ countries: null, app: { ...app, min: 100000, cur: "USD", pay: true } }, { "lv:senior": 5 })).toBeNull();
    expect(pickDriver({ countries: ["US"], app: { ...app, city: "Boise" } }, { "ct:new york": 8000 })).toBeNull();
  });
});

describe("APP-553 B2 · visa filter in the database = visaStatusFor (ad no wins, register of the role's own country)", () => {
  const base = { ...EMPTY_FILTERS, rights: ["PT", "ES"] };
  it("sponsors: outside the person's countries, ad yes or (no ad and register)", () => {
    expect(worldAppWhere({ ...base, visa: ["sponsors"] })).toEqual([
      { OR: [{ AND: [{ country: { notIn: ["PT", "ES", ""] } }, { OR: [{ visa: "yes" }, { visa: null, appReg: 1 }] }] }] },
    ]);
  });
  it("unknown excludes register rows; support needs no rights", () => {
    expect(JSON.stringify(worldAppWhere({ ...base, visa: ["unknown"] }))).toContain('"appReg":0');
    expect(worldAppWhere({ ...EMPTY_FILTERS, rights: null, visa: ["support"] })).toEqual([{ OR: [{ OR: [{ visa: "yes" }, { visa: null, appReg: 1 }] }] }]);
  });
});

describe("APP-553 B1 · posting driver", () => {
  it("the rarest group in the scope drives (≤ POSTING_MAX); common filters walk the date index", () => {
    expect(pickDriver({ countries: ["PT"], app: { ...app, levels: ["intern"], areas: ["data"] } }, { "lv:intern": 28, "ar:data": 900 })).toEqual({ keys: ["lv:intern"], countries: ["PT"] });
    expect(pickDriver({ countries: null, app: { ...app, levels: ["senior"] } }, { "lv:senior": 600_000 })).toBeNull();
    expect(pickDriver({ countries: null, app: { ...app, levels: ["none"] } }, {})).toBeNull();
    expect(pickDriver({ countries: ["US"], app: { ...app, city: "New York" } }, { "ct:new york": 8000 })).toEqual({ keys: ["ct:new york"], countries: ["US"] });
  });
});

describe("APP-553 round 2 R2 · a page cut by the budget resumes after the last SCANNED position", () => {
  it("no match within the budget → slow, next = last scanned id (never the same start)", async () => {
    // Candidates whose rows do not pass the filters (not in `rows`), and a clock that jumps 3 s per call.
    state.steps = [[{ jobId: "x1", postedAt: day(9), firstSeenAt: day(9) }], [{ jobId: "x2", postedAt: day(8), firstSeenAt: day(8) }], [{ jobId: "x3", postedAt: day(7), firstSeenAt: day(7) }]];
    let t = 1_000_000;
    const spy = vi.spyOn(Date, "now").mockImplementation(() => (t += 3000));
    try {
      const page = await readWorldPage({ countries: ["US"], modes: null, take: 30 }, { take: 30, after: null, exclude: new Set() });
      expect(page.slow).toBe(true);
      expect(page.rows).toEqual([]);
      expect(page.next).toMatch(/^x[12]$/);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("APP-553 round 3 · a statement cut by the database resumes from the last position read", () => {
  it("first step read, second step cut → next = last id of the first step", async () => {
    for (const r of [role("a", 9), role("b", 8)]) state.rows.set(r.id, r);
    state.steps = [[{ jobId: "a", postedAt: day(9), firstSeenAt: day(9) }, { jobId: "b", postedAt: day(8), firstSeenAt: day(8) }]];
    const orig = state.steps;
    // The second raw call throws a statement-limit error.
    state.steps = new Proxy(orig, { get: (t, k) => (k === "1" ? (() => { throw new Error("max_statement_time exceeded"); })() : (t as unknown as Record<string, unknown>)[k as string]) }) as unknown as Cand[][];
    const page = await readWorldPage({ countries: ["US"], modes: null, take: 30 }, { take: 30, after: null, exclude: new Set() });
    expect(page.slow).toBe(true);
    expect(page.rows.map((r) => r.id)).toEqual(["a", "b"]);
    expect(page.next).toBe("b");
    expect(state.down).toBe(0);
  });
});
