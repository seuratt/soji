"use client";

import { KpiCard } from "@/components/admin/kpi-card";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { CheckCheck, MailX, Play, Send, SkipForward, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  markApplicationCompleted,
  runFollowupsNow,
  sendFollowupNow,
  setFollowupMode,
  skipFollowup,
  stopRemindersFor,
} from "@/app/admin/actions";
import { DataTable, SortHeader, type DataTableRowAction, type FilterDef } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RunSummary, getFollowupOverview } from "@/lib/followup-emails";

type Overview = Awaited<ReturnType<typeof getFollowupOverview>>;
type QueueRow = Overview["queue"][number];
type LogRow = Overview["logs"][number];

const MODE_INFO: Record<string, { label: string; hint: string }> = {
  off: { label: "Off", hint: "Nothing is sent automatically." },
  "dry-run": { label: "Dry run", hint: "Emails are prepared and listed in History, but not sent." },
  on: {
    label: "On",
    hint: "Confirmation emails go out ~15 minutes after an application; up to 2 reminders, 3 days apart.",
  },
};

const RATE_LIMIT_RE = /ratelimit|rate limit|\b451\b|4\.7\.1/i;

/** The queue has overdue emails and nothing has gone out recently, or the last attempt failed after the last success. */
function sendingStalled(h: { overdue: number; lastSentAt: string | null; lastFailure: { at: string } | null }) {
  if (h.overdue === 0) return false;
  const lastSent = h.lastSentAt ? new Date(h.lastSentAt).getTime() : 0;
  const stale = Date.now() - lastSent > 24 * 60 * 60 * 1000;
  const failedAfter = !!h.lastFailure && new Date(h.lastFailure.at).getTime() > lastSent;
  return stale || failedAfter;
}

function pct(n: number, d: number) {
  return d ? `${Math.round((n / d) * 100)}%` : "—";
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function relative(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const m = Math.round(Math.abs(diff) / 60000);
  const txt = m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
  return diff <= 0 ? `${txt} ago` : `in ${txt}`;
}

export function EmailsClient({
  mode,
  lastRun,
  overview,
}: {
  mode: string;
  lastRun: { at: string; summary: RunSummary } | null;
  overview: Overview;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [currentMode, setCurrentMode] = useState(mode);
  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setCurrentMode(mode);
  }
  const s = overview.stats;

  const changeMode = (m: string) => {
    setCurrentMode(m);
    start(async () => {
      try {
        await setFollowupMode(m);
        toast.success(`Automatic emails: ${MODE_INFO[m].label}`);
        router.refresh();
      } catch {
        toast.error("Could not change the mode.");
        setCurrentMode(mode);
      }
    });
  };

  const runNow = () =>
    start(async () => {
      try {
        const r = await runFollowupsNow();
        toast.success(
          r.note ??
            `Run complete: ${r.confirmationsSent} confirmation(s), ${r.remindersSent} reminder(s), ${r.dryRun} dry-run, ${r.failed} failed`,
        );
        router.refresh();
      } catch {
        toast.error("The run failed.");
      }
    });

  const stat = (label: string, value: string | number, sub?: string) => (
    <KpiCard key={label} label={label} value={value} footer={sub} />
  );

  /* ---------- queue ---------- */
  const queueColumns = useMemo<ColumnDef<QueueRow, any>[]>( // eslint-disable-line @typescript-eslint/no-explicit-any
    () => [
      {
        id: "email",
        accessorKey: "email",
        header: ({ column }) => <SortHeader column={column} label="Candidate" />,
        meta: { label: "Candidate", primary: true },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="text-xs text-muted-foreground">{row.original.email}</span>
          </div>
        ),
      },
      {
        id: "job",
        accessorKey: "job",
        header: "Job",
        meta: { label: "Job" },
        cell: ({ row }) => <span className="whitespace-normal text-muted-foreground">{row.original.job}</span>,
      },
      {
        id: "platform",
        accessorKey: "platform",
        header: "Platform",
        meta: { label: "Platform" },
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.platform}</span>,
      },
      {
        id: "step",
        accessorKey: "step",
        header: "Next email",
        meta: { label: "Next email" },
        cell: ({ row }) => <Badge variant="secondary">{row.original.step}</Badge>,
      },
      {
        id: "due",
        accessorFn: (r) => r.dueAt,
        header: ({ column }) => <SortHeader column={column} label="Due" />,
        meta: { label: "Due" },
        cell: ({ row }) => (
          <span className={row.original.overdue ? "font-medium" : "text-muted-foreground"}>
            {relative(row.original.dueAt)}
            {!row.original.jobOpen && (
              <Badge variant="outline" className="ml-2">
                job closed
              </Badge>
            )}
          </span>
        ),
      },
      {
        id: "locale",
        accessorKey: "locale",
        header: "Lang",
        meta: { label: "Language" },
        cell: ({ row }) => <span className="uppercase text-muted-foreground">{row.original.locale}</span>,
      },
    ],
    [],
  );

  const queueActions = (r: QueueRow): DataTableRowAction[] => [
    ...(r.step === "Confirmation"
      ? [
          {
            id: "send",
            label: "Send now",
            icon: Send,
            onClick: async () => {
              try {
                const res = await sendFollowupNow(r.email);
                toast.success(res.confirmationsSent ? "Email sent" : "Nothing to send (job closed or already handled)");
                router.refresh();
              } catch {
                toast.error("Could not send.");
              }
            },
          } satisfies DataTableRowAction,
        ]
      : []),
    {
      id: "skip",
      label: r.step === "Confirmation" ? "Skip this email" : "Skip reminders",
      icon: SkipForward,
      onClick: async () => {
        await skipFollowup(r.id);
        toast.success("Skipped");
        router.refresh();
      },
    },
    {
      id: "completed",
      label: "Mark as completed",
      icon: CheckCheck,
      onClick: async () => {
        await markApplicationCompleted(r.id);
        toast.success("Marked as completed");
        router.refresh();
      },
    },
    {
      id: "stop",
      label: "Stop reminders for this person",
      icon: MailX,
      onClick: async () => {
        await stopRemindersFor(r.email);
        toast.success("Reminders stopped");
        router.refresh();
      },
    },
  ];

  /* ---------- history ---------- */
  const logColumns = useMemo<ColumnDef<LogRow, any>[]>( // eslint-disable-line @typescript-eslint/no-explicit-any
    () => [
      {
        id: "createdAt",
        accessorFn: (r) => r.createdAt,
        header: ({ column }) => <SortHeader column={column} label="Date" />,
        meta: { label: "Date" },
        cell: ({ row }) => <span className="text-muted-foreground">{when(row.original.createdAt)}</span>,
      },
      {
        id: "to",
        accessorKey: "to",
        header: "To",
        meta: { label: "To", primary: true },
        cell: ({ row }) => <span className="font-medium">{row.original.to}</span>,
      },
      {
        id: "kind",
        accessorKey: "kind",
        header: "Type",
        meta: { label: "Type" },
        cell: ({ row }) => (
          <Badge variant="secondary">{row.original.kind === "REMINDER" ? "Reminder" : "Confirmation"}</Badge>
        ),
      },
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        meta: { label: "Status" },
        cell: ({ row }) => {
          const st = String(row.original.status).toUpperCase();
          return (
            <Badge variant={st === "SENT" ? "default" : st === "FAILED" ? "destructive" : "outline"}>
              {st === "DRY_RUN" ? "Dry run" : st === "SENT" ? "Sent" : "Failed"}
            </Badge>
          );
        },
      },
      {
        id: "subject",
        accessorKey: "subject",
        header: "Subject",
        meta: { label: "Subject" },
        cell: ({ row }) => (
          <span className="whitespace-normal text-muted-foreground">
            {row.original.subject}
            {row.original.error && <span className="block text-xs text-destructive">{row.original.error}</span>}
          </span>
        ),
      },
      {
        id: "count",
        accessorKey: "count",
        header: "Roles",
        meta: { label: "Roles" },
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.count}</span>,
      },
      {
        id: "locale",
        accessorKey: "locale",
        header: "Lang",
        meta: { label: "Language" },
        cell: ({ row }) => <span className="uppercase text-muted-foreground">{row.original.locale}</span>,
      },
    ],
    [],
  );

  const logFilters: FilterDef[] = [
    {
      id: "status",
      label: "Status",
      options: [
        { label: "Sent", value: "SENT" },
        { label: "Failed", value: "FAILED" },
        { label: "Dry run", value: "DRY_RUN" },
      ],
    },
    {
      id: "kind",
      label: "Type",
      options: [
        { label: "Confirmation", value: "CONFIRMATION" },
        { label: "Reminder", value: "REMINDER" },
      ],
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Automation</CardTitle>
          <CardDescription>{MODE_INFO[currentMode]?.hint}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={currentMode} onValueChange={changeMode} disabled={pending}>
              <SelectTrigger className="w-44" aria-label="Mode">
                <SelectValue>{MODE_INFO[currentMode]?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(MODE_INFO).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={runNow} disabled={pending}>
              <Play /> Run now
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {lastRun
              ? `Last run ${when(lastRun.at)} — ${lastRun.summary.confirmationsSent} sent, ${lastRun.summary.remindersSent} reminders, ${lastRun.summary.dryRun} dry-run, ${lastRun.summary.failed} failed`
              : "No run yet. The scheduler calls this every 10 minutes."}
          </p>
        </CardContent>
      </Card>

      {sendingStalled(overview.health) && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>Emails are overdue and may not be going out</AlertTitle>
          <AlertDescription>
            <p>
              {overview.health.overdue} email{overview.health.overdue === 1 ? " is" : "s are"} past their due time.{" "}
              {overview.health.lastSentAt ? `The last one sent was ${when(overview.health.lastSentAt)}.` : "None has been sent yet."}
              {overview.health.lastFailure
                ? ` The last failure was ${when(overview.health.lastFailure.at)}${overview.health.lastFailure.error ? `: ${overview.health.lastFailure.error}` : "."}`
                : ""}
            </p>
            {overview.health.lastFailure && RATE_LIMIT_RE.test(overview.health.lastFailure.error) && (
              <p className="mt-1">The mail provider is limiting how many emails can be sent. The queue resumes by itself when the limit lifts.</p>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {stat("Applications", s.total, "since automation started")}
        {stat("Emailed", s.emailed, pct(s.emailed, s.total) + " of applications")}
        {stat("Clicked", s.clicked, pct(s.clicked, s.emailed) + " of emailed")}
        {stat("Completed", s.completed, pct(s.completed, s.emailed) + " (self-reported)")}
        {stat("Reminders sent", s.remindersSent)}
        {stat("Opted out", s.optOut, "no more reminders")}
      </div>

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Queue ({overview.queue.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="platforms">By platform</TabsTrigger>
        </TabsList>
        <TabsContent value="queue" className="mt-4">
          <DataTable
            columns={queueColumns}
            data={overview.queue}
            getRowId={(r) => r.id}
            searchPlaceholder="Search email, name or job"
            searchText={(r) => `${r.email} ${r.name} ${r.job}`}
            rowActions={queueActions}
            entityLabel="queued email"
            empty="Nothing queued."
            initialSorting={[{ id: "due", desc: false }]}
          />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <DataTable
            columns={logColumns}
            data={overview.logs}
            getRowId={(r) => r.id}
            searchPlaceholder="Search recipient or subject"
            searchText={(r) => `${r.to} ${r.subject}`}
            filters={logFilters}
            entityLabel="email"
            empty="No emails yet."
            initialSorting={[{ id: "createdAt", desc: true }]}
          />
          {overview.logsTotal > overview.logs.length && (
            <p className="mt-2 text-xs text-muted-foreground">
              Showing the latest {overview.logs.length.toLocaleString()} of {overview.logsTotal.toLocaleString()} emails.
            </p>
          )}
        </TabsContent>
        <TabsContent value="platforms" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Platform</TableHead>
                    <TableHead className="text-right">Applications</TableHead>
                    <TableHead className="text-right">Emailed</TableHead>
                    <TableHead className="text-right">Clicked</TableHead>
                    <TableHead className="text-right">Click rate</TableHead>
                    <TableHead className="text-right">Completed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.byPlatform.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No data yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {overview.byPlatform.map((p) => (
                    <TableRow key={p.platform}>
                      <TableCell className="font-medium">{p.platform}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.applications}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.emailed}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.clicked}</TableCell>
                      <TableCell className="text-right tabular-nums">{pct(p.clicked, p.emailed)}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.completed}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
