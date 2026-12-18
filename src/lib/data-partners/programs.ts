/**
 * /data-partners (brief: Candidaturas em Bulk/Estrategia Social/micro1-empresas/LANDING_PAGE_BRIEF_2026-12-17.md, §11–12 win).
 * Pure data and rules, shared by the page, the form, the API route and the admin. No I/O here.
 *
 * The buyer is never named on the page except in one FAQ ("Who makes the offer?"). Values are always the partner's published
 * range, never a promise. Nothing here may claim anything about the buyer's privacy or security.
 */

/** Order = order on the page: the three original programs (with pictures), then the two added on 2026-12-18. */
export const PROGRAMS = ["defunct", "enterprise", "video", "codebase", "design"] as const;
export type Program = (typeof PROGRAMS)[number];
export const isProgram = (v: unknown): v is Program => typeof v === "string" && (PROGRAMS as readonly string[]).includes(v);

/**
 * The referral link Pedro was given (same for every program). Its UTMs belong to the partner: never change them.
 * Used only by the secondary "Already sure? Register directly" button and pasted by hand in replies.
 */
export const REFERRAL_LINK =
  "https://company.micro1.ai/register/?referralCode=aec22caa-ea78-48d5-ae15-401192f93ccd&utm_source=referral&utm_medium=share&utm_campaign=job_referral";

/** Defunct Company Data: where the closed company must have been based (partner's terms, read 2026-12-17). */
export const DEFUNCT_COUNTRIES = ["US", "GB", "CA", "IN", "AU", "SG", "IE", "NL", "DE", "FR"] as const;
/** Enterprise Data: "US first, then Western markets". The US is eligible now; these are the Western markets that come later. */
export const ENTERPRISE_NOW = ["US"] as const;
export const ENTERPRISE_LATER = ["CA", "GB", "IE", "AU", "NZ", "DE", "FR", "NL", "BE", "LU", "CH", "AT", "DK", "SE", "NO", "FI", "IS", "ES", "PT", "IT"] as const;

/** Codebase License: "North America" (partner's card, read 2026-12-18). */
export const CODEBASE_COUNTRIES = ["US", "CA", "MX"] as const;
/**
 * Design and Engineering Data License: "Global (excluding sanctioned countries and China)". The partner names no list; these are
 * China plus the countries under broad US/EU sanctions. The page shows the partner's own words; this only drives the form hint.
 */
export const DESIGN_EXCLUDED = ["CN", "CU", "IR", "KP", "SY", "RU", "BY"] as const;

/** eligible = listed; later = the partner says it will come (Enterprise outside the US); not_yet = not listed; unknown = no country given. */
export type Eligibility = "eligible" | "later" | "not_yet" | "unknown";

export function eligibilityFor(program: Program, country: string | null | undefined): Eligibility {
  const c = (country ?? "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "unknown";
  if (program === "video") return "eligible"; // global
  if (program === "design") return (DESIGN_EXCLUDED as readonly string[]).includes(c) ? "not_yet" : "eligible";
  if (program === "codebase") return (CODEBASE_COUNTRIES as readonly string[]).includes(c) ? "eligible" : "not_yet";
  if (program === "defunct") return (DEFUNCT_COUNTRIES as readonly string[]).includes(c) ? "eligible" : "not_yet";
  if ((ENTERPRISE_NOW as readonly string[]).includes(c)) return "eligible";
  return (ENTERPRISE_LATER as readonly string[]).includes(c) ? "later" : "not_yet";
}

/** Published ranges, shown with "partner's published range, not guaranteed". Kept as numbers so each language formats them. */
export const RANGES = {
  defunct: { min: 100_000, max: 3_000_000, plus: true, unit: "deal" },
  enterprise: { min: 100_000, max: 3_000_000, plus: true, unit: "deal" },
  video: { min: 8, max: 10, plus: false, unit: "hour" },
  codebase: { min: 20_000, max: 1_000_000, plus: false, unit: "deal" },
  design: { min: 20_000, max: 1_000_000, plus: true, unit: "deal" },
} as const;

/**
 * SOJI's referral reward per program (partner's cards, read 2026-12-18). Shown in /admin/partners only, never on the page
 * (the page says SOJI gets a referral bonus, without amounts).
 */
export const REFERRAL_REWARDS: Record<Program, string> = {
  defunct: "$50K for deals up to $700K; 7.5% of deal value above $700K",
  enterprise: "$50K for deals up to $700K; 7.5% of deal value above $700K",
  video: "$1,500",
  codebase: "7.5% of the licensing deal value",
  design: "7.5% of the licensing deal value",
};

export const COMPANY_STATUSES = ["closed", "closing", "active"] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];
export const HEADCOUNTS = ["1-9", "10-29", "30-99", "100-499", "500+"] as const;
export const TOOLS = ["slack", "teams", "google", "git", "cad", "other"] as const;

/** Admin funnel (brief §12). */
export const LEAD_STATUSES = ["new", "eligible", "not_eligible", "link_sent", "registered", "contract", "data_approved", "paid", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const isLeadStatus = (v: unknown): v is LeadStatus => typeof v === "string" && (LEAD_STATUSES as readonly string[]).includes(v);
/** A lead that got past the first reply: counts for the 60-day stop test and is kept beyond 12 months. */
export const QUALIFIED_STATUSES: readonly LeadStatus[] = ["eligible", "link_sent", "registered", "contract", "data_approved", "paid"];
/** Deal in progress or done: never purged by the 12-month rule. */
export const ACTIVE_DEAL_STATUSES: readonly LeadStatus[] = ["registered", "contract", "data_approved", "paid"];
/** Conduct rule 4: at most 2 follow-ups. */
export const MAX_FOLLOW_UPS = 2;
/** Marketing council stop test: 0 qualified leads in 60 days → take the page down. */
export const STOP_TEST_DAYS = 60;
export const RETENTION_MONTHS = 12;

/**
 * Free and personal mailbox providers: step 1 asks for a work e-mail (the person must speak for a company, and the Video
 * program requires the company's own domain). Lower-case domains; subdomains of these count too.
 */
export const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.co.uk", "hotmail.fr", "hotmail.de", "hotmail.it", "hotmail.es", "outlook.com", "outlook.fr",
  "outlook.de", "outlook.es", "outlook.pt", "live.com", "live.co.uk", "live.fr", "msn.com", "yahoo.com", "yahoo.co.uk", "yahoo.fr", "yahoo.de",
  "yahoo.es", "yahoo.it", "yahoo.co.in", "ymail.com", "rocketmail.com", "aol.com", "icloud.com", "me.com", "mac.com", "proton.me", "protonmail.com",
  "pm.me", "gmx.com", "gmx.de", "gmx.net", "gmx.at", "gmx.fr", "web.de", "t-online.de", "freenet.de", "mail.com", "zoho.com", "zohomail.com",
  "yandex.com", "yandex.ru", "mail.ru", "inbox.ru", "list.ru", "bk.ru", "qq.com", "163.com", "126.com", "sina.com", "rediffmail.com", "libero.it",
  "virgilio.it", "tiscali.it", "alice.it", "orange.fr", "wanadoo.fr", "free.fr", "laposte.net", "sfr.fr", "sapo.pt", "netcabo.pt", "clix.pt",
  "terra.com.br", "bol.com.br", "uol.com.br", "tutanota.com", "tuta.io", "fastmail.com", "hey.com", "duck.com", "hushmail.com", "inbox.com",
  "btinternet.com", "sky.com", "talktalk.net", "comcast.net", "verizon.net", "att.net", "sbcglobal.net", "bigpond.com", "shaw.ca", "rogers.com",
  "seznam.cz", "wp.pl", "o2.pl", "interia.pl", "onet.pl", "ziggo.nl", "kpnmail.nl", "telenet.be", "skynet.be", "bluewin.ch", "mailinator.com",
  "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "sharklasers.com", "trashmail.com", "getnada.com",
]);

export function isFreeEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  if (!domain) return false;
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) if (FREE_EMAIL_DOMAINS.has(parts.slice(i).join("."))) return true;
  return false;
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export type LeadInput = {
  locale: string;
  program: Program;
  name: string;
  email: string;
  company: string;
  role: string;
  country: string | null;
  companyStatus: CompanyStatus | null;
  peakHeadcount: string | null;
  tools: string[];
  authority: true;
  privacy: true;
  updates: boolean;
  src: string | null;
  ref: string | null;
};

export type LeadError = "name" | "email" | "free_email" | "company" | "role" | "program" | "authority" | "privacy";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Validates the raw JSON body of the form. Unknown optional values are dropped, never rejected (step 2 is optional). */
export function parseLead(raw: unknown, locales: readonly string[]): { ok: true; lead: LeadInput } | { ok: false; errors: LeadError[] } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: LeadError[] = [];
  const name = text(b.name, 120);
  const email = text(b.email, 191).toLowerCase();
  const company = text(b.company, 160);
  const role = text(b.role, 120);
  if (name.length < 2) errors.push("name");
  if (!EMAIL_RE.test(email)) errors.push("email");
  else if (isFreeEmail(email)) errors.push("free_email");
  if (company.length < 2) errors.push("company");
  if (role.length < 2) errors.push("role");
  if (!isProgram(b.program)) errors.push("program");
  if (b.authority !== true) errors.push("authority");
  if (b.privacy !== true) errors.push("privacy");
  if (errors.length) return { ok: false, errors };
  const country = typeof b.country === "string" && /^[A-Za-z]{2}$/.test(b.country) ? b.country.toUpperCase() : null;
  const companyStatus = (COMPANY_STATUSES as readonly string[]).includes(b.companyStatus as string) ? (b.companyStatus as CompanyStatus) : null;
  const peakHeadcount = (HEADCOUNTS as readonly string[]).includes(b.peakHeadcount as string) ? (b.peakHeadcount as string) : null;
  const tools = Array.isArray(b.tools) ? [...new Set(b.tools.filter((t): t is string => (TOOLS as readonly string[]).includes(t as string)))] : [];
  const locale = typeof b.locale === "string" && locales.includes(b.locale) ? b.locale : "en";
  const src = text(b.src, 191) || null;
  const ref = cleanRef(b.ref);
  return {
    ok: true,
    lead: { locale, program: b.program as Program, name, email, company, role, country, companyStatus, peakHeadcount, tools, authority: true, privacy: true, updates: b.updates === true, src, ref },
  };
}

/** utm_source|utm_medium|utm_campaign from the landing URL (null when none). */
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

/** Every utm_* on the landing as "utm_source=x&utm_medium=y…" (values cleaned, 191 chars max), or null. */
export function srcFromParams(params: Record<string, string | string[] | undefined>): string | null {
  const parts: string[] = [];
  for (const k of UTM_KEYS) {
    const raw = params[k];
    const v = (Array.isArray(raw) ? raw[0] : raw)?.replace(/[&=|\s]+/g, "-").replace(/[^\p{L}\p{N}._~-]/gu, "").slice(0, 60);
    if (v) parts.push(`${k}=${v}`);
  }
  return parts.length ? parts.join("&").slice(0, 191) : null;
}

/** The ?src= slug the outreach links carry (…/data-partners?src=acme-liquidators): lower-case a-z, 0-9, - _ . only, 80 max. */
export function cleanRef(v: unknown): string | null {
  const raw = Array.isArray(v) ? v[0] : v;
  if (typeof raw !== "string") return null;
  const slug = raw.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9._-]/g, "").slice(0, 80);
  return slug || null;
}
