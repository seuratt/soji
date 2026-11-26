"use client";

import * as React from "react";
import { CircleAlert, FileCheck2, FileUp } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * FileDrop v2 (APP-520): drop a file or choose one. Used by "Importar candidaturas" (CSV).
 *
 * - A real `<input type="file">` covers the whole zone (click, keyboard, screen readers and drag-and-drop all reach the
 *   native control); its accessible name is `label` and its description the hint and the error.
 * - States: rest (dashed border-control), hover (layer-hover), dragging a file over it (brand border + brand-soft), focus
 *   (2 px brand ring on the zone), chosen (file name with a check), error (danger border + message below, in a
 *   `role="alert"` region that is always mounted, so the message is announced when it appears).
 * - At least 112 px tall; the whole zone is the touch target (≥ 44 px on every side).
 * - `accept` and `maxBytes` are checked here too (a drop ignores `accept`): a wrong file calls `onError` and never `onFile`.
 */
export type FileDropProps = {
  label: string;
  hint?: string;
  accept?: string;
  /** Extensions allowed by `accept` (".csv"); a dropped file outside them is refused. */
  extensions?: string[];
  maxBytes?: number;
  /** Name of the chosen file, shown in place of the label. */
  fileName?: string | null;
  error?: string | null;
  disabled?: boolean;
  onFile: (file: File) => void;
  /** "type" (extension not allowed) or "size" (over `maxBytes`). */
  onError?: (reason: "type" | "size") => void;
  className?: string;
  id?: string;
};

export function fileDropCheck(file: Pick<File, "name" | "size">, o: { extensions?: string[]; maxBytes?: number }): "type" | "size" | null {
  if (o.extensions?.length && !o.extensions.some((e) => file.name.toLowerCase().endsWith(e.toLowerCase()))) return "type";
  if (o.maxBytes != null && file.size > o.maxBytes) return "size";
  return null;
}

export function FileDrop({ label, hint, accept, extensions, maxBytes, fileName, error, disabled, onFile, onError, className, id }: FileDropProps) {
  const auto = React.useId();
  const inputId = id ?? `fd-${auto}`;
  const hintId = `${inputId}-hint`;
  const errId = `${inputId}-err`;
  const [over, setOver] = React.useState(false);
  const take = (file: File | undefined) => {
    if (!file) return;
    const bad = fileDropCheck(file, { extensions, maxBytes });
    if (bad) onError?.(bad);
    else onFile(file);
  };
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="v2-filedrop" data-over={over || undefined} data-invalid={error ? "" : undefined} data-chosen={fileName ? "" : undefined} data-disabled={disabled || undefined}>
        <input
          id={inputId}
          type="file"
          accept={accept}
          disabled={disabled}
          aria-label={fileName ? `${label}: ${fileName}` : label}
          aria-describedby={[hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined}
          aria-invalid={error ? true : undefined}
          className="v2-filedrop-input"
          onChange={(e) => {
            take(e.currentTarget.files?.[0]);
            // Choosing the same file again after an error must fire `change` again.
            e.currentTarget.value = "";
          }}
          onDragEnter={() => setOver(true)}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            setOver(false);
            const file = e.dataTransfer?.files?.[0];
            if (file && fileDropCheck(file, { extensions, maxBytes })) {
              // Keep the native control from taking a refused file.
              e.preventDefault();
              take(file);
            }
          }}
        />
        <div className="v2-filedrop-body" aria-hidden="true">
          {error ? <CircleAlert className="v2-filedrop-icon" /> : fileName ? <FileCheck2 className="v2-filedrop-icon" /> : <FileUp className="v2-filedrop-icon" />}
          <span className="v2-label">{fileName ?? label}</span>
          {hint && <span className="v2-caption">{hint}</span>}
        </div>
        {hint && (
          <span id={hintId} className="sr-only">
            {hint}
          </span>
        )}
      </div>
      {/* The alert region is always in the page, so a message that appears after the native picker closes is read out
          (APP-520 QA M4: a region inserted together with its text is often missed by screen readers). */}
      <div id={errId} role="alert" aria-atomic="true">
        {error && (
          <p className="v2-field-error">
            <CircleAlert aria-hidden="true" />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
