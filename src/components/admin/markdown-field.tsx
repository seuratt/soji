"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Textarea } from "@/components/ui/textarea";

/** A Markdown textarea with a live preview beside it (stacked on small screens). */
export function MarkdownField({ name, defaultValue, label, rows = 14 }: { name: string; defaultValue: string; label: string; rows?: number }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="space-y-1">
        <label htmlFor={name} className="text-sm font-medium">{label}</label>
        <Textarea id={name} name={name} value={value} onChange={(e) => setValue(e.target.value)} rows={rows} className="font-mono text-sm" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Preview</p>
        <div className="prose-article prose-lists min-h-40 rounded-md border bg-background p-4 text-sm">
          {value.trim() ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown> : <p className="text-muted-foreground">Nothing yet.</p>}
        </div>
      </div>
    </div>
  );
}
