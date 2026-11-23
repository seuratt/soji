"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Power,
  PowerOff,
  Star,
  StarOff,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  bulkDeleteJobs,
  bulkSetJobsActive,
  bulkSetJobsFeatured,
  duplicateJob,
  deleteJob,
  toggleJobActive,
} from "@/app/admin/actions";
import {
  DataTable,
  SortHeader,
  type BulkAction,
  type DataTableRowAction,
  type FilterDef,
} from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";

export type JobRow = {
  id: string;
  slug: string;
  title: string;
  company: string;
  active: boolean;
  featured: boolean;
  expiresAt: string | null;
  createdAt: string;
  referralUrl: string;
  contractType: string;
};

type Status = "active" | "expired" | "inactive";

function statusOf(r: JobRow): Status {
  if (!r.active) return "inactive";
  if (r.expiresAt && new Date(r.expiresAt).getTime() < Date.now()) return "expired";
  return "active";
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function humanize(v: string) {
  const s = v.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const dateSort = (a: string | null, b: string | null) =>
  (a ? new Date(a).getTime() : 0) - (b ? new Date(b).getTime() : 0);

export function JobsTable({ initialRows }: { initialRows: JobRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const patch = useCallback((ids: string[], p: Partial<JobRow>) => {
    const set = new Set(ids);
    setRows((rs) => rs.map((r) => (set.has(r.id) ? { ...r, ...p } : r)));
  }, []);

  const columns = useMemo<ColumnDef<JobRow, any>[]>( // eslint-disable-line @typescript-eslint/no-explicit-any
    () => [
      {
        id: "title",
        accessorKey: "title",
        header: ({ column }) => <SortHeader column={column} label="Title" />,
        meta: { label: "Title", primary: true },
        cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
      },
      {
        id: "company",
        accessorKey: "company",
        header: ({ column }) => <SortHeader column={column} label="Company" />,
        meta: { label: "Company" },
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.company}</span>,
      },
      {
        id: "status",
        accessorFn: (r) => statusOf(r),
        header: "Status",
        meta: { label: "Status" },
        cell: ({ row }) => {
          const s = statusOf(row.original);
          return (
            <Badge variant={s === "active" ? "default" : s === "expired" ? "outline" : "secondary"}>
              {humanize(s)}
            </Badge>
          );
        },
      },
      {
        id: "featured",
        accessorFn: (r) => (r.featured ? "yes" : "no"),
        header: "Featured",
        meta: { label: "Featured" },
        cell: ({ row }) =>
          row.original.featured ? (
            <Badge variant="outline">
              <Star className="fill-current" /> Featured
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "contractType",
        accessorKey: "contractType",
        header: "Contract",
        meta: { label: "Contract" },
        cell: ({ row }) => (
          <span className="text-muted-foreground">{humanize(row.original.contractType)}</span>
        ),
      },
      {
        id: "expiresAt",
        accessorFn: (r) => r.expiresAt,
        sortingFn: (a, b) => dateSort(a.original.expiresAt, b.original.expiresAt),
        header: ({ column }) => <SortHeader column={column} label="Expires" />,
        meta: { label: "Expires" },
        cell: ({ row }) => (
          <span className="text-muted-foreground">{fmtDate(row.original.expiresAt)}</span>
        ),
      },
      {
        id: "createdAt",
        accessorFn: (r) => r.createdAt,
        sortingFn: (a, b) => dateSort(a.original.createdAt, b.original.createdAt),
        header: ({ column }) => <SortHeader column={column} label="Created" />,
        meta: { label: "Created" },
        cell: ({ row }) => (
          <span className="text-muted-foreground">{fmtDate(row.original.createdAt)}</span>
        ),
      },
    ],
    [],
  );

  const filters = useMemo<FilterDef[]>(() => {
    const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
    return [
      {
        id: "status",
        label: "Status",
        options: [
          { label: "Active", value: "active" },
          { label: "Expired", value: "expired" },
          { label: "Inactive", value: "inactive" },
        ],
      },
      {
        id: "company",
        label: "Company",
        options: uniq(rows.map((r) => r.company)).map((c) => ({ label: c, value: c })),
      },
      {
        id: "featured",
        label: "Featured",
        options: [
          { label: "Yes", value: "yes" },
          { label: "No", value: "no" },
        ],
      },
      {
        id: "contractType",
        label: "Contract type",
        options: uniq(rows.map((r) => r.contractType)).map((c) => ({ label: humanize(c), value: c })),
      },
    ];
  }, [rows]);

  const bulkActions = useMemo<BulkAction<JobRow>[]>(() => {
    const n = (c: number) => `${c} job${c === 1 ? "" : "s"}`;
    return [
      {
        id: "activate",
        label: "Activate",
        icon: Power,
        confirm: (rs) => ({
          title: `Activate ${n(rs.length)}?`,
          description: "They will become visible on the site (unless expired).",
          confirmLabel: "Activate",
        }),
        run: async (rs) => {
          const ids = rs.map((r) => r.id);
          await bulkSetJobsActive(ids, true);
          patch(ids, { active: true });
          toast.success(`${n(ids.length)} activated`);
        },
      },
      {
        id: "deactivate",
        label: "Deactivate",
        icon: PowerOff,
        confirm: (rs) => ({
          title: `Deactivate ${n(rs.length)}?`,
          description: "They will be hidden from the site.",
          confirmLabel: "Deactivate",
        }),
        run: async (rs) => {
          const ids = rs.map((r) => r.id);
          await bulkSetJobsActive(ids, false);
          patch(ids, { active: false });
          toast.success(`${n(ids.length)} deactivated`);
        },
      },
      {
        id: "feature",
        label: "Feature",
        icon: Star,
        run: async (rs) => {
          const ids = rs.map((r) => r.id);
          await bulkSetJobsFeatured(ids, true);
          patch(ids, { featured: true });
          toast.success(`${n(ids.length)} featured`);
        },
      },
      {
        id: "unfeature",
        label: "Unfeature",
        icon: StarOff,
        run: async (rs) => {
          const ids = rs.map((r) => r.id);
          await bulkSetJobsFeatured(ids, false);
          patch(ids, { featured: false });
          toast.success(`${n(ids.length)} unfeatured`);
        },
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: (rs) => ({
          title: `Delete ${n(rs.length)}?`,
          description: `This will permanently delete ${n(rs.length)} and their applications. This action cannot be undone.`,
          confirmLabel: "Delete",
        }),
        run: async (rs) => {
          const ids = new Set(rs.map((r) => r.id));
          await bulkDeleteJobs([...ids]);
          setRows((cur) => cur.filter((r) => !ids.has(r.id)));
          toast.success(`${n(ids.size)} deleted`);
        },
      },
    ];
  }, [patch]);

  const rowActions = useCallback(
    (r: JobRow): DataTableRowAction[] => [
      { id: "edit", label: "Edit", icon: Pencil, href: `/admin/jobs/${r.id}/edit` },
      {
        id: "toggle",
        label: r.active ? "Deactivate" : "Activate",
        icon: r.active ? EyeOff : Eye,
        onClick: async () => {
          const next = !r.active;
          try {
            await toggleJobActive(r.id, next);
            patch([r.id], { active: next });
            toast.success(next ? "Job activated" : "Job deactivated");
          } catch (err) {
            console.error(err);
            toast.error("Could not update the job.");
          }
        },
      },
      {
        id: "view",
        label: "View on site",
        icon: ExternalLink,
        href: `/jobs/${r.slug}`,
        external: true,
      },
      {
        id: "copy",
        label: "Copy referral link",
        icon: Copy,
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(r.referralUrl);
            toast.success("Referral link copied");
          } catch {
            toast.error("Could not copy the link.");
          }
        },
      },
      {
        id: "duplicate",
        label: "Duplicate",
        icon: CopyPlus,
        onClick: async () => {
          try {
            await duplicateJob(r.id);
            router.refresh();
            toast.success("Job duplicated (inactive copy)");
          } catch (err) {
            console.error(err);
            toast.error("Could not duplicate the job.");
          }
        },
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: {
          title: "Delete this job?",
          description: `This will permanently delete "${r.title}". This action cannot be undone.`,
          confirmLabel: "Delete",
        },
        onClick: async () => {
          try {
            await deleteJob(r.id);
            setRows((cur) => cur.filter((x) => x.id !== r.id));
            toast.success("Job deleted");
          } catch (err) {
            console.error(err);
            toast.error("Could not delete the job.");
          }
        },
      },
    ],
    [patch, router],
  );

  return (
    <DataTable<JobRow>
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      searchText={(r) => `${r.title} ${r.company} ${r.slug}`}
      searchPlaceholder="Search title, company or slug..."
      filters={filters}
      bulkActions={bulkActions}
      rowActions={rowActions}
      entityLabel="job"
      empty="No jobs found."
      initialSorting={[{ id: "createdAt", desc: true }]}
    />
  );
}
