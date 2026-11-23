import Link from "next/link";
import { cn } from "@/lib/utils";

/** Two sibling pages shown as tabs (Applications | My work, spec 2026-11-12 §5). Plain links: each tab is its own page. */
export function SectionTabs({ items, current }: { items: { key: string; href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Sections" className="inline-flex max-w-full gap-0.5 self-start overflow-x-auto rounded-lg bg-muted p-[3px]">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={cn("inline-flex min-h-9 shrink-0 items-center rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground", t.key === current && "bg-card text-foreground shadow-xs")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
