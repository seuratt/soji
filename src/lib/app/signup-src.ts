/** Funnel audit 2026-12-11: the `?src=` of an App sign-up (apply, announce, pro, ...). Only a short slug is kept, never free text. */
export function signupSrc(value: unknown): string | null {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[a-z0-9][a-z0-9_-]{0,23}$/.test(v) ? v : null;
}
