"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { CopyPlus, ExternalLink, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  bulkDeleteArticles,
  bulkSetArticlesPublished,
  deleteArticle,
  duplicateArticle,
  toggleArticlePublished,
} from "@/app/admin/actions";
import {
  DataTable,
  SortHeader,
  type BulkAction,
  type DataTableRowAction,
  type FilterDef,
} from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";

export type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  published: boolean;
  publishedAt: string;
};

const FILTERS: FilterDef[] = [
  {
    id: "status",
    label: "Status",
    options: [
      { label: "Published", value: "published" },
      { label: "Draft", value: "draft" },
    ],
  },
];

const INITIAL_SORTING = [{ id: "publishedAt", desc: true }];

const dateFmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export function ArticlesTable({ initialRows }: { initialRows: ArticleRow[] }) {
  const router = useRouter();
  const [rows, setRows] = React.useState(initialRows);
  const [prevInitial, setPrevInitial] = React.useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const setPublished = React.useCallback(async (ids: string[], published: boolean) => {
    try {
      if (ids.length === 1) await toggleArticlePublished(ids[0], published);
      else await bulkSetArticlesPublished(ids, published);
      setRows((prev) => prev.map((r) => (ids.includes(r.id) ? { ...r, published } : r)));
      toast.success(
        `${ids.length} article${ids.length === 1 ? "" : "s"} ${published ? "published" : "unpublished"}.`,
      );
    } catch {
      toast.error("Could not update the article(s).");
    }
  }, []);

  const remove = React.useCallback(async (ids: string[]) => {
    try {
      if (ids.length === 1) await deleteArticle(ids[0]);
      else await bulkDeleteArticles(ids);
      setRows((prev) => prev.filter((r) => !ids.includes(r.id)));
      toast.success(`${ids.length} article${ids.length === 1 ? "" : "s"} deleted.`);
    } catch {
      toast.error("Could not delete the article(s).");
    }
  }, []);

  const columns = React.useMemo<ColumnDef<ArticleRow, any>[]>( // eslint-disable-line @typescript-eslint/no-explicit-any
    () => [
      {
        accessorKey: "title",
        meta: { label: "Title", primary: true },
        header: ({ column }) => <SortHeader column={column} label="Title" />,
        cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
      },
      {
        id: "status",
        accessorFn: (r) => (r.published ? "published" : "draft"),
        meta: { label: "Status" },
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <Badge variant={row.original.published ? "default" : "secondary"}>
            {row.original.published ? "Published" : "Draft"}
          </Badge>
        ),
      },
      {
        accessorKey: "publishedAt",
        meta: { label: "Published" },
        header: ({ column }) => <SortHeader column={column} label="Published" />,
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {dateFmt.format(new Date(row.original.publishedAt))}
          </span>
        ),
      },
    ],
    [],
  );

  const bulkActions = React.useMemo<BulkAction<ArticleRow>[]>(
    () => [
      {
        id: "publish",
        label: "Publish",
        icon: Eye,
        run: (sel) => setPublished(sel.map((r) => r.id), true),
      },
      {
        id: "unpublish",
        label: "Unpublish",
        icon: EyeOff,
        run: (sel) => setPublished(sel.map((r) => r.id), false),
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: (sel) => ({
          title: `Delete ${sel.length} article${sel.length === 1 ? "" : "s"}?`,
          description: "This will permanently delete the selected articles. This action cannot be undone.",
          confirmLabel: "Delete",
        }),
        run: (sel) => remove(sel.map((r) => r.id)),
      },
    ],
    [setPublished, remove],
  );

  const rowActions = React.useCallback(
    (row: ArticleRow): DataTableRowAction[] => [
      { id: "edit", label: "Edit", icon: Pencil, href: `/admin/blog/${row.id}/edit` },
      {
        id: "toggle",
        label: row.published ? "Unpublish" : "Publish",
        icon: row.published ? EyeOff : Eye,
        onClick: () => void setPublished([row.id], !row.published),
      },
      {
        id: "view",
        label: "View on site",
        icon: ExternalLink,
        href: `/blog/${row.slug}`,
        external: true,
      },
      {
        id: "duplicate",
        label: "Duplicate",
        icon: CopyPlus,
        onClick: () => {
          void (async () => {
            try {
              await duplicateArticle(row.id);
              router.refresh();
              toast.success("Article duplicated.");
            } catch {
              toast.error("Could not duplicate the article.");
            }
          })();
        },
      },
      {
        id: "delete",
        label: "Delete",
        icon: Trash2,
        destructive: true,
        confirm: {
          title: "Delete this article?",
          description: `This will permanently delete "${row.title}". This action cannot be undone.`,
          confirmLabel: "Delete",
        },
        onClick: () => void remove([row.id]),
      },
    ],
    [router, setPublished, remove],
  );

  return (
    <DataTable<ArticleRow>
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      searchText={(r) => `${r.title} ${r.slug}`}
      searchPlaceholder="Search articles..."
      filters={FILTERS}
      bulkActions={bulkActions}
      rowActions={rowActions}
      entityLabel="article"
      empty="No articles yet."
      initialSorting={INITIAL_SORTING}
    />
  );
}
