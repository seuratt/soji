"use client";

import { parseMoneyInput } from "@/lib/app/format";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import { Download, ExternalLink, Upload, FileText, KanbanSquare, LayoutList, MoreHorizontal, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { CardShell } from "./card-shell";
import { PipelineBar } from "./pipeline-bar";
import { Pill, EmptyState, type PillTone } from "./states";
import { Timeline, type TimelineItem } from "./timeline";
import { TopBanner } from "./top-banner";
import { SectionTabs } from "./section-tabs";
import { changeStatus, createApplication, deleteApplication, setupHired, updateApplication, type ActionResult } from "@/app/actions/app-applications";
import { FX_CURRENCIES } from "@/lib/app/fx";
import { PAY_CADENCES } from "@/lib/app/platforms";
import { CLOSED, FUNNEL, funnelCounts } from "@/lib/app/applications";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { intlLocale } from "@/lib/app/money";
import { appPath } from "@/lib/app/copy";
import { CsvImportDialog } from "./csv-import-dialog";
import { importApplications } from "@/app/actions/app-platforms";
import { readApplicationsCsv } from "@/lib/app/csv-import";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { appLocale } from "@/lib/app/copy";

type Copy = (typeof APPLICATIONS_COPY)["en"];
export type AppRow = {
  id: string;
  title: string;
  company: string | null;
  status: ApplicationStatus;
  jobHref: string | null;
  appliedAt: string | null;
  remindAt: string | null;
  lastChangeAt: string;
  eventAt: string | null;
  eventKind: string | null;
  notes: string | null;
  events: { id: string; to: ApplicationStatus; at: string }[];
  /** CV version sent with it (spec CV IA §10.1); `cvMissing` when the id points to a version that no longer exists. */
  cvVersionId: string | null;
  cvMissing?: boolean;
};
/** The account's CV versions, newest first (for the "CV used" select). */
export type CvOption = { id: string; label: string };

export const STATUS_TONE: Record<ApplicationStatus, PillTone> = {
  SAVED: "neutral",
  APPLIED: "brand",
  TEST: "warning",
  INTERVIEW: "info",
  OFFER: "success",
  WORKING: "success",
  REJECTED: "danger",
  NO_REPLY: "neutral",
  WITHDRAWN: "neutral",
};

const VIEW_KEY = "soji-app:applications-view";

export function ApplicationsBoard({
  rows,
  c,
  locale,
  readOnly,
  exportHref,
  cvs = [],
  cvFilter = null,
  cvHref,
  clearFilterHref,
  tabs,
}: {
  rows: AppRow[];
  c: Copy;
  locale: string;
  readOnly: boolean;
  exportHref: string;
  cvs?: CvOption[];
  /** `?cv=<id>` from the CV page: only applications sent with that version. */
  cvFilter?: string | null;
  cvHref?: string;
  clearFilterHref?: string;
  /** Applications | My work tabs (spec 2026-11-12 §5). */
  tabs?: { applications: { href: string; label: string }; work: { href: string; label: string } };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [view, setView] = useState<"table" | "board">("table");
  // Remembered per browser (spec: ViewToggle remembered); read after mount so server and client render the same first.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      // UI audit §3.4: without a saved choice, wide screens open on the board (the product is a pipeline people move cards in).
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
      if (saved === "board" || (!saved && window.matchMedia("(min-width: 1280px)").matches)) setView("board");
    } catch {}
  }, []);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<ApplicationStatus | "ALL">("ALL");
  const [openId, setOpenId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const csv = PLATFORMS_COPY[appLocale(locale)].csv;
  const cadences = PLATFORMS_COPY[appLocale(locale)].cadences;
  const [hired, setHired] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [askCv, setAskCv] = useState<string | null>(null);
  const cvLabel = useMemo(() => new Map(cvs.map((v) => [v.id, v.label])), [cvs]);

  const fmt = useMemo(() => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }), [locale]);
  const d = (iso: string | null) => (iso ? fmt.format(new Date(iso)) : "—");
  const shown = rows.filter(
    (r) =>
      (filter === "ALL" || r.status === filter) &&
      (!cvFilter || r.cvVersionId === cvFilter) &&
      (!q || `${r.title} ${r.company ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );
  const open = rows.find((r) => r.id === openId) ?? null;

  const run = (p: Promise<ActionResult>, okMsg?: string) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const r = await p;
        if (r.ok) {
          if (okMsg) toast.success(okMsg);
          router.refresh();
        } else toast.error(c.errors[r.error]);
        resolve(r.ok);
      }),
    );

  // Moving to "Applied" without a CV on record: offer (never force) to note which version was sent (spec CV IA §10.1).
  const move = (id: string, to: ApplicationStatus) =>
    run(changeStatus(id, to), c.status[to]).then((ok) => {
      const row = rows.find((r) => r.id === id);
      if (ok && to === "APPLIED" && row && !row.cvVersionId && cvs.length) setAskCv(id);
      // The "hired" moment (council 2026-11-18): ask for the rate and payday once, when the person starts working.
      if (ok && to === "WORKING" && row?.status !== "WORKING") setHired(id);
      return ok;
    });
  const switchView = (v: "table" | "board") => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };

  return (
    <div className="flex flex-col gap-4">
      {readOnly && <TopBanner tone="warning">{c.readOnly}</TopBanner>}
      {tabs && <SectionTabs current="applications" items={[{ key: "applications", ...tabs.applications }, { key: "work", ...tabs.work }]} />}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <a href={exportHref}>
              <Download /> {c.export}
            </a>
          </Button>
          {!readOnly && (
            <Button variant="outline" onClick={() => setImporting(true)}>
              <Upload /> {csv.appsTitle}
            </Button>
          )}
          {!readOnly && (
            <Button onClick={() => setAdding(true)} className="bg-brand-button text-white hover:bg-brand-button/90">
              <Plus /> {c.add}
            </Button>
          )}
        </div>
      </div>

      {cvFilter && (
        <TopBanner
          tone="info"
          action={
            clearFilterHref && (
              <Button size="sm" variant="outline" asChild>
                <a href={clearFilterHref}>
                  <X /> {c.cv.clearFilter}
                </a>
              </Button>
            )
          }
        >
          {c.cv.filtered.replace("{cv}", cvLabel.get(cvFilter) ?? c.cv.deleted)}
        </TopBanner>
      )}

      {rows.length > 0 && (
        <CardShell title={c.funnel} subtitle={c.funnelSub}>
          <PipelineBar rows={funnelCounts(rows).map((r) => ({ ...r, label: c.status[r.key] }))} />
        </CardShell>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={<KanbanSquare />}
          title={c.empty.title}
          body={c.empty.body}
          action={
            // Audit 2026-11-25: most applications start from a job; adding one by hand is the second way.
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild className="bg-brand-button text-white hover:bg-brand-button/90">
                <Link href={appPath(locale, "/jobs")}>{c.emptyCta}</Link>
              </Button>
              {!readOnly && (
                <Button variant="outline" onClick={() => setAdding(true)}>
                  {c.add}
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {/* UI audit L-09: full-width search on phones, the select and view switch wrap to the next line. */}
            <div className="relative min-w-0 basis-full sm:max-w-xs sm:flex-1 sm:basis-auto">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={c.search} aria-label={c.search} className="h-10 bg-card pl-9" />
            </div>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as ApplicationStatus | "ALL")}
              aria-label={c.table.status}
              className="h-10 rounded-lg border bg-card px-2 text-sm"
            >
              <option value="ALL">{c.all}</option>
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {c.status[s]}
                </option>
              ))}
            </select>
            <div className="ml-auto inline-flex gap-0.5 rounded-lg bg-muted p-[3px]" role="tablist" aria-label="View">
              {(["table", "board"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => switchView(v)}
                  className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs text-muted-foreground", view === v && "bg-card text-foreground shadow-xs")}
                >
                  {v === "table" ? <LayoutList className="size-3.5" /> : <KanbanSquare className="size-3.5" />}
                  {c.view[v]}
                </button>
              ))}
            </div>
          </div>

          {view === "table" ? (
            <TableView rows={shown} c={c} d={d} onOpen={setOpenId} cvLabel={cvLabel} />
          ) : (
            <BoardView rows={shown} c={c} d={d} onOpen={setOpenId} onMove={readOnly ? undefined : move} cvLabel={cvLabel} />
          )}
        </>
      )}

      <CsvImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        title={csv.appsTitle}
        intro={csv.appsIntro}
        c={csv}
        parse={readApplicationsCsv}
        line={(r) => [r.title, r.company, c.status[r.status as ApplicationStatus] ?? r.status, r.appliedAt].filter(Boolean).join(" · ")}
        onImport={importApplications}
      />
      <DetailSheet row={open} c={c} d={d} readOnly={readOnly} pending={pending} onClose={() => setOpenId(null)} run={run} move={move} cvs={cvs} cvHref={cvHref} />
      <AddDialog open={adding} onClose={() => setAdding(false)} c={c} run={run} />
      <HiredDialog
        open={!!hired}
        c={c.hired}
        cadences={cadences}
        pending={pending}
        onClose={() => setHired(null)}
        onSave={(v) => {
          const id = hired!;
          setHired(null);
          run(setupHired(id, v), c.hired.saved);
        }}
      />
      <Dialog open={!!askCv} onOpenChange={(o) => !o && setAskCv(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{c.cv.ask}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{c.cv.askBody}</p>
          <div className="grid gap-2">
            {cvs.slice(0, 3).map((v) => (
              <Button
                key={v.id}
                variant="outline"
                className="h-auto min-h-11 justify-start whitespace-normal text-left"
                disabled={pending}
                onClick={() => {
                  const id = askCv!;
                  setAskCv(null);
                  run(updateApplication(id, { cvVersionId: v.id }), c.cv.saved);
                }}
              >
                <FileText /> {v.label}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAskCv(null)}>
              {c.cv.skip}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CvChip({ r, c, cvLabel }: { r: AppRow; c: Copy; cvLabel: Map<string, string> }) {
  if (!r.cvVersionId) return null;
  const label = r.cvMissing ? c.cv.deleted : (cvLabel.get(r.cvVersionId) ?? c.cv.deleted);
  return (
    <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
      <FileText className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        <span className="sr-only">{c.cv.label}: </span>
        {label}
      </span>
    </span>
  );
}

function StatusPill({ s, c }: { s: ApplicationStatus; c: Copy }) {
  return <Pill tone={STATUS_TONE[s]}>{c.status[s]}</Pill>;
}

function TableView({ rows, c, d, onOpen, cvLabel }: { rows: AppRow[]; c: Copy; d: (s: string | null) => string; onOpen: (id: string) => void; cvLabel: Map<string, string> }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      {/* Desktop table */}
      {/* UI audit L-06: the table only from 1280 px; below that, the grouped list (titles no longer wrap into 8 lines). */}
      <table className="hidden w-full text-sm xl:table">
        <thead className="border-b bg-card-header text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-5 py-3 font-medium">{c.table.job}</th>
            <th className="px-3 py-3 font-medium">{c.table.status}</th>
            <th className="px-3 py-3 font-medium">{c.table.applied}</th>
            <th className="px-5 py-3 font-medium">{c.table.updated}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onOpen(r.id)}>
              <td className="px-5 py-3.5">
                <button type="button" className="text-left font-medium hover:underline" onClick={() => onOpen(r.id)}>
                  {r.title}
                </button>
                {r.company && <p className="text-xs text-muted-foreground">{r.company}</p>}
                <CvChip r={r} c={c} cvLabel={cvLabel} />
              </td>
              <td className="px-3 py-3.5">
                <StatusPill s={r.status} c={c} />
              </td>
              <td className="px-3 py-3.5 text-muted-foreground tabular-nums">{d(r.appliedAt)}</td>
              <td className="px-5 py-3.5 text-muted-foreground tabular-nums">{d(r.lastChangeAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Mobile: list grouped by status */}
      <div className="divide-y xl:hidden">
        {APPLICATION_STATUSES.filter((s) => rows.some((r) => r.status === s)).map((s) => (
          <section key={s}>
            <h3 className="bg-card-header px-4 py-2 text-xs font-medium text-muted-foreground">
              {c.status[s]} · {rows.filter((r) => r.status === s).length}
            </h3>
            <ul className="divide-y">
              {rows
                .filter((r) => r.status === s)
                .map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => onOpen(r.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[r.company, d(r.lastChangeAt)].filter(Boolean).join(" · ")}</span>
                        <CvChip r={r} c={c} cvLabel={cvLabel} />
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Kanban (APP-072): drag a card to another column, or use its menu "Move to…" (keyboard and touch). */
function BoardView({
  rows,
  c,
  d,
  onOpen,
  onMove,
  cvLabel,
}: {
  rows: AppRow[];
  c: Copy;
  d: (s: string | null) => string;
  onOpen: (id: string) => void;
  onMove?: (id: string, to: ApplicationStatus) => void;
  cvLabel: Map<string, string>;
}) {
  const cols: { key: string; statuses: ApplicationStatus[]; target: ApplicationStatus; label: string }[] = [
    { key: "SAVED", statuses: ["SAVED"], target: "SAVED", label: c.status.SAVED },
    ...FUNNEL.map((s) => ({ key: s, statuses: [s], target: s, label: c.status[s] })),
    { key: "CLOSED", statuses: CLOSED, target: "REJECTED", label: CLOSED.map((s) => c.status[s]).join(" / ") },
  ];
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      <div className="flex min-w-max gap-3">
        {cols.map((col) => {
          const list = rows.filter((r) => col.statuses.includes(r.status));
          return (
            <section
              key={col.key}
              aria-label={col.label}
              onDragOver={(e) => {
                if (!onMove) return;
                e.preventDefault();
                setOver(col.key);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                setOver(null);
                const id = e.dataTransfer.getData("text/plain");
                const row = rows.find((r) => r.id === id);
                if (onMove && row && !col.statuses.includes(row.status)) onMove(id, col.target);
              }}
              className={cn("flex w-64 shrink-0 flex-col rounded-xl border bg-card-header", over === col.key && "border-brand ring-2 ring-brand/20")}
            >
              <h3 className="flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-muted-foreground">
                <span className="truncate">{col.label}</span>
                <span className="ml-auto tabular-nums">{list.length}</span>
              </h3>
              <ul className="flex flex-col gap-2 px-2 pb-2">
                {list.map((r) => (
                  <li
                    key={r.id}
                    draggable={!!onMove}
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", r.id)}
                    className="rounded-lg border bg-card p-3 shadow-xs"
                  >
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => onOpen(r.id)} className="min-w-0 flex-1 text-left">
                        <span className="block font-medium leading-5">{r.title}</span>
                        {r.company && <span className="block truncate text-xs text-muted-foreground">{r.company}</span>}
                      </button>
                      {onMove && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-muted" aria-label={`${c.sheet.move}: ${r.title}`}>
                              <MoreHorizontal className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>{c.sheet.move}</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {APPLICATION_STATUSES.filter((s) => s !== r.status).map((s) => (
                              <DropdownMenuItem key={s} onClick={() => onMove(r.id, s)}>
                                {c.status[s]}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                      {col.key === "CLOSED" && <StatusPill s={r.status} c={c} />}
                      <span className="tabular-nums">{d(r.lastChangeAt)}</span>
                    </div>
                    <div className="mt-1">
                      <CvChip r={r} c={c} cvLabel={cvLabel} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function DetailSheet({
  row,
  c,
  d,
  readOnly,
  pending,
  onClose,
  run,
  move,
  cvs,
  cvHref,
}: {
  row: AppRow | null;
  c: Copy;
  d: (s: string | null) => string;
  readOnly: boolean;
  pending: boolean;
  onClose: () => void;
  run: (p: Promise<ActionResult>, okMsg?: string) => void;
  move: (id: string, to: ApplicationStatus) => void;
  cvs: CvOption[];
  cvHref?: string;
}) {
  const [notes, setNotes] = useState<string | null>(null);
  const [eventAt, setEventAt] = useState<string | null>(null);
  const [eventKind, setEventKind] = useState<string | null>(null);
  const reset = () => {
    setNotes(null);
    setEventAt(null);
    setEventKind(null);
  };
  if (!row) return null;
  const n = notes ?? row.notes ?? "";
  const ev = eventAt ?? (row.eventAt ? row.eventAt.slice(0, 16) : "");
  const kind = eventKind ?? row.eventKind ?? "INTERVIEW";

  // Newest event first: the latest is the current step, older ones are completed.
  const history: TimelineItem[] = [...row.events]
    .reverse()
    .map((e, i) => ({ id: e.id, title: c.status[e.to], at: d(e.at), state: i === 0 ? "current" : "done" }));

  return (
    <Sheet
      open={!!row}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onClose();
        }
      }}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="pr-6">{row.title}</SheetTitle>
          <SheetDescription>{row.company ?? ""}</SheetDescription>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <StatusPill s={row.status} c={c} />
            {row.appliedAt && <span className="text-xs text-muted-foreground">{c.sheet.appliedOn.replace("{date}", d(row.appliedAt))}</span>}
          </div>
          {row.status === "APPLIED" && row.remindAt && <p className="text-xs text-muted-foreground">{c.sheet.reminderOn.replace("{date}", d(row.remindAt))}</p>}
        </SheetHeader>

        <div className="flex flex-col gap-6 p-4">
          <div className="flex flex-wrap gap-2">
            {!readOnly && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" disabled={pending}>
                    {c.sheet.move}…
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {APPLICATION_STATUSES.filter((s) => s !== row.status).map((s) => (
                    <DropdownMenuItem key={s} onClick={() => move(row.id, s)}>
                      {c.status[s]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {row.jobHref && (
              <Button variant="outline" size="sm" asChild>
                <a href={row.jobHref} target="_blank" rel="noreferrer">
                  <ExternalLink /> {c.sheet.open}
                </a>
              </Button>
            )}
          </div>

          {(cvs.length > 0 || row.cvVersionId) && (
            <section className="grid gap-2">
              <Label htmlFor="app-cv">{c.cv.label}</Label>
              <div className="flex items-center gap-2">
                <select
                  id="app-cv"
                  value={row.cvVersionId ?? ""}
                  disabled={readOnly || pending}
                  onChange={(e) => run(updateApplication(row.id, { cvVersionId: e.target.value || null }), c.cv.saved)}
                  className="h-10 min-w-0 flex-1 rounded-md border bg-card px-2 text-sm"
                >
                  <option value="">{c.cv.none}</option>
                  {row.cvVersionId && !cvs.some((v) => v.id === row.cvVersionId) && <option value={row.cvVersionId}>{c.cv.deleted}</option>}
                  {cvs.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
                {cvHref && (
                  <Button variant="ghost" size="sm" asChild>
                    <a href={cvHref}>{c.cv.manage}</a>
                  </Button>
                )}
              </div>
            </section>
          )}

          <section>
            <h3 className="mb-3 text-sm font-semibold">{c.sheet.history}</h3>
            <Timeline items={history} labels={{ inProgress: c.sheet.inProgress, done: c.sheet.done, hidden: c.sheet.hidden }} />
          </section>

          <section className="grid gap-2">
            <Label htmlFor="app-event">{c.sheet.event}</Label>
            <div className="flex gap-2">
              <Input id="app-event" type="datetime-local" value={ev} disabled={readOnly} onChange={(e) => setEventAt(e.target.value)} className="h-10 flex-1" />
              <select
                aria-label={c.sheet.eventKind}
                value={kind}
                disabled={readOnly}
                onChange={(e) => setEventKind(e.target.value)}
                className="h-10 rounded-md border bg-card px-2 text-sm"
              >
                <option value="INTERVIEW">{c.sheet.interview}</option>
                <option value="TEST">{c.sheet.test}</option>
              </select>
            </div>
          </section>

          <section className="grid gap-2">
            <Label htmlFor="app-notes">{c.sheet.notes}</Label>
            <Textarea id="app-notes" rows={5} value={n} disabled={readOnly} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
            <p className="text-xs text-muted-foreground">{c.sheet.notesHint}</p>
          </section>

          {!readOnly && (
            <div className="flex items-center gap-2">
              <Button
                disabled={pending}
                onClick={() =>
                  run(
                    updateApplication(row.id, {
                      notes: n,
                      eventAt: ev ? new Date(ev).toISOString() : null,
                      eventKind: kind === "TEST" ? "TEST" : "INTERVIEW",
                    }),
                    c.sheet.saved,
                  )
                }
                className="bg-brand-button text-white hover:bg-brand-button/90"
              >
                {c.sheet.save}
              </Button>
              <Button
                variant="ghost"
                className="ml-auto text-destructive hover:text-destructive"
                disabled={pending}
                onClick={() => {
                  if (window.confirm(c.sheet.removeConfirm)) {
                    run(deleteApplication(row.id), c.sheet.removed);
                    onClose();
                  }
                }}
              >
                <Trash2 /> {c.sheet.remove}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function AddDialog({ open, onClose, c, run }: { open: boolean; onClose: () => void; c: Copy; run: (p: Promise<ActionResult>, okMsg?: string) => Promise<boolean> }) {
  const [status, setStatus] = useState<ApplicationStatus>("APPLIED");
  const [bad, setBad] = useState<{ title?: boolean; url?: boolean }>({});
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.form.heading}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            // QA B-04: check the fields here, and close only when the server accepted it (the form keeps what was typed).
            const title = String(fd.get("title") ?? "").trim();
            const url = String(fd.get("url") ?? "").trim();
            const wrong = { title: !title, url: !!url && !/^https?:\/\/\S+$/i.test(url) };
            setBad(wrong);
            if (wrong.title || wrong.url) return;
            void run(
              createApplication({
                title,
                company: String(fd.get("company") ?? ""),
                externalUrl: url || undefined,
                status,
                source: "MANUAL",
              }),
              c.form.added,
            ).then((ok) => ok && onClose());
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="na-title">{c.form.title}</Label>
            <Input id="na-title" name="title" required maxLength={200} className="h-10" aria-invalid={bad.title || undefined} aria-describedby={bad.title ? "na-title-err" : undefined} />
            {bad.title && <p id="na-title-err" className="text-xs text-destructive">{c.form.titleRequired}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="na-company">{c.form.company}</Label>
            <Input id="na-company" name="company" maxLength={120} className="h-10" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="na-url">{c.form.url}</Label>
            <Input id="na-url" name="url" type="url" inputMode="url" placeholder="https://" maxLength={500} className="h-10" aria-invalid={bad.url || undefined} aria-describedby="na-url-hint" />
            <p id="na-url-hint" className={bad.url ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {bad.url ? c.form.urlInvalid : c.form.urlHint}
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="na-status">{c.form.statusLabel}</Label>
            <select id="na-status" value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus)} className="h-10 rounded-md border bg-card px-2 text-sm">
              <option value="SAVED">{c.status.SAVED}</option>
              <option value="APPLIED">{c.status.APPLIED}</option>
            </select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {c.form.cancel}
            </Button>
            <Button type="submit" className="bg-brand-button text-white hover:bg-brand-button/90">
              {c.form.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HiredDialog({
  open,
  c,
  cadences,
  pending,
  onClose,
  onSave,
}: {
  open: boolean;
  c: Copy["hired"];
  cadences: Record<(typeof PAY_CADENCES)[number], string>;
  pending: boolean;
  onClose: () => void;
  onSave: (v: { rate: number | null; currency: string; payType: "HOURLY" | "TASK"; payCadence: (typeof PAY_CADENCES)[number] | null; payDay: string | null }) => void;
}) {
  // APP-526 QA I1: amounts are read by locale ("1.500" in pt = 1500).
  const locale = String(useParams<{ locale?: string }>()?.locale ?? "pt");
  const [rate, setRate] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [payType, setPayType] = useState<"HOURLY" | "TASK">("HOURLY");
  const [cadence, setCadence] = useState<(typeof PAY_CADENCES)[number] | "">("weekly");
  const [payDay, setPayDay] = useState("");
  const select = "h-10 w-full rounded-md border bg-background px-3 text-sm";
  const n = parseMoneyInput(rate, locale) ?? NaN;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.title}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{c.body}</p>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ rate: rate.trim() && Number.isFinite(n) && n >= 0 ? n : null, currency, payType, payCadence: cadence || null, payDay: payDay.trim() || null });
          }}
        >
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="hired-rate">{c.rate}</Label>
              <Input id="hired-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="25" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="hired-cur">{c.currency}</Label>
              <select id="hired-cur" value={currency} onChange={(e) => setCurrency(e.target.value)} className={select}>
                {FX_CURRENCIES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="hired-type">{c.payType}</Label>
              <select id="hired-type" value={payType} onChange={(e) => setPayType(e.target.value as "HOURLY" | "TASK")} className={select}>
                <option value="HOURLY">{c.hourly}</option>
                <option value="TASK">{c.task}</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="hired-cad">{c.cadence}</Label>
              <select id="hired-cad" value={cadence} onChange={(e) => setCadence(e.target.value as (typeof PAY_CADENCES)[number] | "")} className={select}>
                <option value="">—</option>
                {PAY_CADENCES.map((x) => (
                  <option key={x} value={x}>
                    {cadences[x]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="hired-day">{c.payDay}</Label>
            <Input id="hired-day" value={payDay} maxLength={40} onChange={(e) => setPayDay(e.target.value)} placeholder={c.payDayHint} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {c.skip}
            </Button>
            <Button type="submit" disabled={pending} className="bg-brand-button text-white hover:bg-brand-button/90">
              {c.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
