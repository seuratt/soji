"use client";

import { useState } from "react";
import { FileUp } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Translated file picker with a drop zone (UX C2 / UI §3.7): replaces the browser's "Choose File · No file chosen", which is always
 * in the browser's language. The real <input type="file"> covers the zone, so clicking, keyboard and drag-and-drop all work natively.
 */
export function FileDrop({
  name = "file",
  accept = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  label,
  hint,
  required,
  className,
}: {
  name?: string;
  accept?: string;
  label: string;
  hint: string;
  required?: boolean;
  className?: string;
}) {
  const [file, setFile] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={cn(
        "relative grid min-h-[120px] place-items-center rounded-xl border border-dashed bg-card px-4 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-ring/50",
        over && "border-brand bg-brand-soft/40",
        className,
      )}
    >
      <input
        type="file"
        name={name}
        accept={accept}
        required={required}
        aria-label={label}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => setFile(e.currentTarget.files?.[0]?.name ?? null)}
        onDragEnter={() => setOver(true)}
        onDragLeave={() => setOver(false)}
        onDrop={() => setOver(false)}
      />
      <div className="pointer-events-none flex flex-col items-center gap-1.5">
        <FileUp className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">{file ?? label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}
