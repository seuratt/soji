"use client";

import { useState } from "react";

/**
 * A setting switch with its state in words. Turning a public-facing switch OFF (or payments ON) asks for confirmation first,
 * because it changes the live site.
 */
export function SettingSwitch({ name, label, hint, defaultChecked, confirmOff, confirmOn, disabled }: { name: string; label: string; hint?: string; defaultChecked: boolean; confirmOff?: string; confirmOn?: string; disabled?: boolean }) {
  const [on, setOn] = useState(defaultChecked);
  return (
    <label className={`flex items-start justify-between gap-4 rounded-lg border p-3 ${disabled ? "opacity-60" : ""}`}>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">{on ? "On" : "Off"}</span>
        <input
          type="checkbox"
          name={name}
          role="switch"
          checked={on}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.checked;
            const msg = next ? confirmOn : confirmOff;
            if (msg && !window.confirm(msg)) return;
            setOn(next);
          }}
          className="peer sr-only"
        />
        <span aria-hidden className={`relative h-6 w-11 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${on ? "bg-primary" : "bg-muted-foreground/30"}`}>
          <span className={`absolute left-0 top-0.5 size-5 rounded-full bg-background shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </span>
      </span>
    </label>
  );
}

/** Marks the save button when something in the form changed and is not saved yet. */
export function DirtyForm({ action, children, saveLabel }: { action: (fd: FormData) => void | Promise<void>; children: React.ReactNode; saveLabel: string }) {
  const [dirty, setDirty] = useState(false);
  return (
    <form action={action} onChange={() => setDirty(true)} className="space-y-4">
      {children}
      <div className="flex items-center gap-3">
        <button type="submit" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90">
          {saveLabel}
        </button>
        {dirty && <span className="text-xs font-medium text-amber-500">Unsaved changes</span>}
      </div>
    </form>
  );
}
