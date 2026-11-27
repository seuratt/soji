import { describe, expect, it } from "vitest";
import { pickTipPlacement, tipBox } from "./tip-placement";

const vp = { w: 1440, h: 900 };
const size = { w: 280, h: 96 };

describe("Tip placement (APP-535/536 QA I2)", () => {
  it("keeps the preferred side when nothing is in the way", () => {
    expect(pickTipPlacement({ x: 100, y: 100, w: 120, h: 40 }, size, [], vp, "bottom")).toEqual({ side: "bottom", alignOffset: 0 });
  });

  it("never covers the next row's control: goes to another side", () => {
    // status button of row 1 at y 360, row 2's at y 425 (just under it)
    const anchor = { x: 1180, y: 345, w: 136, h: 34 };
    const nextRow = { x: 1180, y: 410, w: 136, h: 34 };
    const p = pickTipPlacement(anchor, size, [nextRow], vp, "bottom");
    const b = tipBox(anchor, size, p.side, p.alignOffset);
    const hit = b.x < nextRow.x + nextRow.w && nextRow.x < b.x + b.w && b.y < nextRow.y + nextRow.h && nextRow.y < b.y + b.h;
    expect(hit).toBe(false);
  });

  it("stays level with the target; when every spot covers something it prefers covering the heading text over controls", () => {
    // Hoje on desktop: right of Registar there is the greeting (text); below it the nav links (controls).
    const registar = { x: 12, y: 76, w: 207, h: 40 };
    const heading = { x: 292, y: 76, w: 700, h: 64, weight: 1 };
    const search = { x: 292, y: 11, w: 320, h: 38 };
    const nav = [0, 1, 2, 3, 4].map((i) => ({ x: 12, y: 134 + i * 42, w: 207, h: 40 }));
    const p = pickTipPlacement(registar, size, [heading, search, ...nav], vp, "right");
    expect(p.side).toBe("right");
    const b = tipBox(registar, size, p.side, p.alignOffset);
    expect(b.y < registar.y + registar.h && registar.y < b.y + b.h).toBe(true); // level with Registar
    expect(b.y).toBeGreaterThanOrEqual(search.y + search.h); // never on the search control
  });

  it("stays inside the viewport when every spot covers the same", () => {
    const anchor = { x: 10, y: 10, w: 20, h: 20 };
    const all = [{ x: 0, y: 0, w: 1440, h: 900 }];
    const p = pickTipPlacement(anchor, size, all, vp, "bottom");
    expect(p.side).toBe("bottom");
    const b = tipBox(anchor, size, p.side, p.alignOffset);
    expect(b.x).toBeGreaterThanOrEqual(12);
  });
});

describe("Tip placement fallback", () => {
  it("when every spot covers something, covers the least (heading before controls)", () => {
    const anchor = { x: 40, y: 300, w: 120, h: 40 };
    const small = { w: 390, h: 844 };
    const tip = { w: 280, h: 96 };
    const below = { x: 20, y: 350, w: 350, h: 60, weight: 10 };
    const above = { x: 20, y: 190, w: 350, h: 100, weight: 1 };
    const p = pickTipPlacement(anchor, tip, [below, above], small, "bottom", 0);
    expect(p.side).toBe("top");
  });
});
