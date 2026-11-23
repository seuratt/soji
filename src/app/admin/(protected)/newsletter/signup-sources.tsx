import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import type { SourceRow } from "@/lib/newsletter-stats";

/** Where subscribers come from. The sovereign metric: it does not depend on analytics consent. */
export function SignupSources({ rows: list }: { rows: SourceRow[] }) {
  const sum = (k: "d7" | "d28" | "total") => list.reduce((n, r) => n + r[k], 0);

  return (
    <section className="mb-8 rounded-xl border p-5">
      <h2 className="text-base font-semibold">Subscribers by source</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Where new subscribers signed up, counted in our database (not in analytics, so it includes people who declined cookies).
        Sign-ups before 27 Oct 2026 have no source.
      </p>
      <Table className="mt-3">
        <TableHeader>
          <TableRow>
            <TableHead>Source</TableHead>
            <TableHead>Last 7 days</TableHead>
            <TableHead>Last 28 days</TableHead>
            <TableHead>All time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.map((r) => (
            <TableRow key={r.source}>
              <TableCell className="font-medium">{r.source}</TableCell>
              <TableCell>{r.d7}</TableCell>
              <TableCell>{r.d28}</TableCell>
              <TableCell>{r.total}</TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell className="font-semibold">Total</TableCell>
            <TableCell className="font-semibold">{sum("d7")}</TableCell>
            <TableCell className="font-semibold">{sum("d28")}</TableCell>
            <TableCell className="font-semibold">{sum("total")}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </section>
  );
}
