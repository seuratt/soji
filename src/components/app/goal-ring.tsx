import { cn } from "@/lib/utils";

/**
 * Ring with a percentage in the middle ("Your target is incomplete 48%" reference; monthly income goal, profile completeness).
 * The number is always printed: the ring is decoration for sighted users.
 */
export function GoalRing({ percent, size = 64, label, className, suffix = "%" }: { percent: number; size?: number; label?: string; className?: string; /** Printed after the number ("%" by default; "" for a score out of 100). */ suffix?: string }) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  const stroke = Math.max(5, Math.round(size / 9));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} role="img" aria-label={label ?? `${p}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p / 100)}
          className="stroke-brand transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-[13px] font-semibold tabular-nums" style={{ fontSize: Math.max(10, Math.round(size / 5)) }}>
        {p}
        {suffix}
      </span>
    </span>
  );
}
