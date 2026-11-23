import { ArrowDown, ArrowUp, Inbox, CalendarDays, Sun, Hourglass } from "lucide-react";
import { KpiCard } from "@/components/admin/kpi-card";
import { StatusPill } from "@/components/admin/status-pill";

const TZ = "Europe/Lisbon";
const DAY = 86_400_000;

/** y-m-d of an instant in Lisbon time, so "today" and "this month" match the owner's day, not the server's. */
const parts = (d: Date) => {
  const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d).split("-").map(Number);
  return { y, m, day };
};
const dayKey = (d: Date) => {
  const p = parts(d);
  return p.y * 10_000 + p.m * 100 + p.day;
};

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0) return now === 0 ? null : <StatusPill tone="info">new</StatusPill>;
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return <StatusPill>0%</StatusPill>;
  const up = pct > 0;
  return (
    <StatusPill tone={up ? "success" : "danger"} className="gap-0.5">
      {up ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {Math.abs(pct)}%
    </StatusPill>
  );
}

export function ApplicationsStats({ rows }: { rows: { createdAt: string; email: string; status: string }[] }) {
  const now = new Date();
  const today = parts(now);
  const todayKey = dayKey(now);
  const yesterdayKey = dayKey(new Date(now.getTime() - DAY));
  const monthKey = today.y * 100 + today.m;
  const prevMonthKey = today.m === 1 ? (today.y - 1) * 100 + 12 : monthKey - 1;

  let total = 0, month = 0, prevSameDays = 0, prevMonthTotal = 0, todayN = 0, yesterdayN = 0, toReview = 0;
  let oldestNew: number | null = null;
  const people = new Set<string>();
  for (const r of rows) {
    const d = new Date(r.createdAt);
    const p = parts(d);
    total++;
    people.add(r.email.toLowerCase());
    const k = dayKey(d);
    if (k === todayKey) todayN++;
    if (k === yesterdayKey) yesterdayN++;
    if (p.y * 100 + p.m === monthKey) month++;
    if (p.y * 100 + p.m === prevMonthKey) {
      prevMonthTotal++;
      if (p.day <= today.day) prevSameDays++;
    }
    if (r.status === "NEW") {
      toReview++;
      oldestNew = Math.min(oldestNew ?? d.getTime(), d.getTime());
    }
  }
  const waitDays = oldestNew === null ? 0 : Math.floor((now.getTime() - oldestNew) / DAY);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Received, all time"
        icon={<Inbox />}
        value={total.toLocaleString("en-GB")}
        footer={`${people.size.toLocaleString("en-GB")} different people`}
        info="Every application received since the start. A person who applied to several jobs counts once in the line below."
      />
      <KpiCard
        label="This month"
        icon={<CalendarDays />}
        value={
          <span className="flex items-center gap-2">
            {month.toLocaleString("en-GB")}
            <Delta now={month} before={prevSameDays} />
          </span>
        }
        footer={`Last month: ${prevMonthTotal.toLocaleString("en-GB")} in total, ${prevSameDays.toLocaleString("en-GB")} by this day`}
        info="Applications since the 1st of this month (Lisbon time). The percentage compares with the same days of last month."
      />
      <KpiCard
        label="Today"
        icon={<Sun />}
        value={todayN.toLocaleString("en-GB")}
        footer={`Yesterday: ${yesterdayN.toLocaleString("en-GB")}`}
        info="Applications since midnight, Lisbon time."
      />
      <KpiCard
        label="To review"
        icon={<Hourglass />}
        value={toReview.toLocaleString("en-GB")}
        footer={toReview === 0 ? "Nothing waiting" : `Oldest waiting ${waitDays === 0 ? "since today" : `${waitDays} day${waitDays === 1 ? "" : "s"}`}`}
        info="Applications still marked New: nobody has changed their status yet."
      />
    </div>
  );
}
