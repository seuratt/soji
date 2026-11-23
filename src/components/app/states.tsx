import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/** Screen with no data yet: one icon, one sentence, one action (DS16). */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid place-items-center rounded-xl border border-dashed bg-card px-6 py-12 text-center", className)}>
      <div className="flex max-w-sm flex-col items-center">
        <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground [&>svg]:size-5" aria-hidden>
          {icon}
        </span>
        <p className="mt-3 font-medium">{title}</p>
        {body && <p className="mt-1 text-sm text-muted-foreground">{body}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}

/**
 * Locked paid feature on the free plan (DS15): the real layout with sample content, blurred and inert, under a centred card
 * with one call to action. The sample must be marked as an example (no fake data presented as real).
 */
export function LockedPreview({
  title,
  body,
  cta,
  href,
  note,
  children,
}: {
  title: string;
  body: string;
  cta: string;
  href: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid overflow-hidden rounded-xl">
      <div className="pointer-events-none select-none blur-[5px] [grid-area:1/1]" aria-hidden inert>
        {children}
      </div>
      <div className="z-10 grid place-items-center bg-background/30 p-4 [grid-area:1/1]">
        <div className="w-full max-w-xs rounded-xl border bg-card p-5 text-center shadow-sm">
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-brand-soft text-brand">
            <Lock className="size-4" aria-hidden />
          </span>
          <h2 className="mt-3 text-base font-semibold">{title}</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
          <Link href={href} className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-button font-medium text-white hover:bg-brand-button/90">
            {cta}
          </Link>
          {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
        </div>
      </div>
    </div>
  );
}

const PILL = {
  neutral: "bg-muted text-muted-foreground",
  brand: "bg-brand-soft text-brand",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
  info: "bg-info-soft text-info",
} as const;
export type PillTone = keyof typeof PILL;

/** Status label for the app (colour never alone: always text, optionally an icon). */
export function Pill({ tone = "neutral", icon, children, className }: { tone?: PillTone; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-px text-xs font-medium whitespace-nowrap [&>svg]:size-3", PILL[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
