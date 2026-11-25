"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, CalendarDays, Check, ChevronLeft, ChevronRight, ExternalLink, LayoutGrid, Link2, List, Pencil, Plus, Repeat, Rows3, SkipForward, Sparkles, Tags, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { monthGrid } from "@/lib/app/calendar";
import { addDays, PRESETS, presetOf, type PresetKey, type Unit } from "@/lib/app/reminders/engine";
import { DEFAULT_CATEGORIES, PALETTE, PALETTE_HEX, TEMPLATES, templateStart, type PaletteKey, type Template } from "@/lib/app/reminders/templates";
import type { CalItem, CalKind } from "@/lib/app/reminders/service";
import type { CalendarCopy } from "@/lib/app/copy-calendar";
import { calendarRange, createReminders, deleteCategory, deleteReminder, occurrenceAction, rotateCalendarLink, saveCategory, updateReminder, type ReminderInput } from "@/app/actions/app-reminders";

type C = CalendarCopy;
type Category = { id: string; name: string; color: string };
export type SeriesRow = { id: string; title: string; notes: string | null; categoryId: string | null; startDate: string; time: string | null; unit: Unit; interval: number; byMonths: number[] | null; monthDay: number | null; endDate: string | null; count: number | null; leadDays: number; email: boolean; sourceUrl: string | null; templateKey: string | null };
type View = "month" | "week" | "year" | "list";

const hex = (k: string) => PALETTE_HEX[(k as PaletteKey) in PALETTE_HEX ? (k as PaletteKey) : "slate"];
const KINDS: CalKind[] = ["reminder", "interview", "test", "followup", "payment", "workEnd", "match"];

function rangeFor(view: View, anchor: string, listMode: "upcoming" | "past", today: string): [string, string] {
  const y = Number(anchor.slice(0, 4));
  const m = Number(anchor.slice(5, 7)) - 1;
  if (view === "year") return [`${y}-01-01`, `${y}-12-31`];
  if (view === "week") {
    const dow = (new Date(`${anchor}T00:00:00Z`).getUTCDay() + 6) % 7;
    const start = addDays(anchor, -dow);
    return [start, addDays(start, 6)];
  }
  if (view === "list") return listMode === "upcoming" ? [today, addDays(today, 365)] : [addDays(today, -365), addDays(today, -1)];
  const grid = monthGrid(y, m);
  return [grid[0]!.iso, grid[41]!.iso];
}

export function CalendarBoard({
  c,
  locale,
  today,
  initial,
  initialRange,
  categories,
  series,
  country,
  readOnly,
  icsUrl,
}: {
  c: C;
  locale: string;
  today: string;
  initial: CalItem[];
  initialRange: [string, string];
  categories: Category[];
  series: SeriesRow[];
  country: string | null;
  readOnly: boolean;
  icsUrl: string | null;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState(today);
  const [listMode, setListMode] = useState<"upcoming" | "past">("upcoming");
  const [items, setItems] = useState(initial);
  const [loaded, setLoaded] = useState(initialRange.join("|"));
  const [kind, setKind] = useState<CalKind | "all">("all");
  const [cat, setCat] = useState<string>("all");
  const [selected, setSelected] = useState(today);
  const [detail, setDetail] = useState<CalItem | null>(null);
  const [form, setForm] = useState<{ series?: SeriesRow; occKey?: string; draft?: Partial<SeriesRow>; extra?: Partial<SeriesRow>[] } | null>(null);
  const [dialog, setDialog] = useState<null | "templates" | "categories" | "ics">(null);
  const [pending, start] = useTransition();
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-GB";
  const range = rangeFor(view, anchor, listMode, today);
  const key = range.join("|");

  // Load the visible range when it changes (and after any change, through router.refresh + this key).
  useEffect(() => {
    if (key === loaded) return;
    let live = true;
    calendarRange(range[0], range[1]).then((r) => {
      if (live && r.ok) {
        setItems(r.items);
        setLoaded(key);
      }
    });
    return () => {
      live = false;
    };
  }, [key, loaded, range]);

  const refresh = () => {
    calendarRange(range[0], range[1]).then((r) => r.ok && setItems(r.items));
    router.refresh();
  };

  const shown = useMemo(() => items.filter((i) => (kind === "all" || i.kind === kind) && (cat === "all" || i.categoryId === cat)), [items, kind, cat]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalItem[]>();
    for (const i of shown) m.set(i.date, [...(m.get(i.date) ?? []), i]);
    return m;
  }, [shown]);

  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, { timeZone: "UTC", ...o }).format(new Date(`${iso}T12:00:00Z`));
  const y = Number(anchor.slice(0, 4));
  const m0 = Number(anchor.slice(5, 7)) - 1;
  const move = (dir: -1 | 1) => {
    if (view === "year") setAnchor(`${y + dir}-${anchor.slice(5)}`);
    else if (view === "week") setAnchor(addDays(anchor, 7 * dir));
    else {
      const d = new Date(Date.UTC(y, m0 + dir, 1));
      setAnchor(d.toISOString().slice(0, 10));
    }
  };
  const heading =
    view === "year" ? String(y) : view === "week" ? `${fmt(range[0], { day: "numeric", month: "short" })} – ${fmt(range[1], { day: "numeric", month: "short", year: "numeric" })}` : view === "list" ? c.list[listMode] : fmt(`${y}-${String(m0 + 1).padStart(2, "0")}-15`, { month: "long", year: "numeric" });

  const act = (i: CalItem, a: Parameters<typeof occurrenceAction>[2]) =>
    start(async () => {
      const r = await occurrenceAction(i.reminderId!, i.occKey!, a);
      if (!r.ok) toast.error(c.form.errors.server);
      setDetail(null);
      refresh();
    });

  const seriesById = new Map(series.map((s) => [s.id, s]));

  const chip = (i: CalItem, compact = false) => (
    <button
      key={i.id}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setDetail(i);
      }}
      className={cn("flex min-h-6 w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-xs hover:bg-muted", i.status && "opacity-55", i.status === "DONE" && "line-through")}
      title={i.title}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ background: hex(i.color) }} aria-hidden />
      {!compact && i.time && <span className="shrink-0 tabular-nums text-muted-foreground">{i.time}</span>}
      <span className="truncate">{i.title}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialog("ics")}>
              <Link2 /> {c.subscribe}
            </Button>
            <Button variant="outline" onClick={() => setDialog("categories")}>
              <Tags /> {c.categories}
            </Button>
            <Button variant="outline" onClick={() => setDialog("templates")}>
              <Sparkles /> {c.templates}
            </Button>
            <Button className="bg-brand-button text-white hover:bg-brand-button/90" onClick={() => setForm({ draft: { startDate: selected } })}>
              <Plus /> {c.newReminder}
            </Button>
          </div>
        )}
      </div>
      {readOnly && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{c.readOnly}</p>}

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <div className="inline-flex gap-0.5 rounded-lg bg-muted p-[3px]" role="tablist">
          {(["month", "week", "year", "list"] as View[]).map((v) => {
            const Icon = v === "month" ? LayoutGrid : v === "week" ? Rows3 : v === "year" ? CalendarDays : List;
            return (
              <button key={v} type="button" role="tab" aria-selected={view === v} aria-label={c.views[v]} onClick={() => setView(v)} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground", view === v && "bg-card text-foreground shadow-xs")}>
                <Icon className="size-4" aria-hidden />
                <span className="hidden sm:inline">{c.views[v]}</span>
              </button>
            );
          })}
        </div>
        {view === "list" ? (
          <div className="inline-flex gap-0.5 rounded-lg bg-muted p-[3px]">
            {(["upcoming", "past"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={listMode === k} onClick={() => setListMode(k)} className={cn("min-h-9 rounded-md px-3 text-sm text-muted-foreground", listMode === k && "bg-card text-foreground shadow-xs")}>
                {c.list[k]}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={c.prev} onClick={() => move(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setAnchor(today); setSelected(today); }}>
              {c.today}
            </Button>
            <Button variant="ghost" size="icon" aria-label={c.next} onClick={() => move(1)}>
              <ChevronRight />
            </Button>
            {view === "month" && (
              // Council 2026-11-18: the browser's own month picker instead of a 36-item list.
              <input
                type="month"
                aria-label={c.views.month}
                value={`${y}-${String(m0 + 1).padStart(2, "0")}`}
                onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && setAnchor(`${e.target.value}-01`)}
                className="h-9 rounded-md border bg-card px-2 text-sm"
              />
            )}
          </div>
        )}
        <p className="font-semibold first-letter:uppercase">{heading}</p>
        <div className="ml-auto flex flex-wrap gap-2">
          <select aria-label={c.allKinds} value={kind} onChange={(e) => setKind(e.target.value as CalKind | "all")} className="h-9 rounded-md border bg-card px-2 text-sm">
            <option value="all">{c.allKinds}</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {c.kinds[k]}
              </option>
            ))}
          </select>
          <select aria-label={c.allCategories} value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 max-w-44 rounded-md border bg-card px-2 text-sm">
            <option value="all">{c.allCategories}</option>
            {categories.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {view === "month" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="grid grid-cols-7 border-b text-center text-xs text-muted-foreground">
              {monthGrid(y, m0)
                .slice(0, 7)
                .map((d) => (
                  <div key={d.iso} className="py-2 capitalize">
                    {fmt(d.iso, { weekday: "short" })}
                  </div>
                ))}
            </div>
            <div className="grid grid-cols-7">
              {monthGrid(y, m0).map((d) => {
                const list = byDay.get(d.iso) ?? [];
                return (
                  // The cell is a click area for the mouse; keyboard and screen readers use the day-number button
                  // (a button that holds the event buttons would be nested interactive content, WCAG 4.1.2).
                  <div
                    key={d.iso}
                    onClick={() => setSelected(d.iso)}
                    className={cn("flex min-h-24 flex-col gap-0.5 border-r border-b p-1 text-left [&:nth-child(7n)]:border-r-0", !d.inMonth && "bg-muted/40 text-muted-foreground", selected === d.iso && "bg-accent/40")}
                  >
                    <button
                      type="button"
                      aria-pressed={selected === d.iso}
                      aria-label={fmt(d.iso, { weekday: "long", day: "numeric", month: "long" }) + (list.length ? ` · ${list.length}` : "")}
                      onClick={(e) => { e.stopPropagation(); setSelected(d.iso); }}
                      className={cn("mb-0.5 grid size-6 place-items-center rounded-full text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring", d.iso === today && "bg-brand-button font-semibold text-white")}
                    >
                      {d.day}
                    </button>
                    <span className="hidden flex-col gap-0.5 sm:flex">
                      {list.slice(0, 3).map((i) => chip(i, true))}
                      {list.length > 3 && <span className="px-1.5 text-xs text-muted-foreground">{c.more.replace("{n}", String(list.length - 3))}</span>}
                    </span>
                    <span className="flex flex-wrap gap-0.5 sm:hidden">
                      {list.slice(0, 4).map((i) => (
                        <span key={i.id} className="size-1.5 rounded-full" style={{ background: hex(i.color) }} />
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <DayList c={c} title={fmt(selected, { weekday: "long", day: "numeric", month: "long" })} items={byDay.get(selected) ?? []} onOpen={setDetail} />
        </div>
      )}

      {view === "week" && (
        <div className="grid gap-2 md:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(range[0], i)).map((d) => (
            <div key={d} className={cn("flex min-h-40 flex-col gap-1 rounded-xl border bg-card p-2", d === today && "border-brand-button")}>
              <p className="text-xs font-semibold capitalize text-muted-foreground">{fmt(d, { weekday: "short", day: "numeric" })}</p>
              {(byDay.get(d) ?? []).length === 0 ? <p className="text-xs text-muted-foreground/70">—</p> : (byDay.get(d) ?? []).map((i) => chip(i))}
            </div>
          ))}
        </div>
      )}

      {view === "year" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }, (_, mi) => (
            <button key={mi} type="button" onClick={() => { setAnchor(`${y}-${String(mi + 1).padStart(2, "0")}-01`); setView("month"); }} className="rounded-xl border bg-card p-3 text-left hover:border-brand-button/60">
              <p className="mb-2 text-sm font-semibold capitalize">{fmt(`${y}-${String(mi + 1).padStart(2, "0")}-15`, { month: "long" })}</p>
              <div className="grid grid-cols-7 gap-0.5">
                {monthGrid(y, mi).map((d) => {
                  const list = d.inMonth ? (byDay.get(d.iso) ?? []) : [];
                  return (
                    <span key={d.iso} className={cn("flex h-6 flex-col items-center justify-start text-[10px] tabular-nums", !d.inMonth && "opacity-0", d.iso === today && "font-bold text-brand-button")}>
                      {d.day}
                      <span className="flex gap-px">
                        {list.slice(0, 3).map((i) => (
                          <span key={i.id} className="size-1 rounded-full" style={{ background: hex(i.color) }} />
                        ))}
                      </span>
                    </span>
                  );
                })}
              </div>
            </button>
          ))}
        </div>
      )}

      {view === "list" && (
        <div className="overflow-hidden rounded-xl border bg-card">
          {shown.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">{c.list.empty}</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {(listMode === "past" ? [...shown].reverse() : shown).slice(0, 300).map((i) => (
                  <tr key={i.id} className="cursor-pointer border-b last:border-0 hover:bg-muted/50" onClick={() => setDetail(i)}>
                    <td className="w-36 px-4 py-3 whitespace-nowrap text-muted-foreground capitalize">{fmt(i.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                    <td className="w-16 py-3 tabular-nums text-muted-foreground">{i.time ?? c.allDay}</td>
                    <td className={cn("py-3 pr-4", i.status && "text-muted-foreground", i.status === "DONE" && "line-through")}>
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: hex(i.color) }} aria-hidden />
                        {i.title}
                        {i.recurring && <Repeat className="size-3.5 text-muted-foreground" aria-label={c.repeats} />}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-right text-xs text-muted-foreground sm:table-cell">{i.kind === "reminder" ? (categories.find((x) => x.id === i.categoryId)?.name ?? "") : c.one[i.kind]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Detail */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="sm:max-w-md">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: hex(detail.color) }} aria-hidden />
                  {detail.title}
                </DialogTitle>
                <DialogDescription className="first-letter:uppercase">
                  {fmt(detail.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {detail.time ?? c.allDay}
                </DialogDescription>
              </DialogHeader>
              {detail.sub && <p className="text-sm whitespace-pre-line text-muted-foreground">{detail.sub}</p>}
              {detail.reminderId && seriesById.get(detail.reminderId)?.sourceUrl && (
                <a href={seriesById.get(detail.reminderId)!.sourceUrl!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-brand-button underline">
                  {c.form.source} <ExternalLink className="size-3.5" />
                </a>
              )}
              <DialogFooter className="flex-wrap gap-2 sm:justify-start">
                {detail.kind !== "reminder" && detail.href && (
                  <Button variant="outline" onClick={() => router.push(detail.href!)}>
                    {c.actions.open}
                  </Button>
                )}
                {detail.kind === "reminder" && !readOnly && (
                  <>
                    {detail.status ? (
                      <Button variant="outline" disabled={pending} onClick={() => act(detail, "undo")}>
                        <Undo2 /> {c.actions.undo}
                      </Button>
                    ) : (
                      <Button className="bg-brand-button text-white hover:bg-brand-button/90" disabled={pending} onClick={() => act(detail, "done")}>
                        <Check /> {c.actions.done}
                      </Button>
                    )}
                    {!detail.status && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" disabled={pending}>
                            <Bell /> {c.actions.snooze}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onSelect={() => act(detail, "snooze1")}>{c.actions.snooze1}</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => act(detail, "snooze3")}>{c.actions.snooze3}</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => act(detail, "snooze7")}>{c.actions.snooze7}</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {detail.recurring && !detail.status && (
                      <Button variant="ghost" disabled={pending} onClick={() => act(detail, "skip")}>
                        <SkipForward /> {c.actions.skip}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      onClick={() => {
                        const s = seriesById.get(detail.reminderId!);
                        if (s) setForm({ series: s, occKey: detail.occKey });
                        setDetail(null);
                      }}
                    >
                      <Pencil /> {c.actions.edit}
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {form && <ReminderForm c={c} categories={categories} state={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); refresh(); }} />}
      {dialog === "templates" && (
        <TemplatesDialog
          c={c}
          locale={locale}
          country={country}
          onClose={() => setDialog(null)}
          onPick={(t) => {
            setDialog(null);
            // The template's category is one of the suggested ones: find it by its default name in this language.
            const catName = DEFAULT_CATEGORIES.find((d) => d.key === t.category)?.name[locale as "en"];
            const catId = categories.find((x) => x.name === catName)?.id ?? null;
            const drafts = t.series.map((s) => ({ title: t.title[locale as "en"], notes: t.note[locale as "en"], startDate: templateStart(s, today), unit: s.unit, interval: s.interval, byMonths: s.byMonths ?? null, monthDay: s.monthDay ?? null, leadDays: t.leadDays, email: true, sourceUrl: t.source ?? null, templateKey: t.key, categoryId: catId, time: null }));
            setForm({ draft: drafts[0], extra: drafts.slice(1) });
          }}
        />
      )}
      {/* Remounts when the saved categories change (after a save), so the rows start from the server's list. */}
      {dialog === "categories" && <CategoriesDialog key={categories.map((x) => `${x.id}:${x.name}:${x.color}`).join("|")} c={c} categories={categories} onClose={() => setDialog(null)} onChanged={refresh} />}
      {dialog === "ics" && <IcsDialog c={c} url={icsUrl} onClose={() => setDialog(null)} />}
    </div>
  );
}

function DayList({ c, title, items, onOpen }: { c: C; title: string; items: CalItem[]; onOpen: (i: CalItem) => void }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="mb-3 font-semibold first-letter:uppercase">{title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{c.emptyDay}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => onOpen(i)} className={cn("flex w-full items-start gap-2 rounded-lg border p-2.5 text-left text-sm hover:bg-muted", i.status && "opacity-60")}>
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: hex(i.color) }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate font-medium", i.status === "DONE" && "line-through")}>{i.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {i.time ?? c.allDay} · {i.kind === "reminder" ? c.kinds.reminder : c.one[i.kind]}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReminderForm({ c, categories, state, onClose, onSaved }: { c: C; categories: Category[]; state: { series?: SeriesRow; occKey?: string; draft?: Partial<SeriesRow>; extra?: Partial<SeriesRow>[] }; onClose: () => void; onSaved: () => void }) {
  const f = c.form;
  const base = state.series ?? state.draft ?? {};
  const [title, setTitle] = useState(base.title ?? "");
  const [notes, setNotes] = useState(base.notes ?? "");
  const [categoryId, setCategoryId] = useState(base.categoryId ?? "");
  const [date, setDate] = useState(state.occKey ?? base.startDate ?? new Date().toISOString().slice(0, 10));
  const [allDay, setAllDay] = useState(!base.time);
  const [time, setTime] = useState(base.time ?? "09:00");
  const initialPreset = presetOf({ unit: (base.unit as Unit) ?? "NONE", interval: base.interval ?? 1, byMonths: base.byMonths ?? null });
  const [preset, setPreset] = useState<PresetKey | "custom">(base.unit ? initialPreset : "once");
  const [unit, setUnit] = useState<Unit>((base.unit as Unit) && base.unit !== "NONE" ? (base.unit as Unit) : "DAY");
  const [interval, setInterval] = useState(base.interval ?? 1);
  const [byMonths, setByMonths] = useState<number[]>(base.byMonths ?? []);
  const [lastDay, setLastDay] = useState(base.monthDay === -1);
  const [ends, setEnds] = useState<"never" | "on" | "after">(base.endDate ? "on" : base.count ? "after" : "never");
  const [endDate, setEndDate] = useState(base.endDate ?? "");
  const [count, setCount] = useState(base.count ?? 10);
  const [leadDays, setLeadDays] = useState<0 | 1 | 3 | 7>(([0, 1, 3, 7] as number[]).includes(base.leadDays ?? 0) ? ((base.leadDays ?? 0) as 0 | 1 | 3 | 7) : 0);
  const [email, setEmail] = useState(base.email ?? true);
  const [scope, setScope] = useState<"occurrence" | "series">(state.occKey && state.series && state.series.unit !== "NONE" ? "occurrence" : "series");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const editing = !!state.series;
  const recurringEdit = editing && state.series!.unit !== "NONE";
  const onlyThis = recurringEdit && scope === "occurrence";

  const repeat = preset === "custom" ? { unit, interval } : PRESETS[preset];
  const monthly = repeat.unit === "MONTH" || repeat.unit === "YEAR";
  const input = (): ReminderInput => ({
    title: title.trim(),
    notes: notes.trim() || null,
    categoryId: categoryId || null,
    // Editing the whole series keeps its first date unless the person changed it on the first occurrence.
    startDate: editing && !onlyThis ? (state.occKey && date === state.occKey ? state.series!.startDate : date) : date,
    time: allDay ? null : time,
    unit: repeat.unit,
    interval: repeat.interval,
    byMonths: monthly && byMonths.length ? byMonths : null,
    monthDay: monthly ? (lastDay ? -1 : base.monthDay && base.monthDay > 0 ? base.monthDay : Number(date.slice(8, 10))) : null,
    endDate: ends === "on" && endDate ? endDate : null,
    count: ends === "after" ? count : null,
    leadDays,
    email,
    templateKey: base.templateKey ?? null,
    sourceUrl: base.sourceUrl ?? null,
  });
  const save = () =>
    start(async () => {
      setErr(null);
      if (!title.trim()) return setErr(f.errors.title);
      const i = input();
      const r = editing
        ? await updateReminder(state.series!.id, i, onlyThis ? { kind: "occurrence", occKey: state.occKey! } : { kind: "series" })
        : await createReminders([i, ...(state.extra ?? []).map((x) => ({ ...i, startDate: x.startDate!, unit: x.unit as Unit, interval: x.interval ?? 1, byMonths: x.byMonths ?? null, monthDay: x.monthDay ?? null }))]);
      if (!r.ok) return setErr(f.errors.server);
      onSaved();
    });
  const remove = () =>
    start(async () => {
      const r = await deleteReminder(state.series!.id);
      if (!r.ok) return setErr(f.errors.server);
      onSaved();
    });
  const monthName = (m: number) => new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, m - 1, 15)));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? f.editTitle : f.newTitle}</DialogTitle>
          {base.sourceUrl && <DialogDescription>{f.disclaimer}</DialogDescription>}
        </DialogHeader>
        <div className="grid gap-4">
          {recurringEdit && (
            <div className="grid gap-1.5">
              <Label>{f.scopeTitle}</Label>
              <div className="inline-flex gap-0.5 justify-self-start rounded-lg bg-muted p-[3px]">
                {(["occurrence", "series"] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className={cn("min-h-9 rounded-md px-3 text-sm text-muted-foreground", scope === s && "bg-card text-foreground shadow-xs")}>
                    {s === "occurrence" ? f.scopeThis : f.scopeSeries}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="rem-title">{f.title}</Label>
            <Input id="rem-title" value={title} maxLength={140} placeholder={f.titlePh} onChange={(e) => setTitle(e.target.value)} />
          </div>
          {!onlyThis && (
            <div className="grid gap-1.5">
              <Label htmlFor="rem-cat">{f.category}</Label>
              <select id="rem-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-10 rounded-md border bg-card px-2 text-sm">
                <option value="">{f.none}</option>
                {categories.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="rem-date">{f.date}</Label>
              <Input id="rem-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rem-time">{f.time}</Label>
              <div className="flex items-center gap-2">
                <Input id="rem-time" type="time" value={time} disabled={allDay} onChange={(e) => setTime(e.target.value)} />
                <label className="flex items-center gap-1.5 text-sm whitespace-nowrap">
                  <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> {f.allDay}
                </label>
              </div>
            </div>
          </div>
          {!onlyThis && (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="rem-repeat">{f.repeat}</Label>
                <select id="rem-repeat" value={preset} onChange={(e) => setPreset(e.target.value as PresetKey | "custom")} className="h-10 rounded-md border bg-card px-2 text-sm">
                  {(Object.keys(f.presets) as (keyof typeof f.presets)[]).map((k) => (
                    <option key={k} value={k}>
                      {f.presets[k]}
                    </option>
                  ))}
                </select>
              </div>
              {preset === "custom" && (
                <div className="flex items-center gap-2">
                  <span className="text-sm">{f.every}</span>
                  <Input type="number" min={1} max={365} value={interval} onChange={(e) => setInterval(Math.max(1, Number(e.target.value) || 1))} className="w-20" />
                  <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className="h-10 rounded-md border bg-card px-2 text-sm">
                    {(["DAY", "WEEK", "MONTH", "YEAR"] as const).map((u) => (
                      <option key={u} value={u}>
                        {f.units[u]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {monthly && (
                <div className="grid gap-2 rounded-lg border p-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={lastDay} onChange={(e) => setLastDay(e.target.checked)} /> {f.lastDay}
                  </label>
                  <p className="text-sm">{f.onlyMonths}</p>
                  <div className="grid grid-cols-6 gap-1">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((mm) => (
                      <button key={mm} type="button" aria-pressed={byMonths.includes(mm)} onClick={() => setByMonths((v) => (v.includes(mm) ? v.filter((x) => x !== mm) : [...v, mm]))} className={cn("h-8 rounded-md border text-xs capitalize", byMonths.includes(mm) && "border-brand-button bg-brand-button/15 font-semibold")}>
                        {monthName(mm)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {repeat.unit !== "NONE" && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">{f.ends}</span>
                  <select value={ends} onChange={(e) => setEnds(e.target.value as typeof ends)} className="h-10 rounded-md border bg-card px-2 text-sm">
                    <option value="never">{f.endsNever}</option>
                    <option value="on">{f.endsOn}</option>
                    <option value="after">{f.endsAfter}</option>
                  </select>
                  {ends === "on" && <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-auto" />}
                  {ends === "after" && (
                    <>
                      <Input type="number" min={1} max={1000} value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))} className="w-20" />
                      <span className="text-sm">{f.times}</span>
                    </>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="rem-lead">{f.lead}</Label>
                  <select id="rem-lead" value={leadDays} onChange={(e) => setLeadDays(Number(e.target.value) as 0 | 1 | 3 | 7)} className="h-10 rounded-md border bg-card px-2 text-sm">
                    {([0, 1, 3, 7] as const).map((d) => (
                      <option key={d} value={d}>
                        {f.leadOpts[d]}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /> {f.email}
                </label>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rem-notes">{f.notes}</Label>
                <Textarea id="rem-notes" value={notes} maxLength={1000} rows={3} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </>
          )}
          {base.sourceUrl && (
            <a href={base.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-brand-button underline">
              {f.source} <ExternalLink className="size-3.5" />
            </a>
          )}
          {err && <p className="text-sm text-destructive">{err}</p>}
        </div>
        <DialogFooter className="gap-2">
          {editing && (
            <Button variant="ghost" className="mr-auto text-destructive" disabled={pending} onClick={remove}>
              <Trash2 /> {f.delete}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {f.cancel}
          </Button>
          <Button className="bg-brand-button text-white hover:bg-brand-button/90" disabled={pending} onClick={save}>
            {f.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TemplatesDialog({ c, locale, country, onClose, onPick }: { c: C; locale: string; country: string | null; onClose: () => void; onPick: (t: Template) => void }) {
  const t = c.tplDialog;
  const mine = TEMPLATES.filter((x) => x.country === "ALL" || x.country === country);
  const [tab, setTab] = useState<"mine" | "all">(country && ["PT", "ES", "BR", "US"].includes(country) ? "mine" : "all");
  const list = tab === "mine" ? mine : TEMPLATES;
  const groups = ["ALL", "PT", "ES", "BR", "US"].map((g) => ({ g, items: list.filter((x) => x.country === g) })).filter((x) => x.items.length);
  const L = locale as "en" | "pt" | "es";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.intro}</DialogDescription>
        </DialogHeader>
        <div className="inline-flex gap-0.5 justify-self-start rounded-lg bg-muted p-[3px]">
          {(["mine", "all"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("min-h-9 rounded-md px-3 text-sm text-muted-foreground", tab === k && "bg-card text-foreground shadow-xs")}>
              {k === "mine" ? t.suggested : t.all}
            </button>
          ))}
        </div>
        {groups.map(({ g, items }) => (
          <section key={g} className="grid gap-2">
            <h3 className="text-sm font-semibold">{g === "ALL" ? t.generic : t.countries[g as "PT"]}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((x) => (
                <li key={x.key} className="flex flex-col gap-2 rounded-lg border p-3">
                  <p className="text-sm font-medium">{x.title[L]}</p>
                  <p className="text-xs text-muted-foreground">{x.note[L]}</p>
                  <Button size="sm" variant="outline" className="mt-auto justify-self-start" onClick={() => onPick(x)}>
                    {t.add}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-xs text-muted-foreground">{c.form.disclaimer}</p>
      </DialogContent>
    </Dialog>
  );
}

function CategoriesDialog({ c, categories, onClose, onChanged }: { c: C; categories: Category[]; onClose: () => void; onChanged: () => void }) {
  const t = c.catDialog;
  const [rows, setRows] = useState(categories.map((x) => ({ ...x })));
  const [pending, start] = useTransition();
  const save = (r: Category & { id: string }) =>
    start(async () => {
      const res = await saveCategory({ id: r.id || null, name: r.name, color: r.color });
      if (!res.ok) toast.error(c.form.errors.server);
      onChanged();
    });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.inUse}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {rows.map((r, idx) => (
            <li key={r.id || `new-${idx}`} className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
              <Input aria-label={t.name} value={r.name} maxLength={60} onChange={(e) => setRows((v) => v.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} className="min-w-0 flex-1" />
              <div className="flex gap-1" role="radiogroup" aria-label={t.color}>
                {PALETTE.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={r.color === p} aria-label={p} onClick={() => setRows((v) => v.map((x, i) => (i === idx ? { ...x, color: p } : x)))} className={cn("size-6 rounded-full border-2", r.color === p ? "border-foreground" : "border-transparent")} style={{ background: PALETTE_HEX[p] }} />
                ))}
              </div>
              <Button size="sm" variant="outline" disabled={pending || !r.name.trim()} onClick={() => save(r)}>
                {t.save}
              </Button>
              {r.id && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t.delete}
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await deleteCategory(r.id);
                      onChanged();
                    })
                  }
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Button variant="outline" className="justify-self-start" onClick={() => setRows((v) => [...v, { id: "", name: "", color: "indigo" }])}>
          <Plus /> {t.add}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function IcsDialog({ c, url, onClose }: { c: C; url: string | null; onClose: () => void }) {
  const t = c.ics;
  const [link, setLink] = useState(url);
  const [pending, start] = useTransition();
  const make = () =>
    start(async () => {
      const r = await rotateCalendarLink();
      if (r.ok && r.url) setLink(r.url);
      else toast.error(c.form.errors.server);
    });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.body}</DialogDescription>
        </DialogHeader>
        {link ? (
          <div className="grid gap-2">
            <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  navigator.clipboard.writeText(link).then(() => toast.success(t.copied));
                }}
              >
                {t.copy}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={make}>
                {t.regenerate}
              </Button>
            </div>
          </div>
        ) : (
          <Button className="justify-self-start" disabled={pending} onClick={make}>
            {t.create}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
