/** A role shows "verified" only while its last check is recent; an old check must not claim freshness. */
const MAX_AGE_HOURS = 48;

/** Localised "5 hours ago" for a recent verification, or null when it is missing or too old. */
export function verifiedWhen(verifiedAt: Date | null | undefined, locale: string, now = new Date()) {
  if (!verifiedAt) return null;
  const hours = (now.getTime() - verifiedAt.getTime()) / 3_600_000;
  if (hours < 0 || hours > MAX_AGE_HOURS) return null;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (hours < 1) return rtf.format(-Math.max(1, Math.round(hours * 60)), "minute");
  return rtf.format(-Math.floor(hours), "hour");
}
