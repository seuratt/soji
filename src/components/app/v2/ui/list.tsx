"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { FrameProvider, useFrameGuard } from "./frame";

/** The one frame for groups of clickable rows (§4.2). Never put a List or Panel inside it. */
export function List({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  useFrameGuard("List");
  return (
    <div className={cn("v2-list", className)} data-slot="v2-list" {...rest}>
      <FrameProvider kind="List">{children}</FrameProvider>
    </div>
  );
}
