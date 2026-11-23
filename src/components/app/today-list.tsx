import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type TodayItem = { id: string; title: string; sub?: string; when?: string; href: string; cta: string; tone: "brand" | "warning" | "neutral" };

const DOT = { brand: "bg-brand", warning: "bg-chart-4", neutral: "bg-muted-foreground/50" } as const;

/** "Today" on Home (council 2026-11-18, Sutherland): a short list of things to do, each one a link, instead of a wall of numbers. */
export function TodayList({ items }: { items: TodayItem[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {items.map((it) => (
        <li key={it.id}>
          <Link href={it.href} className="group flex items-center gap-3 px-5 py-3.5 hover:bg-muted/50">
            <span className={cn("size-2 shrink-0 rounded-full", DOT[it.tone])} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{it.title}</span>
              {(it.sub || it.when) && (
                <span className="block text-xs text-muted-foreground">
                  {it.when && <span className="font-medium text-foreground/80">{it.when}</span>}
                  {it.when && it.sub && " · "}
                  {it.sub}
                </span>
              )}
            </span>
            <span className="hidden shrink-0 text-sm text-brand sm:inline">{it.cta}</span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
