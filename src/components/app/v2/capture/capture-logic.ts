/**
 * Pure rules of the quick capture dialog (APP-513), kept apart so they are testable without React or the server.
 */
export type CaptureType = "ganho" | "horas" | "candidatura" | "lembrete";
export const CAPTURE_TYPES: CaptureType[] = ["ganho", "horas", "candidatura", "lembrete"];

export type CaptureAccess = {
  plan: { paid: boolean; readOnly: boolean };
  can: { finance: boolean; applications: boolean; reminders: boolean };
  applications: { active: number; limit: number | null };
};

/** Why a type cannot be used right now, or null when it can. */
export function lockReason(type: CaptureType, a: CaptureAccess | null): "pro" | "readOnly" | "limit" | null {
  if (!a) return null; // still loading: the form shows, saving waits for the context
  const allowed = type === "candidatura" ? a.can.applications : type === "lembrete" ? a.can.reminders : a.can.finance;
  if (!allowed) return a.plan.readOnly ? "readOnly" : "pro";
  if (type === "candidatura" && a.applications.limit != null && a.applications.active >= a.applications.limit) return "limit";
  return null;
}

/** "1 234,50", "1,234.50", "12.5", "12,5" → number; null when not a positive amount. */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/\s| | /g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // The later separator is the decimal one.
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma > -1) {
    s = /,\d{3}$/.test(s) && s.indexOf(",") !== lastComma ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 10_000_000 ? n : null;
}

/** YYYY-MM-DD plus `days`, in UTC (the date strings carry no time zone). */
export function addDays(ymd: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return "";
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Next Monday after `ymd` (never the same day). */
export function nextMonday(ymd: string): string {
  const dow = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  return addDays(ymd, ((8 - dow) % 7) || 7);
}

/** true when this save took the month's paid total from below the goal to at or above it. */
export function crossedGoal(before: { targetCents: number; paidCents: number } | null, after: { targetCents: number; paidCents: number } | null): boolean {
  if (!before || !after || before.targetCents <= 0) return false;
  return before.paidCents < before.targetCents && after.paidCents >= after.targetCents;
}

export type ServerError = "signed_out" | "forbidden" | "not_found" | "invalid" | "free_limit" | "rate_limited" | "date_future_paid" | "date_too_far" | "date_too_old";
export type ErrorKey = "signedOut" | "forbidden" | "notFound" | "invalid" | "freeLimit" | "rateLimited" | "dateFuturePaid" | "dateTooFar" | "dateOld" | "generic";
const ERROR_KEYS: Record<ServerError, ErrorKey> = {
  signed_out: "signedOut",
  forbidden: "forbidden",
  not_found: "notFound",
  invalid: "invalid",
  free_limit: "freeLimit",
  rate_limited: "rateLimited",
  date_future_paid: "dateFuturePaid",
  date_too_far: "dateTooFar",
  date_too_old: "dateOld",
};
export function errorKey(e: string | undefined): ErrorKey {
  return (e && ERROR_KEYS[e as ServerError]) || "generic";
}

/** The type to open with: the asked one, else the last used (if still known), else "ganho". */
export function initialType(asked: CaptureType | undefined, last: string | null): CaptureType {
  if (asked) return asked;
  return CAPTURE_TYPES.includes(last as CaptureType) ? (last as CaptureType) : "ganho";
}

/**
 * The type actually shown once the plan is known (APP-513 review): a type asked by a screen stays (it explains its lock);
 * otherwise (N, the + button, the last type used) a locked type gives way to the first one the plan allows.
 */
export function resolveType(type: CaptureType, asked: boolean, a: CaptureAccess | null): CaptureType {
  if (asked || !a || !lockReason(type, a)) return type;
  return CAPTURE_TYPES.find((t) => !lockReason(t, a)) ?? type;
}

/**
 * Date rules of the form, mirroring the server (`src/lib/app/date-guards.ts`; product decision 26/11/2026). Returns the
 * error key or null. Paid earnings and hours: today or earlier (10 years back at most). Pending earnings: up to 365 days
 * ahead. One-off reminders: today or later.
 */
export function dateError(
  type: CaptureType,
  ymd: string,
  today: string,
  status: "PAID" | "PENDING" = "PAID",
): "required" | "dateFuture" | "dateFuturePaid" | "dateTooFar" | "dateOld" | "datePast" | null {
  if (!ymd) return "required";
  if (type === "lembrete") return ymd < today ? "datePast" : null;
  if (type === "ganho" || type === "horas") {
    if (ymd < addDays(today, -3650)) return "dateOld";
    if (type === "ganho" && status === "PENDING") return ymd > addDays(today, 365) ? "dateTooFar" : null;
    if (ymd > today) return type === "ganho" ? "dateFuturePaid" : "dateFuture";
  }
  return null;
}

/** Latest date the form offers for a type (input `max`). */
export function maxDate(type: CaptureType, today: string, status: "PAID" | "PENDING" = "PAID"): string | undefined {
  if (type === "ganho") return status === "PENDING" ? addDays(today, 365) : today;
  if (type === "horas") return today;
  return undefined;
}
