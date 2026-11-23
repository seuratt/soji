import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  headerContent?: React.ReactNode;
  ariaSort?: "ascending" | "descending";
  cell: (row: T) => React.ReactNode;
  /** Used as the card title on mobile (render this column as the card heading). */
  primary?: boolean;
  /** Right-align on desktop. */
  align?: "right";
  className?: string;
  /** Hide this column in the mobile card. */
  hideOnCard?: boolean;
};

/**
 * shadcn Table on md+ screens; on small screens every row becomes a Card
 * (primary column as title, the rest as label/value pairs, actions at the bottom).
 */
export function ResponsiveTable<T>({
  data,
  columns,
  rowKey,
  actions,
  actionHeader = "Actions",
  empty = "No results.",
  className,
}: {
  data: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  actions?: (row: T) => React.ReactNode;
  actionHeader?: string;
  empty?: string;
  className?: string;
}) {
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const rest = columns.filter((c) => c !== primary && !c.hideOnCard);

  return (
    <div className={className}>
      <div className="hidden overflow-hidden rounded-md border lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key} aria-sort={c.ariaSort} className={cn(c.align === "right" && "text-right", c.className)}>
                  {c.headerContent ?? c.header}
                </TableHead>
              ))}
              {actions && <TableHead className="w-[1%] text-right"><span className="sr-only">{actionHeader}</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length + (actions ? 1 : 0)} className="h-24 text-center text-muted-foreground">
                  {empty}
                </TableCell>
              </TableRow>
            )}
            {data.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((c) => (
                  <TableCell key={c.key} className={cn(c.align === "right" && "text-right", c.className)}>
                    {c.cell(row)}
                  </TableCell>
                ))}
                {actions && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">{actions(row)}</div>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:hidden">
        {data.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">{empty}</CardContent>
          </Card>
        )}
        {data.map((row) => (
          <Card key={rowKey(row)} className="gap-3 py-4">
            <CardContent className="space-y-3 px-4">
              <div className="min-w-0 font-medium">{primary.cell(row)}</div>
              {rest.length > 0 && (
                <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
                  {rest.map((c) => (
                    <div key={c.key} className="contents">
                      <dt className="min-w-0 text-muted-foreground break-words">{c.header}</dt>
                      <dd className="max-w-[60vw] text-right break-words">{c.cell(row)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {actions && <div className="flex flex-wrap justify-end gap-2 border-t pt-3">{actions(row)}</div>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
