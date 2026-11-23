export const PAGE_SIZE = 24;

export function totalPagesFor(count: number, pageSize = PAGE_SIZE) {
  return Math.max(1, Math.ceil(count / pageSize));
}

/** Parse a page number from a route param; returns null when it is not a valid positive integer. */
export function parsePage(raw: string | undefined): number | null {
  if (raw === undefined) return 1;
  if (!/^\d{1,4}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 ? n : null;
}

export function slicePage<T>(items: T[], page: number, pageSize = PAGE_SIZE) {
  return items.slice((page - 1) * pageSize, page * pageSize);
}

/** Page numbers to render: always first/last, a window around the current page, with gaps as null. */
export function pageWindow(page: number, total: number): (number | null)[] {
  const nums = new Set<number>([1, total, page - 1, page, page + 1]);
  const sorted = [...nums].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}
