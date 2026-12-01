import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { down: 0, error: null as unknown };
vi.mock("@/lib/world/db", () => ({
  worldEnabled: () => true,
  markWorldDown: (e?: unknown) => {
    const msg = e instanceof Error ? e.message : "";
    const unreachable = e === undefined || /Can't reach database server|ECONNREFUSED/.test(msg);
    if (unreachable) state.down++;
    return unreachable;
  },
  wdb: () => ({
    worldJob: {
      findUnique: async () => null,
      findMany: async () => {
        throw state.error;
      },
    },
  }),
}));

import { EMPTY_FILTERS } from "./job-filters";
import { pickDriver, readWorldPage, worldAppWhere } from "./world-feed";

describe("APP-553 B4 · a slow or failed App read never switches the Worldwide section off", () => {
  beforeEach(() => {
    state.down = 0;
  });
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
  const app = { ...EMPTY_FILTERS, rights: null };
  it("the rarest group in the scope drives (≤ POSTING_MAX); common filters walk the date index", () => {
    expect(pickDriver({ countries: ["PT"], app: { ...app, levels: ["intern"], areas: ["data"] } }, { "lv:intern": 28, "ar:data": 900 })).toEqual({ keys: ["lv:intern"], countries: ["PT"] });
    expect(pickDriver({ countries: null, app: { ...app, levels: ["senior"] } }, { "lv:senior": 600_000 })).toBeNull();
    expect(pickDriver({ countries: null, app: { ...app, levels: ["none"] } }, {})).toBeNull();
    expect(pickDriver({ countries: ["US"], app: { ...app, city: "New York" } }, { "ct:new york": 8000 })).toEqual({ keys: ["ct:new york"], countries: ["US"] });
  });
});
