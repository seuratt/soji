"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Download,
  ExternalLink,
  LayoutGrid,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  bulkDeleteApplications,
  bulkUpdateApplicationStatus,
  deleteApplication,
  updateApplicationStatus,
} from "@/app/admin/actions";
import { StatusPill } from "@/components/admin/status-pill";
import type { ApplicantInfo } from "@/lib/applicant-profile";
import { ApplicantSheet, cvPill, EMAIL_PILL, NEWSLETTER_PILL } from "./applicant-sheet";
import { PageHeader } from "@/components/admin/page-header";
import { RowActionButtons, type RowAction } from "@/components/admin/row-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

export type AppRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  linkedin: string;
  status: "NEW" | "REVIEWED" | "CONTACTED" | "REJECTED" | "HIRED";
  createdAt: string;
  jobId: string;
  jobTitle: string;
  info: ApplicantInfo;
};

type Status = AppRow["status"];

const STATUSES: Status[] = ["NEW", "REVIEWED", "CONTACTED", "REJECTED", "HIRED"];

const STATUS_STYLE: Record<Status, string> = {
  NEW: "border-transparent bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300",
  REVIEWED: "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  CONTACTED: "border-transparent bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300",
  REJECTED: "border-transparent bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300",
  HIRED: "border-transparent bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300",
};

function linkedinHref(value: string) {
  return value.startsWith("http") ? value : `https://${value}`;
}

type SortKey = "candidate" | "job" | "status" | "applied";
type SortState = { key: SortKey; dir: "asc" | "desc" };

const SORT_LABELS: Record<SortKey, string> = {
  candidate: "Candidate",
  job: "Job",
  status: "Status",
  applied: "Applied",
};

const PAGE_SIZES = [10, 25, 50, 100];

function compareRows(a: AppRow, b: AppRow, key: SortKey) {
  switch (key) {
    case "candidate":
      return `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`);
    case "job":
      return a.jobTitle.localeCompare(b.jobTitle);
    case "status":
      return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
    case "applied":
      return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  }
}

function SortHeader({
  label,
  active,
  onClick,
}: {
  label: string;
  active: "asc" | "desc" | null;
  onClick: () => void;
}) {
  return (
    <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={onClick}>
      {label}
      {active === "asc" ? (
        <ArrowUp />
      ) : active === "desc" ? (
        <ArrowDown />
      ) : (
        <ChevronsUpDown className="opacity-50" />
      )}
    </Button>
  );
}

function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge variant="outline" className={STATUS_STYLE[status]}>
      {status}
    </Badge>
  );
}

function StatusSelect({
  value,
  onChange,
  className,
}: {
  value: Status;
  onChange: (s: Status) => void;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Status)}>
      <SelectTrigger
        size="sm"
        aria-label="Change status"
        className={cn("h-7 w-[8.5rem] text-xs font-semibold", STATUS_STYLE[value], className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type DeleteTarget = { type: "one"; id: string } | { type: "bulk" } | null;

export function ApplicationsBoard({ applications, jobs }: { applications: AppRow[]; jobs: { id: string; title: string }[] }) {
  const [view, setView] = useState<"table" | "kanban">("table");
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<Status>("REVIEWED");
  const [rows, setRows] = useState(applications);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [dragOver, setDragOver] = useState<Status | null>(null);
  const [sort, setSort] = useState<SortState>({ key: "applied", dir: "desc" });
  const [pageSize, setPageSize] = useState(25);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pageState, setPageState] = useState({ key: "", index: 0 });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (jobFilter !== "all" && r.jobId !== jobFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (dateFrom && r.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && r.createdAt.slice(0, 10) > dateTo) return false;
      if (q) {
        const haystack = `${r.firstName} ${r.lastName} ${r.email} ${r.jobTitle}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, jobFilter, statusFilter, dateFrom, dateTo]);

  const sorted = useMemo(() => {
    const mult = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => mult * compareRows(a, b, sort.key));
  }, [filtered, sort]);

  // The page resets to the first one whenever filters, sorting or page size change.
  const pageKey = JSON.stringify([search, jobFilter, statusFilter, dateFrom, dateTo, sort, pageSize]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageIndex = Math.min(pageState.key === pageKey ? pageState.index : 0, pageCount - 1);
  const pageRows = sorted.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
  const goToPage = (index: number) => setPageState({ key: pageKey, index });

  function toggleSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" },
    );
  }

  const hasFilters =
    search !== "" || jobFilter !== "all" || statusFilter !== "all" || dateFrom !== "" || dateTo !== "";

  function clearFilters() {
    setSearch("");
    setJobFilter("all");
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
  }

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectPage() {
    setSelected((prev) => {
      const next = new Set(prev);
      const everySelected = pageRows.length > 0 && pageRows.every((r) => prev.has(r.id));
      for (const r of pageRows) {
        if (everySelected) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });
  }

  function selectAllFiltered() {
    setSelected(new Set(filtered.map((r) => r.id)));
  }

  function rowActions(app: AppRow): RowAction[] {
    return [
      {
        id: "download",
        label: "Download CV",
        icon: Download,
        href: `/admin/applications/${app.id}/resume`,
        external: true,
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onClick: () => setDeleteTarget({ type: "one", id: app.id }),
      },
    ];
  }

  async function run(action: () => Promise<unknown>, snapshot: AppRow[], message: string) {
    try {
      await action();
    } catch {
      setRows(snapshot);
      toast.error(message);
    }
  }

  async function applyBulkStatus() {
    const ids = [...selected];
    if (ids.length === 0) return;
    const snapshot = rows;
    setRows((prev) => prev.map((r) => (ids.includes(r.id) ? { ...r, status: bulkStatus } : r)));
    setSelected(new Set());
    await run(() => bulkUpdateApplicationStatus(ids, bulkStatus), snapshot, "Could not update the selected applications.");
  }

  async function applyBulkDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    const snapshot = rows;
    setRows((prev) => prev.filter((r) => !ids.includes(r.id)));
    setSelected(new Set());
    await run(() => bulkDeleteApplications(ids), snapshot, "Could not delete the selected applications.");
  }

  async function applySingleDelete(id: string) {
    const snapshot = rows;
    setRows((prev) => prev.filter((r) => r.id !== id));
    setSelected((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    await run(() => deleteApplication(id), snapshot, "Could not delete the application.");
  }

  function handleStatusChange(id: string, status: Status) {
    const snapshot = rows;
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    void run(() => updateApplicationStatus(id, status), snapshot, "Could not update the status.");
  }

  function confirmDelete() {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    if (target.type === "bulk") void applyBulkDelete();
    else void applySingleDelete(target.id);
  }

  const deleteCount = deleteTarget?.type === "bulk" ? selected.size : 1;
  const allSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  const someSelected = !allSelected && pageRows.some((r) => selected.has(r.id));
  const canSelectAllMatching = allSelected && filtered.some((r) => !selected.has(r.id));

  const dateLabel = (iso: string) => new Date(iso).toLocaleDateString();

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Applications"
        description={`${rows.length} total`}
        actions={
          <ToggleGroup
            type="single"
            variant="outline"
            value={view}
            onValueChange={(v) => v && setView(v as "table" | "kanban")}
          >
            <ToggleGroupItem value="table" aria-label="Table view" className="gap-2 px-3">
              <Table2 className="size-4" />
              Table
            </ToggleGroupItem>
            <ToggleGroupItem value="kanban" aria-label="Kanban view" className="gap-2 px-3">
              <LayoutGrid className="size-4" />
              Kanban
            </ToggleGroupItem>
          </ToggleGroup>
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or job…"
          aria-label="Search applications"
          className="md:w-72"
        />
        <Select value={jobFilter} onValueChange={setJobFilter}>
          <SelectTrigger className="w-full md:w-48" aria-label="Filter by job">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All jobs</SelectItem>
            {jobs.map((j) => (
              <SelectItem key={j.id} value={j.id}>
                {j.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Applied from"
            className="min-w-0 flex-1 md:w-40 md:flex-none"
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Applied until"
            className="min-w-0 flex-1 md:w-40 md:flex-none"
          />
        </div>
        <div className="flex items-center gap-2 md:ml-auto">
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="size-4" />
              Reset
            </Button>
          )}
          <span className="text-sm text-muted-foreground">{filtered.length} shown</span>
        </div>
      </div>

      {view === "table" ? (
        <>
          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              <span>
                {selected.size} {selected.size === 1 ? "application" : "applications"} selected.
              </span>
              {canSelectAllMatching && (
                <Button variant="link" size="sm" className="h-auto p-0" onClick={selectAllFiltered}>
                  Select all {filtered.length}
                </Button>
              )}
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-muted-foreground"
                onClick={() => setSelected(new Set())}
              >
                Clear selection
              </Button>
            </div>
          )}

          {/* Desktop table */}
          <div className="hidden rounded-lg border lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={toggleSelectPage}
                      aria-label="Select all on this page"
                    />
                  </TableHead>
                  {(["candidate", "job"] as const).map((k) => (
                    <TableHead key={k}>
                      <SortHeader
                        label={SORT_LABELS[k]}
                        active={sort.key === k ? sort.dir : null}
                        onClick={() => toggleSort(k)}
                      />
                    </TableHead>
                  ))}
                  <TableHead>LinkedIn</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Newsletter</TableHead>
                  <TableHead>CV Review</TableHead>
                  {(["status", "applied"] as const).map((k) => (
                    <TableHead key={k}>
                      <SortHeader
                        label={SORT_LABELS[k]}
                        active={sort.key === k ? sort.dir : null}
                        onClick={() => toggleSort(k)}
                      />
                    </TableHead>
                  ))}
                  <TableHead className="w-[1%] text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((app) => (
                  <TableRow key={app.id} data-state={selected.has(app.id) ? "selected" : undefined}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(app.id)}
                        onCheckedChange={() => toggleSelected(app.id)}
                        aria-label={`Select ${app.firstName} ${app.lastName}`}
                      />
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setOpenId(app.id)}
                        className="text-left font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
                      >
                        {app.firstName} {app.lastName}
                      </button>
                      <p className="text-xs text-muted-foreground">{app.email}</p>
                    </TableCell>
                    <TableCell className="max-w-[16rem] whitespace-normal text-muted-foreground">{app.jobTitle}</TableCell>
                    <TableCell>
                      <a
                        href={linkedinHref(app.linkedin)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline"
                      >
                        Profile
                        <ExternalLink className="size-3" />
                      </a>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={EMAIL_PILL[app.info.email.state].tone}>{EMAIL_PILL[app.info.email.state].label}</StatusPill>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={NEWSLETTER_PILL[app.info.newsletter].tone}>{NEWSLETTER_PILL[app.info.newsletter].label}</StatusPill>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={cvPill(app.info.cv).tone}>{cvPill(app.info.cv).label}</StatusPill>
                    </TableCell>
                    <TableCell>
                      <StatusSelect value={app.status} onChange={(s) => handleStatusChange(app.id, s)} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{dateLabel(app.createdAt)}</TableCell>
                    <TableCell>
                      <RowActionButtons actions={rowActions(app)} />
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                      No applications match these filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            <Select value={`${sort.key}:${sort.dir}`} onValueChange={(v) => {
              const [key, dir] = v.split(":");
              setSort({ key: key as SortKey, dir: dir as "asc" | "desc" });
            }}>
              <SelectTrigger className="w-full" aria-label="Sort by">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SORT_LABELS) as SortKey[]).flatMap((k) => [
                  <SelectItem key={`${k}:asc`} value={`${k}:asc`}>
                    {SORT_LABELS[k]} (A-Z / oldest)
                  </SelectItem>,
                  <SelectItem key={`${k}:desc`} value={`${k}:desc`}>
                    {SORT_LABELS[k]} (Z-A / newest)
                  </SelectItem>,
                ])}
              </SelectContent>
            </Select>
            {filtered.length > 0 && (
              <label className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
                <Checkbox
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={toggleSelectPage}
                  aria-label="Select all on this page"
                />
                Select all on this page
              </label>
            )}
            {pageRows.map((app) => (
              <Card key={app.id} className={cn("py-4", selected.has(app.id) && "border-primary")}>
                <CardContent className="flex flex-col gap-3 px-4">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      className="mt-1"
                      checked={selected.has(app.id)}
                      onCheckedChange={() => toggleSelected(app.id)}
                      aria-label={`Select ${app.firstName} ${app.lastName}`}
                    />
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setOpenId(app.id)} className="text-left font-medium underline-offset-4 hover:underline">
                        {app.firstName} {app.lastName}
                      </button>
                      <p className="break-all text-xs text-muted-foreground">{app.email}</p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    <dt className="text-muted-foreground">Job</dt>
                    <dd className="min-w-0 break-words">{app.jobTitle}</dd>
                    <dt className="text-muted-foreground">Applied</dt>
                    <dd>{dateLabel(app.createdAt)}</dd>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd>
                      <StatusPill tone={EMAIL_PILL[app.info.email.state].tone}>{EMAIL_PILL[app.info.email.state].label}</StatusPill>
                    </dd>
                    <dt className="text-muted-foreground">Newsletter</dt>
                    <dd>
                      <StatusPill tone={NEWSLETTER_PILL[app.info.newsletter].tone}>{NEWSLETTER_PILL[app.info.newsletter].label}</StatusPill>
                    </dd>
                    <dt className="text-muted-foreground">CV Review</dt>
                    <dd>
                      <StatusPill tone={cvPill(app.info.cv).tone}>{cvPill(app.info.cv).label}</StatusPill>
                    </dd>
                    <dt className="text-muted-foreground">LinkedIn</dt>
                    <dd>
                      <a
                        href={linkedinHref(app.linkedin)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
                      >
                        Profile
                        <ExternalLink className="size-3" />
                      </a>
                    </dd>
                  </dl>
                  <div className="flex items-center gap-2">
                    <StatusSelect
                      value={app.status}
                      onChange={(s) => handleStatusChange(app.id, s)}
                      className="min-w-0 flex-1"
                    />
                    <RowActionButtons className="shrink-0" actions={rowActions(app)} />
                  </div>
                </CardContent>
              </Card>
            ))}
            {filtered.length === 0 && (
              <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">
                No applications match these filters.
              </p>
            )}
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-muted-foreground">
              {selected.size} of {filtered.length} {filtered.length === 1 ? "application" : "applications"} selected.
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Rows per page</span>
                <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                  <SelectTrigger size="sm" className="w-[4.5rem]" aria-label="Rows per page">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm font-medium">
                Page {pageIndex + 1} of {pageCount}
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="size-8" onClick={() => goToPage(0)} disabled={pageIndex === 0}>
                  <span className="sr-only">First page</span>
                  <ChevronsLeft />
                </Button>
                <Button variant="outline" size="icon" className="size-8" onClick={() => goToPage(pageIndex - 1)} disabled={pageIndex === 0}>
                  <span className="sr-only">Previous page</span>
                  <ChevronLeft />
                </Button>
                <Button variant="outline" size="icon" className="size-8" onClick={() => goToPage(pageIndex + 1)} disabled={pageIndex >= pageCount - 1}>
                  <span className="sr-only">Next page</span>
                  <ChevronRight />
                </Button>
                <Button variant="outline" size="icon" className="size-8" onClick={() => goToPage(pageCount - 1)} disabled={pageIndex >= pageCount - 1}>
                  <span className="sr-only">Last page</span>
                  <ChevronsRight />
                </Button>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="-mx-4 min-w-0 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
          <div className="flex gap-4 lg:grid lg:grid-cols-5">
            {STATUSES.map((status) => {
              const items = filtered.filter((r) => r.status === status);
              return (
                <div
                  key={status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(status);
                  }}
                  onDragLeave={() => setDragOver((d) => (d === status ? null : d))}
                  onDrop={(e) => {
                    setDragOver(null);
                    const id = e.dataTransfer.getData("text/plain");
                    if (id) handleStatusChange(id, status);
                  }}
                  className={cn(
                    "flex w-72 shrink-0 flex-col gap-3 rounded-lg border bg-muted/40 p-3 transition-colors lg:w-auto lg:min-w-0",
                    dragOver === status && "border-primary bg-muted",
                  )}
                >
                  <div className="flex items-center justify-between px-1">
                    <StatusBadge status={status} />
                    <span className="text-xs text-muted-foreground">{items.length}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {items.map((app) => (
                      <Card
                        key={app.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", app.id)}
                        className="cursor-grab gap-0 py-3 shadow-sm active:cursor-grabbing"
                      >
                        <CardContent className="flex flex-col gap-2 px-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">
                              {app.firstName} {app.lastName}
                            </p>
                            <p className="break-words text-xs text-muted-foreground">{app.jobTitle}</p>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">{dateLabel(app.createdAt)}</span>
                            <Button variant="outline" size="icon" className="size-7" asChild>
                              <a
                                href={`/admin/applications/${app.id}/resume`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Download CV"
                                aria-label="Download CV"
                              >
                                <Download className="size-3.5" />
                              </a>
                            </Button>
                          </div>
                          <StatusSelect
                            value={app.status}
                            onChange={(s) => handleStatusChange(app.id, s)}
                            className="w-full"
                          />
                        </CardContent>
                      </Card>
                    ))}
                    {items.length === 0 && (
                      <p className="py-4 text-center text-xs text-muted-foreground">No applications</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bulk actions bar */}
      {view === "table" && selected.size > 0 && (
        <div className="sticky bottom-4 z-20 mx-auto w-full max-w-3xl">
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-lg sm:flex-row sm:items-center">
            <div className="flex items-center justify-between gap-2 sm:justify-start">
              <span className="text-sm font-medium">{selected.size} selected</span>
              <Button
                variant="ghost"
                size="sm"
                className="sm:hidden"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </Button>
            </div>
            <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
              <Select value={bulkStatus} onValueChange={(v) => setBulkStatus(v as Status)}>
                <SelectTrigger size="sm" className="min-w-0 flex-1 sm:w-44 sm:flex-none" aria-label="Bulk status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      Move to {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={applyBulkStatus}>
                Apply
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDeleteTarget({ type: "bulk" })}
              >
                <Trash2 className="size-4" />
                Delete
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="hidden size-8 sm:inline-flex"
                aria-label="Clear selection"
                onClick={() => setSelected(new Set())}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <ApplicantSheet
        app={rows.find((r) => r.id === openId) ?? null}
        onOpenChange={(o) => !o && setOpenId(null)}
        linkedinHref={linkedinHref}
      />

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {deleteCount} {deleteCount === 1 ? "application" : "applications"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The selected {deleteCount === 1 ? "application" : "applications"} and
              the attached CV will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={confirmDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
