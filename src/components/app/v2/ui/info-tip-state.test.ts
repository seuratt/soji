import { describe, expect, it } from "vitest";
import { INFO_TIP_CLOSED, infoTipOpen, infoTipReducer, type InfoTipEvent, type InfoTipState } from "./info-tip-state";

const run = (...events: InfoTipEvent[]): InfoTipState => events.reduce(infoTipReducer, INFO_TIP_CLOSED);
const open = (...events: InfoTipEvent[]) => infoTipOpen(run(...events));

describe("InfoTip state (04/12)", () => {
  it("starts closed", () => expect(infoTipOpen(INFO_TIP_CLOSED)).toBe(false));

  it("mouse: hover opens, leaving closes, a click while open closes it until the mouse leaves", () => {
    expect(open("hoverIn")).toBe(true);
    expect(open("hoverIn", "hoverOut")).toBe(false);
    expect(open("hoverIn", "toggle")).toBe(false);
    expect(open("hoverIn", "toggle", "hoverOut", "hoverIn")).toBe(true);
  });

  it("touch: a tap opens and it stays open; a second tap, a tap outside or Esc closes", () => {
    expect(open("toggle")).toBe(true);
    expect(open("toggle", "toggle")).toBe(false);
    expect(open("toggle", "dismiss")).toBe(false);
    expect(open("toggle", "dismiss", "toggle")).toBe(true);
  });

  it("keyboard: focus opens, Enter toggles, Esc closes, leaving the button closes", () => {
    expect(open("focusIn")).toBe(true);
    expect(open("focusIn", "toggle")).toBe(false);
    expect(open("focusIn", "toggle", "toggle")).toBe(true);
    expect(open("focusIn", "dismiss")).toBe(false);
    expect(open("focusIn", "focusOut")).toBe(false);
  });

  it("Esc while focused is not undone by the mouse passing by", () => {
    expect(open("focusIn", "dismiss", "hoverOut")).toBe(false);
    expect(open("focusIn", "dismiss", "hoverIn")).toBe(true); // a new, deliberate hover opens it again
    expect(run("focusIn", "dismiss", "hoverOut").dismissed).toBe(true);
  });

  it("a pinned tip survives the mouse leaving; blurring clears everything", () => {
    expect(open("hoverIn", "hoverOut", "toggle")).toBe(true);
    expect(run("toggle", "focusOut")).toEqual(INFO_TIP_CLOSED);
  });
});
