"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type DayPoint = { date: string; label: string; count: number };

export function DashboardRangeToggle({ value }: { value: number }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={String(value)}
      onValueChange={(v) => {
        if (v) router.push(`${pathname}?range=${v}`);
      }}
      aria-label="Period"
    >
      <ToggleGroupItem value="7">7 days</ToggleGroupItem>
      <ToggleGroupItem value="30">30 days</ToggleGroupItem>
      <ToggleGroupItem value="90">90 days</ToggleGroupItem>
    </ToggleGroup>
  );
}

export function DashboardSparkline({
  data,
  color = "var(--chart-1)",
  label,
}: {
  data: DayPoint[];
  color?: string;
  label: string;
}) {
  const config = { count: { label, color } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="h-10 w-full aspect-auto">
      <AreaChart data={data} margin={{ left: 0, right: 0, top: 2, bottom: 0 }}>
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent hideIndicator labelKey="label" />}
        />
        <Area
          dataKey="count"
          type="monotone"
          stroke="var(--color-count)"
          fill="var(--color-count)"
          fillOpacity={0.15}
          strokeWidth={1.5}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function DashboardAreaChart({ data }: { data: DayPoint[] }) {
  const config = {
    count: { label: "Applications", color: "var(--chart-1)" },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="h-[260px] w-full aspect-auto">
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="dash-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-count)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="var(--color-count)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
        />
        <YAxis
          width={28}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
        <Area
          dataKey="count"
          type="monotone"
          stroke="var(--color-count)"
          fill="url(#dash-fill)"
          strokeWidth={2}
        />
      </AreaChart>
    </ChartContainer>
  );
}

const STATUS_META = {
  NEW: { label: "New", color: "var(--chart-1)" },
  REVIEWED: { label: "Reviewed", color: "var(--chart-2)" },
  CONTACTED: { label: "Contacted", color: "var(--chart-3)" },
  REJECTED: { label: "Rejected", color: "var(--chart-4)" },
  HIRED: { label: "Hired", color: "var(--chart-5)" },
} as const;

export function DashboardStatusChart({
  counts,
}: {
  counts: Record<keyof typeof STATUS_META, number>;
}) {
  const rows = (Object.keys(STATUS_META) as (keyof typeof STATUS_META)[]).map((k) => ({
    key: k,
    label: STATUS_META[k].label,
    count: counts[k],
    fill: STATUS_META[k].color,
  }));
  const config = { count: { label: "Applications" } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="h-[200px] w-full aspect-auto">
      <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 24 }}>
        <CartesianGrid horizontal={false} />
        <YAxis
          dataKey="label"
          type="category"
          tickLine={false}
          axisLine={false}
          width={72}
        />
        <XAxis dataKey="count" type="number" hide />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
        <Bar dataKey="count" radius={4}>
          {rows.map((r) => (
            <Cell key={r.key} fill={r.fill} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

export function DashboardPlatformChart({
  data,
}: {
  data: { name: string; count: number }[];
}) {
  const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];
  const rows = data.map((d, i) => ({ ...d, fill: colors[i % colors.length] }));
  const config = Object.fromEntries(
    rows.map((r) => [r.name, { label: r.name, color: r.fill }]),
  ) satisfies ChartConfig;
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <ChartContainer config={config} className="mx-auto h-[200px] w-full aspect-auto">
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="name" />} />
        <Pie
          data={total === 0 ? [{ name: "None", count: 1, fill: "var(--muted)" }] : rows}
          dataKey="count"
          nameKey="name"
          innerRadius={48}
          outerRadius={72}
          strokeWidth={2}
        />
        <ChartLegend content={<ChartLegendContent nameKey="name" />} />
      </PieChart>
    </ChartContainer>
  );
}

export function DashboardTopJobs({
  rows,
}: {
  rows: { id: string; title: string; company: string; count: number }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id} className="min-w-0">
          <div className="flex items-center justify-between gap-3 text-sm">
            <Link
              href={`/admin/jobs/${r.id}/edit`}
              className="min-w-0 truncate font-medium hover:underline"
              title={`${r.title} · ${r.company}`}
            >
              {r.title}
              <span className="ml-1.5 font-normal text-muted-foreground">{r.company}</span>
            </Link>
            <span className="shrink-0 tabular-nums text-muted-foreground">{r.count}</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[var(--chart-1)]"
              style={{ width: `${(r.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
