import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { InfoPopover } from "./info-popover";

/**
 * Shared KPI tile: label (+ optional ⓘ), big number, optional delta/footer, optional progress.
 * One look for every admin page.
 */
export function KpiCard({
  label,
  value,
  icon,
  info,
  footer,
  progress,
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  info?: React.ReactNode;
  footer?: React.ReactNode;
  progress?: number;
  className?: string;
}) {
  return (
    <Card className={cn("gap-2 p-4", className)}>
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1">
          <span className="truncate">{label}</span>
          {info && <InfoPopover label={`About ${label}`}>{info}</InfoPopover>}
        </span>
        {icon && <span className="shrink-0 [&>svg]:size-4">{icon}</span>}
      </div>
      <div className="text-3xl font-semibold tabular-nums tracking-tight">{value}</div>
      {typeof progress === "number" && <Progress value={Math.min(100, Math.max(0, progress))} className="h-1.5" />}
      {footer && <div className="text-xs text-muted-foreground">{footer}</div>}
    </Card>
  );
}
