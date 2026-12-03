"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/**
 * AiCostConfirm (APP-557/558, A9): every AI action says what it costs in the shared weekly pool before it runs. Inline (works
 * inside a Dialog or a Sheet, no stacked modal): what will happen, the cost line ("Gasta 1 preparação · restam 7 de 10…"),
 * then Cancel / the action. Focus moves to it when it opens and back to the trigger on Cancel (the caller's ref).
 */
export function AiCostConfirm({
  title,
  body,
  cost,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  loading,
  loadingLabel,
  disabledReason,
  className,
}: {
  title: string;
  body?: React.ReactNode;
  cost: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  loadingLabel?: string;
  disabledReason?: string;
  className?: string;
}) {
  const id = React.useId();
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => ref.current?.focus({ preventScroll: false }), []);
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-labelledby={id} className={cn("v2-ai-cost", className)} data-slot="v2-ai-cost-confirm">
      <p id={id} className="v2-label inline-flex items-center gap-1.5">
        <Sparkles className="size-4 shrink-0 text-v2-brand" aria-hidden /> {title}
      </p>
      {body && <p className="v2-body">{body}</p>}
      <p className="v2-meta num">{cost}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button size="sm" loading={loading} loadingLabel={loadingLabel} disabledReason={disabledReason} reasonPlacement="tooltip" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
