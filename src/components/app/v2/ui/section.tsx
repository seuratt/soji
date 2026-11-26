import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Section (§4.2): heading + optional meta and action, then the content. No frame: sections are separated by space
 * (28 px; 0 for the first one) and the heading sits 10 px above its content. The title stays on one line (ellipsis);
 * `meta` hides below 560 px of App width, the action stays on the right.
 */
export function Section({
  title,
  meta,
  action,
  id,
  headingLevel = 2,
  className,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
  headingLevel?: 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  const autoId = React.useId();
  const headingId = id ? `${id}-title` : `${autoId}-title`;
  const H = `h${headingLevel}` as "h2" | "h3";
  return (
    <section id={id} aria-labelledby={headingId} className={cn("v2-section", className)} data-slot="v2-section">
      <div className="v2-section-head">
        <H id={headingId} className="v2-heading v2-section-title">
          {title}
        </H>
        {meta != null && <span className="v2-section-meta v2-hide-narrow">{meta}</span>}
        {action != null && <span className="v2-section-action">{action}</span>}
      </div>
      {children}
    </section>
  );
}
