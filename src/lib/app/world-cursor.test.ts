import { describe, expect, it } from "vitest";
import { ALL_START, compareNewest, skippedStream, skipRemoteRead, decodeAllCursor, decodeRemoteCursor, encodeAllCursor, encodeRemoteCursor, mergeAllPages, type Keyed, type StreamPage } from "./world-cursor";

const W = "clxworld00000000001";
const k = (id: string, posted: number | null, seen: number): Keyed => ({ id, postedAt: posted == null ? null : new Date(posted), firstSeenAt: new Date(seen) });
const R = encodeRemoteCursor(k("clxremote0000000001", 1_000, 2_000));

describe("04/12 · Todas compound cursor", () => {
  it("round-trips start, ended and positioned streams in any mix", () => {
    for (const c of [ALL_START, { world: "end", remote: "end" }, { world: W, remote: null }, { world: "end", remote: R }, { world: W, remote: R }, { world: null, remote: "end" }] as const) {
      expect(decodeAllCursor(encodeAllCursor(c))).toEqual(c);
    }
    expect(encodeAllCursor(ALL_START)).toBe("m1~-~-");
    expect(encodeAllCursor({ world: W, remote: R })).toBe(`m1~${W}~${R}`);
  });

  it("a bare world id (a page asked before 04/12) is that world position with the remote stream not started", () => {
    expect(decodeAllCursor(W)).toEqual({ world: W, remote: null });
  });

  it("anything malformed is null, never thrown", () => {
    for (const bad of [null, 1, "", "m1", "m1~-", "m2~-~-", "m1~-~-~-", `m1~short~-`, `m1~${W}~r1.x.1.clxremote0000000001`, `m1~-~${W}`, `m1~'; DROP~-`, "m1~" + "a".repeat(140) + "~-"]) {
      expect(decodeAllCursor(bad)).toBeNull();
    }
    expect(decodeRemoteCursor(R)).toEqual(k("clxremote0000000001", 1_000, 2_000));
  });
});

describe("04/12 · merge order and per-stream advance", () => {
  it("postedAt desc, undated last; then firstSeenAt desc; then id desc", () => {
    const rows = [k("a0000000001", null, 9), k("a0000000002", 5, 1), k("a0000000003", 5, 3), k("a0000000004", 5, 3), k("a0000000005", 7, 0), k("a0000000006", null, 10)];
    expect([...rows].sort(compareNewest).map((r) => r.id)).toEqual(["a0000000005", "a0000000004", "a0000000003", "a0000000002", "a0000000006", "a0000000001"]);
  });

  const page = (keys: Keyed[], next: string | null, slow = false): StreamPage<string> => ({ items: keys.map((key) => ({ row: key.id, key })), next, slow });
  const of = { world: (x: Keyed) => x.id, remote: encodeRemoteCursor };

  it("each stream moves on only by the rows it gave; a fully used page continues from its own next", () => {
    const w = [k("w0000000003", 9, 9), k("w0000000002", 5, 5), k("w0000000001", 1, 1)];
    const r = [k("r0000000003", 8, 8), k("r0000000002", 7, 7), k("r0000000001", null, 1)];
    const m = mergeAllPages(ALL_START, { world: page(w, "w0000000001"), remote: page(r, "rnext") }, 3, of);
    expect(m.rows).toEqual(["w0000000003", "r0000000003", "r0000000002"]);
    expect(m.next).toEqual({ world: "w0000000003", remote: encodeRemoteCursor(r[1]) });
    const all = mergeAllPages(ALL_START, { world: page(w, "wnext00000"), remote: page(r, null) }, 10, of);
    expect(all.rows).toHaveLength(6);
    expect(all.next).toEqual({ world: "wnext00000", remote: "end" });
  });

  it("a stream that gave nothing stays where it was; both ended → no next", () => {
    const m = mergeAllPages({ world: "wpos000000", remote: null }, { world: page([k("w0000000001", 1, 1)], null), remote: page([k("r0000000001", 9, 9)], "rn") }, 1, of);
    expect(m.rows).toEqual(["r0000000001"]);
    expect(m.next).toEqual({ world: "wpos000000", remote: "rn" });
    const end = mergeAllPages({ world: "end", remote: null }, { world: null, remote: page([k("r0000000001", 9, 9)], null) }, 30, of);
    expect(end).toEqual({ rows: ["r0000000001"], next: null, slow: false });
  });

  it("a busy or slow stream does not stop the other; it is tried again from where it was", () => {
    const busy = mergeAllPages({ world: "wpos000000", remote: null }, { world: page([], "wpos000000", true), remote: page([k("r0000000001", 9, 9), k("r0000000002", 8, 8)], "rn") }, 2, of);
    expect(busy.rows).toEqual(["r0000000001", "r0000000002"]);
    expect(busy.next).toEqual({ world: "wpos000000", remote: "rn" });
    expect(busy.slow).toBe(false); // a full page: nothing to say
    const atStart = mergeAllPages(ALL_START, { world: page([], null, true), remote: page([k("r0000000001", 9, 9)], null) }, 30, of);
    expect(atStart.next).toEqual({ world: null, remote: "end" });
    expect(atStart.slow).toBe(true); // short page and a stream to retry: "Continuar a procurar"
    // A cut walk: every row it found used → its scanned position (moves forward).
    const cut = mergeAllPages(ALL_START, { world: page([k("w0000000001", 9, 9)], "wscan00000", true), remote: page([], null) }, 30, of);
    expect(cut.next).toEqual({ world: "wscan00000", remote: "end" });
  });
});

describe("04/12 · a slow world read skips the remote read in the same click", () => {
  const page = (keys: Keyed[], next: string | null, slow = false): StreamPage<string> => ({ items: keys.map((key) => ({ row: key.id, key })), next, slow });
  const of = { world: (x: Keyed) => x.id, remote: encodeRemoteCursor };

  it("skips after a busy/slow world read or one that used its budget; never when remote ended or world was not read", () => {
    expect(skipRemoteRead(R, { slow: true }, 100, 4000)).toBe(true);
    expect(skipRemoteRead(null, { slow: false }, 4000, 4000)).toBe(true);
    expect(skipRemoteRead(R, { slow: false }, 900, 4000)).toBe(false);
    expect(skipRemoteRead("end", { slow: true }, 9000, 4000)).toBe(false);
    expect(skipRemoteRead(R, null, 9000, 4000)).toBe(false);
  });

  it("the skipped remote stream keeps its cursor (started or not) and the short page says 'keep looking'", () => {
    const w = [k("w0000000002", 9, 9), k("w0000000001", 8, 8)];
    const m = mergeAllPages({ world: null, remote: R }, { world: page(w, "wscan00000", true), remote: skippedStream<string>(R) }, 30, of);
    expect(m.rows).toEqual(["w0000000002", "w0000000001"]);
    expect(m.next).toEqual({ world: "wscan00000", remote: R });
    expect(m.slow).toBe(true);
    const fresh = mergeAllPages(ALL_START, { world: page([], null, true), remote: skippedStream<string>(null) }, 30, of);
    expect(fresh).toEqual({ rows: [], next: ALL_START, slow: true });
    // A full world page that used the budget: no "keep looking", remote still unchanged.
    const full = mergeAllPages({ world: null, remote: R }, { world: page(w, "w0000000001"), remote: skippedStream<string>(R) }, 2, of);
    expect(full.next).toEqual({ world: "w0000000001", remote: R });
    expect(full.slow).toBe(false);
  });
});
