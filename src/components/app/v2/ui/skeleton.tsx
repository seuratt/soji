import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Skeleton (PLANO_REDESIGN_UX_UI.md §4.6, APP-509): a shimmering block in the final shape of the content. Show it only if
 * loading takes longer than 300 ms (`useDelayedFlag`). Decorative: the loading state is announced by `RowSkeleton`'s
 * `label` (or by the region's own `aria-busy`).
 */
export function Skeleton({ width, height = 12, radius = 6, className, style }: { width?: number | string; height?: number | string; radius?: number; className?: string; style?: React.CSSProperties }) {
  return <span className={cn("v2-skel v2-shim", className)} aria-hidden style={{ width, height, borderRadius: radius, ...style }} data-slot="v2-skeleton" />;
}

/**
 * Placeholder rows with the exact box of a `Row` (APP-505): same padding, min-height and line boxes (title 21 px, meta
 * 18 px with 2 px between), optional 36 px leading icon and 28 px trailing circle. Put it inside a `List`.
 */
export function RowSkeleton({ count = 1, leading = false, trailing = true, label }: { count?: number; leading?: boolean; trailing?: boolean; label: string }) {
  const widths = [["62%", "38%"], ["48%", "52%"], ["70%", "30%"], ["55%", "44%"]];
  // The status text lives inside the first row (not before it) so the List's :first-child corner and border rules still match.
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const [t, m] = widths[i % widths.length];
        return (
          <div key={i} className="v2-row v2-row-skel" data-slot="v2-row-skeleton">
            {leading && <Skeleton width={36} height={36} radius={10} className="v2-skel-icon" />}
            <span className="v2-row-main">
              {i === 0 && (
                <span role="status" className="sr-only">
                  {label}
                </span>
              )}
              <span className="v2-skel-line v2-skel-line--title">
                <Skeleton width={t} height={12} />
              </span>
              <span className="v2-skel-line v2-skel-line--meta">
                <Skeleton width={m} height={10} />
              </span>
            </span>
            {trailing && <Skeleton width={28} height={28} radius={999} className="v2-skel-end" />}
          </div>
        );
      })}
    </>
  );
}
