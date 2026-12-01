/**
 * APP-553 · Visa state of a job for one person: a pure function with its sources, shared by the list (tag, filter,
 * countries) and the panel. Decisions of Pedro (poll 30/11):
 *
 * - Four states: "Sem visto para ti" (free), "Precisas de visto · patrocina" (sponsors), "· não patrocina" (no) and
 *   "· não indicado" (unknown). No nationality or work authorisation in the profile → no state at all (null): the tag does
 *   not appear and the filter invites the person to fill Perfil › O que procuras.
 * - Where the person may work: their nationalities and the countries / regions where they already have the right to work
 *   (workAuth, workCountries). One fixed rule only: a citizen of an EU / EEA country or of Switzerland may work in all of
 *   them (free movement). No bilateral agreements without an official source. The country of residence alone grants
 *   nothing (living somewhere is not a work permit).
 * - Sources: the job ad (APP-547 facts / the Worldwide `visa` signal, src/lib/world/visa.ts) and, later, official
 *   registers of sponsoring companies (`SponsorRecord`, one per register and company). A register counts only for its own
 *   country. "Sponsored in the past" is never a promise: the panel says the source and the date, and the ad wins when it
 *   says no.
 */
import { EEA, EU27 } from "@/lib/jobs/job-eligibility";

/** EU + EEA + Switzerland: free movement for their citizens (the only fixed rule). */
export const FREE_MOVEMENT = [...EEA, "CH"] as const;
const FREE = new Set<string>(FREE_MOVEMENT);
/** Region tokens a person may store for "where I may already work". */
const REGIONS: Record<string, readonly string[]> = { EU: EU27, EEA, SCHENGEN: [...EEA.filter((c) => c !== "IE" && c !== "CY"), "CH"] };

export type VisaState = "free" | "sponsors" | "no" | "unknown";
export const VISA_STATES: readonly VisaState[] = ["free", "sponsors", "no", "unknown"];

/** What the ad says about sponsorship (APP-547 VisaSponsorship and the Worldwide signal, normalised). */
export type AdVisa = "yes" | "no" | null;

/**
 * One official register entry for the job's company (filled by the `CompanyVisaSponsor` table once it holds data).
 * `country`: the register's country (it counts only there). `date`: the register's date or year ("2023", "2026-11-30").
 * `count`: visas or positions, when the register gives a number.
 */
export type SponsorRecord = { register: "uk_sponsors" | "us_h1b" | "nl_ind" | "ca_lmia"; country: string; date: string; count?: number | null };

export type VisaSource = { kind: "ad"; says: "yes" | "no" } | ({ kind: "register" } & SponsorRecord);

export type VisaJob = {
  /** Countries where the job is done: offices of a hybrid / on-site role, or the countries a remote role is open to. */
  countries: string[];
  /** A remote role open to anyone anywhere (worldwide). */
  worldwide?: boolean;
  ad: AdVisa;
  registers?: SponsorRecord[];
};

export type VisaPerson = { nationalities?: unknown; workAuth?: unknown; workCountries?: unknown };
/** URL / filter value of "Com apoio de visto (anúncio ou registo)", offered whatever the person's profile says. */
export const VISA_SUPPORT = "support";

export type VisaStatus = {
  state: VisaState;
  /** The country the state is about (the first office or open country the person needs a visa for, or may work in). */
  country: string | null;
  sources: VisaSource[];
  /** Round 2 R6: the sponsorship comes from a register of ONE of the role's countries; `others` = its other countries (no data). */
  only?: string;
  others?: string[];
};

const codes = (v: unknown): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === "string") out.push(x.trim().toUpperCase());
  return out;
};

/**
 * A free-text work authorisation status (`workAuth[].status`, Perfil). QA I7 / Lead: "needs visa", "no", "pending" never give
 * a right to work; "citizen" counts as a nationality (free movement, QA M6); permits, permanent residence, green cards and
 * work visas give the right in that country; anything else unclear does not count (no promise from vague text).
 */
export function authKind(status: unknown): "citizen" | "right" | "none" {
  let s = typeof status === "string" ? status.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() : "";
  // Round 2 N4: "no visa needed" / "no sponsorship required" / "sem necessidade de visto" say the person needs NOTHING:
  // drop that phrase before the negation check, and with nothing else said it is a right to work.
  const noNeed = /\b(no|not|without|sem|sin|nao)\b[^,;()]{0,20}\b(visa|sponsor\w*|visto|visado|patroc\w*)\b[^,;()]{0,20}\b(need\w*|required|requir\w*|necess\w*|precis\w*)\b|\b(visa|sponsor\w*|visto|visado)\b[^,;()]{0,12}\bnot (needed|required)\b|\bsem necessidade de visto\b/;
  const freed = noNeed.test(s);
  if (freed) s = s.replace(noNeed, " ").trim();
  if (!s && freed) return "right";
  if (!s || /\b(no|nao|not|need|needs|needed|precis\w*|necesit\w*|requires?|require[ds]?|sponsor\w*|pending|pendente|applying|apply|without|sem|sin|expired|expirad\w*)\b/.test(s)) return "none";
  if (/\b(citizen\w*|cidada\w*|cidadania|ciudadan\w*|nationality|nacionalidade|nacionalidad|national|passport|passaporte|pasaporte)\b/.test(s)) return "citizen";
  if (freed) return "right";
  if (/\b(yes|sim|si|permit\w*|autoriza\w*|authori[sz]\w*|residen\w*|pr\b|permanent|green card|work visa|visto de trabalho|visa de trabajo|blue card|cartao azul|settled|ilr|indefinite|eligible|allowed|right to work|can work|posso trabalhar|puedo trabajar)\b/.test(s)) return "right";
  return "none";
}

/** UK–Ireland Common Travel Area (gov.ie, gov.uk): British and Irish citizens may live and work in both countries. */
export const COMMON_TRAVEL_AREA = ["GB", "IE"] as const;

/**
 * Every country the person may work in without a visa, or null when the profile says nothing (no nationality and no work
 * authorisation: then no state is shown anywhere).
 */
export function workRights(p: VisaPerson | null | undefined): Set<string> | null {
  if (!p) return null;
  const nat = codes(p.nationalities).filter((c) => /^[A-Z]{2}$/.test(c));
  const auth: string[] = [];
  for (const x of Array.isArray(p.workAuth) ? p.workAuth : []) {
    const c = x && typeof x === "object" && typeof (x as { country?: unknown }).country === "string" ? (x as { country: string }).country.trim().toUpperCase() : null;
    if (!c || !/^[A-Z]{2}$/.test(c)) continue;
    const kind = authKind((x as { status?: unknown }).status);
    if (kind === "citizen") nat.push(c);
    else if (kind === "right") auth.push(c);
  }
  auth.push(...codes(p.workCountries));
  if (!nat.length && !auth.length) return null;
  const out = new Set<string>();
  for (const c of nat) {
    out.add(c);
    // Free movement: an EU / EEA / Swiss citizen may work in every one of them.
    if (FREE.has(c)) for (const x of FREE) out.add(x);
    // Common Travel Area: British and Irish citizens in both countries.
    if ((COMMON_TRAVEL_AREA as readonly string[]).includes(c)) for (const x of COMMON_TRAVEL_AREA) out.add(x);
  }
  for (const c of auth) {
    if (REGIONS[c]) for (const x of REGIONS[c]) out.add(x);
    else if (/^[A-Z]{2}$/.test(c)) out.add(c);
  }
  return out;
}

/**
 * The person-independent sponsorship signal (Lead 01/12: "Com apoio de visto (anúncio ou registo)" for everyone): the ad
 * says the company sponsors, or the ad says nothing and an official register of one of the job's countries lists it. An ad
 * that says it does not sponsor wins.
 */
export function sponsorSignal(job: VisaJob): boolean {
  if (job.ad === "no") return false;
  if (job.ad === "yes") return true;
  const cs = new Set(job.countries.map((c) => c.toUpperCase()));
  return (job.registers ?? []).some((r) => cs.has(r.country.toUpperCase()));
}

/** Normalises the ad's sponsorship value (APP-547 "YES" | "NO" | "UNKNOWN", the Worldwide "yes" | "no" | null). */
export function adVisa(v: unknown): AdVisa {
  const s = typeof v === "string" ? v.toLowerCase() : "";
  return s === "yes" ? "yes" : s === "no" ? "no" : null;
}

/**
 * The visa state of `job` for a person who may work in `rights` (from `workRights`). null when the person's rights are
 * unknown, or when the job's place is unknown (no office country, not worldwide): nothing honest can be said.
 *
 * - Worldwide remote, or a job country in `rights` → free.
 * - Otherwise a visa is needed for the first job country; sponsorship: the ad's "no" wins (sources: the ad, plus any
 *   register, so the panel can say both); the ad's "yes" or a register of that country → sponsors; else unknown.
 */
export function visaStatusFor(job: VisaJob, rights: Set<string> | null): VisaStatus | null {
  if (!rights) return null;
  if (job.worldwide) return { state: "free", country: null, sources: [] };
  const countries = [...new Set(job.countries.map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)))];
  if (!countries.length) return null;
  const ok = countries.find((c) => rights.has(c));
  if (ok) return { state: "free", country: ok, sources: [] };
  const country = countries[0];
  const registers = (job.registers ?? []).filter((r) => countries.includes(r.country.toUpperCase()));
  const sources: VisaSource[] = [];
  if (job.ad) sources.push({ kind: "ad", says: job.ad });
  for (const r of registers) sources.push({ kind: "register", ...r });
  const state: VisaState = job.ad === "no" ? "no" : job.ad === "yes" || registers.length ? "sponsors" : "unknown";
  return { state, country: registers[0] && job.ad !== "yes" && state === "sponsors" ? registers[0].country : country, sources };
}
