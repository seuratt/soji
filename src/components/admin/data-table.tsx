"use client";

import * as React from "react";
import {
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type RowData,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
import { Button, buttonVariants } from "@/components/ui/button";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RowActionButtons, type RowAction } from "@/components/admin/row-actions";
import { cn } from "@/lib/utils";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Label used in the mobile card (defaults to a string header). */
    label?: string;
    /** Rendered as the card heading on small screens. */
    primary?: boolean;
    /** Hide this column in the mobile card. */
    hideOnCard?: boolean;
    align?: "right";
    className?: string;
  }
}

export type ConfirmSpec = { title: string; description: string; confirmLabel?: string };

export type DataTableRowAction = RowAction & { confirm?: ConfirmSpec };

export type BulkAction<T> = {
  id: string;
  label: string;
  icon: LucideIcon;
  destructive?: boolean;
  confirm?: ConfirmSpec | ((rows: T[]) => ConfirmSpec);
  run: (rows: T[]) => void | Promise<void>;
};

export type FilterDef = {
  /** Must match a column id in `columns`. */
  id: string;
  label: string;
  options: { label: string; value: string }[];
};

type Pending = { confirm: ConfirmSpec; destructive?: boolean; run: () => void | Promise<void> };

const PAGE_SIZES = [10, 25, 50, 100];
const ALL = "__all__";

export function SortHeader<T>({ column, label }: { column: Column<T, unknown>; label: string }) {
  const sorted = column.getIsSorted();
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8 data-[state=open]:bg-accent"
      onClick={() => column.toggleSorting(sorted === "asc")}
    >
      {label}
      {sorted === "asc" ? (
        <ArrowUp />
      ) : sorted === "desc" ? (
        <ArrowDown />
      ) : (
        <ChevronsUpDown className="opacity-50" />
      )}
    </Button>
  );
}

export function DataTable<T>({
  columns,
  data,
  getRowId,
  searchPlaceholder = "Search...",
  searchText,
  filters = [],
  bulkActions = [],
  rowActions,
  entityLabel = "row",
  empty = "No results.",
  initialSorting = [],
  pageSize = 25,
  toolbarExtra,
}: {
  columns: ColumnDef<T, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  data: T[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  /** Text used by the search box for a row. Omit to hide the search box. */
  searchText?: (row: T) => string;
  filters?: FilterDef[];
  bulkActions?: BulkAction<T>[];
  rowActions?: (row: T) => DataTableRowAction[];
  entityLabel?: string;
  empty?: string;
  initialSorting?: SortingState;
  pageSize?: number;
  toolbarExtra?: React.ReactNode;
}) {
  "use no memo"; // TanStack Table returns non-memoizable functions (React Compiler opt-out)
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = React.useState("");
  const [rowSelection, setRowSelection] = React.useState({});
  const [pending, setPending] = React.useState<Pending | null>(null);
  const [busy, setBusy] = React.useState(false);

  const selectable = bulkActions.length > 0;

  const allColumns = React.useMemo<ColumnDef<T, any>[]>(() => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const cols: ColumnDef<T, any>[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (selectable) {
      cols.push({
        id: "__select",
        enableSorting: false,
        meta: { className: "w-10", hideOnCard: true },
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all on this page"
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && "indeterminate")
            }
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label="Select row"
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
          />
        ),
      });
    }
    cols.push(...columns);
    if (rowActions) {
      cols.push({
        id: "__actions",
        enableSorting: false,
        meta: { className: "w-[1%] text-right", hideOnCard: true },
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <RowActionButtons actions={wrapActions(rowActions(row.original), setPending)} />
        ),
      });
    }
    return cols;
  }, [columns, rowActions, selectable]);

  const table = useReactTable({
    data,
    columns: allColumns,
    getRowId,
    state: { sorting, columnFilters, globalFilter, rowSelection },
    defaultColumn: { filterFn: "equalsString" },
    globalFilterFn: (row, _id, value) =>
      (searchText?.(row.original) ?? "").toLowerCase().includes(String(value).toLowerCase()),
    enableRowSelection: selectable,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
    autoResetPageIndex: true,
  });

  const filteredRows = table.getFilteredRowModel().rows;
  const pageRows = table.getRowModel().rows;
  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const filtersActive = columnFilters.length > 0 || globalFilter !== "";
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => r.getIsSelected());
  const canSelectAllMatching =
    selectable && allOnPageSelected && filteredRows.length > pageRows.length && selectedRows.length < filteredRows.length;

  const sortableColumns = table
    .getAllLeafColumns()
    .filter((c) => c.getCanSort() && (c.columnDef.meta?.label || typeof c.columnDef.header === "string"));

  async function exec(fn: () => void | Promise<void>, after?: () => void) {
    setBusy(true);
    try {
      await fn();
      after?.();
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function runBulk(action: BulkAction<T>) {
    const rows = selectedRows;
    const go = () => exec(() => action.run(rows), () => table.resetRowSelection());
    if (action.confirm) {
      const confirm = typeof action.confirm === "function" ? action.confirm(rows) : action.confirm;
      setPending({ confirm, destructive: action.destructive, run: go });
    } else {
      void go();
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Toolbar: search + filters + sort (mobile) */}
      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        {searchText && (
          <div className="relative lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="pl-8"
              aria-label="Search"
            />
          </div>
        )}
        {filters.map((f) => {
          const current = (columnFilters.find((c) => c.id === f.id)?.value as string | undefined) ?? ALL;
          return (
            <Select
              key={f.id}
              value={current}
              onValueChange={(v) =>
                table.getColumn(f.id)?.setFilterValue(v === ALL ? undefined : v)
              }
            >
              <SelectTrigger className="w-full lg:w-44" aria-label={f.label}>
                <SelectValue placeholder={f.label}>
                  {current === ALL
                    ? f.label
                    : (f.options.find((o) => o.value === current)?.label ?? current)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All {f.label.toLowerCase()}</SelectItem>
                {f.options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        })}
        {sortableColumns.length > 0 && (
          <Select
            value={sorting[0] ? `${sorting[0].id}:${sorting[0].desc ? "desc" : "asc"}` : ""}
            onValueChange={(v) => {
              const [id, dir] = v.split(":");
              setSorting([{ id, desc: dir === "desc" }]);
            }}
          >
            <SelectTrigger className="w-full lg:hidden" aria-label="Sort by">
              <SelectValue placeholder="Sort by">
                {sorting[0]
                  ? `${
                      sortableColumns.find((c) => c.id === sorting[0].id)?.columnDef.meta?.label ??
                      sorting[0].id
                    } (${sorting[0].desc ? "Z-A / newest" : "A-Z / oldest"})`
                  : "Sort by"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {sortableColumns.flatMap((c) => {
                const label =
                  c.columnDef.meta?.label ??
                  (typeof c.columnDef.header === "string" ? c.columnDef.header : c.id);
                return [
                  <SelectItem key={`${c.id}:asc`} value={`${c.id}:asc`}>
                    {label} (A-Z / oldest)
                  </SelectItem>,
                  <SelectItem key={`${c.id}:desc`} value={`${c.id}:desc`}>
                    {label} (Z-A / newest)
                  </SelectItem>,
                ];
              })}
            </SelectContent>
          </Select>
        )}
        {filtersActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setColumnFilters([]);
              setGlobalFilter("");
            }}
          >
            <X /> Reset
          </Button>
        )}
        <div className="flex items-center gap-2 lg:ml-auto">
          <span className="text-sm text-muted-foreground">
            {filteredRows.length} {entityLabel}
            {filteredRows.length === 1 ? "" : "s"}
          </span>
          {toolbarExtra}
        </div>
      </div>

      {(canSelectAllMatching || selectedRows.length > 0) && selectable && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <span>
            {selectedRows.length} {entityLabel}
            {selectedRows.length === 1 ? "" : "s"} selected.
          </span>
          {canSelectAllMatching && (
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={() =>
                setRowSelection(Object.fromEntries(filteredRows.map((r) => [r.id, true])))
              }
            >
              Select all {filteredRows.length}
            </Button>
          )}
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-muted-foreground"
            onClick={() => table.resetRowSelection()}
          >
            Clear selection
          </Button>
        </div>
      )}

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-md border lg:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    className={cn(h.column.columnDef.meta?.align === "right" && "text-right", h.column.columnDef.meta?.className)}
                  >
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={allColumns.length} className="h-24 text-center text-muted-foreground">
                  {empty}
                </TableCell>
              </TableRow>
            )}
            {pageRows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(cell.column.columnDef.meta?.align === "right" && "text-right", cell.column.columnDef.meta?.className)}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile / tablet: each row becomes a card */}
      <div className="grid gap-3 lg:hidden">
        {pageRows.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">{empty}</CardContent>
          </Card>
        )}
        {pageRows.map((row) => {
          const cells = row.getVisibleCells().filter((c) => !c.column.id.startsWith("__") && !c.column.columnDef.meta?.hideOnCard);
          const primary = cells.find((c) => c.column.columnDef.meta?.primary) ?? cells[0];
          const rest = cells.filter((c) => c !== primary);
          return (
            <Card key={row.id} className={cn("gap-3 py-4", row.getIsSelected() && "ring-2 ring-primary/40")}>
              <CardContent className="space-y-3 px-4">
                <div className="flex items-start gap-3">
                  {selectable && (
                    <Checkbox
                      className="mt-1"
                      aria-label="Select row"
                      checked={row.getIsSelected()}
                      onCheckedChange={(v) => row.toggleSelected(!!v)}
                    />
                  )}
                  <div className="min-w-0 flex-1 font-medium">
                    {primary && flexRender(primary.column.columnDef.cell, primary.getContext())}
                  </div>
                </div>
                {rest.length > 0 && (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    {rest.map((c) => {
                      const label =
                        c.column.columnDef.meta?.label ??
                        (typeof c.column.columnDef.header === "string" ? c.column.columnDef.header : c.column.id);
                      return (
                        <div key={c.id} className="contents">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className="min-w-0 text-right break-words">
                            {flexRender(c.column.columnDef.cell, c.getContext())}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
                {rowActions && (
                  <div className="flex justify-end border-t pt-2">
                    <RowActionButtons actions={wrapActions(rowActions(row.original), setPending)} />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Pagination */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted-foreground">
          {selectable
            ? `${selectedRows.length} of ${filteredRows.length} ${entityLabel}${filteredRows.length === 1 ? "" : "s"} selected.`
            : `${filteredRows.length} ${entityLabel}${filteredRows.length === 1 ? "" : "s"}.`}
        </div>
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Rows per page</span>
            <Select
              value={String(table.getState().pagination.pageSize)}
              onValueChange={(v) => table.setPageSize(Number(v))}
            >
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
            Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="size-8" onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}>
              <span className="sr-only">First page</span>
              <ChevronsLeft />
            </Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              <span className="sr-only">Previous page</span>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              <span className="sr-only">Next page</span>
              <ChevronRight />
            </Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()}>
              <span className="sr-only">Last page</span>
              <ChevronsRight />
            </Button>
          </div>
        </div>
      </div>

      {/* Floating bulk-action bar */}
      {selectable && selectedRows.length > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex max-w-full items-center gap-2 overflow-x-auto rounded-xl border bg-card p-2 shadow-lg">
            <span className="shrink-0 px-2 text-sm font-medium whitespace-nowrap">
              {selectedRows.length} selected
            </span>
            {bulkActions.map((a) => (
              <Button
                key={a.id}
                size="sm"
                variant={a.destructive ? "destructive" : "outline"}
                disabled={busy}
                onClick={() => runBulk(a)}
                className="shrink-0"
              >
                <a.icon /> {a.label}
              </Button>
            ))}
            <Button
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              onClick={() => table.resetRowSelection()}
            >
              <X />
              <span className="sr-only">Clear selection</span>
            </Button>
          </div>
        </div>
      )}

      {/* Shared confirmation dialog (single + bulk destructive/impactful actions) */}
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.confirm.title}</AlertDialogTitle>
            <AlertDialogDescription>{pending?.confirm.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={cn(pending?.destructive && buttonVariants({ variant: "destructive" }))}
              onClick={() => {
                const run = pending?.run;
                setPending(null);
                if (run) void exec(run);
              }}
            >
              {pending?.confirm.confirmLabel ?? "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function wrapActions(
  actions: DataTableRowAction[],
  setPending: (p: Pending) => void,
): RowAction[] {
  return actions.map(({ confirm, ...a }) =>
    confirm
      ? {
          ...a,
          onClick: () =>
            setPending({ confirm, destructive: a.destructive, run: () => a.onClick?.() }),
        }
      : a,
  );
}
