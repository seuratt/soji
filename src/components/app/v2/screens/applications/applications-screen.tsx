"use client";

import * as React from "react";
import { useTipProps } from "@/components/app/v2/hooks/tips";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Columns3, Download, List as ListIcon, MessagesSquare, Plus, Search, Upload } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { CountFilters } from "@/components/app/v2/ui/count-filters";
import { RowGroup } from "@/components/app/v2/ui/row-group";
import { List } from "@/components/app/v2/ui/list";
import { Input } from "@/components/app/v2/ui/field";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { useAppWidth } from "@/components/app/v2/hooks/use-app-width";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { toast } from "@/components/app/v2/ui/toast";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { ActionRefused } from "@/components/app/v2/hooks/undoable";
import { flushSync } from "react-dom";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { moveApplication, removeApplication, restoreApplication, setupHired, undoMove, updateApplication } from "@/app/actions/app-applications";
import {
  APPLICATION_OFFER_EVENT,
  APPS_Q_MAX,
  collapsedKey,
  COLLAPSED_BY_DEFAULT,
  FUNNEL_CHIPS,
  funnelChipCounts,
  groupApplications,
  groupOf,
  parseAppsQuery,
  readCollapsed,
  readView,
  searchApplications,
  STATUS_DOT,
  viewKey,
  type AppsView,
  writeAppsQuery,
  type ApplicationOfferDetail,
  type AppsQuery,
  type GroupKey,
} from "@/lib/app/applications-view";
import { CLOSED_APPLICATION_STATUSES } from "@/lib/app/entitlements";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import type { PAY_CADENCES } from "@/lib/app/platforms";
import { workingToastTarget } from "@/lib/app/platforms-v2";
import { ApplicationRow, type AppRowData } from "./application-row";
import { useFlip } from "@/components/app/v2/hooks/use-flip";
import { HiredDialog, NoteDialog, type HiredValues } from "./applications-dialogs";
import { ApplicationsBoard } from "./board";
import { ApplicationPanel } from "./application-panel";
import { ImportDialog } from "./applications-import";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

type C = (typeof APPLICATIONS_COPY)["en"];
type ErrorCode = keyof C["errors"];

export const APPS_SEARCH_DEBOUNCE = 250;

export type ApplicationsScreenProps = {
  rows: AppRowData[];
  c: C;
  locale: string;
  now: string;
  timeZone?: string | null;
  /** Free plan: active applications and the limit (15). Null on paid plans. */
  free: { max: number } | null;
  /** Per-account key for remembering collapsed groups in this browser. */
  accountKey: string;
  /** `finance`: the account's /app/finance path when it can open Dinheiro (null = no access, no "Ver" link). */
  links: { jobs: string; calendar: string; interview: string | null; exportCsv: string; cvBase: string; finance?: string | null };
  cadences: Record<(typeof PAY_CADENCES)[number], string>;
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const COLLAPSED_EVENT = "soji:apps-collapsed";
const VIEW_EVENT = "soji:apps-view";
function subscribeView(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(VIEW_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(VIEW_EVENT, onChange);
  };
}
function subscribeCollapsed(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(COLLAPSED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(COLLAPSED_EVENT, onChange);
  };
}

function setUrl(search: string, mode: "push" | "replace") {
  const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
  if (url === `${window.location.pathname}${window.location.search}`) return;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

/**
 * Candidaturas v2 (APP-519, decision R3.2): the grouped list is the default view at every width.
 * Header (+ Candidatura, ⋯ Ver no calendário · Treino de entrevista · Exportar CSV; Calendar is its own destination) → funnel filters (`?st=`) → search (`?q=`) →
 * groups by urgency, collapsible and remembered per account. Moving and deleting happen at once with "Desfazer"
 * (signed undo tokens: the exact previous state comes back). The board and the application panel are APP-520.
 */
export function ApplicationsScreen({ rows, c, locale, now: nowIso, timeZone, free, accountKey, links, cadences }: ApplicationsScreenProps) {
  const t = c.v2;
  const router = useRouter();
  const nav = useNavigate();
  const params = useSearchParams();
  const run = useUndoable();
  const { openCapture } = useCapture();
  const now = React.useMemo(() => new Date(nowIso), [nowIso]);
  const query = React.useMemo(() => parseAppsQuery(params), [params]);
  // Application panel in the URL (`?app=id`, APP-520): opens at once with the row's data, back closes it.
  const panel = useUrlLayer("app", { shallow: true });
  const width = useAppWidth();

  // Local state over the server rows until the next server render: moved (status) and removed rows.
  const [moved, setMoved] = React.useState<Record<string, ApplicationStatus>>({});
  const [removed, setRemoved] = React.useState<Record<string, true>>({});
  const [notes, setNotes] = React.useState<Record<string, string | null>>({});
  const [leaving, setLeaving] = React.useState<string | null>(null);
  // A new server render replaces the local changes (React's "adjust state when a prop changes" pattern).
  const [seenRows, setSeenRows] = React.useState(rows);
  if (seenRows !== rows) {
    setSeenRows(rows);
    setMoved({});
    setRemoved({});
    setNotes({});
  }
  const list = React.useMemo(
    () => rows.filter((r) => !removed[r.id]).map((r) => (moved[r.id] || r.id in notes ? { ...r, status: moved[r.id] ?? r.status, notes: r.id in notes ? notes[r.id] : r.notes } : r)),
    [rows, moved, removed, notes],
  );

  // Search box: shown at once, the URL follows 250 ms later (replace); the stage filter pushes (back undoes it).
  const [search, setSearch] = React.useState(query.q);
  const typed = React.useRef(query.q);
  React.useEffect(() => {
    if (query.q !== typed.current.replace(/\s+/g, " ").trim().slice(0, APPS_Q_MAX)) {
      typed.current = query.q;
      setSearch(query.q);
    }
  }, [query.q]);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const current = () => parseAppsQuery(new URLSearchParams(window.location.search));
  const commit = (next: AppsQuery, mode: "push" | "replace") => setUrl(writeAppsQuery(window.location.search, next), mode);
  const onSearch = (text: string) => {
    setSearch(text);
    typed.current = text;
    if (timer.current) clearTimeout(timer.current);
    const go = () => commit({ ...current(), q: text }, "replace");
    if (!text) go();
    else timer.current = setTimeout(go, APPS_SEARCH_DEBOUNCE);
  };

  // Collapsed groups, per account, in this browser (localStorage can be missing: private mode, blocked storage).
  // Read through useSyncExternalStore: the server and the first paint use the defaults, then the saved value.
  const storageKey = collapsedKey(accountKey);
  const [memory, setMemory] = React.useState<GroupKey[] | null>(null); // when storage is unavailable
  const raw = React.useSyncExternalStore(
    subscribeCollapsed,
    () => {
      try {
        return window.localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const collapsed = React.useMemo(() => memory ?? readCollapsed(raw) ?? COLLAPSED_BY_DEFAULT, [memory, raw]);
  const setGroupOpen = (key: GroupKey, open: boolean) => {
    const next = open ? collapsed.filter((k) => k !== key) : [...new Set([...collapsed, key])];
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(COLLAPSED_EVENT));
    } catch {
      setMemory(next);
    }
  };
  // A stage filter shows its group open while the filter is on, without touching the saved preference (QA M2). Toggling
  // that group by hand ends the override and writes the preference as usual.
  const [handled, setHandled] = React.useState<GroupKey | null>(null);
  const forcedOpen = query.st && handled !== groupOf(query.st) ? groupOf(query.st) : null;
  const isOpen = (key: GroupKey) => key === forcedOpen || !collapsed.includes(key);
  const toggleGroup = (key: GroupKey, open: boolean) => {
    if (key === forcedOpen) setHandled(key);
    setGroupOpen(key, open);
  };
  // Empty-state buttons disappear with what they cleared: focus the first row's title, else the search (QA I4).
  const focusList = React.useRef(false);
  const onStage = (st: ApplicationStatus | null, fromEmpty = false) => {
    setHandled(null);
    if (fromEmpty) focusList.current = true;
    commit({ ...current(), q: typed.current, st }, "push");
  };
  const clearSearchFromEmpty = () => {
    focusList.current = true;
    onSearch("");
  };

  // Lista or Quadro (APP-520): remembered per account in this browser; the board only at ≥ 900 px (else the list).
  const vKey = viewKey(accountKey);
  const [viewMemory, setViewMemory] = React.useState<AppsView | null>(null);
  const rawView = React.useSyncExternalStore(
    subscribeView,
    () => {
      try {
        return window.localStorage.getItem(vKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const view: AppsView = viewMemory ?? readView(rawView);
  const setView = (v: AppsView) => {
    try {
      window.localStorage.setItem(vKey, v);
      window.dispatchEvent(new Event(VIEW_EVENT));
    } catch {
      setViewMemory(v);
    }
  };
  const wide = width === "wide";
  const boardMode = wide && view === "board";

  // The open application: from the list; a link to one that no longer exists → a toast and the parameter goes.
  const panelRow = panel.value ? (list.find((r) => r.id === panel.value) ?? null) : null;
  const missing = panel.value != null && !panelRow && !rows.some((r) => r.id === panel.value) ? panel.value : null;
  const removeParam = panel.remove;
  const warned = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!missing) return;
    removeParam();
    // Once per link (React's development double effect would show it twice).
    if (warned.current === missing) return;
    warned.current = missing;
    toast(t.panel.missing);
  }, [missing, removeParam, t.panel.missing]);

  const counts = funnelChipCounts(list);
  const groups = groupApplications(list, query);
  // APP-536: "change the status here" on the first visible row's status button (list view, first time with an application).
  const firstRowId = boardMode ? null : (groups.find((g) => isOpen(g.key))?.rows[0]?.id ?? null);
  const statusTip = useTipProps("status-menu", locale, { applications: firstRowId ? 1 : 0 });
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const active = list.filter((r) => !CLOSED_APPLICATION_STATUSES.includes(r.status)).length;

  const errorText = (code: string) => c.errors[(code in c.errors ? code : "invalid") as ErrorCode];
  // Server refusals that trying again will not fix (QA I2): the message, no retry button.
  const undoRefusal = (code: string) =>
    new ActionRefused(code === "free_limit" ? t.undo.freeLimit : code === "duplicate" ? t.undo.duplicate : code === "signed_out" || code === "forbidden" ? errorText(code) : t.undo.changed);

  // Runs once the URL (and so the list) reflects the cleared search or filter, not on the click's own render.
  React.useEffect(() => {
    if (!focusList.current) return;
    focusList.current = false;
    const root = bodyRef.current;
    (root?.querySelector<HTMLElement>(".v2-row-hit, .v2-app-status") ?? root?.querySelector<HTMLElement>('input[role="searchbox"]'))?.focus();
  }, [query.q, query.st]);

  // Focus after a row leaves the view: the next row in its group, else the previous, else the group header.
  const bodyRef = React.useRef<HTMLDivElement>(null);
  // Motion M5/M6: rows slide when the list re-sorts; a row that changes status travels to its new group (and back on Desfazer).
  const groupsRef = React.useRef<HTMLDivElement>(null);
  useFlip(groupsRef, "data-app-id");
  // Picked when the action starts (before the row moves in the DOM); used once the action succeeded.
  const neighbour = (id: string) => {
    const root = bodyRef.current;
    const el = root?.querySelector<HTMLElement>(`[data-app-id="${CSS.escape(id)}"]`);
    const focusable = (r: Element | null | undefined) => r?.querySelector<HTMLElement>(".v2-row-hit, .v2-app-status") ?? null;
    // The last row of a group takes its group away too: then the next group's header (or the previous one's).
    const section = el?.closest<HTMLElement>(".v2-rgroup");
    const header = (sec: Element | null | undefined) => sec?.querySelector<HTMLElement>(".v2-rgroup-btn") ?? null;
    const target = el
      ? (focusable(el.nextElementSibling) ??
        focusable(el.previousElementSibling) ??
        header(section?.nextElementSibling) ??
        header(section?.previousElementSibling) ??
        root?.querySelector<HTMLElement>('[role="searchbox"]') ??
        null)
      : null;
    return () => (target?.isConnected ? target : (root?.querySelector<HTMLElement>(".v2-row-hit, .v2-rgroup-btn") ?? null));
  };
  /** The row's title (list) or the card's (board) for an application, if it is on screen. */
  const findItem = (id: string) =>
    document.querySelector<HTMLElement>(`[data-bcard="${CSS.escape(id)}"] .v2-bcard-hit, [data-app-id="${CSS.escape(id)}"] .v2-row-hit, [data-app-id="${CSS.escape(id)}"] .v2-app-status`);
  /** Apply a local change synchronously, then move focus at once (QA I3: not after router.refresh). */
  const applyThenFocus = (change: () => void, focus?: () => HTMLElement | null) => {
    flushSync(change);
    focus?.()?.focus({ preventScroll: true });
  };
  // The row animates out (v2-removing, --v2-dur-base) before the list changes; reduced motion makes it instant.
  const animateOut = (id: string) =>
    new Promise<void>((resolve) => {
      setLeaving(id);
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(resolve, reduce ? 0 : 200);
    });

  const [hiredFor, setHiredFor] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [noteFor, setNoteFor] = React.useState<AppRowData | null>(null);

  const onMove = (row: AppRowData, to: ApplicationStatus) => {
    const from = row.status;
    let token: string | undefined;
    // From the open panel, focus stays in the panel. On the board the card moves to another column: focus follows it
    // (drag or keyboard alike). In the list, a row that leaves its group hands focus to its neighbour.
    const inPanel = panel.value === row.id;
    const onBoard = boardMode && !inPanel;
    const leavesView = !inPanel && !onBoard && ((query.st != null && query.st !== to) || groupOf(from) !== groupOf(to));
    const focusAfter = onBoard
      ? () => document.querySelector<HTMLElement>(`[data-bcard="${CSS.escape(row.id)}"] .v2-bcard-hit`) ?? bodyRef.current?.querySelector<HTMLElement>(".v2-board") ?? null
      : leavesView
        ? neighbour(row.id)
        : undefined;
    // Bug 27/11: the first move to "A trabalhar" adds the project under its platform in Dinheiro; say where and link to it.
    const joinsMoney = to === "WORKING" && from !== "WORKING";
    const target = joinsMoney ? workingToastTarget(row.company, links.finance ?? null) : null;
    const message =
      target && target.href ? (target.platform ? fill(t.addedToPlatform, { p: target.platform }) : t.addedNoPlatform) : fill(t.moved, { s: c.status[to] });
    const secondaryAction = target?.href ? { label: t.seeInMoney, onClick: () => nav.push(target.href!) } : undefined;
    void run({
      do: async () => {
        let r: Awaited<ReturnType<typeof moveApplication>>;
        try {
          const res = moveApplication(row.id, to);
          if (leavesView) await animateOut(row.id);
          r = await res;
        } finally {
          // Any exit (refused, network error, 500): the row comes back into view (QA I1).
          setLeaving(null);
        }
        if (!r.ok) throw new ActionRefused(errorText(r.error));
        token = r.undo;
        applyThenFocus(() => setMoved((m) => ({ ...m, [row.id]: to })), focusAfter);
        if (to === "OFFER" && from !== "OFFER") {
          window.dispatchEvent(new CustomEvent<ApplicationOfferDetail>(APPLICATION_OFFER_EVENT, { detail: { id: row.id, title: row.title, company: row.company } }));
        }
        if (r.hired) setHiredFor(row.id);
        router.refresh();
      },
      undo: async () => {
        if (!token) return;
        const r = await undoMove(token);
        if (!r.ok) throw undoRefusal(r.error);
        // The hired dialog belongs to the move that was just undone (QA M3).
        setHiredFor((h) => (h === row.id ? null : h));
        setMoved((m) => ({ ...m, [row.id]: from }));
        router.refresh();
      },
      message,
      secondaryAction,
      errorMessage: t.undo.network,
      undoErrorMessage: t.undo.network,
      focusAfter,
      // Back where it was: focus the restored card or row (remounted in its old column or group). From the panel, stay.
      focusAfterUndo: inPanel ? undefined : () => findItem(row.id),
    });
  };

  const onRemove = (row: AppRowData) => {
    let token: string | undefined;
    const focusAfter = neighbour(row.id);
    void run({
      do: async () => {
        let r: Awaited<ReturnType<typeof removeApplication>>;
        try {
          const res = removeApplication(row.id);
          await animateOut(row.id);
          r = await res;
        } finally {
          setLeaving(null);
        }
        if (!r.ok) throw new ActionRefused(errorText(r.error));
        token = r.undo;
        applyThenFocus(() => setRemoved((m) => ({ ...m, [row.id]: true })), focusAfter);
        router.refresh();
      },
      undo: async () => {
        if (!token) return;
        const r = await restoreApplication(token);
        if (!r.ok) throw undoRefusal(r.error);
        setRemoved((m) => {
          const next = { ...m };
          delete next[row.id];
          return next;
        });
        router.refresh();
      },
      message: t.removed,
      errorMessage: t.undo.network,
      undoErrorMessage: t.undo.network,
      focusAfter,
      focusAfterUndo: () => findItem(row.id),
    });
  };

  const saveNote = async (text: string) => {
    if (!noteFor) return false;
    const r = await updateApplication(noteFor.id, { notes: text });
    if (!r.ok) {
      toast.error(errorText(r.error));
      return false;
    }
    setNotes((n) => ({ ...n, [noteFor.id]: text || null }));
    toast.success(t.noteDialog.saved);
    router.refresh();
    return true;
  };

  const onPanelNotes = React.useCallback((id: string, text: string | null) => setNotes((n) => ({ ...n, [id]: text })), []);
  // Unsaved notes (APP-520 QA I1): kept here so closing the panel never loses them; reopening shows them and retries.
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const onDraft = React.useCallback(
    (id: string, text: string | null) =>
      setDrafts((d) => {
        if (text === null) {
          if (!(id in d)) return d;
          const next = { ...d };
          delete next[id];
          return next;
        }
        return d[id] === text ? d : { ...d, [id]: text };
      }),
    [],
  );
  const openPanel = panel.open;
  const onNotesLost = React.useCallback(
    (id: string) => toast.error(t.panel.lost, { action: { label: t.panel.reopen, onClick: () => openPanel(id) } }),
    [openPanel, t.panel.lost, t.panel.reopen],
  );

  const saveHired = async (v: HiredValues) => {
    if (!hiredFor) return false;
    const r = await setupHired(hiredFor, v);
    if (!r.ok) {
      toast.error(errorText(r.error));
      return false;
    }
    toast.success(c.hired.saved);
    router.refresh();
    return true;
  };

  const groupLabel = (key: GroupKey) => (key === "CLOSED" ? t.closedGroup : c.status[key]);
  const description = free ? (active >= free.max ? fill(t.freeFull, { max: free.max }) : fill(t.freeIntro, { n: active, max: free.max })) : t.intro;
  const announce = total === 1 ? t.countOne : fill(t.count, { n: total });

  return (
    <>
      <PageHeader
        title={c.title}
        description={free ? <span className="num">{description}</span> : description}
        // APP-523 §7 (one indigo primary per screen): with no applications the empty state owns the primary ("Ver vagas")
        // and its secondary adds one by hand, so the header has no primary of its own.
        primary={rows.length === 0 ? undefined : { label: t.add, icon: <Plus />, onSelect: () => openCapture("candidatura") }}
        menu={[
          { label: t.agenda, icon: <CalendarDays />, href: links.calendar },
          ...(links.interview ? [{ label: t.interview, icon: <MessagesSquare />, href: links.interview }] : []),
          { label: t.import, icon: <Upload />, onSelect: () => setImporting(true) },
          { label: t.exportCsv, icon: <Download />, href: links.exportCsv },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState
          illustration="applications"
          title={t.empty.title}
          body={t.empty.body}
          primary={{ label: free ? t.empty.primaryFree : t.empty.primary, href: links.jobs }}
          secondary={{ label: t.empty.secondary, onClick: () => openCapture("candidatura") }}
        />
      ) : (
        <div ref={bodyRef} className="flex flex-col gap-4">
          <CountFilters
            ariaLabel={t.funnelLabel}
            items={FUNNEL_CHIPS.map((s) => ({ key: s, label: c.status[s], count: counts[s], dot: STATUS_DOT[s] }))}
            value={query.st}
            onChange={(st) => onStage(st)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input
              type="text"
              role="searchbox"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              className="min-w-0 flex-1 md:max-w-[360px]"
              icon={<Search />}
              value={search}
              maxLength={APPS_Q_MAX}
              placeholder={t.search}
              aria-label={t.searchLabel}
              onChange={(e) => onSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && search) {
                  e.preventDefault();
                  e.stopPropagation();
                  onSearch("");
                }
              }}
              onClear={() => onSearch("")}
              clearLabel={t.clearSearch}
            />
            {/* Lista/Quadro only where the board fits (≥ 900 px of App width); below it the list is forced. */}
            {wide && (
              <Segmented
                ariaLabel={t.view.label}
                value={view}
                onChange={(v) => setView(v as AppsView)}
                options={[
                  { value: "list", label: t.view.list, icon: <ListIcon /> },
                  { value: "board", label: t.view.board, icon: <Columns3 /> },
                ]}
              />
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
          {boardMode && (groups.length > 0 || !query.st) ? (
            <ApplicationsBoard
              rows={searchApplications(list, query.q).filter((r) => !CLOSED_APPLICATION_STATUSES.includes(r.status))}
              closedCount={searchApplications(list, query.q).filter((r) => CLOSED_APPLICATION_STATUSES.includes(r.status)).length}
              stage={query.st}
              c={c}
              locale={locale}
              now={now}
              timeZone={timeZone}
              leaving={leaving}
              onMove={onMove}
              onOpen={(r) => panel.open(r.id)}
              onShowClosed={() => {
                setView("list");
                setGroupOpen("CLOSED", true);
              }}
            />
          ) : groups.length === 0 ? (
            <EmptyState
              title={query.q ? fill(t.noResults.title, { q: query.q }) : fill(t.noResults.stageTitle, { s: query.st ? c.status[query.st] : "" })}
              body={query.q ? t.noResults.body : t.noResults.stageBody}
              primary={
                query.q
                  ? { label: t.noResults.clearSearch, onClick: clearSearchFromEmpty }
                  : { label: t.noResults.clearStage, onClick: () => onStage(null, true) }
              }
            />
          ) : (
            <div ref={groupsRef}>
              {groups.map((g) => (
                <RowGroup
                  key={g.key}
                  label={groupLabel(g.key)}
                  count={g.rows.length}
                  dot={g.key === "CLOSED" ? "closed" : STATUS_DOT[g.key]}
                  open={isOpen(g.key)}
                  onOpenChange={(o) => toggleGroup(g.key, o)}
                >
                  <List className="v2-stagger">
                    {g.rows.map((r) => (
                      <ApplicationRow
                        key={r.id}
                        row={r}
                        c={c}
                        locale={locale}
                        now={now}
                        timeZone={timeZone}
                        leaving={leaving === r.id}
                        onMove={onMove}
                        onNote={setNoteFor}
                        onReminder={(row) => openCapture("lembrete", { what: fill(t.reminderWhat, { t: row.title }) })}
                        onRemove={onRemove}
                        onOpenJob={(href) => nav.push(href)}
                        onOpen={(row) => panel.open(row.id)}
                        statusTip={r.id === firstRowId ? statusTip : undefined}
                      />
                    ))}
                  </List>
                </RowGroup>
              ))}
            </div>
          )}
        </div>
      )}
      <ApplicationPanel
        row={panelRow}
        c={c}
        locale={locale}
        now={now}
        timeZone={timeZone}
        links={{ interview: links.interview, cvBase: links.cvBase }}
        onClose={panel.close}
        onMove={onMove}
        onReminder={(row) => openCapture("lembrete", { what: fill(t.reminderWhat, { t: row.title }) })}
        onOpenJob={(href) => nav.push(href)}
        onNotes={onPanelNotes}
        drafts={drafts}
        onDraft={onDraft}
        onLost={onNotesLost}
      />
      <ImportDialog open={importing} onOpenChange={setImporting} c={c} />
      <NoteDialog key={noteFor?.id ?? "none"} open={noteFor != null} onOpenChange={(o) => !o && setNoteFor(null)} c={c} title={noteFor?.title ?? ""} initial={noteFor?.notes ?? ""} onSave={saveNote} />
      <HiredDialog open={hiredFor != null} onOpenChange={(o) => !o && setHiredFor(null)} c={{ ...c.hired, title: t.hiredTitle }} cadences={cadences} onSave={saveHired} />
    </>
  );
}
