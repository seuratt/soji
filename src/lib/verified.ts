/** A role shows "verified" only while its last check is recent; an old check must not claim freshness. */
const MAX_AGE_HOURS = 48;

/** Localised "5 hours ago" for a recent verification, or null when it is missing or too old. */
export function verifiedWhen(verifiedAt: Date | string | null | undefined, locale: string, now = new Date()) {
  if (!verifiedAt) return null;
  if (typeof verifiedAt === "string") verifiedAt = new Date(verifiedAt);
  const hours = (now.getTime() - verifiedAt.getTime()) / 3_600_000;
  if (hours < 0 || hours > MAX_AGE_HOURS) return null;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (hours < 1) return rtf.format(-Math.max(1, Math.round(hours * 60)), "minute");
  return rtf.format(-Math.floor(hours), "hour");
}

/**
 * "05/12": the day of the last check, always shown (Onda 1, 2026-12-08: "verificada a DD/MM"). Day before month in every
 * language (English uses en-GB). Fixed time zone so the server and the browser print the same day.
 */
export function verifiedOn(verifiedAt: Date | string | null | undefined, locale: string) {
  if (!verifiedAt) return null;
  const d = verifiedAt instanceof Date ? verifiedAt : new Date(verifiedAt);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" }).format(d);
}
