import { describe, expect, it } from "vitest";
import { FLIP_MAX_ITEMS, flipMoves, slideOffset, tokenMs, type FlipItem } from "./flip";

const box = (x: number, y: number, h = 56, w = 600, group?: string): FlipItem => ({ x, y, w, h, group });
const map = (o: Record<string, FlipItem>) => new Map(Object.entries(o));

describe("FLIP maths (motion M5/M6)", () => {
  it("animates only what moved, from where it was, without highlighting a plain re-sort (M5)", () => {
    const moves = flipMoves(map({ a: box(0, 0), b: box(0, 56), c: box(0, 112) }), map({ b: box(0, 0), c: box(0, 56), d: box(0, 112) }));
    expect(moves).toEqual([
      { id: "b", dx: 0, dy: 56, animate: true, highlight: false, moved: true },
      { id: "c", dx: 0, dy: 56, animate: true, highlight: false, moved: true },
    ]);
  });

  it("a far filter jump is still slide only: the highlight needs a group change", () => {
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 900) }))[0]!.highlight).toBe(false);
    expect(flipMoves(map({ a: box(0, 0, 56, 600, "SAVED") }), map({ a: box(0, 900, 56, 600, "SAVED") }))[0]!.highlight).toBe(false);
  });

  it("highlights only when the opted-in group or column key changed (M6)", () => {
    expect(flipMoves(map({ a: box(0, 0, 56, 600, "SAVED") }), map({ a: box(0, 300, 56, 600, "APPLIED") }))[0]!.highlight).toBe(true);
    expect(flipMoves(map({ a: box(0, 0, 80, 240, "SAVED") }), map({ a: box(260, 0, 80, 240, "APPLIED") }))[0]!.highlight).toBe(true);
    // no key on one side: no highlight
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 300, 56, 600, "APPLIED") }))[0]!.highlight).toBe(false);
  });

  it("a group change in the same slot: highlight without a slide (M6, also the reduced-motion signal)", () => {
    expect(flipMoves(map({ a: box(0, 120, 56, 600, "APPLIED") }), map({ a: box(0, 120, 56, 600, "TEST") }))).toEqual([
      { id: "a", dx: 0, dy: 0, animate: false, highlight: true, moved: false },
    ]);
    // a running slide is not disturbed by it
    const inFlight = new Map([["a", { dx: 0, dy: -40 }]]);
    expect(flipMoves(map({ a: box(0, 120, 56, 600, "APPLIED") }), map({ a: box(0, 121, 56, 600, "TEST") }), { inFlight })[0]).toMatchObject({ moved: false, highlight: true });
    // same group, same slot: nothing
    expect(flipMoves(map({ a: box(0, 120, 56, 600, "TEST") }), map({ a: box(0, 120, 56, 600, "TEST") }))).toEqual([]);
  });

  it("one slide per real layout change: an unchanged layout with a slide in flight does nothing", () => {
    const inFlight = new Map([["a", { dx: 0, dy: -120 }]]);
    expect(flipMoves(map({ a: box(0, 200) }), map({ a: box(0, 200) }), { inFlight })).toEqual([]);
    expect(flipMoves(map({ a: box(0, 200) }), map({ a: box(0, 201) }), { inFlight })).toEqual([]);
  });

  it("a new change during a slide starts from where the row is drawn now", () => {
    // was at 0 (layout), drawn 60 px lower by a running slide; now laid out at 300
    const [m] = flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 300) }), { inFlight: new Map([["a", { dx: 0, dy: 60 }]]) });
    expect(m).toMatchObject({ dx: 0, dy: -240, animate: true });
    // moving back to exactly where it is drawn: layout changed, nothing to slide
    const [back] = flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 60) }), { inFlight: new Map([["a", { dx: 0, dy: 60 }]]) });
    expect(back).toMatchObject({ dy: 0, animate: false });
  });

  it("rows outside the viewport snap (animate false) but still report a group change", () => {
    const viewport = { top: 0, bottom: 800 };
    expect(flipMoves(map({ a: box(0, 2000) }), map({ a: box(0, 2100) }), { viewport })[0]!.animate).toBe(false);
    expect(flipMoves(map({ a: box(0, 2000) }), map({ a: box(0, 400) }), { viewport })[0]!.animate).toBe(true); // lands in view
    expect(flipMoves(map({ a: box(0, 400) }), map({ a: box(0, 2000) }), { viewport })[0]!.animate).toBe(true); // leaves from view
    const off = flipMoves(map({ a: box(0, 2000, 56, 600, "SAVED") }), map({ a: box(0, 2400, 56, 600, "APPLIED") }), { viewport })[0]!;
    expect(off).toMatchObject({ animate: false, highlight: true });
  });

  it("ignores noise, first paint, hidden rows, resizes and very long lists", () => {
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 1) }))).toEqual([]);
    expect(flipMoves(new Map(), map({ a: box(0, 0) }))).toEqual([]);
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 90, 0) }))).toEqual([]);
    expect(flipMoves(map({ a: box(0, 0) }), map({ a: box(0, 90) }), { widthChanged: true })).toEqual([]);
    const many = new Map(Array.from({ length: FLIP_MAX_ITEMS + 1 }, (_, i) => [String(i), box(0, i * 56)] as const));
    expect(flipMoves(map({ "0": box(0, 50) }), many)).toEqual([]);
  });

  it("slideOffset: what a running slide still draws", () => {
    expect(slideOffset({ dx: 0, dy: -200 }, 0)).toEqual({ dx: 0, dy: -200 });
    expect(slideOffset({ dx: 40, dy: -200 }, 0.75)).toEqual({ dx: 10, dy: -50 });
    expect(slideOffset({ dx: 0, dy: -200 }, 1).dy).toBeCloseTo(0);
    expect(slideOffset({ dx: 0, dy: -200 }, null).dy).toBeCloseTo(0);
  });

  it("reads motion tokens", () => {
    expect(tokenMs(" 320ms", 1)).toBe(320);
    expect(tokenMs("2s", 1)).toBe(2000);
    expect(tokenMs("", 99)).toBe(99);
  });
});
