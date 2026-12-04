/**
 * 04/12 · Vagas › Remotas: the keyset walk run for real. The SQL that `remoteStepSql` builds is executed on an in-memory
 * SQLite table (node:sqlite; NULLs sort last under DESC there, as in MariaDB), and `readRemotePage` walks it page by page
 * through the opaque cursor, so the test covers the builder, the cursor encoding and the page loop together. Todas's two
 * streams (Worldwide hybrid / on-site + remote) are walked the same way through `mergeAllPages` and the compound cursor.
 */
import { createRequire } from "node:module";
import { beforeAll, describe, expect, it, vi } from "vitest";

type Row = { id: string; workMode: string; closedAt: number | null; postedAt: number | null; firstSeenAt: number; title: string; techSlug?: string | null };

const require = createRequire(import.meta.url);
// node:sqlite (Node 22) has no types in the installed @types/node: the few calls used here.
type Stmt = { all: (...p: unknown[]) => unknown[]; run: (...p: unknown[]) => unknown };
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (path: string) => { exec: (sql: string) => void; prepare: (sql: string) => Stmt } };
const db = new DatabaseSync(":memory:");
const all: Row[] = [];
const calls = { steps: 0 };

const toSql = (v: unknown) => (v instanceof Date ? v.getTime() : (v as string | number));
const toRow = (r: Row) => ({
  id: r.id, slug: `s-${r.id}`, company: "Acme", title: r.title, location: "Remote", country: "", workMode: r.workMode, salary: null, summary: "",
  postedAt: r.postedAt == null ? null : new Date(r.postedAt), firstSeenAt: new Date(r.firstSeenAt), facts: null, countries: ["worldwide"],
  visa: null, salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null, appKinds: null, appAreas: null, appSectors: null,
  appLevel: null, appCity: null, appV: null, appReg: null, dedupKey: r.id, techSlug: r.techSlug ?? null,
});

vi.mock("@/lib/world/store", () => ({ worldOnVps: () => false }));
vi.mock("@/lib/world/db", () => ({
  worldEnabled: () => true,
  markWorldDown: () => false,
  wdb: () => ({
    $queryRawUnsafe: async (sql: string, ...params: unknown[]) => {
      calls.steps++;
      const out = db.prepare(sql).all(...params.map(toSql)) as { jobId: string; postedAt: number | null; firstSeenAt: number }[];
      return out.map((x) => ({ jobId: x.jobId, postedAt: x.postedAt == null ? null : new Date(x.postedAt), firstSeenAt: new Date(x.firstSeenAt) }));
    },
    worldJob: {
      // Two shapes: the remote read ({ id: { in }, workMode: "remote" }) and the Worldwide read ({ AND: [scope…, { id: { in } }] },
      // whose scope the SQL step already applied).
      findMany: async ({ where }: { where: { id?: { in: string[] }; workMode?: string; AND?: { id?: { in: string[] } }[] } }) => {
        const ids = where.id?.in ?? where.AND?.find((x) => x.id?.in)?.id?.in ?? [];
        return all.filter((r) => ids.includes(r.id) && r.closedAt == null && (where.workMode !== "remote" || r.workMode === "remote")).map(toRow);
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const r = all.find((x) => x.id === where.id);
        return r ? { id: r.id, postedAt: r.postedAt == null ? null : new Date(r.postedAt), firstSeenAt: new Date(r.firstSeenAt) } : null;
      },
    },
  }),
}));

const { readRemotePage, readWorldPage, decodeRemoteCursor, encodeRemoteCursor, REMOTE_STEP } = await import("./world-feed");
const { ALL_START, decodeAllCursor, encodeAllCursor, mergeAllPages } = await import("./world-cursor");

const T0 = Date.UTC(2026, 11, 4, 12);
const H = 3_600_000;
let n = 0;
const id = () => `clx${String(n++).padStart(12, "0")}`;
function add(postedAt: number | null, firstSeenAt: number, extra: Partial<Row> = {}) {
  all.push({ id: id(), workMode: "remote", closedAt: null, postedAt, firstSeenAt, title: "Engineer", ...extra });
}

beforeAll(() => {
  // Dated rows: distinct dates, ties on postedAt, and ties on postedAt + firstSeenAt (the id decides), with ms precision.
  for (let i = 0; i < 40; i++) add(T0 - i * H, T0 - i * H + 7);
  for (let i = 0; i < 12; i++) add(T0 - 5 * H, T0 - 3 * H + (i % 3)); // postedAt tie, firstSeenAt ties in threes
  for (let i = 0; i < 9; i++) add(T0 - 50 * H + 1, T0 - 50 * H + 1); // full tie
  // The NULL tail: undated rows, with firstSeenAt ties too (one is newer than every dated row: still after them).
  for (let i = 0; i < 25; i++) add(null, T0 - (i % 6) * H);
  add(null, T0 + 100 * H);
  for (let i = 0; i < 7; i++) add(null, T0 - 999 * H); // full tie in the tail
  // Never listed: closed, hybrid / on-site.
  add(T0, T0, { closedAt: T0 });
  add(null, T0, { closedAt: T0 });
  add(T0, T0, { workMode: "hybrid" });
  add(null, T0, { workMode: "onsite" });
  // Some AI-trainer titles to filter on.
  for (let i = 0; i < 10; i++) all[i * 9].title = "AI Trainer";

  db.exec("CREATE TABLE `WorldJob` (`id` TEXT PRIMARY KEY, `workMode` TEXT NOT NULL, `closedAt` INTEGER, `postedAt` INTEGER, `firstSeenAt` INTEGER NOT NULL, `techSlug` TEXT, `country` TEXT NOT NULL DEFAULT '')");
  const ins = db.prepare("INSERT INTO `WorldJob` (`id`, `workMode`, `closedAt`, `postedAt`, `firstSeenAt`, `techSlug`) VALUES (?, ?, ?, ?, ?, ?)");
  for (const r of all) ins.run(r.id, r.workMode, r.closedAt, r.postedAt, r.firstSeenAt, r.techSlug ?? null);
});

/** The order the list must show: open remote roles by (postedAt desc, NULLs last; firstSeenAt desc; id desc). */
function expected(pred: (r: Row) => boolean = () => true): string[] {
  return all
    .filter((r) => r.closedAt == null && r.workMode === "remote" && pred(r))
    .sort((a, b) => {
      if (a.postedAt !== b.postedAt) {
        if (a.postedAt == null) return 1;
        if (b.postedAt == null) return -1;
        return b.postedAt - a.postedAt;
      }
      if (a.firstSeenAt !== b.firstSeenAt) return b.firstSeenAt - a.firstSeenAt;
      return a.id < b.id ? 1 : -1;
    })
    .map((r) => r.id);
}

async function walk(take: number, opts: { since?: Date; keep?: (rows: { id: string; title: string }[]) => Promise<ReadonlySet<string>> } = {}) {
  const seen: string[] = [];
  let after = null as ReturnType<typeof decodeRemoteCursor>;
  for (let page = 0; page < 500; page++) {
    const r = await readRemotePage({ after, take, since: opts.since, keep: opts.keep });
    expect(r.slow).toBe(false);
    expect(r.rows.length).toBeLessThanOrEqual(take);
    seen.push(...r.rows.map((x) => x.id));
    if (r.next === null) return { seen, pages: page + 1 };
    after = decodeRemoteCursor(r.next);
    expect(after).not.toBeNull();
  }
  throw new Error("the walk never ended");
}

describe("04/12 · Remotas keyset walk (SQL executed)", () => {
  it("walks dated rows, then the NULL tail, every open remote role exactly once, and ends", async () => {
    const want = expected();
    expect(want.length).toBe(94);
    for (const take of [1, 3, 7, 30]) {
      const { seen, pages } = await walk(take);
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen).toEqual(want);
      expect(pages).toBeLessThanOrEqual(Math.ceil(want.length / take) + 1);
    }
  });

  it("a cursor inside the NULL segment only reads the rest of the tail", async () => {
    const want = expected();
    const firstNull = all.find((r) => r.id === want.find((x) => all.find((y) => y.id === x)!.postedAt == null))!;
    const after = { id: firstNull.id, postedAt: null, firstSeenAt: new Date(firstNull.firstSeenAt) };
    const r = await readRemotePage({ after, take: 100 });
    expect(r.next).toBeNull();
    expect(r.rows.map((x) => x.id)).toEqual(want.slice(want.indexOf(firstNull.id) + 1));
    expect(r.rows.every((x) => x.postedAt === null)).toBe(true);
  });

  it("'Novas' (postedAt, or firstSeenAt when undated) and a filter that keeps few rows per step", async () => {
    const since = new Date(T0 - 10 * H);
    const fresh = await walk(4, { since });
    expect(fresh.seen).toEqual(expected((r) => (r.postedAt ?? r.firstSeenAt) >= since.getTime()));
    const keep = async (rows: { id: string; title: string }[]) => new Set(rows.filter((r) => r.title === "AI Trainer").map((r) => r.id));
    const ai = await walk(2, { keep });
    expect(ai.seen).toEqual(expected((r) => r.title === "AI Trainer"));
    expect(REMOTE_STEP).toBeGreaterThan(all.length); // one step per page here: the step loop itself is covered below
  });

  it("the step loop: more rows than one step, filtered, still exactly once", async () => {
    const base = all.length;
    const ins = db.prepare("INSERT INTO `WorldJob` (`id`, `workMode`, `closedAt`, `postedAt`, `firstSeenAt`, `techSlug`) VALUES (?, ?, ?, ?, ?, ?)");
    for (let i = 0; i < 2 * REMOTE_STEP + 50; i++) {
      add(i % 5 === 0 ? null : T0 - 200 * H - Math.floor(i / 3) * 1000, T0 - 300 * H + (i % 4), { title: i % 97 === 0 ? "AI Trainer" : "Engineer" });
      const r = all[all.length - 1];
      ins.run(r.id, r.workMode, r.closedAt, r.postedAt, r.firstSeenAt, r.techSlug ?? null);
    }
    expect(all.length).toBeGreaterThan(base + 2 * REMOTE_STEP);
    const keep = async (rows: { id: string; title: string }[]) => new Set(rows.filter((r) => r.title === "AI Trainer").map((r) => r.id));
    const before = calls.steps;
    const ai = await walk(3, { keep });
    expect(ai.seen).toEqual(expected((r) => r.title === "AI Trainer"));
    expect(calls.steps - before).toBeGreaterThan(ai.pages); // several steps per page
    const every = await walk(30);
    expect(every.seen).toEqual(expected());
  });
});

/** Todas's order over both streams: open remote roles and open Worldwide hybrid / on-site roles that are not mirrors. */
function expectedAll(): string[] {
  const inStreams = (r: Row) => r.closedAt == null && (r.workMode === "remote" || ((r.workMode === "hybrid" || r.workMode === "onsite") && !r.techSlug));
  return all
    .filter(inStreams)
    .sort((a, b) => {
      if (a.postedAt !== b.postedAt) {
        if (a.postedAt == null) return 1;
        if (b.postedAt == null) return -1;
        return b.postedAt - a.postedAt;
      }
      if (a.firstSeenAt !== b.firstSeenAt) return b.firstSeenAt - a.firstSeenAt;
      return a.id < b.id ? 1 : -1;
    })
    .map((r) => r.id);
}

/** Walks Todas's "Ver mais" the way moreAllForAccount does: both streams after the compound cursor, merged, cursor round-tripped. */
async function walkAll(take: number) {
  const seen: string[] = [];
  const from = { world: 0, remote: 0 };
  let cur = ALL_START;
  for (let page = 0; page < 1000; page++) {
    const w = cur.world === "end" ? null : await readWorldPage({ countries: null, modes: null, take, after: cur.world }, { take, after: cur.world, exclude: new Set() });
    const r = cur.remote === "end" ? null : await readRemotePage({ after: cur.remote ? decodeRemoteCursor(cur.remote) : null, take });
    const m = mergeAllPages(
      cur,
      {
        world: w && { items: w.rows.map((x) => ({ row: { id: x.id, s: "world" as "world" | "remote" }, key: x.key })), next: w.next, slow: w.slow },
        remote: r && { items: r.rows.map((x) => ({ row: { id: x.id, s: "remote" as "world" | "remote" }, key: { id: x.id, postedAt: x.postedAt, firstSeenAt: x.firstSeenAt } })), next: r.next, slow: r.slow },
      },
      take,
      { world: (k) => k.id, remote: encodeRemoteCursor },
    );
    expect(m.slow).toBe(false);
    expect(m.rows.length).toBeLessThanOrEqual(take);
    for (const x of m.rows) from[x.s]++;
    seen.push(...m.rows.map((x) => x.id));
    if (m.next === null) return { seen, pages: page + 1, from };
    // Through the browser and back: the opaque string must give the same positions.
    const back = decodeAllCursor(encodeAllCursor(m.next));
    expect(back).toEqual(m.next);
    cur = back!;
  }
  throw new Error("the merged walk never ended");
}

describe("04/12 · Todas: Worldwide + remote streams merged (SQL executed)", () => {
  beforeAll(() => {
    const ins = db.prepare("INSERT INTO `WorldJob` (`id`, `workMode`, `closedAt`, `postedAt`, `firstSeenAt`, `techSlug`) VALUES (?, ?, ?, ?, ?, ?)");
    const put = (postedAt: number | null, firstSeenAt: number, extra: Partial<Row>) => {
      add(postedAt, firstSeenAt, extra);
      const r = all[all.length - 1];
      ins.run(r.id, r.workMode, r.closedAt, r.postedAt, r.firstSeenAt, r.techSlug ?? null);
    };
    // Worldwide rows interleaved with the remote ones: exact ties on both dates with remote rows (the id decides across
    // streams), their own ties, and an undated tail; fewer than the remote rows, so this stream ends first.
    for (let i = 0; i < 20; i++) put(T0 - i * H, T0 - i * H + 7, { workMode: i % 2 ? "hybrid" : "onsite" });
    for (let i = 0; i < 6; i++) put(T0 - 5 * H, T0 - 3 * H + (i % 3), { workMode: "hybrid" });
    for (let i = 0; i < 5; i++) put(null, T0 - (i % 2) * H, { workMode: "onsite" });
    // Never in Todas's pages: a closed Worldwide row and a hybrid row with a techSlug.
    put(T0, T0, { workMode: "hybrid", closedAt: T0 });
    put(T0 - H, T0, { workMode: "hybrid", techSlug: "acme-x" });
  });

  it("every row of both streams exactly once, newest first across streams (ties, NULL tails), and the walk ends", async () => {
    const want = expectedAll();
    const worldCount = all.filter((r) => r.closedAt == null && (r.workMode === "hybrid" || r.workMode === "onsite") && !r.techSlug).length;
    expect(worldCount).toBeGreaterThan(30);
    for (const take of [1, 4, 30]) {
      const { seen, pages, from } = await walkAll(take);
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen).toEqual(want);
      expect(from.world).toBe(worldCount);
      expect(from.remote).toBe(want.length - worldCount);
      expect(pages).toBeLessThanOrEqual(Math.ceil(want.length / take) + 2);
    }
  });

  it("one stream ending early: the other keeps paging alone, and the cursor marks the ended one", async () => {
    let cur = ALL_START;
    let worldEndedAt = -1;
    for (let page = 0; page < 1000; page++) {
      const w = cur.world === "end" ? null : await readWorldPage({ countries: null, modes: null, take: 30, after: cur.world }, { take: 30, after: cur.world, exclude: new Set() });
      const r = cur.remote === "end" ? null : await readRemotePage({ after: cur.remote ? decodeRemoteCursor(cur.remote) : null, take: 30 });
      const m = mergeAllPages(cur, {
        world: w && { items: w.rows.map((x) => ({ row: x.id, key: x.key })), next: w.next, slow: w.slow },
        remote: r && { items: r.rows.map((x) => ({ row: x.id, key: { id: x.id, postedAt: x.postedAt, firstSeenAt: x.firstSeenAt } })), next: r.next, slow: r.slow },
      }, 30, { world: (k) => k.id, remote: encodeRemoteCursor });
      if (!m.next) break;
      if (m.next.world === "end" && worldEndedAt < 0) worldEndedAt = page;
      if (worldEndedAt >= 0) {
        expect(m.next.world).toBe("end");
        expect(encodeAllCursor(m.next)).toMatch(/^m1~x~r1\./);
      }
      cur = m.next;
    }
    expect(worldEndedAt).toBeGreaterThanOrEqual(0);
  });
});
