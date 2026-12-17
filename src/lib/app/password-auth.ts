import type { AppSettings } from "@/lib/app/settings";

/**
 * Password sign-up and login (Pedro 17/12: every e-mail code costs a send, and the code login sends one at every entry).
 * - on: sign-up is name + e-mail + password with a confirmation link (1 e-mail); login is e-mail + password (0 e-mails).
 * - preview: the same, only on pages opened with `?pw=1` (to try it in production before everyone).
 * - off: the e-mail code, as since 13/12.
 * Development: `?pw=1|0` or SOJI_DEV_PASSWORD_AUTH=on.
 */
export function passwordAuthOn(settings: Pick<AppSettings, "passwordAuth">, opts: { query?: string | null; env?: string } = {}): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && (opts.query === "1" || opts.query === "0")) return opts.query === "1";
  if (env === "development" && process.env.SOJI_DEV_PASSWORD_AUTH === "on") return true;
  if (settings.passwordAuth === "on") return true;
  return settings.passwordAuth === "preview" && opts.query === "1";
}

/** `?pw=` of a search-params object (first value). */
export const pwQuery = (v: string | string[] | undefined): string | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
