"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { BarChart3, Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  bulkDeleteNewsletters,
  bulkDeleteSubscribers,
  deleteNewsletter,
  deleteSubscriber,
} from "@/app/admin/actions";
import {
  DataTable,
  SortHeader,
  type BulkAction,
  type DataTableRowAction,
  type FilterDef,
} from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type NewsletterRow = {
  id: string;
  subject: string;
  status: "DRAFT" | "SENDING" | "PAUSED" | "SENT";
  promotional: boolean;
  sent: number;
  recipients: number | null;
  openRate: number | null;
  clickRate: number | null;
  startedAt: string | null;
  sentAt: string | null;
  createdAt: string;
};

export type SubscriberRow = {
  id: string;
  email: string;
  locale: string;
  createdAt: string;
};

const STATUS_VARIANT: Record<string, "secondary" | "outline" | "default"> = {
  DRAFT: "secondary",
  SENDING: "outline",
  PAUSED: "outline",
  SENT: "default",
};

const STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", SENDING: "Sending", PAUSED: "Paused", SENT: "Sent" };

const NEWSLETTER_FILTERS: FilterDef[] = [
  {
    id: "status",
    label: "Status",
    options: [
      { label: "Draft", value: "DRAFT" },
      { label: "Sending", value: "SENDING" },
      { label: "Paused", value: "PAUSED" },
      { label: "Sent", value: "SENT" },
    ],
  },
];

const NEWSLETTER_SORTING = [{ id: "date", desc: true }];
const SUBSCRIBER_SORTING = [{ id: "createdAt", desc: true }];

const dateFmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const fmt = (iso: string) => dateFmt.format(new Date(iso));

export function NewslettersTable({ initialRows }: { initialRows: NewsletterRow[] }) {
  const [rows, setRows] = React.useState(initialRows);
  const [prevInitial, setPrevInitial] = React.useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const remove = React.useCallback(async (ids: string[]) => {
    try {
      if (ids.length === 1) await deleteNewsletter(ids[0]);
      else await bulkDeleteNewsletters(ids);
      setRows((prev) => prev.filter((r) => !ids.includes(r.id)));
      toast.success(`${ids.length} newsletter${ids.length === 1 ? "" : "s"} deleted.`);
    } catch {
      toast.error("Could not delete the newsletter(s).");
    }
  }, []);

  const columns = React.useMemo<ColumnDef<NewsletterRow, any>[]>( // eslint-disable-line @typescript-eslint/no-explicit-any
    () => [
      {
        accessorKey: "subject",
        meta: { label: "Subject", primary: true },
        header: ({ column }) => <SortHeader column={column} label="Subject" />,
        cell: ({ row }) => (
          <a href={`/admin/newsletter/${row.original.id}`} className="font-medium hover:underline">
            {row.original.subject}
            {row.original.promotional && <span className="ml-2 text-xs font-normal text-muted-foreground">promo</span>}
          </a>
        ),
      },
      {
        accessorKey: "status",
        meta: { label: "Status" },
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <Badge variant={STATUS_VARIANT[row.original.status] ?? "secondary"}>
            {STATUS_LABEL[row.original.status] ?? row.original.status}
          </Badge>
        ),
      },
      {
        id: "sent",
        accessorFn: (r) => r.sent,
        meta: { label: "Sent" },
        header: ({ column }) => <SortHeader column={column} label="Sent" />,
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.recipients != null ? `${row.original.sent} / ${row.original.recipients}` : "–"}
          </span>
        ),
      },
      {
        id: "open",
        accessorFn: (r) => r.openRate ?? -1,
        meta: { label: "Opened" },
        header: ({ column }) => <SortHeader column={column} label="Opened" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.openRate != null ? `${(row.original.openRate * 100).toFixed(1)}%` : "–"}</span>,
      },
      {
        id: "click",
        accessorFn: (r) => r.clickRate ?? -1,
        meta: { label: "Clicked" },
        header: ({ column }) => <SortHeader column={column} label="Clicked" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.clickRate != null ? `${(row.original.clickRate * 100).toFixed(1)}%` : "–"}</span>,
      },
      {
        id: "date",
        accessorFn: (r) => r.sentAt ?? r.startedAt ?? r.createdAt,
        meta: { label: "Sent / Created" },
        header: ({ column }) => <SortHeader column={column} label="Sent / Created" />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.sentAt
              ? `Finished ${fmt(row.original.sentAt)}`
              : row.original.startedAt
                ? `Started ${fmt(row.original.startedAt)}`
                : `Created ${fmt(row.original.createdAt)}`}
          </span>
        ),
      },
    ],
    [],
  );

  const bulkActions = React.useMemo<BulkAction<NewsletterRow>[]>(
    () => [
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: (sel) => ({
          title: `Delete ${sel.length} newsletter${sel.length === 1 ? "" : "s"}?`,
          description: "The selected newsletters will be permanently deleted. This action cannot be undone.",
          confirmLabel: "Delete",
        }),
        run: (sel) => remove(sel.map((r) => r.id)),
      },
    ],
    [remove],
  );

  const rowActions = React.useCallback(
    (row: NewsletterRow): DataTableRowAction[] => [
      { id: "open", label: "Results and send", icon: BarChart3, href: `/admin/newsletter/${row.id}` },
      ...(row.status === "DRAFT" ? [{ id: "edit", label: "Edit", icon: Pencil, href: `/admin/newsletter/${row.id}/edit` }] : []),
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: {
          title: "Delete this newsletter?",
          description: `"${row.subject}" will be permanently deleted. This action cannot be undone.`,
          confirmLabel: "Delete",
        },
        onClick: () => void remove([row.id]),
      },
    ],
    [remove],
  );

  return (
    <DataTable<NewsletterRow>
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      searchText={(r) => r.subject}
      searchPlaceholder="Search newsletters..."
      filters={NEWSLETTER_FILTERS}
      bulkActions={bulkActions}
      rowActions={rowActions}
      entityLabel="newsletter"
      empty="No newsletters yet."
      initialSorting={NEWSLETTER_SORTING}
    />
  );
}

export function SubscribersTable({ initialRows }: { initialRows: SubscriberRow[] }) {
  const [rows, setRows] = React.useState(initialRows);
  const [prevInitial, setPrevInitial] = React.useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const remove = React.useCallback(async (ids: string[]) => {
    try {
      if (ids.length === 1) await deleteSubscriber(ids[0]);
      else await bulkDeleteSubscribers(ids);
      setRows((prev) => prev.filter((r) => !ids.includes(r.id)));
      toast.success(`${ids.length} subscriber${ids.length === 1 ? "" : "s"} deleted.`);
    } catch {
      toast.error("Could not delete the subscriber(s).");
    }
  }, []);

  const filters = React.useMemo<FilterDef[]>(
    () => [
      {
        id: "locale",
        label: "Locale",
        options: [...new Set(rows.map((r) => r.locale))]
          .sort()
          .map((l) => ({ label: l.toUpperCase(), value: l })),
      },
    ],
    [rows],
  );

  const columns = React.useMemo<ColumnDef<SubscriberRow, any>[]>( // eslint-disable-line @typescript-eslint/no-explicit-any
    () => [
      {
        accessorKey: "email",
        meta: { label: "Email", primary: true },
        header: ({ column }) => <SortHeader column={column} label="Email" />,
        cell: ({ row }) => <span className="font-medium break-all">{row.original.email}</span>,
      },
      {
        accessorKey: "locale",
        meta: { label: "Locale" },
        header: "Locale",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-muted-foreground uppercase">{row.original.locale}</span>
        ),
      },
      {
        accessorKey: "createdAt",
        meta: { label: "Subscribed" },
        header: ({ column }) => <SortHeader column={column} label="Subscribed" />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{fmt(row.original.createdAt)}</span>
        ),
      },
    ],
    [],
  );

  const bulkActions = React.useMemo<BulkAction<SubscriberRow>[]>(
    () => [
      {
        id: "copy",
        label: "Copy emails",
        icon: Copy,
        run: async (sel) => {
          try {
            await navigator.clipboard.writeText(sel.map((r) => r.email).join(", "));
            toast.success(`${sel.length} email${sel.length === 1 ? "" : "s"} copied.`);
          } catch {
            toast.error("Could not copy to the clipboard.");
          }
        },
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: (sel) => ({
          title: `Delete ${sel.length} subscriber${sel.length === 1 ? "" : "s"}?`,
          description: "The selected subscribers will be removed from the list. This action cannot be undone.",
          confirmLabel: "Delete",
        }),
        run: (sel) => remove(sel.map((r) => r.id)),
      },
    ],
    [remove],
  );

  const rowActions = React.useCallback(
    (row: SubscriberRow): DataTableRowAction[] => [
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: {
          title: "Delete this subscriber?",
          description: `${row.email} will be removed from the list.`,
          confirmLabel: "Delete",
        },
        onClick: () => void remove([row.id]),
      },
    ],
    [remove],
  );

  return (
    <DataTable<SubscriberRow>
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      searchText={(r) => r.email}
      searchPlaceholder="Search emails..."
      filters={filters}
      bulkActions={bulkActions}
      rowActions={rowActions}
      entityLabel="subscriber"
      empty="No subscribers yet."
      initialSorting={SUBSCRIBER_SORTING}
    />
  );
}

export function NewsletterTables({
  newsletters,
  subscribers,
}: {
  newsletters: NewsletterRow[];
  subscribers: SubscriberRow[];
}) {
  return (
    <Tabs defaultValue="newsletters" className="gap-4">
      <TabsList>
        <TabsTrigger value="newsletters">Newsletters ({newsletters.length})</TabsTrigger>
        <TabsTrigger value="subscribers">Subscribers ({subscribers.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="newsletters">
        <NewslettersTable initialRows={newsletters} />
      </TabsContent>
      <TabsContent value="subscribers">
        <SubscribersTable initialRows={subscribers} />
      </TabsContent>
    </Tabs>
  );
}
