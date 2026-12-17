import { sourceIdRange } from "@/lib/world/db";
import { wdb } from "./db";
import { qualified, storeWorldRole, type StoreOutcome, type WorkMode } from "./store";
import { countryCode } from "@/lib/location";

/**
 * USAJOBS (U.S. federal government roles) for Worldwide Jobs, through the official search API (developer.usajobs.gov; key
 * requested by Pedro on 2026-11-30, terms accepted by him). Measured 2026-11-30: 14,454 open announcements, 7,854 of them open
 * to the public (the rest only take current federal staff or other closed groups, so they are left out).
 *
 * One pass reads every page of the public search (500 roles per page, one request at a time) and stores each role with
 * storeWorldRole, so a role that is also on an employer's own board is kept once. A pass starts every PASS_EVERY_MS and spreads
 * over as many cron slices as it needs (next page in WorldCrawlState "usajobs"). When every page of a pass was read, stored
 * USAJOBS roles the pass did not see are closed: the API is the source of truth and drops a role when its announcement closes.
 *
 * Every request carries the key and the e-mail it was issued to (the API's rule); both come from env (USAJOBS_API_KEY,
 * USAJOBS_EMAIL) and the source stays off without them.
 */
export const SOURCE = "usajobs";
const STATE = "usajobs";
export const PASS_EVERY_MS = 20 * 3_600_000;
export const PAGE_SIZE = 500;
/** The API returns at most 10,000 rows per search; above that the pass splits the search by department. */
const SEARCH_CAP = 10_000;
/** Department codes (codelist/agencysubelements ParentCode, 2026-11-30), used only when one search would pass the cap. */
export const DEPARTMENTS = ["AF", "AG", "AH", "AR", "CM", "DD", "DJ", "DL", "DN", "ED", "EOP", "FQ", "GS", "HE", "HS", "HU", "IN", "JL", "LL", "NN", "NV", "OT", "ST", "TD", "TR", "VA"];

export const usajobsEnabled = () => Boolean(process.env.USAJOBS_API_KEY && process.env.USAJOBS_EMAIL);

type Remuneration = { MinimumRange?: string; MaximumRange?: string; RateIntervalCode?: string };
type Place = { LocationName?: string; CountryCode?: string; CityName?: string };
export type UsaJob = {
  MatchedObjectId: string;
  MatchedObjectDescriptor: {
    PositionTitle: string;
    PositionURI: string;
    ApplyURI?: string[];
    PositionLocationDisplay?: string;
    PositionLocation?: Place[];
    OrganizationName?: string;
    DepartmentName?: string;
    QualificationSummary?: string;
    PositionRemuneration?: Remuneration[];
    PublicationStartDate?: string;
    ApplicationCloseDate?: string;
    UserArea?: { Details?: {
      JobSummary?: string; MajorDuties?: string[] | string; Education?: string; Requirements?: string; KeyRequirements?: string[];
      HiringPathDisplay?: string[]; SecurityClearance?: string; TeleworkEligible?: boolean; RemoteIndicator?: boolean;
    } };
  };
};
export type UsaPage = { ok: true; total: number; items: UsaJob[] } | { ok: false; reason: string };
/** `pageSize` is the number of roles the search answers per page (PAGE_SIZE for the real API). */
export type UsaDeps = { search: (params: Record<string, string>) => Promise<UsaPage>; pageSize: number };

export const defaultUsaDeps: UsaDeps = {
  pageSize: PAGE_SIZE,
  async search(params) {
    const qs = new URLSearchParams({ HiringPath: "public", ResultsPerPage: String(PAGE_SIZE), ...params });
    try {
      const res = await fetch(`https://data.usajobs.gov/api/search?${qs}`, {
        headers: { Host: "data.usajobs.gov", "User-Agent": process.env.USAJOBS_EMAIL ?? "", "Authorization-Key": process.env.USAJOBS_API_KEY ?? "" },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) return { ok: false, reason: `http ${res.status}` };
      const r = (await res.json()) as { SearchResult?: { SearchResultCountAll?: number; SearchResultItems?: UsaJob[] } };
      return { ok: true, total: Number(r.SearchResult?.SearchResultCountAll ?? 0), items: r.SearchResult?.SearchResultItems ?? [] };
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message.slice(0, 120) : "error" };
    }
  },
};

const clean = (s: string | undefined | null) => (s ?? "").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
const isoDay = (s: string | undefined) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
const money = (n: number, abroad: boolean) => `${abroad ? "US$" : "$"}${n.toLocaleString("en-US", { maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0 })}`;
const PERIOD: Record<string, string> = { PA: "year", PH: "hour", PM: "month" };

/**
 * "$93,994–$121,785 per year" from the first pay band; null for pay without a fixed rate (WC) or bi-weekly bands. Federal pay is
 * in U.S. dollars everywhere: roles abroad say "US$" so the salary reader does not take "$" in Hong Kong for HK$.
 */
export function usaSalary(r: Remuneration | undefined, abroad = false): string | null {
  const period = r?.RateIntervalCode ? PERIOD[r.RateIntervalCode] : undefined;
  const min = Number(r?.MinimumRange);
  const max = Number(r?.MaximumRange);
  if (!period || !(min > 0)) return null;
  return max > min ? `${money(min, abroad)}–${money(max, abroad)} per ${period}` : `${money(min, abroad)} per ${period}`;
}

const ACRONYM = new Set(["IT", "HR", "RN", "LPN", "LVN", "EMT", "US", "USA", "VA", "GS", "WG", "WL", "WS", "NF", "TSA", "CBP", "FBI", "IRS", "NASA", "CIA", "DOD", "DHA", "AI", "II", "III", "IV", "ATC", "HVAC", "PA", "NP", "MD"]);
/** Some agencies write titles in capitals ("WOOD WORKER (TITLE 32)"); those read as "Wood Worker (Title 32)", acronyms kept. */
export const usaTitle = (raw: string) => {
  const t = clean(raw);
  if (/\p{Ll}/u.test(t)) return t;
  return t.replace(/\p{L}[\p{L}']*/gu, (w) => (ACRONYM.has(w) ? w : w[0] + w.slice(1).toLowerCase()));
};

/** Remote when the announcement says so; telework-eligible roles mix office and home days (hybrid); the rest are on site. */
export const usaWorkMode = (d: { TeleworkEligible?: boolean; RemoteIndicator?: boolean } | undefined): WorkMode =>
  d?.RemoteIndicator ? "remote" : d?.TeleworkEligible ? "hybrid" : "onsite";

/** ISO codes of the role's places (USAJOBS gives country names: "United States", "Germany"). */
export function usaCountries(places: Place[] | undefined): string[] {
  const codes = (places ?? []).map((p) => (p.CountryCode ? countryCode(p.CountryCode) : undefined)).filter((c): c is string => Boolean(c));
  return [...new Set(codes)];
}

/** One place, or the first three and how many more ("Norfolk, Virginia; San Diego, California; … +4"). */
export function usaLocation(places: Place[] | undefined, display: string | undefined): string {
  const names = [...new Set((places ?? []).map((p) => clean(p.LocationName)).filter(Boolean))];
  if (!names.length) return clean(display) || "United States";
  return names.length <= 3 ? names.join("; ") : `${names.slice(0, 3).join("; ")} +${names.length - 3}`;
}

/** Plain-text description in the format the world pages read (paragraphs split by a blank line, list items start with "• "). */
export function usaDescription(j: UsaJob["MatchedObjectDescriptor"]): string {
  const d = j.UserArea?.Details ?? {};
  const parts: string[] = [];
  const section = (title: string, body: string | string[] | undefined) => {
    const lines = (Array.isArray(body) ? body : [body ?? ""]).map(clean).filter(Boolean);
    if (!lines.length) return;
    parts.push(title, lines.length > 1 ? lines.map((l) => `• ${l.replace(/\n+/g, " ")}`).join("\n") : lines[0]);
  };
  if (clean(d.JobSummary)) parts.push(clean(d.JobSummary));
  section("Duties", d.MajorDuties);
  section("Qualifications", j.QualificationSummary);
  section("Requirements", d.KeyRequirements?.length ? d.KeyRequirements : d.Requirements);
  section("Education", d.Education);
  const facts = [
    j.OrganizationName && `Agency: ${clean(j.OrganizationName)}${j.DepartmentName ? ` (${clean(j.DepartmentName)})` : ""}`,
    d.HiringPathDisplay?.length && `Who may apply: ${d.HiringPathDisplay.join(", ")}`,
    d.SecurityClearance && !/^not (required|applicable)$/i.test(d.SecurityClearance.trim()) && `Security clearance: ${clean(d.SecurityClearance)}`,
    `Telework eligible: ${d.TeleworkEligible ? "yes" : "no"}`,
    isoDay(j.ApplicationCloseDate) && `Applications close: ${isoDay(j.ApplicationCloseDate)}`,
  ].filter((x): x is string => Boolean(x));
  parts.push(facts.map((f) => `• ${f}`).join("\n"));
  parts.push("Source: USAJOBS, the U.S. federal government's official job site (U.S. Office of Personnel Management).");
  return parts.join("\n\n");
}

/** The world-store input for one announcement, or null when it should not be stored (closed, or outside qualified work). */
export function usaRole(item: UsaJob, now = new Date()) {
  const j = item.MatchedObjectDescriptor;
  const closes = j.ApplicationCloseDate ? new Date(j.ApplicationCloseDate) : null;
  if (closes && closes.getTime() < now.getTime()) return null;
  if (!j.PositionTitle || !qualified(j.PositionTitle)) return null;
  const details = j.UserArea?.Details;
  const countries = usaCountries(j.PositionLocation);
  const title = usaTitle(j.PositionTitle);
  const location = usaLocation(j.PositionLocation, j.PositionLocationDisplay);
  const url = j.PositionURI.replace(":443/", "/");
  const primary = {
    id: `${SOURCE}:${item.MatchedObjectId}`, source: SOURCE, board: SOURCE, company: clean(j.OrganizationName) || clean(j.DepartmentName) || "U.S. federal government",
    title, location, countries: countries.length ? countries : ["US"], url,
    applyUrl: (j.ApplyURI?.[0] ?? j.PositionURI).replace(":443/", "/"), description: usaDescription(j), postedAt: isoDay(j.PublicationStartDate),
    workMode: usaWorkMode(details), salary: usaSalary(j.PositionRemuneration?.[0], countries.some((c) => c !== "US")),
  };
  return { primary, title: primary.title, countries: primary.countries, location, postedAt: primary.postedAt, variants: null };
}

export type UsaSlice = { ran: boolean; reason?: string; pages: number; listed: number; added: number; updated: number; same: number; duplicates: number; skipped: number; full: number; closed: number; passDone: boolean };

/**
 * The list of searches of one pass: one search when the public total fits the cap, one per department otherwise. Encoded in
 * the cursor as (search index × 1000 + page), so a pass resumes on the right page after a slice ends.
 */
async function searchesOf(deps: UsaDeps): Promise<{ ok: true; total: number; searches: Record<string, string>[] } | { ok: false; reason: string }> {
  const head = await deps.search({ ResultsPerPage: "1" });
  if (!head.ok) return head;
  return { ok: true, total: head.total, searches: head.total < SEARCH_CAP ? [{}] : DEPARTMENTS.map((o) => ({ Organization: o })) };
}

/** One cron slice of the USAJOBS pass, until the deadline. Does nothing between passes. */
export async function usajobsSlice(budgetMs: number, deps: UsaDeps = defaultUsaDeps, now = new Date()): Promise<UsaSlice> {
  const res: UsaSlice = { ran: false, pages: 0, listed: 0, added: 0, updated: 0, same: 0, duplicates: 0, skipped: 0, full: 0, closed: 0, passDone: false };
  if (!usajobsEnabled() && deps === defaultUsaDeps) return { ...res, reason: "no key" };
  const deadline = Date.now() + budgetMs;
  const db = wdb();
  const st = await db.worldCrawlState.upsert({ where: { source: STATE }, create: { source: STATE }, update: {} });
  if (st.cursor === 0 && st.lastPassAt && now.getTime() - st.lastPassAt.getTime() < PASS_EVERY_MS) return { ...res, reason: "between passes" };
  const plan = await searchesOf(deps);
  if (!plan.ok) return { ...res, reason: plan.reason };
  res.ran = true;
  // A new pass records its start: roles not seen since then close when the pass ends.
  const passStart = st.cursor === 0 || !st.lastRunAt ? now : st.lastRunAt;
  if (st.cursor === 0) await db.worldCrawlState.update({ where: { source: STATE }, data: { lastRunAt: passStart } });
  let cursor = st.cursor === 0 ? 1 : st.cursor;
  while (Date.now() < deadline) {
    const si = Math.floor(cursor / 1000);
    const page = cursor % 1000;
    const search = plan.searches[si];
    if (!search) break;
    const r = await deps.search({ ...search, Page: String(page) });
    if (!r.ok) {
      // The page is read again by the next slice; nothing closes on a pass with a failed page.
      console.error("[world-usajobs] page failed", r.reason);
      await db.worldCrawlState.update({ where: { source: STATE }, data: { cursor } });
      return { ...res, reason: r.reason };
    }
    res.pages++;
    res.listed += r.items.length;
    for (const item of r.items) {
      const g = usaRole(item, now);
      if (!g) { res.skipped++; continue; }
      const out: StoreOutcome = await storeWorldRole(g, now);
      if (out === "added") res.added++; else if (out === "updated") res.updated++; else if (out === "same") res.same++; else if (out === "full") res.full++; else res.duplicates++;
    }
    const last = page * deps.pageSize >= r.total || r.items.length === 0;
    cursor = last ? (si + 1) * 1000 + 1 : cursor + 1;
    await db.worldCrawlState.update({ where: { source: STATE }, data: { cursor } });
  }
  if (plan.searches[Math.floor(cursor / 1000)]) return res;
  // Every page read: roles the pass did not see have left USAJOBS. Unless the API suddenly lists far fewer roles than are open
  // here (an outage answering with a near-empty list must not close everything): then the pass ends without closing.
  const open = await db.worldJob.count({ where: { ...sourceIdRange(SOURCE), closedAt: null } });
  if (plan.total >= open * 0.5) res.closed = (await db.worldJob.updateMany({ where: { ...sourceIdRange(SOURCE), closedAt: null, lastSeenAt: { lt: passStart } }, data: { closedAt: now, missCount: 1 } })).count;
  await db.worldCrawlState.update({ where: { source: STATE }, data: { cursor: 0, passes: { increment: 1 }, lastPassAt: now } });
  res.passDone = true;
  return res;
}
