import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { CardShell } from "./card-shell";

/** Delta pill: green up, red down. The sign and the arrow carry the meaning too, never colour alone. */
export function DeltaPill({ value, suffix = "", invert = false }: { value: number; suffix?: string; invert?: boolean }) {
  const up = value >= 0;
  const good = invert ? !up : up;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-1.5 text-xs font-medium tabular-nums",
        good ? "border-success/40 bg-success-soft text-success" : "border-destructive/40 bg-destructive-soft text-destructive",
      )}
    >
      <Icon className="size-3" aria-hidden />
      <span>
        {up ? "+" : "−"}
        {Math.abs(value)}
        {suffix}
      </span>
    </span>
  );
}

/** Headline number with label, circled icon and an optional delta + caption (APP_DESIGN_SYSTEM §4 KpiTile, DS9). */
export function KpiTile({
  label,
  value,
  icon,
  delta,
  caption,
  children,
}: {
  label: string;
  value?: React.ReactNode;
  icon?: React.ReactNode;
  delta?: React.ReactNode;
  caption?: React.ReactNode;
  /** Replaces the value block (e.g. a GoalRing). */
  children?: React.ReactNode;
}) {
  return (
    <CardShell title={label} icon={icon} titleClassName="hyphens-auto break-words">
      {children ?? (
        <>
          <div className="text-[28px] leading-9 font-semibold tracking-tight tabular-nums md:text-[32px] md:leading-10">{value}</div>
          {(delta || caption) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {delta}
              {caption && <span>{caption}</span>}
            </div>
          )}
        </>
      )}
    </CardShell>
  );
}
