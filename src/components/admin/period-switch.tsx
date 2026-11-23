import Link from "next/link";
import { cn } from "@/lib/utils";

export const PERIODS = [7, 28, 90] as const;
export type Period = (typeof PERIODS)[number];

export function parsePeriod(v: string | string[] | undefined, fallback: Period = 7): Period {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return (PERIODS as readonly number[]).includes(n) ? (n as Period) : fallback;
}

/** Segmented period picker made of plain links (`?days=7|28|90`), so it works without client JS. */
export function PeriodSwitch({ current, basePath, param = "days" }: { current: number; basePath: string; param?: string }) {
  return (
    <nav aria-label="Period" className="inline-flex rounded-lg bg-muted p-0.5 text-sm">
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={`${basePath}?${param}=${p}`}
          aria-current={p === current ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-1 font-medium text-muted-foreground transition-colors hover:text-foreground",
            p === current && "bg-background text-foreground shadow-sm",
          )}
        >
          {p} days
        </Link>
      ))}
    </nav>
  );
}
