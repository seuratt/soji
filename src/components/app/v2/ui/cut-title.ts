import type * as React from "react";

/**
 * `title=` only when the text is actually cut (APP-537, O8 from APP-505). Spread on the element that truncates:
 * `<span className="truncate" {...cutTitle(company)}>{company}</span>`. On pointer enter it compares scroll and client
 * width and sets or removes the native tooltip, so whole text never gets a redundant tooltip.
 *
 * The full text is never only in the tooltip (O7): the element's text content is the full string (the ellipsis is CSS),
 * so screen readers read it whole through the row's description, and the detail panel shows it whole for keyboard and
 * touch.
 */
export function isCut(el: { scrollWidth: number; clientWidth: number }): boolean {
  return el.scrollWidth > el.clientWidth + 1;
}

export function cutTitle(full: string | null | undefined): { onPointerEnter?: React.PointerEventHandler<HTMLElement> } {
  if (!full) return {};
  return {
    onPointerEnter: (e) => {
      const el = e.currentTarget;
      if (isCut(el)) el.title = full;
      else el.removeAttribute("title");
    },
  };
}
