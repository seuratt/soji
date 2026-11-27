/**
 * Dinheiro › Movimentos (APP-527, PLANO §6 Dinheiro): pure helpers for the transactions list.
 *
 * - Period (`?p=`): a month "YYYY-MM" or a year "YYYY"; anything else falls back to the current month (account zone).
 * - Type (`?t=`): all | paid | pending | expense (client-side filter of the period's rows).
 * - Rows are grouped by day, newest first; inside a day the newest created first.
 * - The value shown is in the account's base currency (the rate frozen when the entry was saved). An entry without a
 *   base value ("sem câmbio") shows its original amount and a warn hint, and the Summary links here (APP-526 I2).
 */
export type MovementType = "all" | "paid" | "pending" | "expense";
export const MOVEMENT_TYPES: readonly MovementType[] = ["all", "paid", "pending", "expense"] as const;

export type MovementPeriod = { kind: "month"; value: string } | { kind: "year"; value: string };

export type Movement = {
  id: string;
  kind: "INCOME" | "EXPENSE";
  status: "PAID" | "PENDING";
  /** YYYY-MM-DD */
  date: string;
  platform: string | null;
  project: string | null;
  category: string | null;
  amountCents: number;
  currency: string;
  /** In the account's current base currency; null when the entry has no rate (or was saved in another base). */
  amountBaseCents: number | null;
  hours: number | null;
  workId: string | null;
  createdAt: string;
  /** In a closed monthly check: cannot be edited or deleted. */
  locked: boolean;
};

export function parsePeriod(raw: string | string[] | undefined | null, currentMonth: string): MovementPeriod {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return { kind: "month", value: v };
  if (v && /^\d{4}$/.test(v)) return { kind: "year", value: v };
  return { kind: "month", value: currentMonth };
}

export function parseMovementType(raw: string | string[] | undefined | null): MovementType {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (MOVEMENT_TYPES as readonly string[]).includes(v ?? "") ? (v as MovementType) : "all";
}

export const shiftMonth = (ym: string, by: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

/** [from, to) as dates for the database query. */
export function periodRange(p: MovementPeriod): { from: Date; to: Date } {
  if (p.kind === "year") return { from: new Date(`${p.value}-01-01T00:00:00Z`), to: new Date(`${Number(p.value) + 1}-01-01T00:00:00Z`) };
  return { from: new Date(`${p.value}-01T00:00:00Z`), to: new Date(`${shiftMonth(p.value, 1)}-01T00:00:00Z`) };
}

export function matchesType(m: Pick<Movement, "kind" | "status">, t: MovementType): boolean {
  if (t === "all") return true;
  if (t === "expense") return m.kind === "EXPENSE";
  if (m.kind !== "INCOME") return false;
  return t === "paid" ? m.status === "PAID" : m.status === "PENDING";
}

export type MovementDay<T extends Movement = Movement> = { date: string; rows: T[] };

export function groupByDay<T extends Movement>(rows: T[]): MovementDay<T>[] {
  const sorted = [...rows].sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
  const days: MovementDay<T>[] = [];
  for (const r of sorted) {
    const last = days.at(-1);
    if (last && last.date === r.date) last.rows.push(r);
    else days.push({ date: r.date, rows: [r] });
  }
  return days;
}

/** Signed value for the list: + income (paid or pending), − expense; base currency when known, else the original. */
export function movementValue(m: Pick<Movement, "kind" | "amountCents" | "currency" | "amountBaseCents">, base: string): { cents: number; currency: string; converted: boolean } {
  const known = m.amountBaseCents != null;
  const cents = known ? m.amountBaseCents! : m.amountCents;
  return { cents: m.kind === "EXPENSE" ? -cents : cents, currency: known ? base : m.currency, converted: known };
}

/** Icon/tone of the row: entry (paid income), pending (clock, warn), expense (neutral). */
export function movementTone(m: Pick<Movement, "kind" | "status">): "in" | "pending" | "out" {
  if (m.kind === "EXPENSE") return "out";
  return m.status === "PENDING" ? "pending" : "in";
}

/** Pending incomes still to confirm against the platform's statement (first line of the list). */
export const pendingCount = (rows: Pick<Movement, "kind" | "status">[]) => rows.filter((r) => r.kind === "INCOME" && r.status === "PENDING").length;

/** Paid entries without a base value: shown with "sem câmbio" (warn). */
export const missingFx = (m: Pick<Movement, "status" | "amountBaseCents">) => m.amountBaseCents == null;
