/** A linear progress bar. `value` and `max` are real counts, so the label can say "2 of 3". */
export function ProgressBar({ value, max, label, className = "" }: { value: number; max: number; label: string; className?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-line ${className}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** One segment per step, filled when done: the module at a glance. */
export function SegmentedProgress({ done, total, label }: { done: boolean[]; total: number; label: string }) {
  return (
    <div className="flex gap-1.5" role="progressbar" aria-valuenow={done.filter(Boolean).length} aria-valuemin={0} aria-valuemax={total} aria-label={label}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-2 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none ${done[i] ? "bg-success" : "bg-line"}`} />
      ))}
    </div>
  );
}
