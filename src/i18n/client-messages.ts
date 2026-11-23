/**
 * Messages sent to the browser by the site layout's NextIntlClientProvider.
 *
 * Without this the provider serialises every message of the language into each page (about 147 KB on /pro, 82 KB of
 * it the CV Review flow), which delayed the first paint on slow phones (SEO audit 2026-11-16, LCP). Server components
 * read their messages on the server and need nothing here. The CV Review pages get the full set from their own layout
 * (src/app/(site)/[locale]/cv-review/layout.tsx).
 *
 * client-messages.test.ts fails when a component starts using a namespace that is not listed here.
 */

/** Namespaces that components read with the useTranslations hook. */
export const CLIENT_NAMESPACES = [
  "alertCapture",
  "alerts",
  "announce",
  "applyForm",
  "applyPrompt",
  "articleBar",
  "blog",
  "calc",
  "cookies",
  "footer",
  "jobs",
  "nav",
  "openData",
  "pagination",
  "partner",
  "payIndex",
  "platforms",
  "popup",
  "saved",
  "verified",
] as const;

/** The parts of the CV Review texts used outside /cv-review (pop-up, apply prompt, job and blog calls to action). */
export const CV_SITE_KEYS = ["popup", "cta", "jobCta"] as const;

type Messages = Record<string, unknown>;

export function siteClientMessages(all: Messages): Messages {
  const out: Messages = {};
  for (const ns of CLIENT_NAMESPACES) if (ns in all) out[ns] = all[ns];
  const cv = all.cv as Messages | undefined;
  if (cv) out.cv = Object.fromEntries(CV_SITE_KEYS.filter((k) => k in cv).map((k) => [k, cv[k]]));
  return out;
}
