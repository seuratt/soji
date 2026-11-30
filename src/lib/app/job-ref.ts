/**
 * APP-549 · One parser for the row references the App's job list uses everywhere (URL `?job=` / `?cmp=`, saved
 * applications, preparations): a SOJI job slug ("mercor-ai-safety-red-teamer"), a Tech & Startups role ("tech:<slug>")
 * or a Worldwide role ("world:<slug>"). Slugs are lower case, as every source stores them.
 */
export type JobRefSource = "soji" | "tech" | "world";
export type JobRef = { source: JobRefSource; slug: string; ref: string };

const SOJI = /^[a-z0-9][a-z0-9-]{0,190}$/;
const PREFIXED = /^[a-z0-9][a-z0-9-]{0,185}$/;
const PREFIXES: { prefix: string; source: Exclude<JobRefSource, "soji"> }[] = [
  { prefix: "tech:", source: "tech" },
  { prefix: "world:", source: "world" },
];

export function parseJobRef(value: unknown): JobRef | null {
  if (typeof value !== "string" || value.length > 200) return null;
  for (const { prefix, source } of PREFIXES) {
    if (value.startsWith(prefix)) {
      const slug = value.slice(prefix.length);
      return PREFIXED.test(slug) ? { source, slug, ref: value } : null;
    }
  }
  return SOJI.test(value) ? { source: "soji", slug: value, ref: value } : null;
}

export const isJobRef = (value: unknown): value is string => parseJobRef(value) !== null;
