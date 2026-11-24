"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, KanbanSquare, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { searchApplications } from "@/app/actions/app-search";

export type PaletteItem = { id: string; label: string; group: string; href: string; keywords?: string };

/**
 * ⌘K / Ctrl+K palette (APP-024): pages, quick actions and the person's applications. No extra dependency: a Dialog with a
 * listbox, arrow keys to move, Enter to open, Esc to close. Opened from the top-bar button too (custom event "soji:palette").
 */
export function CommandPalette({ items, labels }: { items: PaletteItem[]; labels: { placeholder: string; empty: string; applications: string; title: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [apps, setApps] = useState<PaletteItem[]>([]);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("soji:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("soji:palette", onOpen);
    };
  }, []);

  // Short queries show no applications; stale results are hidden below instead of being cleared from an effect.
  const searching = q.trim().length >= 2;
  useEffect(() => {
    if (!searching) return;
    const t = setTimeout(() => {
      searchApplications(q)
        .then((rows) => setApps(rows.map((r) => ({ id: `a-${r.id}`, label: r.company ? `${r.title} · ${r.company}` : r.title, group: labels.applications, href: items.find((i) => i.id === "applications")?.href ?? "#" }))))
        .catch(() => setApps([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q, searching, items, labels.applications]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const base = term ? items.filter((i) => `${i.label} ${i.keywords ?? ""}`.toLowerCase().includes(term)) : items;
    return [...base, ...(searching ? apps : [])];
  }, [q, items, apps, searching]);

  const go = (i: PaletteItem | undefined) => {
    if (!i) return;
    setOpen(false);
    setQ("");
    router.push(i.href);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <DialogContent className="top-[20%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg" showCloseButton={false}>
        <DialogTitle className="sr-only">{labels.title}</DialogTitle>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(results[active]);
              }
            }}
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={results[active] ? `pal-${results[active]!.id}` : undefined}
            className="h-12 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
          <kbd className="rounded border px-1.5 text-[11px] text-muted-foreground">Esc</kbd>
        </div>
        <ul id="palette-list" ref={listRef} role="listbox" className="max-h-80 overflow-y-auto p-1.5">
          {results.map((r, i) => (
            <li
              key={r.id}
              id={`pal-${r.id}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm", i === active && "bg-muted")}
            >
              {r.id.startsWith("a-") && <KanbanSquare className="size-4 text-muted-foreground" aria-hidden />}
              <span className="min-w-0 flex-1 truncate">{r.label}</span>
              <span className="text-xs text-muted-foreground">{r.group}</span>
              {i === active && <CornerDownLeft className="size-3.5 text-muted-foreground" aria-hidden />}
            </li>
          ))}
          {!results.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{labels.empty}</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
