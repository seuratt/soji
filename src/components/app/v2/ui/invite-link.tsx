"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { Button } from "./button";
import { Input } from "./field";
import { cn } from "@/lib/utils";

/**
 * InviteLink (APP-554 phase 2): the person's invite link in a read-only field with its label, and a "Copiar" button.
 * Selecting the field selects the whole link; the caller says "Link copiado." with a toast (announced once).
 */
export function InviteLink({ url, label, copyLabel, onCopy, className }: { url: string; label: string; copyLabel: string; onCopy?: () => void; className?: string }) {
  const id = React.useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* clipboard blocked: the field stays selectable */
    }
    onCopy?.();
  };
  return (
    <div className={cn("v2-invite", className)} data-slot="v2-invite-link">
      <label htmlFor={id} className="v2-label">
        {label}
      </label>
      <div className="v2-invite-row">
        <Input id={id} className="v2-invite-input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy aria-hidden="true" />
          {copyLabel}
        </Button>
      </div>
    </div>
  );
}
