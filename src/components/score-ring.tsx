/** Circular score gauge. Colour comes from the theme (currentColor), never a literal. */
export function ScoreRing({ score, size = 160, label }: { score: number; size?: number; label?: string }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label ?? `${pct}/100`} className="text-accent">
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="10" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`}
        transform="rotate(-90 60 60)"
      />
    </svg>
  );
}
