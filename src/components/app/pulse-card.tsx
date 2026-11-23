"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardShell } from "./card-shell";
import { savePulse } from "@/app/actions/app-pulse";
import { MIN_ANSWERS, PAID, TASKS, type PulseSummary } from "@/lib/app/pulse";
import type { PLATFORMS_COPY } from "@/lib/app/copy-platforms";

type C = (typeof PLATFORMS_COPY)["en"]["pulse"];
export type PulseRow = { platform: string; mine: { hadTasks: string; paidOnTime: string } | null; summary: PulseSummary };

/** Platform status pilot (spec 2026-11-18 §3): answer two closed questions per platform each week, see the aggregate. */
export function PulseCard({ rows, c }: { rows: PulseRow[]; c: C }) {
  return (
    <CardShell title={c.title} subtitle={c.sub} icon={<Activity />}>
      <ul className="grid gap-4 md:grid-cols-3">
        {rows.map((r) => (
          <PulsePlatform key={r.platform} row={r} c={c} />
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">{c.privacy.replace("{n}", String(MIN_ANSWERS))}</p>
    </CardShell>
  );
}

function PulsePlatform({ row, c }: { row: PulseRow; c: C }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!row.mine);
  const [tasks, setTasks] = useState(row.mine?.hadTasks ?? "");
  const [paid, setPaid] = useState(row.mine?.paidOnTime ?? "");
  const [pending, start] = useTransition();
  const s = row.summary;
  const sel = "h-9 w-full rounded-md border bg-background px-2 text-sm";
  return (
    <li className="rounded-xl border p-4">
      <p className="font-medium">{row.platform}</p>
      {editing ? (
        <form
          className="mt-3 grid gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              if ((await savePulse(row.platform, tasks, paid)).ok) {
                setEditing(false);
                router.refresh();
              }
            });
          }}
        >
          <label className="grid gap-1 text-xs text-muted-foreground">
            {c.qTasks}
            <select value={tasks} onChange={(e) => setTasks(e.target.value)} className={sel} required>
              <option value="" disabled>
                —
              </option>
              {TASKS.map((t) => (
                <option key={t} value={t}>
                  {c.tasks[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            {c.qPaid}
            <select value={paid} onChange={(e) => setPaid(e.target.value)} className={sel} required>
              <option value="" disabled>
                —
              </option>
              {PAID.map((t) => (
                <option key={t} value={t}>
                  {c.paid[t]}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" size="sm" disabled={pending || !tasks || !paid}>
            {c.send}
          </Button>
        </form>
      ) : (
        <div className="mt-2 text-sm">
          {"hidden" in s ? (
            <p className="text-muted-foreground">{c.few.replace("{n}", String(s.answers)).replace("{min}", String(MIN_ANSWERS))}</p>
          ) : (
            <dl className="grid gap-1">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{c.hadTasks}</dt>
                <dd className="font-medium tabular-nums">{s.tasks.YES + s.tasks.SOME}%</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{c.onTime}</dt>
                <dd className="font-medium tabular-nums">{s.paidOnTime == null ? "—" : `${s.paidOnTime}%`}</dd>
              </div>
              <div className="text-xs text-muted-foreground">{c.answers.replace("{n}", String(s.answers))}</div>
            </dl>
          )}
          <button type="button" onClick={() => setEditing(true)} className="mt-2 text-xs text-brand underline-offset-4 hover:underline">
            {c.change}
          </button>
        </div>
      )}
    </li>
  );
}
