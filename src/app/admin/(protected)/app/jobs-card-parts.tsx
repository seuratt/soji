/** Shared pieces of the Tech & Startups and Worldwide cards, so both read the same way side by side. */

const when = (d: Date | null) => (d ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(d) : "nunca");

/** The three numbers to compare between the two sections, in the same order in both cards. */
export function BigStats({ items }: { items: { label: string; value: React.ReactNode; note?: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-3 gap-4">
      {items.map((x) => (
        <div key={x.label} className="grid content-start gap-0.5">
          <dt className="text-sm text-muted-foreground">{x.label}</dt>
          <dd className="text-2xl font-semibold tabular-nums tracking-tight">{x.value}</dd>
          {x.note && <dd className="text-xs text-muted-foreground">{x.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Label/value rows for the secondary facts. */
export function Facts({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid gap-1.5 border-t pt-3 text-sm">
      {items.map((x) => (
        <div key={x.label} className="flex flex-wrap justify-between gap-x-4">
          <dt className="text-muted-foreground">{x.label}</dt>
          <dd className="text-right font-medium tabular-nums">{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Last full pass per source, as a compact two-column list instead of one long line. */
export function PassList({ states }: { states: { source: string; lastPassAt: Date | null }[] }) {
  return (
    <div className="grid gap-1.5 border-t pt-3 text-sm">
      <p className="text-muted-foreground">Última passagem completa</p>
      {states.length ? (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          {states.map((s) => (
            <li key={s.source} className="flex justify-between gap-3">
              <span className="capitalize">{s.source}</span>
              <span className="tabular-nums text-muted-foreground">{when(s.lastPassAt)}</span>
            </li>
          ))}
        </ul>
      ) : <p>nunca</p>}
    </div>
  );
}

export { when as lisbonWhen };
