const STOP = new Set(
  "a an and the of for to in at on with or remote job jobs role roles senior junior lead work working worker expert specialist manager".split(" "),
);

/**
 * A LinkedIn Jobs search the person opens themselves. We never fetch LinkedIn: this only builds a link.
 * Keywords are cut to 6 meaningful terms; f_WT=2 is LinkedIn's "remote" filter.
 */
export function linkedinSearchUrl(o: { keywords: string[]; countryName?: string; remote?: boolean }): string {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const phrase of o.keywords) {
    for (const w of phrase.split(/\s+/)) {
      const clean = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#.]+$/gu, "");
      const key = clean.toLowerCase();
      if (clean.length < 2 || STOP.has(key) || seen.has(key)) continue;
      seen.add(key);
      terms.push(clean);
    }
  }
  const params = new URLSearchParams({ keywords: terms.slice(0, 6).join(" ") });
  if (o.countryName) params.set("location", o.countryName);
  if (o.remote !== false) params.set("f_WT", "2");
  return `https://www.linkedin.com/jobs/search/?${params.toString()}`;
}
