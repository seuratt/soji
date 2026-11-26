"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { FrameProvider, useFrameGuard } from "./frame";

/** Reading surface (money summary, preferences): padding 18, one frame (§4.2). Never nested in a List or Panel. */
export function Panel({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  useFrameGuard("Panel");
  return (
    <div className={cn("v2-panel", className)} data-slot="v2-panel" {...rest}>
      <FrameProvider kind="Panel">{children}</FrameProvider>
    </div>
  );
}
