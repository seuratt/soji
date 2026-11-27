"use client";

import * as React from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "./dialog";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { Skeleton } from "./skeleton";

/**
 * CommandDialog v2 (APP-514): a search box over grouped commands (⌘K). Docs: SOJI_APP_UI.md §5 "CommandDialog".
 *
 * - ARIA 1.2 combobox (the input) controlling a listbox with groups; `aria-activedescendant` follows ↓/↑ (wraps, skips
 *   disabled), Enter runs the active command, Esc closes (Dialog). The input keeps focus the whole time.
 * - The caller filters (usually with `commandMatches`, plus server results already filtered) and passes the groups;
 *   the active item resets to the first whenever the query changes.
 * - The number of results is announced in a polite live region (layers copy `results`).
 * - Layout: the same Dialog (centred on desktop, bottom sheet below 900 px), with a fixed height so it never jumps
 *   while results change.
 */
export type CommandItem = {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  /** Extra words that match the query but are not shown. */
  keywords?: string;
  disabled?: boolean;
  onSelect: () => void;
};

export type CommandGroup = {
  id: string;
  label: string;
  items: CommandItem[];
  /** `false` for results already filtered on the server (shown as they come). */
  filter?: boolean;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Pure: the groups shown for a query (accent and case insensitive), empty groups dropped, at most `max` per group. */
export function commandMatches(groups: CommandGroup[], query: string, opts: { max?: number } = {}): CommandGroup[] {
  const max = opts.max ?? 8;
  const q = fold(query.trim());
  return groups
    .map((g) => {
      const items = g.filter === false || !q ? g.items : g.items.filter((i) => fold(`${i.label} ${i.description ?? ""} ${i.keywords ?? ""}`).includes(q));
      return { ...g, items: items.slice(0, max) };
    })
    .filter((g) => g.items.length > 0);
}

/** Pure: next active index for ↓/↑ over the flat list, wrapping and skipping disabled items; -1 when none is usable. */
export function commandStep(items: Pick<CommandItem, "disabled">[], from: number, dir: 1 | -1): number {
  if (!items.some((i) => !i.disabled)) return -1;
  let i = from;
  for (let n = 0; n < items.length; n++) {
    i = (i + dir + items.length) % items.length;
    if (!items[i]!.disabled) return i;
  }
  return -1;
}

export type CommandDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name of the dialog (visually hidden). */
  title: string;
  placeholder: string;
  query: string;
  onQueryChange: (q: string) => void;
  /** Already filtered groups (see `commandMatches`). */
  groups: CommandGroup[];
  emptyText: string;
  /** Server results still on their way: shown under the list, and the empty text waits. */
  loading?: boolean;
  loadingText?: string;
  className?: string;
};

export function CommandDialog({ open, onOpenChange, title, placeholder, query, onQueryChange, groups, emptyText, loading, loadingText, className }: CommandDialogProps) {
  const showLoading = useDelayedFlag(!!loading);
  const c = useLayersCopy();
  const uid = React.useId();
  const listId = `${uid}-list`;
  const flat = React.useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const firstUsable = React.useCallback((items: CommandItem[]) => commandStep(items, -1, 1), []);
  const [active, setActive] = React.useState(-1);
  const listRef = React.useRef<HTMLDivElement>(null);
  const keyboardMove = React.useRef(false);

  // The query (or the results) changed: the first usable command is active again. Derived during render so the
  // active option never points at a stale id (no effect + extra paint).
  const [seen, setSeen] = React.useState<CommandItem[] | null>(null);
  if (seen !== flat) {
    setSeen(flat);
    setActive(firstUsable(flat));
  }

  const activeItem = active >= 0 ? flat[active] : undefined;
  const optionId = (i: CommandItem) => `${uid}-o-${i.id}`;

  React.useEffect(() => {
    if (!keyboardMove.current || !activeItem) return;
    keyboardMove.current = false;
    const el = document.getElementById(optionId(activeItem));
    el?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem]);

  const run = (item: CommandItem | undefined) => {
    if (!item || item.disabled) return;
    onOpenChange(false);
    item.onSelect();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      keyboardMove.current = true;
      setActive((a) => commandStep(flat, a < 0 ? (e.key === "ArrowDown" ? -1 : 0) : a, e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(activeItem);
    }
  };

  const count = flat.length;
  const announce = loading ? (loadingText ?? c.loading) : count === 1 ? c.resultsOne : count ? c.results.replace("{n}", String(count)) : emptyText;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("v2-command", className)} aria-describedby={undefined}>
        <div className="v2-command-bar">
          <Search aria-hidden="true" className="v2-command-search" />
          <input
            data-v2-autofocus
            className="v2-command-input"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-label={placeholder}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeItem ? optionId(activeItem) : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          <kbd className="v2-kbd v2-command-esc" aria-hidden="true">Esc</kbd>
        </div>
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div ref={listRef} id={listId} role="listbox" aria-label={title} className="v2-command-list">
          {groups.map((g) => (
            <div key={g.id} role="group" aria-labelledby={`${uid}-g-${g.id}`} className="v2-command-group">
              <div id={`${uid}-g-${g.id}`} className="v2-command-group-label" aria-hidden="true">
                {g.label}
              </div>
              {g.items.map((item) => {
                const i = flat.indexOf(item);
                const isActive = i === active;
                return (
                  <div
                    key={item.id}
                    id={optionId(item)}
                    role="option"
                    aria-selected={isActive}
                    aria-disabled={item.disabled || undefined}
                    data-active={isActive ? "" : undefined}
                    className="v2-command-item"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseMove={() => !item.disabled && i !== active && setActive(i)}
                    onClick={() => run(item)}
                  >
                    {item.icon && (
                      <span className="v2-command-icon" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span className="v2-command-text">
                      <span className="v2-command-label">{item.label}</span>
                      {item.description && <span className="v2-command-desc">{item.description}</span>}
                    </span>
                    {isActive && <CornerDownLeft aria-hidden="true" className="v2-command-enter" />}
                  </div>
                );
              })}
            </div>
          ))}
          {!count && !loading && <div className="v2-command-empty">{emptyText}</div>}
          {showLoading && (
            // APP-545: after 300 ms, result-shaped placeholders (the status region below announces "A procurar…").
            <div className="v2-command-skel" aria-hidden="true" data-slot="v2-command-skeleton">
              {[64, 48, 56].map((w, i) => (
                <div key={i} className="v2-command-item v2-command-skel-item">
                  <Skeleton width={20} height={20} radius={6} />
                  <span className="v2-command-skel-text"><Skeleton width={`${w}%`} height={11} /><Skeleton width={`${w - 20}%`} height={9} /></span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {open ? announce : ""}
        </div>
      </DialogContent>
    </Dialog>
  );
}
