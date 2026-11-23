export function OrbitRings() {
  const radii = [46, 60, 74, 88];

  return (
    <div className="relative mx-auto h-48 w-48 shrink-0 sm:h-60 sm:w-60">
      <svg viewBox="0 0 200 200" className="orbit-spin absolute inset-0 h-full w-full">
        {radii.map((r) => (
          <circle
            key={r}
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
            strokeDasharray="1.5 4"
          />
        ))}
      </svg>
      <span className="absolute left-[68%] top-[26%] h-1.5 w-1.5 rounded-full bg-white" />
      <span className="absolute left-[74%] top-[33%] h-1 w-1 rounded-full bg-white/80" />
      <span className="absolute left-[62%] top-[20%] h-[3px] w-[3px] rounded-full bg-white/60" />
    </div>
  );
}
