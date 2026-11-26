"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Download, MessagesSquare, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { CountFilters } from "@/components/app/v2/ui/count-filters";
import { RowGroup } from "@/components/app/v2/ui/row-group";
import { List } from "@/components/app/v2/ui/list";
import { Input } from "@/components/app/v2/ui/field";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { toast } from "@/components/app/v2/ui/toast";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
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
  STATUS_DOT,
  writeAppsQuery,
  type ApplicationOfferDetail,
  type AppsQuery,
  type GroupKey,
} from "@/lib/app/applications-view";
import { CLOSED_APPLICATION_STATUSES } from "@/lib/app/entitlements";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import type { PAY_CADENCES } from "@/lib/app/platforms";
import { ApplicationRow, type AppRowData } from "./application-row";
import { HiredDialog, NoteDialog, type HiredValues } from "./applications-dialogs";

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
  links: { jobs: string; calendar: string; interview: string | null; exportCsv: string };
  cadences: Record<(typeof PAY_CADENCES)[number], string>;
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const COLLAPSED_EVENT = "soji:apps-collapsed";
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
 * Header (+ Candidatura, ⋯ Agenda · Treino de entrevista · Exportar CSV) → funnel filters (`?st=`) → search (`?q=`) →
 * groups by urgency, collapsible and remembered per account. Moving and deleting happen at once with "Desfazer"
 * (signed undo tokens: the exact previous state comes back). The board and the application panel are APP-520.
 */
export function ApplicationsScreen({ rows, c, locale, now: nowIso, timeZone, free, accountKey, links, cadences }: ApplicationsScreenProps) {
  const t = c.v2;
  const router = useRouter();
  const params = useSearchParams();
  const run = useUndoable();
  const { openCapture } = useCapture();
  const now = React.useMemo(() => new Date(nowIso), [nowIso]);
  const query = React.useMemo(() => parseAppsQuery(params), [params]);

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
  const onStage = (st: ApplicationStatus | null) => {
    // Filtering by a stage opens its group (a filter that shows a collapsed group would look empty).
    if (st) setGroupOpen(groupOf(st), true);
    commit({ ...current(), q: typed.current, st }, "push");
  };

  const counts = funnelChipCounts(list);
  const groups = groupApplications(list, query);
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const active = list.filter((r) => !CLOSED_APPLICATION_STATUSES.includes(r.status)).length;

  const errorText = (code: string) => c.errors[(code in c.errors ? code : "invalid") as ErrorCode];

  // Focus after a row leaves the view: the next row in its group, else the previous, else the group header.
  const bodyRef = React.useRef<HTMLDivElement>(null);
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
  // The row animates out (v2-removing, --v2-dur-base) before the list changes; reduced motion makes it instant.
  const animateOut = (id: string) =>
    new Promise<void>((resolve) => {
      setLeaving(id);
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(resolve, reduce ? 0 : 200);
    });

  const [hiredFor, setHiredFor] = React.useState<string | null>(null);
  const [noteFor, setNoteFor] = React.useState<AppRowData | null>(null);

  const onMove = (row: AppRowData, to: ApplicationStatus) => {
    const from = row.status;
    let token: string | undefined;
    const leavesView = (query.st != null && query.st !== to) || groupOf(from) !== groupOf(to);
    const focusAfter = leavesView ? neighbour(row.id) : undefined;
    // `errorMessage` is read by useUndoable after `do` fails: set it from the server's code (free limit explained).
    const job: Parameters<typeof run>[0] = {
      do: async () => {
        const res = moveApplication(row.id, to);
        if (leavesView) await animateOut(row.id);
        const r = await res;
        if (!r.ok) {
          setLeaving(null);
          job.errorMessage = errorText(r.error);
          throw new Error(r.error);
        }
        token = r.undo;
        setMoved((m) => ({ ...m, [row.id]: to }));
        setLeaving(null);
        if (to === "OFFER" && from !== "OFFER") {
          window.dispatchEvent(new CustomEvent<ApplicationOfferDetail>(APPLICATION_OFFER_EVENT, { detail: { id: row.id, title: row.title, company: row.company } }));
        }
        if (r.hired) setHiredFor(row.id);
        router.refresh();
      },
      undo: async () => {
        if (!token) return;
        const r = await undoMove(token);
        if (!r.ok) throw new Error(r.error);
        setMoved((m) => ({ ...m, [row.id]: from }));
        router.refresh();
      },
      message: fill(t.moved, { s: c.status[to] }),
      focusAfter,
    };
    void run(job);
  };

  const onRemove = (row: AppRowData) => {
    let token: string | undefined;
    const job: Parameters<typeof run>[0] = {
      do: async () => {
        const res = removeApplication(row.id);
        await animateOut(row.id);
        const r = await res;
        if (!r.ok) {
          setLeaving(null);
          job.errorMessage = errorText(r.error);
          throw new Error(r.error);
        }
        token = r.undo;
        setRemoved((m) => ({ ...m, [row.id]: true }));
        setLeaving(null);
        router.refresh();
      },
      undo: async () => {
        if (!token) return;
        const r = await restoreApplication(token);
        if (!r.ok) throw new Error(r.error);
        setRemoved((m) => {
          const next = { ...m };
          delete next[row.id];
          return next;
        });
        router.refresh();
      },
      message: t.removed,
      focusAfter: neighbour(row.id),
    };
    void run(job);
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
        primary={{ label: t.add, icon: <Plus />, onSelect: () => openCapture("candidatura") }}
        menu={[
          { label: t.agenda, icon: <CalendarDays />, href: links.calendar },
          ...(links.interview ? [{ label: t.interview, icon: <MessagesSquare />, href: links.interview }] : []),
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
            onChange={onStage}
          />
          <Input
            type="text"
            role="searchbox"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            className="md:max-w-[360px]"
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
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
          {groups.length === 0 ? (
            <EmptyState
              title={query.q ? fill(t.noResults.title, { q: query.q }) : fill(t.noResults.stageTitle, { s: query.st ? c.status[query.st] : "" })}
              body={t.noResults.body}
              primary={
                query.q
                  ? { label: t.noResults.clearSearch, onClick: () => onSearch("") }
                  : { label: t.noResults.clearStage, onClick: () => onStage(null) }
              }
            />
          ) : (
            <div>
              {groups.map((g) => (
                <RowGroup
                  key={g.key}
                  label={groupLabel(g.key)}
                  count={g.rows.length}
                  dot={g.key === "CLOSED" ? "closed" : STATUS_DOT[g.key]}
                  open={!collapsed.includes(g.key)}
                  onOpenChange={(o) => setGroupOpen(g.key, o)}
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
                        onOpenJob={(href) => router.push(href)}
                      />
                    ))}
                  </List>
                </RowGroup>
              ))}
            </div>
          )}
        </div>
      )}
      <NoteDialog key={noteFor?.id ?? "none"} open={noteFor != null} onOpenChange={(o) => !o && setNoteFor(null)} c={c} title={noteFor?.title ?? ""} initial={noteFor?.notes ?? ""} onSave={saveNote} />
      <HiredDialog open={hiredFor != null} onOpenChange={(o) => !o && setHiredFor(null)} c={c.hired} cadences={cadences} onSave={saveHired} />
    </>
  );
}
