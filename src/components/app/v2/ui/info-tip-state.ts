/**
 * InfoTip (04/12) · when the "what is this field?" bubble is open. Pure, tested.
 *
 * Three reasons keep it open — the mouse is over the button (`hover`), the button has keyboard focus (`focus`), or it
 * was clicked / tapped open (`pinned`) — and one closes it whatever the others say (`dismissed`, after a click on an
 * open tip, Esc or a press outside). Leaving the button (mouse out, blur) clears `dismissed`, so the next hover or focus
 * opens it again.
 *
 * - Mouse: hover opens, leaving closes; a click while open closes it until the mouse leaves.
 * - Touch: a tap opens (and stays open), a second tap, a tap outside or Esc closes.
 * - Keyboard: Tab onto the button opens; Enter / Space toggles; Esc closes; Tab away closes.
 */
export type InfoTipState = { hover: boolean; focus: boolean; pinned: boolean; dismissed: boolean };
export type InfoTipEvent = "hoverIn" | "hoverOut" | "focusIn" | "focusOut" | "toggle" | "dismiss";

export const INFO_TIP_CLOSED: InfoTipState = { hover: false, focus: false, pinned: false, dismissed: false };

export const infoTipOpen = (s: InfoTipState) => !s.dismissed && (s.pinned || s.hover || s.focus);

export function infoTipReducer(s: InfoTipState, e: InfoTipEvent): InfoTipState {
  switch (e) {
    case "hoverIn":
      return { ...s, hover: true, dismissed: false };
    case "hoverOut":
      return { ...s, hover: false, dismissed: s.focus || s.pinned ? s.dismissed : false };
    case "focusIn":
      return { ...s, focus: true, dismissed: false };
    case "focusOut":
      return { ...s, focus: false, pinned: false, dismissed: false };
    case "toggle":
      return infoTipOpen(s) ? { ...s, pinned: false, dismissed: true } : { ...s, pinned: true, dismissed: false };
    case "dismiss":
      return { ...s, pinned: false, dismissed: true };
  }
}
