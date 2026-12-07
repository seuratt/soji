import { isoCodes } from "./parse-location";
import { worldJobGeo } from "./job-geo";
import { SUSPICIOUS_COUNTRIES } from "./guard";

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
/**
 * The country of one of the board's rows as the role page reads it (job-geo: the stored code unless its text shows it was
 * misread), and never a guarded code: "Vienna, VA" stored as Vatican City counts as the US, and a code the guard watches
 * (VA, NC, AZ…) does not count at all, so it can never become the employer's country (QA B round 3: greenhouse board
 * stored VA 9 / US 1 gave remote roles "Vatican City").
 */
export function boardRowCountry(r: { country: string; location: string; workMode: string }): string | null {
  const c = worldJobGeo({ location: r.location ?? "", country: r.country, countries: JSON.stringify([r.country]), workMode: r.workMode }).country;
  return c && !SUSPICIOUS_COUNTRIES.has(c) ? c : null;
}

/** Main country of a board's other open on-site/hybrid roles (board index, 200 rows, 2 s cap on MariaDB). */
export async function boardCountry(db: RawDb, board: string, { mariadb = true } = {}): Promise<string | null> {
  if (!board || MULTI_EMPLOYER_BOARDS.has(board.toLowerCase())) return null;
  const sql = "SELECT `country`, `location`, `workMode` FROM `WorldJob` WHERE `board` = ? AND `closedAt` IS NULL AND `workMode` <> 'remote' AND `country` <> '' LIMIT 200";
  const rows = await db.$queryRawUnsafe<{ country: string; location: string; workMode: string }[]>(mariadb ? `SET STATEMENT max_statement_time=2 FOR ${sql}` : sql, board);
  const best = boardMajority(rows.map(boardRowCountry).filter((c): c is string => !!c));
  return best && !SUSPICIOUS_COUNTRIES.has(best) ? best : null;
}

/**
 * Per-board memory for boardCountry (QA load review 2026-12-05: role pages are force-dynamic, and the world server fell over
 * twice that week). A board is read at most once per `ttlMs` (24 h, found or not), at most `max` boards are kept (least
 * recently used dropped), the same board is never read twice at once, and only `concurrent` board reads (3: QA B round 3,
 * one slot made pages of uncached boards flap between crawls) run in the whole process: when that slot is taken, when the world store is marked down or when a read takes longer than `timeoutMs`, the
 * page gets null (no JobPosting this time) and nothing is remembered, so a busy pool is never queued on.
 */
export function boardCountryCache(opts: {
  read: (board: string) => Promise<string | null>;
  available?: () => boolean;
  ttlMs?: number;
  max?: number;
  concurrent?: number;
  timeoutMs?: number;
  now?: () => number;
}) {
  const { read, available = () => true, ttlMs = 86_400_000, max = 5000, concurrent = 3, timeoutMs = 2500, now = Date.now } = opts;
  const mem = new Map<string, { at: number; v: string | null }>();
  const inflight = new Map<string, Promise<string | null>>();
  let running = 0;
  const get = async (board: string): Promise<string | null> => {
    if (!board || MULTI_EMPLOYER_BOARDS.has(board.toLowerCase())) return null;
    const hit = mem.get(board);
    if (hit && now() - hit.at < ttlMs) {
      mem.delete(board);
      mem.set(board, hit);
      return hit.v;
    }
    const same = inflight.get(board);
    if (same) return same;
    if (running >= concurrent || !available()) return null;
    running++;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const p = Promise.race([
      read(board).then((v) => {
        mem.delete(board);
        mem.set(board, { at: now(), v });
        while (mem.size > max) mem.delete(mem.keys().next().value as string);
        return v;
      }),
      new Promise<null>((r) => { timer = setTimeout(() => r(null), timeoutMs); }),
    ])
      .catch(() => null)
      .finally(() => {
        clearTimeout(timer);
        running--;
        inflight.delete(board);
      });
    inflight.set(board, p);
    return p;
  };
  return { get, size: () => mem.size };
}
