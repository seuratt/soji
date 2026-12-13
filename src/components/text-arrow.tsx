import { ArrowLeft, ArrowRight } from "lucide-react";

/**
 * The "→" / "←" of a link or button, drawn as an icon instead of a text glyph (Pedro 2026-12-13): sized to the text (1em), hidden
 * from screen readers. Copy never carries the glyph; the component puts the icon next to the label. In a flex parent use
 * `gap-1.5` (6px); inline in running text pass `className="ml-1.5"` (or `mr-1.5` for the left arrow).
 */
export function TextArrow({ dir = "right", className = "" }: { dir?: "left" | "right"; className?: string }) {
  const Icon = dir === "left" ? ArrowLeft : ArrowRight;
  return <Icon aria-hidden="true" focusable="false" strokeWidth={2.25} className={`inline-block size-[1em] shrink-0 align-[-0.125em] ${className}`.trim()} />;
}
