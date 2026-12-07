"use client";

import * as React from "react";

/**
 * Motion spec M8: true once a skeleton was on screen and has just given way to the content, so the content fades in over
 * the place the skeleton held (no hard swap). Content that arrives before the skeleton ever showed (fast loads) does
 * not animate. Pair with `useDelayedFlag` and put `data-v2-loaded` on the content when this is true.
 */
export function useSkeletonSwap(showSkeleton: boolean): boolean {
  const [seen, setSeen] = React.useState(false);
  if (showSkeleton && !seen) setSeen(true);
  return seen && !showSkeleton;
}
