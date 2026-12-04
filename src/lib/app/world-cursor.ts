/**
 * 04/12 · Cursors of the App's world-store pages and the merge of Todas's two streams (pure, no database; tested).
 *
 * - Remotas: one stream, the remote roles (`r1.<postedAt ms|n>.<firstSeenAt ms>.<id>`).
 * - Todas (product owner 04/12: remote roles are part of every role): "Ver mais" pages TWO streams, the Worldwide hybrid /
 *   on-site roles (their own scope and filters, cursor = the last row's world id) and the remote roles (the cursor above),
 *   merged newest first in the order both streams already use: postedAt desc (undated last), firstSeenAt desc, id desc.
 *   The compound cursor `m1~<world>~<remote>` carries both positions; each part is `-` (not started), `x` (ended) or that
 *   stream's own cursor. Each stream moves on only by the rows it gave to the page.
 */

/** A row's place in the order: its id and dates. */
export type Keyed = { id: string; postedAt: Date | null; firstSeenAt: Date };

const ID = /^[a-z0-9]{10,40}$/i;
const REMOTE_CURSOR = /^r1\.(n|\d{1,15})\.(\d{1,15})\.([a-z0-9]{10,40})$/i;

/** The position of the last row a Remotas page read, as an opaque string for the browser: `r1.<postedAt ms|n>.<firstSeenAt ms>.<id>`. */
export function encodeRemoteCursor(p: Keyed): string {
  return `r1.${p.postedAt ? p.postedAt.getTime() : "n"}.${p.firstSeenAt.getTime()}.${p.id}`;
}

/** The cursor back into a position; anything malformed (or not a string) is null, never thrown. */
export function decodeRemoteCursor(s: unknown): Keyed | null {
  if (typeof s !== "string" || s.length > 80) return null;
  const m = REMOTE_CURSOR.exec(s);
  if (!m) return null;
  const firstSeenAt = new Date(Number(m[2]));
  const postedAt = m[1] === "n" ? null : new Date(Number(m[1]));
  if (Number.isNaN(firstSeenAt.getTime()) || (postedAt && Number.isNaN(postedAt.getTime()))) return null;
  return { id: m[3], postedAt, firstSeenAt };
}

/** One stream's position: null = not started, "end" = nothing more, otherwise the stream's own cursor. */
export type StreamCursor = string | null | "end";
export type AllCursor = { world: StreamCursor; remote: StreamCursor };
export const ALL_START: AllCursor = { world: null, remote: null };

const part = (c: StreamCursor) => (c === null ? "-" : c === "end" ? "x" : c);

/** Todas's compound cursor, `m1~<world>~<remote>`. */
export function encodeAllCursor(c: AllCursor): string {
  return `m1~${part(c.world)}~${part(c.remote)}`;
}

/**
 * The compound cursor back; a bare world id (a page asked before 04/12) reads as that world position with the remote stream
 * not started. Anything malformed is null (the caller starts nothing), never thrown.
 */
export function decodeAllCursor(s: unknown): AllCursor | null {
  if (typeof s !== "string" || s.length > 140) return null;
  if (ID.test(s)) return { world: s, remote: null };
  const m = /^m1~([^~]+)~([^~]+)$/.exec(s);
  if (!m) return null;
  const world: StreamCursor | undefined = m[1] === "-" ? null : m[1] === "x" ? "end" : ID.test(m[1]) ? m[1] : undefined;
  const remote: StreamCursor | undefined = m[2] === "-" ? null : m[2] === "x" ? "end" : decodeRemoteCursor(m[2]) ? m[2] : undefined;
  if (world === undefined || remote === undefined) return null;
  return { world, remote };
}

/** Negative when `a` comes first: postedAt desc (undated last, as MariaDB sorts NULL in a descending order), firstSeenAt desc, id desc. */
export function compareNewest(a: Keyed, b: Keyed): number {
  const pa = a.postedAt?.getTime() ?? null;
  const pb = b.postedAt?.getTime() ?? null;
  if (pa !== pb) {
    if (pa === null) return 1;
    if (pb === null) return -1;
    return pb - pa;
  }
  const fa = a.firstSeenAt.getTime();
  const fb = b.firstSeenAt.getTime();
  if (fa !== fb) return fb - fa;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** One stream's page: rows in the order above, `next` = where it continues (null at its true end), `slow` = cut or busy. */
export type StreamPage<T> = { items: { row: T; key: Keyed }[]; next: string | null; slow: boolean };

/**
 * A stream not read in this click (the other one used the time): no rows, slow, and its position unchanged, so the merge
 * keeps its cursor and the list offers to keep going.
 */
export function skippedStream<T>(c: StreamCursor): StreamPage<T> {
  return { items: [], next: c === "end" ? null : c, slow: true };
}

/**
 * Whether Todas's click skips the remote read (product owner 04/12): the world read was busy, slow or used its whole
 * budget, so a second read would make the click take twice as long. Never when the remote stream already ended or the
 * world stream was not read.
 */
export function skipRemoteRead(remote: StreamCursor, world: { slow: boolean } | null, elapsedMs: number, budgetMs: number): boolean {
  return remote !== "end" && !!world && (world.slow || elapsedMs >= budgetMs);
}

/**
 * Merges the two streams' pages into one page of at most `take` rows, newest first. `null` page = the stream was not read
 * (ended before, or no role can match the filters): it ends. Each stream's next position:
 * - every row of its page went into the merged page → its own `next` (null → ended, unless the read was slow: then it stays
 *   where it was and is tried again);
 * - only some → the last row it gave (the rest are read again next time); none → where it was.
 * A slow stream does not stop the other. `next` is null once both streams ended; `slow` when a stream was slow and the page
 * is not full (the list then says so and offers to keep going).
 */
export function mergeAllPages<T>(
  cur: AllCursor,
  pages: { world: StreamPage<T> | null; remote: StreamPage<T> | null },
  take: number,
  cursorOf: { world: (k: Keyed) => string; remote: (k: Keyed) => string },
): { rows: T[]; next: AllCursor | null; slow: boolean } {
  const w = pages.world?.items ?? [];
  const r = pages.remote?.items ?? [];
  const rows: T[] = [];
  let i = 0;
  let j = 0;
  while (rows.length < take && (i < w.length || j < r.length)) {
    if (j >= r.length || (i < w.length && compareNewest(w[i].key, r[j].key) <= 0)) rows.push(w[i++].row);
    else rows.push(r[j++].row);
  }
  const advance = (c: StreamCursor, page: StreamPage<T> | null, taken: number, of: (k: Keyed) => string): StreamCursor => {
    if (c === "end" || !page) return "end";
    if (taken === page.items.length) return page.next ?? (page.slow ? c : "end");
    return taken > 0 ? of(page.items[taken - 1].key) : c;
  };
  const next: AllCursor = { world: advance(cur.world, pages.world, i, cursorOf.world), remote: advance(cur.remote, pages.remote, j, cursorOf.remote) };
  const slow = (!!pages.world?.slow || !!pages.remote?.slow) && rows.length < take;
  return { rows, next: next.world === "end" && next.remote === "end" ? null : next, slow };
}
