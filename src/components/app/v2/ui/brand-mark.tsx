import * as React from "react";

/**
 * The SOJI mark (Pedro 2026-12-14): the 3D plush paper-plane, in place of the old "S" letter. Fills the tile it sits in
 * (`.v2-logo`, `.v2-flow-mark`, `.v3-auth-mark`), which keeps its size and radius. Decorative: the name "SOJI" sits next to
 * it or on the link around it.
 */
export function BrandMark() {
  return (
    <picture className="v2-brand-mark" data-slot="v2-brand-mark">
      <source type="image/webp" srcSet="/app/brand/mark-64.webp 64w, /app/brand/mark-128.webp 128w, /app/brand/mark-256.webp 256w" sizes="48px" />
      <img src="/app/brand/mark-128.png" alt="" width={48} height={48} decoding="async" draggable={false} />
    </picture>
  );
}
