import { describe, expect, it } from "vitest";
import { BELOW_TOP_BAR, TOAST_WIDTH, layerToastPlacement, parseOpenLayer, readOpenLayer } from "./toast-layer";

describe("layerToastPlacement (APP-543)", () => {
  it("a dialog keeps the toasts at the top, below the top bar", () => {
    expect(layerToastPlacement({ kind: "dialog" }, 1440)).toEqual({ position: "top-center", offset: { top: BELOW_TOP_BAR, left: 16, right: 16 } });
  });

  it("a side sheet with room on its left: bottom of the free area, centred in it, outside the panel", () => {
    const p = layerToastPlacement({ kind: "sheet", width: 560, footer: 120 }, 1440);
    expect(p.position).toBe("bottom-left");
    const left = p.offset.left as number;
    expect(left).toBe(Math.round((1440 - 560 - TOAST_WIDTH) / 2));
    // The toast ends before the sheet starts.
    expect(left + TOAST_WIDTH).toBeLessThanOrEqual(1440 - 560);
    expect(p.offset.top).toBeUndefined();
  });

  it("a side sheet without room (narrow desktop window): just above the sheet footer, never at the top", () => {
    const p = layerToastPlacement({ kind: "sheet", width: 560, footer: 120 }, 900);
    expect(p).toEqual({ position: "bottom-center", offset: { bottom: 128, left: 16, right: 16 } });
  });

  it("a full-screen sheet on a phone: above its footer; with no footer, 16 px from the bottom", () => {
    expect(layerToastPlacement({ kind: "sheet", width: 390, footer: 150 }, 390).offset).toEqual({ bottom: 158, left: 16, right: 16 });
    expect(layerToastPlacement({ kind: "sheet", width: 390, footer: 0 }, 390).offset).toEqual({ bottom: 16, left: 16, right: 16 });
  });

  it("the room rule needs the toast width plus 24 px on each side", () => {
    const edge = 560 + TOAST_WIDTH + 48;
    expect(layerToastPlacement({ kind: "sheet", width: 560, footer: 100 }, edge).position).toBe("bottom-left");
    expect(layerToastPlacement({ kind: "sheet", width: 560, footer: 100 }, edge - 1).position).toBe("bottom-center");
  });
});

describe("readOpenLayer / parseOpenLayer", () => {
  const box = (w: number, h = 0) => ({ getBoundingClientRect: () => ({ width: w, height: h }) });
  const doc = (sheet: unknown, dialog = false) =>
    ({ querySelector: (sel: string) => (sel.includes(".v2-sheet[") && !sel.includes(",") ? sheet : dialog ? {} : null) }) as unknown as Document;

  it("reads a sheet's width and footer height", () => {
    const sheet = { ...box(560.4), querySelector: () => box(0, 119.6) };
    expect(readOpenLayer(doc(sheet))).toBe("sheet:560:120");
    expect(parseOpenLayer("sheet:560:120")).toEqual({ kind: "sheet", width: 560, footer: 120 });
  });

  it("a sheet without footer, a dialog, nothing", () => {
    expect(readOpenLayer(doc({ ...box(390), querySelector: () => null }))).toBe("sheet:390:0");
    expect(readOpenLayer(doc(null, true))).toBe("dialog");
    expect(readOpenLayer(doc(null))).toBe("");
    expect(parseOpenLayer("dialog")).toEqual({ kind: "dialog" });
    expect(parseOpenLayer("")).toBeNull();
  });
});
