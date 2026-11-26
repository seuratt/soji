import { notFound } from "next/navigation";
import { Briefcase, Globe, KanbanSquare, Wallet, Check, AlertTriangle, BadgeCheck } from "lucide-react";
import { CardShell } from "@/components/app/card-shell";
import { DeltaPill, KpiTile } from "@/components/app/kpi-tile";
import { GoalRing } from "@/components/app/goal-ring";
import { EmptyState, LockedPreview, Pill } from "@/components/app/states";
import { TopBanner } from "@/components/app/top-banner";
import { Button } from "@/components/ui/button";
import { PipelineBar } from "@/components/app/pipeline-bar";
import { Timeline } from "@/components/app/timeline";
import { ReminderList } from "@/components/app/reminder-list";
import { MiniCalendar } from "@/components/app/mini-calendar";
import { KitSwitch } from "@/components/app/v2/kit/kit-v2";
import { BalanceTile, FxChart, ThinBars, TxList } from "@/components/app/money";

/**
 * Development-only component kit for the SOJI App (APP-022/023): every shared piece in one page, to check light/dark and widths.
 * Sample values are invented and labelled; this page answers 404 in production.
 */
export default function Kit() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <KitSwitch>
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Component kit</h1>
        <p className="text-muted-foreground">Dev only · invented sample values</p>
      </div>

      <TopBanner tone="warning" action={<Button size="sm">Review</Button>} dismissKey="kit-demo">
        2 payments pending for more than 30 days.
      </TopBanner>
      <TopBanner tone="danger">Payment failed. Update your card to keep Pro.</TopBanner>
      <TopBanner tone="info">Your Market Match is late. It arrives today.</TopBanner>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiTile label="New SOJI jobs for you" value="14" icon={<Briefcase />} delta={<DeltaPill value={6} />} caption="since last visit" />
        <KpiTile label="New external matches" value="10" icon={<Globe />} caption="Market Match of 10 Nov · 9 verified" />
        <KpiTile label="Active applications" value="23" icon={<KanbanSquare />} delta={<DeltaPill value={12} suffix="%" />} caption="vs last month" />
        <KpiTile label="Interviews and tests" value="4" icon={<KanbanSquare />} delta={<DeltaPill value={-1} />} caption="this month" />
        <KpiTile label="Earnings this month" icon={<Wallet />}>
          <div className="flex items-center gap-3.5">
            <GoalRing percent={48} label="48% of the monthly goal" />
            <div>
              <div className="text-[26px] leading-8 font-semibold tabular-nums">€ 962</div>
              <div className="text-xs text-muted-foreground">of € 2 000 goal · 20 days left</div>
            </div>
          </div>
        </KpiTile>
        <CardShell title="Pills">
          <div className="flex flex-wrap gap-2">
            <Pill tone="success" icon={<Check />}>You can apply</Pill>
            <Pill tone="warning" icon={<AlertTriangle />}>Check the country</Pill>
            <Pill tone="danger">Not eligible</Pill>
            <Pill tone="brand" icon={<BadgeCheck />}>Verified</Pill>
            <Pill tone="info">Interview</Pill>
            <Pill>7 days</Pill>
          </div>
        </CardShell>
      </div>


      <div className="grid gap-4 lg:grid-cols-12">
        <CardShell title="Pipeline" subtitle="last 90 days" className="lg:col-span-5">
          <PipelineBar rows={[{ key: "a", label: "Applied", count: 31 }, { key: "t", label: "Test", count: 13 }, { key: "i", label: "Interview", count: 8 }, { key: "o", label: "Offer", count: 5 }, { key: "w", label: "Working", count: 2 }]} />
        </CardShell>
        <CardShell title="Reminders" className="lg:col-span-7">
          <ReminderList
            priorityLabel={{ high: "High", medium: "Medium", low: "Low" }}
            items={[
              { id: "1", title: "No reply for 7 days · Example platform", sub: "Sent on 3 Nov.", priority: "high", due: "Today", done: false },
              { id: "2", title: "Prepare qualification test", sub: "Academy module 12", priority: "medium", due: "Tomorrow", done: false },
              { id: "3", title: "Update CV with the SOJI certificate", sub: "Done on 8 Nov", priority: "low", due: "", done: true },
            ]}
          />
        </CardShell>
        <CardShell title="Calendar" className="lg:col-span-4">
          <MiniCalendar
            today="2026-11-10"
            locale="en"
            filters={[{ key: "all", label: "All" }, { key: "INTERVIEW", label: "Interviews" }, { key: "TEST", label: "Tests" }]}
            labels={{ prev: "Previous month", next: "Next month", empty: "Nothing on this day." }}
            events={[
              { id: "e1", date: "2026-11-10", title: "Interview · Example", sub: "15:30 · video call", kind: "INTERVIEW", kindLabel: "Interview", tone: "info" },
              { id: "e2", date: "2026-11-12", title: "Qualification test · Example", sub: "deadline 23:59", kind: "TEST", kindLabel: "Test", tone: "warning" },
            ]}
          />
        </CardShell>
        <CardShell title="Application history" className="lg:col-span-8">
          <Timeline
            labels={{ inProgress: "In progress", done: "Completed", hidden: "{n} items hidden" }}
            visibleDone={2}
            items={[
              { id: "t1", title: "Interview scheduled", meta: "Video call", at: "Today", state: "current" },
              { id: "t2", title: "Qualification test", at: "8 Nov", state: "todo" },
              { id: "t3", title: "Applied", at: "3 Nov", state: "done" },
              { id: "t4", title: "CV version linked", at: "3 Nov", state: "done" },
              { id: "t5", title: "Saved from Market Match", at: "2 Nov", state: "done" },
            ]}
          />
        </CardShell>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <BalanceTile cents={81250} currency="USD" caption="USD · 4 platforms" href="#" locale="en" />
        <BalanceTile cents={21000} currency="EUR" caption="EUR · 1 platform" href="#" locale="en" />
        <BalanceTile cents={0} currency="GBP" caption="GBP" locale="en" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <CardShell title="Transactions" bodyClassName="p-0" className="lg:col-span-8">
          <TxList
            locale="en"
            empty="Nothing here yet."
            tabs={[
              { key: "paid", label: "Paid", items: [
                { id: "x1", date: "9 Nov 2026", title: "Example platform · AI Trainer", sub: "12.5 h · $22.00/h · PayPal", cents: 27500, currency: "USD", href: "#" },
                { id: "x2", date: "5 Nov 2026", title: "PayPal fee", sub: "Expense · fees", cents: -960, currency: "EUR", href: "#" },
              ] },
              { key: "pending", label: "Pending", items: [] },
              { key: "exp", label: "Expenses", items: [] },
            ]}
          />
        </CardShell>
        <div className="grid gap-4 lg:col-span-4">
          <CardShell title="Exchange rate" subtitle="ECB · sample">
            <FxChart
              base="USD"
              quote="EUR"
              locale="en"
              rateLabel="on"
              initialRange="30"
              ranges={[{ key: "7", label: "7D", days: 7 }, { key: "30", label: "30D", days: 30 }, { key: "90", label: "90D", days: 90 }]}
              points={Array.from({ length: 90 }, (_, i) => ({ date: `d${i + 1}`, rate: 0.92 + 0.02 * Math.sin(i / 9) }))}
            />
          </CardShell>
          <CardShell title="Paid vs pending">
            <ThinBars paidCents={96200} pendingCents={41800} currency="EUR" locale="en" labels={{ paid: "Paid", pending: "Pending", total: "this month" }} />
          </CardShell>
        </div>
      </div>

      <EmptyState icon={<KanbanSquare />} title="No applications yet." body="Add the first one, or press “I applied” on a job." action={<Button>Add application</Button>} />

      <LockedPreview title="Organise your applications" body="Status per job, a reminder after 7 days without reply, interviews in the calendar." cta="Start 7 days free" href="#" note="Then €19/month. Cancel in 2 clicks.">
        <CardShell title="Example" bodyClassName="p-0">
          {["Example · AI Trainer", "Example · Response rating", "Example · Annotation", "Example · Translation"].map((t) => (
            <div key={t} className="flex items-center gap-3 border-b px-5 py-3.5 last:border-0">
              <span className="grid size-10 place-items-center rounded-lg bg-muted">–</span>
              <span className="flex-1">{t}</span>
              <Pill tone="info">Interview</Pill>
            </div>
          ))}
        </CardShell>
      </LockedPreview>
    </div>
    </KitSwitch>
  );
}
