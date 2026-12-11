"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, ChevronLeft, ChevronRight, ExternalLink, Link2, Pencil, Repeat, SkipForward, Sparkles, Tags, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Select } from "@/components/app/v2/ui/select";
import { StatusDot, categoryDot } from "@/components/app/v2/ui/count-filters";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/app/v2/ui/menu";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { toast } from "@/components/app/v2/ui/toast";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { calendarRange, deleteReminder, occurrenceAction, restoreReminder } from "@/app/actions/app-reminders";
import { monthGrid } from "@/lib/app/calendar";
import { DEFAULT_CATEGORIES, templateStart, type Template } from "@/lib/app/reminders/templates";
import { addDays } from "@/lib/app/calendar";
import { CAL_KINDS, weekStart, byDay, calRange, filterItems, gridKey, seriesToInput, shiftMonth, type CalView, type ListMode, type SeriesRowV2 } from "@/lib/app/calendar-v2";
import type { CalItem, CalKind } from "@/lib/app/reminders/service";
import type { CalendarCopy } from "@/lib/app/copy-calendar";
import type { SecondaryV2Copy } from "@/lib/app/copy-secondary-v2";
import { CategoriesDialog, IcsDialog, ReminderDialog, TemplatesDialog, type Category, type FormState } from "./calendar-dialogs";
import { RowSkeleton, LoadingStatus } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

const ALL = "all";

/** Resolves when `selector` matches an element, or after `ms`. */
function waitFor(selector: string, ms = 1500): Promise<void> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => (document.querySelector(selector) || Date.now() - t0 > ms ? resolve() : window.setTimeout(tick, 50));
    tick();
  });
}

/**
 * Agenda v2 (APP-532 part A, PLANO §5.2): a month grid of 40 px days (today in brand text, the chosen day solid), with the
 * chosen day's list right under it; a list view (upcoming / past); Segmented view, Selects for type and category.
 * Same data and actions as v1's CalendarBoard. Marking done and deleting a reminder use "Desfazer" (§4.7).
 */
export function CalendarScreen({
  c,
  v,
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
  c: CalendarCopy;
  v: SecondaryV2Copy["calendar"];
  locale: string;
  today: string;
  initial: CalItem[];
  initialRange: [string, string];
  categories: Category[];
  series: SeriesRowV2[];
  country: string | null;
  readOnly: boolean;
  icsUrl: string | null;
}) {
  const router = useRouter();
  const nav = useNavigate();
  const run = useUndoable();
  const [view, setView] = React.useState<CalView>("month");
  const [mode, setMode] = React.useState<ListMode>("upcoming");
  const [anchor, setAnchor] = React.useState(today);
  const [selected, setSelected] = React.useState(today);
  const [items, setItems] = React.useState(initial);
  const [loaded, setLoaded] = React.useState(initialRange.join("|"));
  const [kind, setKind] = React.useState<CalKind | typeof ALL>(ALL);
  const [cat, setCat] = React.useState<string>(ALL);
  const [detail, setDetail] = React.useState<CalItem | null>(null);
  const [form, setForm] = React.useState<FormState | null>(null);
  const [dialog, setDialog] = React.useState<null | "templates" | "categories" | "ics">(null);
  const [pending, start] = React.useTransition();
  const gridRef = React.useRef<HTMLDivElement>(null);
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-GB";
  const range = calRange(view, anchor, mode, today);
  const key = range.join("|");

  React.useEffect(() => {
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

  /** Reloads the visible range; awaited by the undoable actions so focus can find the rows afterwards. */
  const refresh = React.useCallback(async () => {
    router.refresh();
    const r = await calendarRange(range[0], range[1]);
    if (r.ok) setItems(r.items);
  }, [range, router]);

  const shown = React.useMemo(() => filterItems(items, kind, cat), [items, kind, cat]);
  // APP-545: the visible range is loading (another month/week): skeleton rows after 300 ms, announced once.
  const rangeLoading = key !== loaded;
  const showRangeSkel = useDelayedFlag(rangeLoading);
  const days = React.useMemo(() => byDay(shown), [shown]);
  const seriesById = React.useMemo(() => new Map(series.map((s) => [s.id, s])), [series]);
  const catName = (id: string | null | undefined) => categories.find((x) => x.id === id)?.name ?? "";

  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, { timeZone: "UTC", ...o }).format(new Date(`${iso}T12:00:00Z`)).replace(".", "");
  const y = Number(anchor.slice(0, 4));
  const m0 = Number(anchor.slice(5, 7)) - 1;
  const grid = monthGrid(y, m0);
  const monthTitle = fmt(`${y}-${String(m0 + 1).padStart(2, "0")}-15`, { month: "long", year: "numeric" });
  const wk = weekStart(anchor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  // "23 nov – 29 nov 2026" (Intl gives "23/11" for day + short month in pt-PT, so the parts are joined by hand).
  const dm = (iso: string) => `${fmt(iso, { day: "numeric" })} ${fmt(iso, { month: "short" })}`;
  const weekTitle = `${dm(weekDays[0]!)} – ${dm(weekDays[6]!)} ${weekDays[6]!.slice(0, 4)}`;
  const count = (n: number) => (n === 1 ? v.dayCount.one : v.dayCount.other.replace("{n}", String(n)));
  const kindLabel = (i: CalItem) => (i.kind === "reminder" ? catName(i.categoryId) || c.kinds.reminder : c.one[i.kind]);

  /** Selecting a day outside the shown month moves the month; focus follows the day button. */
  const pick = (iso: string, focus = false) => {
    setSelected(iso);
    if (iso.slice(0, 7) !== anchor.slice(0, 7)) setAnchor(`${iso.slice(0, 7)}-01`);
    if (focus) requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)?.focus());
  };

  const act = (i: CalItem, a: Parameters<typeof occurrenceAction>[2]) =>
    start(async () => {
      const r = await occurrenceAction(i.reminderId!, i.occKey!, a);
      if (!r.ok) toast.error(c.form.errors.server);
      setDetail(null);
      refresh();
    });

  /** The title button of a row in the visible list (rows carry `data-cal-row` = item id). */
  const rowEl = (id: string) => document.querySelector<HTMLElement>(`[data-cal-row="${CSS.escape(id)}"] :is(button, a)`);
  const visible = (): CalItem[] => (view === "month" ? days.get(selected) ?? [] : view === "week" ? weekDays.flatMap((d) => days.get(d) ?? []) : listItems);
  /** After a row leaves: the next row of another reminder, else the previous, else the day/section heading. */
  const afterRemoval = (reminderId: string) => {
    const list = visible();
    const at = list.findIndex((x) => x.reminderId === reminderId);
    const others = list.filter((x) => x.reminderId !== reminderId);
    const next = others.find((x) => list.indexOf(x) > at) ?? [...others].reverse().find((x) => list.indexOf(x) < at);
    return () => (next ? rowEl(next.id) : document.querySelector<HTMLElement>(".v2-cal-daylist h2, .v2-cal-week h3, main h1"));
  };

  const markDone = (i: CalItem) => {
    setDetail(null);
    void run({
      do: async () => {
        const r = await occurrenceAction(i.reminderId!, i.occKey!, "done");
        if (!r.ok) throw new Error("done");
        await refresh();
      },
      undo: async () => {
        const r = await occurrenceAction(i.reminderId!, i.occKey!, "undo");
        if (!r.ok) throw new Error("undo");
        await refresh();
      },
      // The row stays (marked done), so focus stays on it (QA I2).
      focusAfter: () => rowEl(i.id),
      focusAfterUndo: () => rowEl(i.id),
      message: `${v.pastDone} · ${i.title}`,
    });
  };

  const removeSeries = (s: SeriesRowV2) => {
    setForm(null);
    setDetail(null);
    const focusNext = afterRemoval(s.id);
    let restoredId: string | null = null;
    void run({
      do: async () => {
        const r = await deleteReminder(s.id);
        if (!r.ok) throw new Error("delete");
        await refresh();
      },
      // A new series with the same fields; per-occurrence marks are not part of the series (calendar-v2 seriesToInput).
      undo: async () => {
        const r = await restoreReminder(seriesToInput(s));
        if (!r.ok) throw new Error("restore");
        restoredId = r.id ?? null;
        await refresh();
        // The new rows land with the router refresh's transition; wait (≤ 1.5 s) until the restored one is in the page,
        // so "Desfazer" can put focus on it (QA I2).
        if (restoredId) {
          const sel = `[data-cal-row^="${CSS.escape(restoredId)}:"] :is(button, a)`;
          await waitFor(sel);
          // focusAfterUndo below puts focus on it; the library guards it against Sonner's focus return (APP-537).
        }
      },
      focusAfter: focusNext,
      focusAfterUndo: () => (restoredId ? document.querySelector<HTMLElement>(`[data-cal-row^="${CSS.escape(restoredId)}:"] :is(button, a)`) : null),
      message: v.deleteConfirmed,
    });
  };

  const fromTemplate = (t: Template) => {
    setDialog(null);
    const L = (["en", "pt", "es"].includes(locale) ? locale : "en") as "en";
    const name = DEFAULT_CATEGORIES.find((d) => d.key === t.category)?.name[L];
    const catId = categories.find((x) => x.name === name)?.id ?? null;
    const drafts: Partial<SeriesRowV2>[] = t.series.map((s) => ({ title: t.title[L], notes: t.note[L], startDate: templateStart(s, today), unit: s.unit, interval: s.interval, byMonths: s.byMonths ?? null, monthDay: s.monthDay ?? null, leadDays: t.leadDays, email: true, sourceUrl: t.source ?? null, templateKey: t.key, categoryId: catId, time: null }));
    setForm({ draft: drafts[0], extra: drafts.slice(1) });
  };

  const itemRow = (i: CalItem, withDate = false) => (
    <Row
      key={i.id}
      data-cal-row={i.id}
      leading={<StatusDot tone={categoryDot(i.color)} size="md" />}
      title={
        <span className={i.status === "DONE" ? "v2-cal-done" : undefined}>
          {i.title}
          {i.recurring && <Repeat className="v2-cal-repeat" aria-label={c.repeats} />}
        </span>
      }
      titleText={i.title}
      meta={[withDate ? fmt(i.date, { weekday: "short", day: "numeric", month: "short" }) : null, i.time ?? c.allDay, kindLabel(i), i.status === "DONE" ? v.pastDone : i.status === "SKIPPED" ? v.pastSkipped : null].filter((x): x is string => !!x)}
      onClick={() => setDetail(i)}
      chevron
    />
  );

  const dayItems = days.get(selected) ?? [];
  const listItems = mode === "past" ? [...shown].reverse().slice(0, 300) : shown.slice(0, 300);

  return (
    <>
      <PageHeader
        title={c.title}
        description={c.intro}
        primary={readOnly ? undefined : { label: c.newReminder, onSelect: () => setForm({ draft: { startDate: selected } }) }}
        menu={
          readOnly
            ? []
            : [
                { label: c.templates, icon: <Sparkles />, onSelect: () => setDialog("templates") },
                { label: c.categories, icon: <Tags />, onSelect: () => setDialog("categories") },
                { label: c.subscribe, icon: <Link2 />, onSelect: () => setDialog("ics") },
              ]
        }
        menuLabel={v.more}
      />
      {readOnly && <p className="v2-meta v2-cal-readonly">{c.readOnly}</p>}

      <div className="v2-cal-bar">
        <Segmented
          ariaLabel={v.view}
          value={view}
          onChange={setView}
          options={[
            { value: "month", label: v.month },
            { value: "week", label: v.week },
            { value: "list", label: v.list },
          ]}
        />
        {view === "list" ? (
          <Segmented
            ariaLabel={v.list}
            value={mode}
            onChange={setMode}
            options={[
              { value: "upcoming", label: c.list.upcoming },
              { value: "past", label: c.list.past },
            ]}
          />
        ) : (
          <div className="v2-cal-nav">
            <Button variant="icon" aria-label={c.prev} onClick={() => setAnchor(view === "week" ? addDays(anchor, -7) : shiftMonth(anchor, -1))}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <h2 className="v2-heading v2-cal-month" aria-live="polite">
              {view === "week" ? weekTitle : monthTitle}
            </h2>
            <Button variant="icon" aria-label={c.next} onClick={() => setAnchor(view === "week" ? addDays(anchor, 7) : shiftMonth(anchor, 1))}>
              <ChevronRight aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (view === "week") {
                  setAnchor(today);
                  setSelected(today);
                } else pick(today, true);
              }}
            >
              {c.today}
            </Button>
          </div>
        )}
        <div className="v2-cal-filters">
          <Select aria-label={v.kindFilter} value={kind} onValueChange={(k) => setKind(k as CalKind | typeof ALL)} options={[{ value: ALL, label: c.allKinds }, ...CAL_KINDS.map((k) => ({ value: k, label: c.kinds[k] }))]} />
          {categories.length > 0 && <Select aria-label={v.categoryFilter} value={cat} onValueChange={setCat} options={[{ value: ALL, label: c.allCategories }, ...categories.map((x) => ({ value: x.id, label: x.name }))]} />}
        </div>
      </div>

      {view === "month" ? (
        <div className="v2-cal-month-view">
          <div className="v2-cal-grid" ref={gridRef} role="group" aria-label={monthTitle}>
            {grid.slice(0, 7).map((d) => (
              <span key={`h-${d.iso}`} className="v2-caption v2-cal-wd" aria-hidden="true">
                {fmt(d.iso, { weekday: "short" }).slice(0, 3)}
              </span>
            ))}
            {grid.map((d) => {
              const list = days.get(d.iso) ?? [];
              const isSel = d.iso === selected;
              return (
                <button
                  key={d.iso}
                  type="button"
                  data-day={d.iso}
                  className="v2-cal-day"
                  data-out={d.inMonth ? undefined : ""}
                  data-today={d.iso === today ? "" : undefined}
                  aria-pressed={isSel}
                  aria-current={d.iso === today ? "date" : undefined}
                  tabIndex={isSel ? 0 : -1}
                  aria-label={`${fmt(d.iso, { weekday: "long", day: "numeric", month: "long" })}${list.length ? ` · ${count(list.length)}` : ""}`}
                  onClick={() => pick(d.iso)}
                  onKeyDown={(e) => {
                    const next = gridKey(d.iso, e.key);
                    if (next) {
                      e.preventDefault();
                      pick(next, true);
                    }
                  }}
                >
                  <span className="v2-cal-num num">{d.day}</span>
                  <span className="v2-cal-dots" aria-hidden="true">
                    {list.slice(0, 3).map((i) => (
                      <StatusDot key={i.id} tone={categoryDot(i.color)} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <Section title={fmt(selected, { weekday: "long", day: "numeric", month: "long" })} meta={dayItems.length ? count(dayItems.length) : undefined} className="v2-cal-daylist">
            <LoadingStatus loading={showRangeSkel} label={c.loading} />
            {showRangeSkel ? <List aria-busy><RowSkeleton count={2} /></List> : dayItems.length ? <List>{dayItems.map((i) => itemRow(i))}</List> : <p className="v2-meta">{c.emptyDay}</p>}
          </Section>
        </div>
      ) : view === "week" ? (
        <div className="v2-cal-week" aria-label={weekTitle} role="group">
          {weekDays.map((d) => {
            const list = days.get(d) ?? [];
            return (
              <section key={d} className="v2-cal-wday" data-today={d === today ? "" : undefined}>
                <h3 className="v2-label v2-cal-wday-h">
                  <span>{`${fmt(d, { weekday: "long" })}, ${dm(d)}`}</span>
                  {list.length > 0 && <span className="v2-meta">{count(list.length)}</span>}
                </h3>
                {showRangeSkel ? <List aria-busy><RowSkeleton count={1} /></List> : list.length ? <List>{list.map((i) => itemRow(i))}</List> : <p className="v2-meta">{c.emptyDay}</p>}
              </section>
            );
          })}
        </div>
      ) : (
        <Section title={c.list[mode]}>{showRangeSkel ? <List aria-busy><RowSkeleton count={5} /></List> : listItems.length ? <List>{listItems.map((i) => itemRow(i, true))}</List> : <EmptyState title={c.list.empty} headingLevel={3} />}</Section>
      )}

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        {detail && (
          <DialogContent>
            <DialogHeader closeLabel={v.close}>
              <DialogTitle className="v2-cal-detail-title">
                <StatusDot tone={categoryDot(detail.color)} size="md" />
                {detail.title}
              </DialogTitle>
              <DialogDescription>
                {fmt(detail.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {detail.time ?? c.allDay}
              </DialogDescription>
            </DialogHeader>
            {detail.sub ? <p className="v2-body v2-cal-sub">{detail.sub}</p> : null}
            {detail.reminderId && seriesById.get(detail.reminderId)?.sourceUrl && (
              <a href={seriesById.get(detail.reminderId)!.sourceUrl!} target="_blank" rel="noopener noreferrer" className="v2-cal-source">
                {c.form.source}
                <ExternalLink aria-hidden="true" />
              </a>
            )}
            <DialogFooter className="v2-cal-detail-f">
              {detail.kind !== "reminder" && detail.href && <Button onClick={() => { nav.push(detail.href!); }}>{c.actions.open}</Button>}
              {detail.kind === "reminder" && !readOnly && (
                <>
                  {seriesById.get(detail.reminderId!) && (
                    <Button variant="ghost" className="v2-cal-delete" onClick={() => removeSeries(seriesById.get(detail.reminderId!)!)}>
                      <Trash2 aria-hidden="true" />
                      {c.actions.delete}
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
                    <Pencil aria-hidden="true" />
                    {c.actions.edit}
                  </Button>
                  {detail.recurring && !detail.status && (
                    <Button variant="ghost" disabled={pending} onClick={() => act(detail, "skip")}>
                      <SkipForward aria-hidden="true" />
                      {c.actions.skip}
                    </Button>
                  )}
                  {!detail.status && (
                    <Menu>
                      <MenuTrigger asChild>
                        <Button variant="secondary" disabled={pending}>
                          <Bell aria-hidden="true" />
                          {c.actions.snooze}
                        </Button>
                      </MenuTrigger>
                      <MenuContent>
                        <MenuItem onSelect={() => act(detail, "snooze1")}>{c.actions.snooze1}</MenuItem>
                        <MenuItem onSelect={() => act(detail, "snooze3")}>{c.actions.snooze3}</MenuItem>
                        <MenuItem onSelect={() => act(detail, "snooze7")}>{c.actions.snooze7}</MenuItem>
                      </MenuContent>
                    </Menu>
                  )}
                  {detail.status ? (
                    <Button variant="secondary" loading={pending} onClick={() => act(detail, "undo")}>
                      {c.actions.undo}
                    </Button>
                  ) : (
                    <Button onClick={() => markDone(detail)}>
                      <Check aria-hidden="true" />
                      {c.actions.done}
                    </Button>
                  )}
                </>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {form && (
        <ReminderDialog
          c={c}
          v={v}
          locale={locale}
          categories={categories}
          state={form}
          today={today}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            toast.success(v.saved);
            void refresh();
          }}
          onDelete={removeSeries}
        />
      )}
      {dialog === "templates" && <TemplatesDialog c={c} locale={locale} country={country} onClose={() => setDialog(null)} onPick={fromTemplate} />}
      {dialog === "categories" && <CategoriesDialog key={categories.map((x) => `${x.id}:${x.name}:${x.color}`).join("|")} c={c} v={v} categories={categories} onClose={() => setDialog(null)} onChanged={() => void refresh()} />}
      {dialog === "ics" && <IcsDialog c={c} url={icsUrl} onClose={() => setDialog(null)} />}
    </>
  );
}

/** Agenda for plans without reminders (R4 / APP-523): what it does, one honest way to the Pro; never a grey control. */
export function CalendarLocked({ c, v }: { c: CalendarCopy; v: SecondaryV2Copy["calendar"] }) {
  const upgrade = useUpgrade();
  return (
    <>
      <PageHeader title={c.title} description={c.intro} />
      <EmptyState title={c.locked.title} body={c.locked.body} primary={{ label: upgrade.trialAvailable ? v.lockedTrial : v.lockedPlan, onClick: () => upgrade.gate() }} />
    </>
  );
}
