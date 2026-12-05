import { describe, expect, it } from "vitest";
import { FLIP_MAX_ITEMS, flipMoves, tokenMs, type Box } from "./flip";

const box = (x: number, y: number, h = 56, w = 600): Box => ({ x, y, w, h });
const map = (o: Record<string, Box>) => new Map(Object.entries(o));

describe("FLIP maths (motion M5/M6)", () => {
  it("animates only what moved, from where it was", () => {
    const moves = flipMoves(map({ a: box(0, 0), b: box(0, 56), c: box(0, 112) }), map({ b: box(0, 0), c: box(0, 56), d: box(0, 112) }));
    expect(moves).toEqual([
      { id: "b", dx: 0, dy: 56, far: false },
      { id: "c", dx: 0, dy: 56, far: false },
    ]);
  });

  it("marks a move to another group or column as far (M6 highlight)", () => {
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 300) }))[0]!.far).toBe(true);
    expect(flipMoves(map({ a: box(0, 0, 80, 240) }), map({ a: box(260, 0, 80, 240) }))[0]!.far).toBe(true);
  });

  it("ignores noise, first paint, hidden rows, resizes and very long lists", () => {
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 1) }))).toEqual([]);
    expect(flipMoves(new Map(), map({ a: box(0, 0) }))).toEqual([]);
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 90, 0) }))).toEqual([]);
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 90) }), { widthChanged: true })).toEqual([]);
    const many = new Map(Array.from({ length: FLIP_MAX_ITEMS + 1 }, (_, i) => [String(i), box(0, i * 56)] as const));
    expect(flipMoves(map({ "0": box(0, 50) }), many)).toEqual([]);
  });

  it("reads motion tokens", () => {
    expect(tokenMs(" 320ms", 1)).toBe(320);
    expect(tokenMs("2s", 1)).toBe(2000);
    expect(tokenMs("", 99)).toBe(99);
  });
});
