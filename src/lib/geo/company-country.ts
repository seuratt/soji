import { isoCodes } from "./parse-location";

/**
 * The employer's own country, for one use only: the JobPosting `applicantLocationRequirements` of a remote Worldwide role whose
 * location names no country (Pedro 2026-12-05: Google needs a country for TELECOMMUTE). It is never used for the "Can you apply
 * from your country?" answer, which stays unknown for these roles.
 *
 * Our data has no headquarters, EIN or company-country field (WorldJob, the site schema and the board lists were checked
 * 2026-12-05). What it does have, in order of trust:
 *  1. the source: USAJOBS is the US federal government; a national public job service lists employers of its own country;
 *  2. the employer's own career-site domain when it ends in a country TLD ("careers.acme.de" → DE; generic-use TLDs such as
 *     .io/.co/.ai and ATS hosts are ignored);
 *  3. the main country of the same board's other open, non-remote roles (one company per board on the ATS sources), when at
 *     least 5 are known and 60% share it (boardMajority, read with a capped LIMIT query).
 * None of these: no country, and the page leaves the JobPosting out (it stays indexable).
 */

const SOURCE_COUNTRY: Record<string, string> = {
  usajobs: "US", bundesagentur: "DE", arbetsformedlin: "SE", arbetsformedling: "SE", jobsch: "CH", jobbankca: "CA", jobbank: "CA",
  francetravail: "FR", poleemploi: "FR", vdab: "BE", forem: "BE", actiris: "BE",
};
/** Sources whose `board` is not one employer (aggregators and multi-employer feeds). */
export const MULTI_EMPLOYER_BOARDS = new Set(["stapply", "eures", "usajobs", ...Object.keys(SOURCE_COUNTRY)]);

/** Country TLDs mostly used as generic names. */
const GENERIC_TLD = new Set("io co ai me tv cc ly gg fm so to ws sh ac im la nu vc ag sc gl bz".split(" "));
/** Hosts of ATS and job platforms: their TLD says nothing about the employer. */
const PLATFORM_HOST = /(?:^|\.)(?:greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|workday\.com|workable\.com|smartrecruiters\.com|recruitee\.com|personio\.(?:de|com)|teamtailor\.com|bamboohr\.com|jobvite\.com|icims\.com|taleo\.net|successfactors\.(?:com|eu)|breezy\.hr|jazzhr\.com|join\.com|rippling\.com|dover\.com|eures\.europa\.eu|arbeitsagentur\.de|usajobs\.gov)$/i;

/** Country of a career-site URL by its TLD ("https://jobs.acme.co.uk/…" → GB), or null. */
export function countryOfDomain(url: string | null | undefined): string | null {
  let host = "";
  try {
    host = new URL(url ?? "").hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host || PLATFORM_HOST.test(host)) return null;
  const tld = host.split(".").pop() ?? "";
  if (tld.length !== 2 || GENERIC_TLD.has(tld)) return null;
  const code = tld === "uk" ? "GB" : tld.toUpperCase();
  return isoCodes().has(code) ? code : null;
}

/** The employer's country from the role itself (source, then career-site domain), or null. */
export function companyCountryOf(job: { source: string; url?: string | null; applyUrl?: string | null }): string | null {
  const bySource = SOURCE_COUNTRY[job.source.toLowerCase()];
  if (bySource) return bySource;
  return countryOfDomain(job.url) ?? countryOfDomain(job.applyUrl);
}

/** The country most of a board's roles are in, when clear: at least `min` known and `share` of them in one country. */
export function boardMajority(countries: string[], { min = 5, share = 0.6 } = {}): string | null {
  const known = countries.filter((c) => /^[A-Z]{2}$/.test(c));
  if (known.length < min) return null;
  const count = new Map<string, number>();
  for (const c of known) count.set(c, (count.get(c) ?? 0) + 1);
  const [best, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return n / known.length >= share ? best : null;
}

type RawDb = { $queryRawUnsafe<T = unknown>(q: string, ...v: unknown[]): Promise<T> };
/** Main country of a board's other open on-site/hybrid roles (board index, 200 rows, 2 s cap on MariaDB). */
export async function boardCountry(db: RawDb, board: string, { mariadb = true } = {}): Promise<string | null> {
  if (!board || MULTI_EMPLOYER_BOARDS.has(board.toLowerCase())) return null;
  const sql = "SELECT `country` FROM `WorldJob` WHERE `board` = ? AND `closedAt` IS NULL AND `workMode` <> 'remote' AND `country` <> '' LIMIT 200";
  const rows = await db.$queryRawUnsafe<{ country: string }[]>(mariadb ? `SET STATEMENT max_statement_time=2 FOR ${sql}` : sql, board);
  return boardMajority(rows.map((r) => r.country));
}
