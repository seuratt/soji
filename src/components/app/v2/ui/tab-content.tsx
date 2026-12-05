"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * TabContent (motion spec M3): the content under PageTabs / Segmented. When `tabKey` changes the new content fades in
 * with a 4 px rise in `--v2-dur-view` on `--v2-ease-spring`, so the change of section reads as one motion with the
 * sliding indicator. The first paint never animates (no page-load choreography). Reduced motion: fade only.
 */
export function TabContent({ tabKey, className, children, ...rest }: React.HTMLAttributes<HTMLDivElement> & { tabKey: string }) {
  // Once the key has moved away from the first one, every later change animates (switching back included).
  const [initial] = React.useState(tabKey);
  const [moved, setMoved] = React.useState(false);
  if (!moved && tabKey !== initial) setMoved(true);
  const changed = moved || tabKey !== initial;
  return (
    <div key={tabKey} className={cn("v2-tab-content", className)} data-slot="v2-tab-content" data-enter={changed ? "" : undefined} {...rest}>
      {children}
    </div>
  );
}
