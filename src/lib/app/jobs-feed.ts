import { LANGUAGE_FACETS } from "@/lib/job-facets";
import { appDb, appJobReader } from "@/lib/app/db";
import { matchJobs, sojiMatches, type MatchReason } from "@/lib/cv/match";
import { profileToPrefs } from "./match-adapter";
import { checkPreparation } from "./preparation";
import { canApply, type CanApply } from "./eligibility";
import { loadTechRows, parseTechRowSlug, techLocation, techRowSlug, type TechRow } from "./tech-feed";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { regionsOf } from "@/lib/tech-jobs/classify";
import { asCompanySizes, asSectors, asSeniority, asTitles, asWorkTypes, levelGap, mainWorkType, titleLevel, type CompanySize, type Sector, type WorkType } from "./profile-wizard";
import { professionText, scoringProfile } from "./profession-text";
import { jobWorkTypes, sectorHit, wizardScoringText, workTypeRank } from "./job-work-types";
import { asMinPay, payBelow } from "./wizard-pay";
import { fitOrder, forYouCandidates } from "./for-you-pick";
import { readFacts, type EmploymentType, type JobFacts } from "@/lib/jobs/facts";
import { jobEligibility, type EligibilityReason } from "@/lib/jobs/job-eligibility";
import { profilePrefs } from "./wizard-where";
import { countryFromAccount, countWorldRows, decodeRemoteCursor, loadWorldCandidates, loadWorldRowsBySlugs, loadWorldRowsState, parseWorldRowSlug, readRemotePage, readWorldPage, remoteFacets, PAGE_BUDGET_MS, worldCandidateScope, worldPlace, worldRowSlug, WORLD_EXCLUDE_MAX, WORLD_FREE_ROWS, WORLD_PAGE, WORLD_POOL, type RemoteRaw, type WorldRow } from "./world-feed";

import { passesGuard, roleGuards, type ConceptId } from "./area-concepts";
import { asAreas } from "./profile-profession";
import { finishVisa, rightsOf, sojiFacets, techFacets } from "./row-facets";
import { sponsorRecords, type SponsorLookup } from "@/lib/visa-sponsors/lookup";
import { EMPTY_FILTERS, jobFiltersCount, matchesFilters, type FacetCounts, type JobFacets, type JobFilters } from "./job-filters";
import { foldSearch, remoteImpossible } from "./jobs-query";
import { encodeAllCursor, encodeRemoteCursor, mergeAllPages, skippedStream, skipRemoteRead, type AllCursor, type StreamPage } from "./world-cursor";
import { worldFacetCounts } from "@/lib/world/queries";
import { worldEnabled } from "@/lib/world/db";
import { appCities, appCube, cubeCounts, postingEstimates } from "./world-counts";
import { worldOnVps } from "@/lib/world/store";
import type { WorldAppFilter, WorldMode } from "./world-feed";
import type { VisaStatus } from "./visa-status";
import { dedupeWorld, engineCompat, hasWorldTerms, pointsScore, worldExplain, worldKey, worldTerms, type FitParts, type WorldTerms } from "./world-score";

/**
 * V9 QA I4 · Title guards: role types opened only by the profession / areas keep a job only when its title belongs to the
 * concept ("Gestão de produto" reaches Product Manager roles through the business category, never "Strategic Finance
 * Manager"). Role types the person chose themselves have no guard.
 */
export function guardsFor(p: { profession?: string | null; secondaryAreas?: unknown; targetRoles?: unknown } | null | undefined) {
  if (!p) return new Map<string, ConceptId[]>();
  return roleGuards([p.profession, ...asAreas(p.secondaryAreas).flatMap((a) => [a.label, a.en])], arr<string>(p.targetRoles));
}

/** APP-547 contract types → the wizard's kinds of work. */
const KIND: Record<EmploymentType, WorkType> = { FULL_TIME: "fulltime", PART_TIME: "parttime", CONTRACT: "contract", HOURLY: "hourly" };
export const kindsOf = (f: JobFacts): WorkType[] | null => (f.employmentTypes.length ? [...new Set(f.employmentTypes.map((t) => KIND[t]))] : null);

/**
 * Jobs that fit an account's profile (APP-080), used by /app/jobs, the home KPIs (APP-100) and the alerts (APP-081).
 * Same engine as the CV Review; eligibility explained per job. Returns null when the profile has no target role yet.
 */
export type FeedJob = {
  preparation?: ReturnType<typeof checkPreparation> & {area:string|null;country:string|null;languages:string[]};
  slug: string;
  title: string;
  company: string;
  score: number;
  createdAt: string;
  salary: { min: number | null; max: number | null; currency: string };
  elig: CanApply;
  status: string | null;
  /** SOJI Pro early access: the job is not public yet; ISO date when it goes public. */
  earlyUntil?: string | null;
};

/** Where a row of the App list comes from (APP-549: one list, the "Origem" filter). */
export type JobSource = "soji" | "tech" | "world";

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
export const NEW_DAYS = 7;

/** `early`: include jobs still in SOJI Pro early access (paid plans only). */
export async function jobsForAccount(accountId: string, locale: string, limit = 60, opts: { early?: boolean; preparation?:boolean } = {}): Promise<FeedJob[] | null> {
  const [p, exps, skills, apps] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().proExperience.findMany({ where: { accountId }, select: { title: true, bullets: true } }),
    appDb().proSkill.findMany({ where: { accountId }, select: { name: true } }),
    appDb().proApplication.findMany({ where: { accountId, jobSlug: { not: null } }, select: { jobSlug: true, status: true } }),
  ]);
  if (!p) return null;
  const input = profileToPrefs(p);
  if (!input) return null;
  const text = [p.headline, p.summary, ...exps.map((e) => `${e.title} ${arr<string>(e.bullets).join(" ")}`), ...skills.map((s) => s.name), professionText(p)].filter(Boolean).join("\n");
  const excluded = arr<string>(p.excludedPlatforms).map((x) => x.toLowerCase());
  const guards = guardsFor(p);
  const matches = (await sojiMatches(input.prefs, input.targetField, locale, text, { early: opts.early, source: appJobReader() })).filter(
    (m) => !excluded.some((x) => m.job.company.toLowerCase().includes(x)) && passesGuard(m.reason.role, m.job.translation?.title ?? m.job.enTitle ?? "", guards, m.job.company),
  );
  const statusBySlug = new Map(apps.map((a) => [a.jobSlug!, a.status]));
  const prof = { country: p.country, workAuth: arr<{ country: string }>(p.workAuth), languages: arr<{ code: string }>(p.languages) };
  return matches.slice(0, limit).map((m) => ({
    ...(opts.preparation?{preparation:{...checkPreparation(m.job,p),area:m.job.categories[0]??null,country:p.country,languages:prof.languages.map(lang=>lang.code)}}:{}),
    slug: m.job.slug,
    title: m.job.translation?.title ?? m.job.slug,
    company: m.job.company,
    score: m.score,
    createdAt: m.job.createdAt.toISOString(),
    salary: { min: m.job.salaryMin, max: m.job.salaryMax, currency: m.job.salaryCurrency },
    elig: canApply(m.job, p),
    status: statusBySlug.get(m.job.slug) ?? null,
    earlyUntil: m.job.earlyUntil?.toISOString() ?? null,
  }));
}

export const isNewJob = (createdAt: string, now: Date) => now.getTime() - new Date(createdAt).getTime() <= NEW_DAYS * 86_400_000;

/** One row of "SOJI jobs" (spec 2026-11-12 §4): every open job; score and eligibility only for paid plans with a profile. */
export type SojiJob = Omit<FeedJob, "score" | "elig"> & {
  score: number | null;
  elig: CanApply | null;
  matched: boolean;
  /** "tech": Tech & Startups employer role (slug is "tech:<slug>"; techId for the apply route). "world": Worldwide hybrid or
   *  on-site role (slug is "world:<slug>"; worldId for /go/world), APP-549. */
  source: JobSource;
  techId?: string;
  worldId?: string;
  /** APP-549: hybrid / on-site for Worldwide roles (the row says "Híbrido · Lisboa"). */
  workMode?: "hybrid" | "onsite";
  salaryText?: string | null;
  /** Location text as stored (eligibility list or place) and work mode, for the v2 row's "Remoto · Mundo" (APP-515). */
  location?: string;
  remote?: boolean;
  /** Region label of the v2 row, computed on the server (Node and browser ICU disagree on country names). */
  where?: { label: string; full: string | null };
  /** Which factors of the profile scored (paid plans with a profile), for the panel's "Porque te serve" (APP-517). */
  reason?: MatchReason | null;
  /** Those factors as texts in the App's language, computed on the server for the v2 panel (APP-517). */
  why?: string[];
  /** APP-546: 0 = the person's principal kind of work, 1 = another kind they asked for, null = no preference. */
  typeRank?: 0 | 1 | 2 | null;
  /** APP-546: in a sector the person said to avoid (goes last among fits; never hidden). */
  avoided?: boolean;
  /** APP-547 structured facts → the wizard's kinds of work (null = the posting does not say). */
  employmentTypes?: WorkType[] | null;
  /** APP-546 B: eligibility from the wizard's "Onde e como" answers (paid plans with a profile). */
  fit?: { eligible: boolean; reasons: EligibilityReason[] } | null;
  /** Those reasons as sentences in the App's language, computed on the server for the v2 row and panel (APP-546 B). */
  fitText?: string[];
  /** APP-546 C: the stated salary is below the person's minimum for this kind of work (same currency, exact periods). */
  payLow?: boolean;
  /** APP-546 C: the title's level is far from the person's (a junior on a senior role, a senior on an internship). */
  levelGap?: boolean;
  /** APP-546 C: the company kind the person prefers (startups/scale-ups = Tech & Startups boards; established = platforms). */
  sizeFit?: boolean | null;
  /** APP-551: the parts of the profile that made the role a fit (profession, area, kind of work, skills), for "Porque te serve". */
  fitParts?: FitParts | null;
  /** QA I7: languages the title asks for that the person does not list (not a fit). */
  missingLangs?: string[];
  /** QA I1: why a scored role is not a fit (level, kind of work, language); the panel shows it instead of the %. */
  notFit?: NotFit;
  /** That reason as a sentence in the App's language (page.tsx). */
  notFitText?: string;
  /** QA I8: the highest % this role may show (a chosen role type without proof in the title: 70), bonuses included. */
  scoreCap?: number;
  /** APP-553: the filter facets (country, city, mode, kind, area, sector, level, pay, the ad's visa signal). */
  facets?: JobFacets;
  /** APP-553: the visa state for this person (null without nationality / authorisation in the profile, or an unknown place). */
  visa?: VisaStatus | null;
  /** The row tag's words, computed on the server (visa-text.ts; country names differ between Node and browser ICU). */
  visaText?: { text: string; short: string; label: string };
  /** Onda A · free plan: the match level of a fit (forte / bom / fraco); the score itself never leaves the server. */
  level?: "strong" | "good" | "weak" | null;
  /** Onda A · free plan: the fit's place in the paid "Para ti" order (0 = best). */
  teaserRank?: number;
};

/** How many Tech & Startups roles the App list carries: the newest for the free plan, the best fits for paid plans. */
export const TECH_FREE_ROWS = 40;
export const TECH_PAID_ROWS = 80;
const TECH_POOL = 1500;

/**
 * Every open SOJI job for the app's "SOJI jobs" page. Paid (`scored`): jobs that fit first (by score, eligible), then the other
 * eligible ones (newest first), then the ones the person cannot apply to, marked. Free: the full list, newest first, no score.
 */
/** `early`: include SOJI Pro early-access jobs (defaults to `scored`; the wizard scores for the free plan without them, APP-544). */
/** `world` (APP-549): add the Worldwide hybrid / on-site roles (the v2 App only; the v1 list and the e-mails stay as they were). */
/** The list's Worldwide read was cut or queued out (round 3 N3-5): the screen shows a notice with "Tentar outra vez". */
export type JobList = SojiJob[] & {
  worldBusy?: boolean;
  /** 02/12 paging: the scored Worldwide rows beyond the first page stay on the server (cache below). */
  worldScored?: { total: number; fits: number; next: WorldFitCursor | null };
};
/** Where the next page of scored Worldwide rows starts: the last row sent and its position (fallback when it left). */
export type WorldFitCursor = { slug: string; offset: number };
export const WORLD_FIT_PAGE = 30;

/**
 * 02/12 (Lead) · The scored Worldwide rows of a person (fits first, in the list's order), computed with the whole list and
 * kept 5 minutes per account + answers (the profile's updatedAt and skills are in the key, so a changed answer recomputes).
 * The list sends the first WORLD_FIT_PAGE; "Ver mais" reads the next pages from here (`moreWorldFits`); the wizard counts the
 * same set (no truncation).
 */
const fitPages = new Map<string, { at: number; rows: SojiJob[] }>();
/** Tests and profile changes: drop the kept sets (the next "Ver mais" recomputes and continues after its cursor). */
export const clearWorldFitPages = () => fitPages.clear();
const FIT_PAGE_TTL_MS = 300_000;
async function fitPagesKey(accountId: string, locale: string, early: boolean): Promise<string> {
  const [p, skills] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId }, select: { updatedAt: true } }),
    appDb().proSkill.findMany({ where: { accountId }, select: { name: true }, orderBy: { name: "asc" } }),
  ]);
  return JSON.stringify([accountId, locale, early, p?.updatedAt?.toISOString() ?? null, skills.map((x) => x.name)]);
}

/**
 * `worldPage`: send only the first page of scored Worldwide rows (the list); without it every row is returned (the wizard,
 * the alerts). Unscored Worldwide rows (the newest, filling a short list) are always sent.
 */
export async function allJobsForAccount(accountId: string, locale: string, opts: { scored: boolean; early?: boolean; world?: boolean; worldPage?: boolean }): Promise<JobList> {
  let worldBusy = false;
  const list = await allJobsInner(accountId, locale, opts, (v) => (worldBusy = v));
  if (!opts.world || !opts.scored) return Object.assign(list, { worldBusy });
  const scoredWorld = list.filter((j) => j.source === "world" && j.score != null);
  const key = await fitPagesKey(accountId, locale, opts.early ?? opts.scored);
  if (fitPages.size > 500) fitPages.clear();
  fitPages.set(key, { at: Date.now(), rows: scoredWorld });
  const fits = forYouCandidates(scoredWorld).length;
  if (!opts.worldPage || scoredWorld.length <= WORLD_FIT_PAGE) return Object.assign(list, { worldBusy, worldScored: { total: scoredWorld.length, fits, next: null } });
  const keep = new Set(scoredWorld.slice(0, WORLD_FIT_PAGE).map((j) => j.slug));
  const sent = list.filter((j) => !(j.source === "world" && j.score != null) || keep.has(j.slug));
  const last = scoredWorld[WORLD_FIT_PAGE - 1];
  return Object.assign(sent, { worldBusy, worldScored: { total: scoredWorld.length, fits, next: { slug: last.slug, offset: WORLD_FIT_PAGE } } });
}

/**
 * The next page of scored Worldwide rows after `cursor`, from the 5-minute set; when it expired (or the answers changed) the
 * set is computed again and the page continues after the cursor's row (or at its offset if that row left). Never repeats a
 * row the cursor passed, never skips one that stayed.
 */
export async function moreWorldFits(accountId: string, locale: string, opts: { early: boolean; cursor: WorldFitCursor }): Promise<{ rows: SojiJob[]; next: WorldFitCursor | null; fits: number; total: number }> {
  const key = await fitPagesKey(accountId, locale, opts.early);
  let hit = fitPages.get(key);
  if (!hit || Date.now() - hit.at > FIT_PAGE_TTL_MS) {
    await allJobsForAccount(accountId, locale, { scored: true, early: opts.early, world: true });
    hit = fitPages.get(key);
  }
  const rows = hit?.rows ?? [];
  const at = rows.findIndex((j) => j.slug === opts.cursor.slug);
  const from = at >= 0 ? at + 1 : Math.min(Math.max(0, opts.cursor.offset), rows.length);
  const page = rows.slice(from, from + WORLD_FIT_PAGE);
  const end = from + page.length;
  return { rows: page, next: end < rows.length && page.length ? { slug: page[page.length - 1].slug, offset: end } : null, fits: forYouCandidates(rows).length, total: rows.length };
}

/**
 * SPEC_WIZARD_CV_PRIMEIRO (Pedro 16/12, "Motor da App"): the public CV-first wizard ranks jobs with this same engine before
 * there is an account. `guest` replaces the database reads of the scored path (profile, roles, skills, time zone, board).
 */
export type GuestFeed = {
  profile: ProProfileRow;
  experiences: { title: string; bullets: unknown }[];
  skills: string[];
  timezone: string | null;
};
type ProProfileRow = NonNullable<Awaited<ReturnType<ReturnType<typeof appDb>["proProfile"]["findUnique"]>>>;

/** The engine of "Para ti" on a profile that lives only in the browser (no account). Scored, public jobs only, Worldwide on. */
export async function allJobsForGuest(guest: GuestFeed, locale: string): Promise<JobList> {
  let worldBusy = false;
  const list = await allJobsInner("", locale, { scored: true, early: false, world: true }, (v) => (worldBusy = v), guest);
  return Object.assign(list, { worldBusy });
}

async function allJobsInner(accountId: string, locale: string, opts: { scored: boolean; early?: boolean; world?: boolean }, setBusy: (v: boolean) => void, guest?: GuestFeed): Promise<SojiJob[]> {
  let worldBusy = false;
  const done = <T,>(v: T): T => (setBusy(worldBusy), v);
  const [{ getActiveJobs }, apps] = await Promise.all([import("@/lib/jobs"), guest ? Promise.resolve([] as { jobSlug: string | null; status: string }[]) : appDb().proApplication.findMany({ where: { accountId, jobSlug: { not: null } }, select: { jobSlug: true, status: true } })]);
  // Paid plans see SOJI Pro early-access jobs; the free plan sees the same public list as the site.
  const jobs = await getActiveJobs(locale, { early: opts.early ?? opts.scored, source: appJobReader() });
  const statusBySlug = new Map(apps.map((a) => [a.jobSlug!, a.status]));
  const base = (j: (typeof jobs)[number]) => ({
    slug: j.slug,
    title: j.translation?.title ?? j.slug,
    company: j.company,
    createdAt: j.createdAt.toISOString(),
    salary: { min: j.salaryMin, max: j.salaryMax, currency: j.salaryCurrency },
    status: statusBySlug.get(j.slug) ?? null,
    earlyUntil: j.earlyUntil?.toISOString() ?? null,
    source: "soji" as const,
    location: j.location,
    remote: j.remote,
    facts: readFacts((j as { facts?: unknown }).facts),
  });
  const sojiF = (j: (typeof jobs)[number]) => sojiFacets({ title: j.translation?.title ?? j.slug, company: j.company, location: j.location, remote: j.remote, salaryMin: j.salaryMin, salaryMax: j.salaryMax, salaryCurrency: j.salaryCurrency }, readFacts((j as { facts?: unknown }).facts));
  const techOn = (await getTechSettings()).publicOn;
  const techBase = (t: TechRow) => ({
    slug: t.rowSlug,
    title: t.title,
    company: t.company,
    createdAt: t.createdAt,
    salary: { min: null, max: null, currency: "USD" },
    status: statusBySlug.get(t.rowSlug) ?? null,
    earlyUntil: null,
    source: "tech" as const,
    techId: t.id,
    salaryText: t.salaryText,
    location: t.location,
    remote: true,
    facts: readFacts(t.facts),
    facets: techFacets({ title: t.title, company: t.company, countries: t.countries, salaryText: t.salaryText, description: t.translation.description }, readFacts(t.facts), jobWorkTypes({ source: "tech", title: t.title, employmentTypes: kindsOf(readFacts(t.facts)) })),
  });
  const worldBase = (w: WorldRow) => ({
    slug: w.rowSlug,
    title: w.title,
    company: w.company,
    createdAt: w.createdAt,
    salary: { min: null, max: null, currency: "USD" },
    status: statusBySlug.get(w.rowSlug) ?? null,
    earlyUntil: null,
    source: "world" as const,
    worldId: w.id,
    salaryText: w.salaryText,
    location: w.location,
    remote: false,
    workMode: w.workMode,
    facts: readFacts(w.facts),
    facets: w.facets,
  });
  if (!opts.scored) {
    // APP-549: the free plan sees the newest Worldwide roles of its own country (or anywhere), like the public section.
    // QA M5: no country in the profile → the country of the account's time zone.
    const ctx = opts.world ? await worldContext(accountId, false) : null;
    const [tech, world] = await Promise.all([
      techOn ? loadTechRows({ regions: ["WW", "EU"], take: TECH_FREE_ROWS }) : Promise.resolve([]),
      ctx ? loadWorldRowsState({ countries: ctx.scope.countries, modes: null, take: WORLD_FREE_ROWS }) : Promise.resolve({ rows: [] as WorldRow[], slow: false }),
    ]).then(([t, w]) => {
      worldBusy = w.slow;
      return [t, w.rows] as const;
    });
    // APP-553: the visa state needs only the person's nationalities and work authorisations (any plan).
    const rights = rightsOf(await appDb().proProfile.findUnique({ where: { accountId }, select: { nationalities: true, workAuth: true, workCountries: true } }));
    return done([
      ...jobs.map((j) => ({ ...base(j), facets: sojiF(j), score: null, elig: null, matched: false })),
      ...tech.map((t) => ({ ...techBase(t), score: null, elig: null, matched: false })),
      ...world.map((w) => ({ ...worldBase(w), score: null, elig: null, matched: false })),
    ]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ facts, ...r }) => ({ ...r, employmentTypes: kindsOf(facts) }))
      // The register lookup runs for everyone: "Com apoio de visto" does not depend on the person (Lead 01/12).
      .map(((lookup: SponsorLookup) => (r: Parameters<typeof finishVisa>[0] & Record<string, unknown>) => finishVisa(r, rights, lookup))(await sponsorRecords([...jobs.map((j) => j.company), ...tech.map((t) => t.company), ...world.map((w) => w.company)]))) as SojiJob[]);
  }

  const [p, exps, skills, acc] = guest
    ? [guest.profile, guest.experiences, guest.skills.map((name) => ({ name })), { timezone: guest.timezone }]
    : await Promise.all([
        appDb().proProfile.findUnique({ where: { accountId } }),
        appDb().proExperience.findMany({ where: { accountId }, select: { title: true, bullets: true } }),
        appDb().proSkill.findMany({ where: { accountId }, select: { name: true } }),
        appDb().academyLearner.findUnique({ where: { id: accountId }, select: { timezone: true } }),
      ]);
  const input = p ? profileToPrefs(p) : null;
  const guards = guardsFor(p);
  // APP-551: one compatibility scale for every source (world-score), from the profession, titles, areas, roles and skills.
  const terms = p ? worldTerms(scoringProfile(p), skills.map((s) => s.name)) : null;
  const chosen = new Set(arr<string>(p?.targetRoles));
  const compat = (title: string, company: string, body: string, engine: number, role: string | undefined) => engineCompat({ title, company, body }, engine, role, terms, chosen);
  const scoreBy = new Map<string, number>();
  const partsBy = new Map<string, FitParts>();
  const capBy = new Map<string, number>();
  const reasonBy = new Map<string, MatchReason>();
  let text: string | null = null;
  // APP-546: the wizard's kinds of work, free-text titles and sectors.
  const wanted = asWorkTypes(p?.workTypes);
  const mainType = mainWorkType(p);
  const avoid = asSectors(p?.sectorsAvoid);
  // APP-550: the profession (twice) and the secondary areas (once) with their English ESCO labels.
  const extra = p ? [wizardScoringText(asTitles(p.targetTitles), asSectors(p.sectorsSeek)), professionText(p)].filter(Boolean).join("\n") : "";
  if (p && input) {
    text = [p.headline, p.summary, ...exps.map((e) => `${e.title} ${arr<string>(e.bullets).join(" ")}`), ...skills.map((s) => s.name), extra].filter(Boolean).join("\n");
    const excluded = arr<string>(p.excludedPlatforms).map((x) => x.toLowerCase());
    for (const m of matchJobs(jobs, input.prefs, input.targetField, text)) {
      if (excluded.some((x) => m.job.company.toLowerCase().includes(x))) continue;
      const title = m.job.translation?.title ?? m.job.enTitle ?? "";
      if (!passesGuard(m.reason.role, title, guards, m.job.company)) continue;
      const c = compat(m.job.enTitle ?? title, m.job.company, `${m.job.translation?.summary ?? ""} ${m.job.translation?.description ?? ""}`, m.score, m.reason.role);
      if (c.score === null) continue;
      scoreBy.set(m.job.slug, c.score);
      partsBy.set(m.job.slug, c.parts);
      if (c.cap) capBy.set(m.job.slug, c.cap);
      reasonBy.set(m.job.slug, m.reason);
    }
  }
  type Row = SojiJob & { facts: JobFacts };
  const rows: Row[] = jobs.map((j) => ({
    ...base(j),
    facets: sojiF(j),
    score: scoreBy.get(j.slug) ?? null,
    reason: reasonBy.get(j.slug) ?? null,
    fitParts: partsBy.get(j.slug) ?? null,
    scoreCap: capBy.get(j.slug),
    matched: scoreBy.has(j.slug),
    elig: p ? canApply(j, p) : null,
  }));
  if (techOn) {
    const region = p?.country ? regionsOf([p.country]).split(",").filter(Boolean) : [];
    const pool = await loadTechRows({ regions: region.length ? ["WW", ...region] : null, take: TECH_POOL });
    const excluded = p ? arr<string>(p.excludedPlatforms).map((x) => x.toLowerCase()) : [];
    const fits = (p && input ? matchJobs(pool, input.prefs, input.targetField, text).filter((m) => !excluded.some((x) => m.job.company.toLowerCase().includes(x)) && passesGuard(m.reason.role, m.job.title, guards, m.job.company)) : [])
      .map((m) => ({ m, c: compat(m.job.title, m.job.company, m.job.translation?.description ?? "", m.score, m.reason.role) }))
      .filter((x): x is { m: (typeof x)["m"]; c: { score: number; parts: FitParts; cap?: number } } => x.c.score !== null)
      .sort((a, b) => b.c.score - a.c.score);
    // Best fits first; then the newest roles in the person's regions, unscored, so the Tech filter is never near empty.
    const picked: { t: TechRow; score: number | null; reason?: MatchReason; parts?: FitParts; cap?: number }[] = fits.slice(0, TECH_PAID_ROWS).map(({ m, c }) => ({ t: m.job, score: c.score, reason: m.reason, parts: c.parts, cap: c.cap }));
    const seen = new Set(picked.map((x) => x.t.id));
    for (const t of pool) {
      if (picked.length >= TECH_FREE_ROWS) break;
      if (!seen.has(t.id)) picked.push({ t, score: null });
    }
    for (const { t, score, reason, parts, cap } of picked)
      rows.push({ ...techBase(t), score, reason: reason ?? null, fitParts: parts ?? null, scoreCap: cap, matched: score !== null, elig: p ? canApply(t, p, { platform: false }) : null });
  }
  // APP-546 B: the wizard's "Onde e como" answers decide eligibility (unknown facts never block); APP-547 facts give the kinds.
  const prefs = p ? profilePrefs(p, acc?.timezone) : null;
  // APP-549: Worldwide hybrid / on-site roles — the candidates are filtered in the database by the wizard's countries and
  // work modes, a bounded pool is scored, the best fits are kept, then the newest fill the list (same rule as Tech).
  const scope = worldCandidateScope(prefs, p?.country ?? null);
  if (opts.world && !scope.skip) {
    // V9 QA I1: the shared engine rejects every non-remote role, so Worldwide roles are scored by `world-score` from the
    // profession, titles, areas, roles and skills; the candidates are read in the database by those words (not the
    // newest WORLD_POOL roles of any kind). The newest roles of the scope fill the list after the fits, unscored.
    const scorable = !!terms && hasWorldTerms(terms);
    const excluded = p ? arr<string>(p.excludedPlatforms).map((x) => x.toLowerCase()) : [];
    const [unique, newest] = await Promise.all([
      scorable ? worldPoolFits(scope, terms!, excluded) : Promise.resolve([] as { w: WorldRow; score: number; parts: FitParts }[]),
      loadWorldRowsState({ countries: scope.countries, modes: scope.modes, take: WORLD_FREE_ROWS }).then((w) => {
        worldBusy = w.slow;
        return w.rows;
      }),
    ]);
    // 02/12 (Lead): every Worldwide fit is in the list (no 80 cap): the list's fits after the per-row rules (level,
    // languages, visa-softened eligibility) are what the wizard counts. The newest roles only fill a short list.
    const picked: { w: WorldRow; score: number | null; parts?: FitParts }[] = [...unique];
    const seen = new Set(picked.map((x) => x.w.id));
    const seenKey = new Set(picked.map((x) => worldKey(x.w)));
    for (const w of newest) {
      if (picked.length >= WORLD_FREE_ROWS) break;
      // QA M7: the same role for several offices is listed once among the newest too.
      if (seen.has(w.id) || seenKey.has(worldKey(w))) continue;
      seenKey.add(worldKey(w));
      picked.push({ w, score: null });
    }
    for (const { w, score, parts } of picked)
      // The office place is not an eligibility list (canApply reads it as one), so a Worldwide row's eligibility comes only from
      // the wizard answers (`fit`, below): offices, visa, work mode.
      rows.push({ ...worldBase(w), score, reason: null, fitParts: parts ?? null, matched: score !== null, elig: null });
  }
  // APP-546 C: minimum pay per kind, level and company kind order the fits (notes, never hidden).
  const mins = asMinPay(p?.minPay);
  const seniority = asSeniority(p?.seniority);
  const sizes = asCompanySizes(p?.companySizes);
  const speaks = new Set(arr<{ code?: string }>(p?.languages).map((l) => l.code).filter((c): c is string => !!c));
  const rights = rightsOf(p);
  const lookup = await sponsorRecords(rows.map((r) => r.company));
  const withFacts = rows.map(({ facts, ...r }) => {
    const employmentTypes = kindsOf(facts);
    const gap = levelGap(r.title, seniority);
    const langs = missingLanguages(r.title, speaks);
    return {
      ...r,
      // APP-551: a title two or more levels from the person's ("Product Design Intern" for a lead) is not a fit; it stays
      // in Todas with the level note. QA I7: nor one that asks for a language the person does not list.
      matched: r.matched && !gap && !langs.length,
      missingLangs: langs.length ? langs : undefined,
      employmentTypes,
      fit: prefs ? jobEligibility(facts, prefs) : null,
      payLow: !!payBelow(facts.salary, employmentTypes ?? jobWorkTypes(r), mins),
      levelGap: gap,
      // "Porque te serve": the title's level is close to the person's (a level in the title, not two or more away).
      fitParts: r.fitParts && seniority && !gap && titleLevel(r.title) ? { ...r.fitParts, level: seniority } : r.fitParts,
      sizeFit: companySizeFit(r.source, sizes),
    };
  });
  return done(sortSojiJobs(applyWizardPrefs(withFacts.map((r) => finishVisa(r, rights, lookup)), wanted, mainType, avoid).map(withNotFit)));
}

/**
 * QA I7 · Languages a title asks for ("Customer Support - French Speaking", "Native Japanese", "Portuguese Linguistic
 * Evaluator") that the person does not list: language codes, or [] (none asked, one of them spoken, or no languages in
 * the profile).
 */
const EXTRA_LANGUAGES: { name: string; code: string }[] = [{ name: "ukrainian", code: "uk" }, { name: "chinese", code: "zh" }];
const LANGUAGE_NAMES = [...LANGUAGE_FACETS.map((l) => ({ name: l.slug.replace(/-/g, " "), code: l.code })), ...EXTRA_LANGUAGES];
/**
 * QA R2-M1/M2 · A language is asked only as "X Speaking", "X-speaking", "X speaker", "fluent (in) X", "native X",
 * "X native", "bilingual X", or with a language job word (linguist, translator, interpreter, localization, transcriber).
 * "German team", "French market" and "React Native" ask for nothing.
 */
function askedLanguages(title: string): string[] {
  const t = title.toLowerCase();
  const langJob = /\b(linguist\w*|translat\w*|interpret\w*|locali[sz]ation|transcri\w*)\b/.test(t);
  const out: string[] = [];
  for (const { name, code } of LANGUAGE_NAMES) {
    const n = name.replace(/ /g, "\\s+");
    const asked =
      new RegExp(`\\b${n}[\\s-]+(speaking|speaker|native)\\b`).test(t) ||
      new RegExp(`\\b(fluent|fluency|native|bilingual)\\s+(in\\s+)?(\\w+\\s*[/&,]\\s*)*${n}\\b`).test(t) ||
      (langJob && new RegExp(`\\b${n}\\b`).test(t)) ||
      // A list of languages before "Speaking": "(Chinese / Russian / French Speaking)".
      new RegExp(`\\b${n}\\s*[/&,]\\s*([\\w ]+[/&,]\\s*)*[\\w]+[\\s-]+speaking\\b`).test(t);
    if (asked && !out.includes(code)) out.push(code);
  }
  return out;
}
export function missingLanguages(title: string, speaks: Set<string>): string[] {
  if (!speaks.size) return [];
  const asked = askedLanguages(title).filter((c) => c !== "en");
  if (!asked.length || asked.some((c) => speaks.has(c))) return [];
  return asked;
}

/** QA I1 · Why a scored role is not a fit (the panel says it instead of the %): level, kind of work or language. */
export type NotFit = { kind: "level"; dir: "below" | "above" } | { kind: "type" } | { kind: "language"; langs: string[] };
export function withNotFit<T extends { matched: boolean; score: number | null; title: string; levelGap?: boolean; typeRank?: 0 | 1 | 2 | null; missingLangs?: string[] }>(r: T): T & { notFit?: NotFit } {
  if (r.matched || r.score == null) return r;
  const notFit: NotFit | undefined = r.levelGap ? { kind: "level", dir: titleLevel(r.title) === "senior" ? "above" : "below" } : r.missingLangs?.length ? { kind: "language", langs: r.missingLangs } : r.typeRank === 2 ? { kind: "type" } : undefined;
  return notFit ? { ...r, notFit } : r;
}

/**
 * APP-551 · Worldwide candidates in two pools read in the database: the profession and titles' precise words first, then
 * the secondary areas' and skills' words, so a broad area ("software") never crowds the person's own roles out of the
 * WORLD_POOL newest. Deduplicated, profession pool first.
 */
/**
 * 02/12 · The Worldwide fits of a person, from ONE place: the candidate pool scored with world-score, without the excluded
 * platforms, one per role (dedupeWorld), best first. The Vagas list carries them all and the wizard counts the list's fits (product
 * rule: the wizard count equals the fits Vagas can show).
 */
type PoolFit = { w: WorldRow; score: number; parts: FitParts };
/** Kept 5 minutes per scope + scoring terms + excluded platforms: a changed answer changes the key (no stale count). */
const poolFitCache = new Map<string, { at: number; v: Promise<PoolFit[]> }>();
export const POOL_FIT_TTL_MS = 300_000;
function worldPoolFits(scope: ReturnType<typeof worldCandidateScope>, terms: WorldTerms, excluded: string[]): Promise<PoolFit[]> {
  const key = JSON.stringify([scope, terms, excluded]);
  const hit = poolFitCache.get(key);
  if (hit && Date.now() - hit.at < POOL_FIT_TTL_MS) return hit.v;
  const v = computePoolFits(scope, terms, excluded).catch((e) => {
    poolFitCache.delete(key);
    throw e;
  });
  if (poolFitCache.size > 300) poolFitCache.clear();
  poolFitCache.set(key, { at: Date.now(), v });
  return v;
}
async function computePoolFits(scope: ReturnType<typeof worldCandidateScope>, terms: WorldTerms, excluded: string[]): Promise<PoolFit[]> {
  const cands = await worldCandidatePool(scope, terms);
  return dedupeWorld(
    cands
      .filter((w) => !excluded.some((x) => w.company.toLowerCase().includes(x)))
      .map((w) => {
        const e = worldExplain(w, terms);
        return { w, score: pointsScore(e.pts), parts: e.parts };
      })
      .filter((x): x is { w: WorldRow; score: number; parts: FitParts } => x.score !== null)
      .sort((a, b) => b.score - a.score || b.w.createdAt.localeCompare(a.w.createdAt)),
  );
}

async function worldCandidatePool(scope: ReturnType<typeof worldCandidateScope>, t: WorldTerms): Promise<WorldRow[]> {
  const [own, more] = await Promise.all([
    t.keywords.length ? loadWorldCandidates(scope, t.keywords, [], WORLD_POOL) : Promise.resolve([] as WorldRow[]),
    t.areaKeywords.length || t.skillKeywords.length || t.roleKeywords.length ? loadWorldCandidates(scope, [...t.areaKeywords, ...t.roleKeywords], t.skillKeywords, WORLD_POOL) : Promise.resolve([] as WorldRow[]),
  ]);
  const seen = new Set<string>();
  return [...own, ...more].filter((w) => (seen.has(w.id) ? false : (seen.add(w.id), true)));
}

/** APP-546 C: does the role's company kind match the person's preference? null without a preference (or wanting all kinds). */
export function companySizeFit(source: JobSource, sizes: CompanySize[]): boolean | null {
  if (!sizes.length || sizes.length === 3) return null;
  // APP-549: Worldwide boards mix every kind of employer, so the source says nothing about size.
  if (source === "world") return null;
  const tech = sizes.includes("startup") || sizes.includes("scaleup");
  const established = sizes.includes("established");
  return source === "tech" ? tech : established;
}

/**
 * APP-546: a role of a kind the person did not ask for stops being a fit (it stays in Todas, never hidden); fits keep
 * their kind rank (principal first) and the avoided-sector flag for ordering.
 */
export const PRINCIPAL_KIND_POINTS = 5;
export function applyWizardPrefs<T extends { source: JobSource; title: string; company: string; matched: boolean; score?: number | null; scoreCap?: number; employmentTypes?: WorkType[] | null }>(rows: T[], wanted: WorkType[], main: WorkType | null, avoid: Sector[]): (T & { typeRank: 0 | 1 | 2 | null; avoided: boolean })[] {
  return rows.map((r) => {
    const typeRank = workTypeRank(r, wanted, main);
    // QA I2 (Lead decision): the principal kind of work adds 5 points to the %, another wanted kind 0, an unwanted kind
    // is not a fit. The order then follows the % (fitOrder).
    // Never above 97 by this bonus (the top of the title scale), so the % keeps telling roles apart.
    const score = r.score != null && typeRank === 0 ? Math.max(r.score, Math.min(r.scoreCap ?? 97, r.score + PRINCIPAL_KIND_POINTS)) : r.score;
    return { ...r, score, typeRank, avoided: avoid.length > 0 && sectorHit(r, avoid), matched: r.matched && typeRank !== 2 };
  });
}

/** Tier order: matched & eligible (score desc) → other eligible (newest) → not eligible (newest). Stable. */
export function sortSojiJobs<T extends { score: number | null; matched: boolean; elig: { status: string } | null; createdAt: string; typeRank?: 0 | 1 | 2 | null; avoided?: boolean; fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null }>(rows: T[]): T[] {
  // APP-546 B: roles the wizard answers rule out (workplace, country, visa) join the ad's "cannot apply" at the end.
  const tier = (r: T) => (r.elig?.status === "no" || r.fit?.eligible === false ? 2 : r.matched ? 0 : 1);
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => tier(a.r) - tier(b.r) || (tier(a.r) === 0 ? fitOrder(a.r, b.r) : b.r.createdAt.localeCompare(a.r.createdAt)) || a.i - b.i)
    .map((x) => x.r);
}

/**
 * APP-549 · Who reads which Worldwide roles: paid plans by the wizard's countries and work modes (`worldCandidateScope`);
 * the free plan by its own country, or the country of its time zone when the profile has none (QA M5). `mixed` = no
 * country known, the newest roles of several countries (the list says so).
 */
async function worldContext(accountId: string, scored: boolean) {
  const [p, acc, apps] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().academyLearner.findUnique({ where: { id: accountId }, select: { timezone: true, locale: true } }),
    appDb().proApplication.findMany({ where: { accountId, jobSlug: { startsWith: "world:" } }, select: { jobSlug: true, status: true } }),
  ]);
  const prefs = scored && p ? profilePrefs(p, acc?.timezone) : null;
  const own = p?.country ? p.country.toUpperCase() : null;
  const free = own ?? countryFromAccount(acc?.timezone, acc?.locale);
  const scope = scored ? worldCandidateScope(prefs, own) : { countries: free ? [free] : null, modes: null, skip: false };
  return { p, prefs, scope, mixed: !scored && !free, statusBySlug: new Map(apps.map((a) => [a.jobSlug!, a.status])) };
}
type WorldCtx = Awaited<ReturnType<typeof worldContext>>;

/** One Worldwide role as a list row for this account (eligibility and notes only for paid plans, R4). Not scored. */
function worldListRow(w: WorldRow, ctx: WorldCtx, scored: boolean, lookup?: SponsorLookup) {
  const facts = readFacts(w.facts);
  const employmentTypes = kindsOf(facts);
  const mins = asMinPay(ctx.p?.minPay);
  return finishVisa({
    slug: w.rowSlug,
    title: w.title,
    company: w.company,
    createdAt: w.createdAt,
    salary: { min: null, max: null, currency: "USD" },
    status: ctx.statusBySlug.get(w.rowSlug) ?? null,
    earlyUntil: null,
    source: "world" as const,
    worldId: w.id,
    salaryText: w.salaryText,
    location: w.location,
    remote: false,
    workMode: w.workMode,
    score: null,
    reason: null,
    matched: false,
    elig: null,
    employmentTypes,
    fit: ctx.prefs ? jobEligibility(facts, ctx.prefs) : null,
    payLow: scored ? !!payBelow(facts.salary, employmentTypes ?? jobWorkTypes({ source: "world", title: w.title, employmentTypes }), mins) : false,
    levelGap: scored ? levelGap(w.title, asSeniority(ctx.p?.seniority)) : false,
    sizeFit: null,
    facets: w.facets,
  }, rightsOf(ctx.p), lookup ?? (() => []));
}
const withWizard = <T extends { source: JobSource; title: string; company: string; matched: boolean; employmentTypes?: WorkType[] | null }>(rows: T[], ctx: WorldCtx, scored: boolean) =>
  scored ? applyWizardPrefs(rows, asWorkTypes(ctx.p?.workTypes), mainWorkType(ctx.p), asSectors(ctx.p?.sectorsAvoid)) : rows;

type WorldStreamOpts = { scored: boolean; after: string | null; q?: string; since?: Date | null; exclude?: string[]; filters?: JobFilters };

/** One page of the Worldwide hybrid / on-site stream (scope and filters as before), each row with its place in the order. null = no Worldwide role can match. */
async function worldStream(ctx: WorldCtx, opts: WorldStreamOpts): Promise<StreamPage<SojiJob> | null> {
  const scope = filteredScope(ctx, opts.filters);
  if (!scope) return null;
  const exclude = new Set((opts.exclude ?? []).slice(0, WORLD_EXCLUDE_MAX));
  // B1: the posting driver's estimates come from the same snapshot cube as the counts.
  const estimates = scope.app ? postingEstimates(await appCube(), { filters: opts.filters ?? EMPTY_FILTERS, scope: scope.countries, scopeModes: scope.modes, fresh: !!opts.since, rights: rightsOf(ctx.p) }, scope.app.city ? (await appCities())[scope.countries?.[0] ?? ""] ?? [] : []) : undefined;
  const page = await readWorldPage({ countries: scope.countries, modes: scope.modes, q: opts.q, since: opts.since, take: WORLD_PAGE, after: opts.after, app: scope.app }, { take: WORLD_PAGE, after: opts.after, exclude, estimates });
  const lookup = await sponsorRecords(page.rows.map((w) => w.company));
  // withWizard keeps the order (a map), so the rows and their keys stay paired.
  const rows = withWizard(page.rows.map((w) => worldListRow(w, ctx, opts.scored, lookup)), ctx, opts.scored) as SojiJob[];
  return { items: rows.map((row, i) => ({ row, key: page.rows[i].key })), next: page.next, slow: page.slow };
}

/**
 * 04/12 · Todas's "Ver mais" (product owner: remote roles are part of every role): the Worldwide hybrid / on-site stream
 * (`worldStream`, unchanged rules) and the remote stream (`remoteStream`, the same reads as Remotas) after their positions in
 * the compound cursor, merged newest first, WORLD_PAGE rows (`mergeAllPages`). The two reads run one after the other (they
 * share the App's one world connection; in parallel the second would wait out its budget). A busy, slow or ended stream does
 * not stop the other. Free vs Pro: each stream's own rules (Worldwide scope by plan; remote rows on every plan, scores and
 * notes only on paid plans).
 */
export async function moreAllForAccount(
  accountId: string,
  opts: WorldStreamOpts & { cursor: AllCursor; noMirrors?: boolean },
): Promise<{ rows: SojiJob[]; next: string | null; slow?: boolean }> {
  const ctx = await worldContext(accountId, opts.scored);
  const c = opts.cursor;
  const t0 = Date.now();
  const world = c.world === "end" ? null : await worldStream(ctx, { ...opts, after: c.world });
  // 04/12 (product owner): a world read that was busy, slow or used its whole budget skips the remote read in this click
  // (never ~8 s per click); the remote stream stays where it was and the list offers "Continuar a procurar".
  const skipRemote = skipRemoteRead(c.remote, world, Date.now() - t0, PAGE_BUDGET_MS);
  const remote = c.remote === "end" ? null : skipRemote ? skippedStream<SojiJob>(c.remote) : await remoteStream(accountId, ctx, { ...opts, after: c.remote });
  const merged = mergeAllPages(c, { world, remote }, WORLD_PAGE, { world: (k) => k.id, remote: encodeRemoteCursor });
  return { rows: merged.rows, next: merged.next ? encodeAllCursor(merged.next) : null, slow: merged.slow };
}

/**
 * 04/12 · Vagas › Remotas: one row of the world store's remote roles for this account. A Tech & Startups mirror (techSlug)
 * is listed and opened as the Tech row ("tech:<slug>", the panel reads it from Tech & Startups); a remote role read from a
 * career site is a Worldwide row ("world:<slug>", remote). Eligibility notes only on paid plans, as for every row (R4).
 */
/**
 * The list ref of a Remotas row (pure, tested): a mirror opens as its Tech row ("tech:<slug>"), a career-site role as a
 * Worldwide row ("world:<slug>"). A mirror whose Tech slug fails validation is null (skipped): it can open neither as a
 * Tech row nor as a Worldwide row (the panel refuses Worldwide rows that have a techSlug).
 */
export function remoteRowSlug(r: Pick<RemoteRaw, "slug" | "techSlug">): string | null {
  if (r.techSlug) return parseTechRowSlug(techRowSlug(r.techSlug)) ? techRowSlug(r.techSlug) : null;
  return parseWorldRowSlug(worldRowSlug(r.slug)) ? worldRowSlug(r.slug) : null;
}

function remoteListRow(r: RemoteRaw, ctx: Pick<WorldCtx, "p" | "prefs">, scored: boolean, status: ReadonlyMap<string, string>, rights: Set<string> | null, lookup: SponsorLookup) {
  const facts = readFacts(r.facts);
  const employmentTypes = kindsOf(facts);
  const slug = remoteRowSlug(r) ?? worldRowSlug(r.slug);
  const tech = r.techSlug ? r.techSlug : null;
  const list = Array.isArray(r.countries) ? r.countries.filter((c): c is string => typeof c === "string") : [];
  const mins = asMinPay(ctx.p?.minPay);
  const source: JobSource = tech ? "tech" : "world";
  return finishVisa({
    slug,
    title: r.title,
    company: r.company,
    createdAt: (r.postedAt ?? r.firstSeenAt).toISOString(),
    salary: { min: null, max: null, currency: "USD" },
    status: status.get(slug) ?? null,
    earlyUntil: null,
    source,
    ...(tech ? {} : { worldId: r.id }),
    salaryText: r.salary,
    location: techLocation(list) || worldPlace(r.location, r.country),
    remote: true,
    score: null,
    reason: null,
    matched: false,
    elig: null,
    employmentTypes,
    fit: scored && ctx.prefs ? jobEligibility(facts, ctx.prefs) : null,
    payLow: scored ? !!payBelow(facts.salary, employmentTypes ?? jobWorkTypes({ source, title: r.title, employmentTypes }), mins) : false,
    levelGap: scored ? levelGap(r.title, asSeniority(ctx.p?.seniority)) : false,
    sizeFit: null,
    facets: remoteFacets(r),
  }, rights, lookup);
}

/** One Remotas page holds this many rows (the same page as "Ver mais vagas pelo mundo"). */
export const REMOTE_PAGE = WORLD_PAGE;

/**
 * 04/12 · "Ver mais vagas remotas": the next page of the world store's remote roles after `after` (an opaque cursor from
 * the previous page), newest first. Search and the App filters are checked on each step's rows with the browser's own
 * rules (`foldSearch`, `matchesFilters`), so the results equal what the list would show; "Novas" goes to the database.
 * Every plan, like "Ver mais vagas pelo mundo" in Todas: the free plan gets the rows without scores or eligibility notes.
 */
export async function moreRemoteForAccount(
  accountId: string,
  opts: { scored: boolean; after: string | null; q?: string; since?: Date | null; filters?: JobFilters },
): Promise<{ rows: SojiJob[]; next: string | null; slow?: boolean }> {
  if (remoteImpossible(opts.filters)) return { rows: [], next: null };
  if (opts.after && !decodeRemoteCursor(opts.after)) return { rows: [], next: null };
  const ctx = await worldContext(accountId, opts.scored);
  const page = await remoteStream(accountId, ctx, opts);
  if (!page) return { rows: [], next: null };
  return { rows: page.items.map((x) => x.row), next: page.next, slow: page.slow };
}

/** A remote row the stream may list: a valid ref, and not a Tech mirror when `noMirrors` (Todas with "Pelo mundo"). */
export function remoteKeeps(r: Pick<RemoteRaw, "slug" | "techSlug">, noMirrors: boolean): boolean {
  return remoteRowSlug(r) !== null && !(noMirrors && r.techSlug);
}

/**
 * One page of the remote stream (Remotas, and Todas's second stream), each row with its place in the order. null = no
 * remote role can match the filters (or the cursor is malformed).
 */
async function remoteStream(
  accountId: string,
  ctx: WorldCtx,
  opts: { scored: boolean; after: string | null; q?: string; since?: Date | null; filters?: JobFilters; noMirrors?: boolean },
): Promise<StreamPage<SojiJob> | null> {
  if (remoteImpossible(opts.filters)) return null;
  const after = opts.after ? decodeRemoteCursor(opts.after) : null;
  if (opts.after && !after) return null;
  const rights = rightsOf(ctx.p);
  const none = new Map<string, string>();
  const needle = foldSearch((opts.q ?? "").replace(/\s+/g, " ").trim().slice(0, 80));
  const f = opts.filters && jobFiltersCount(opts.filters) > 0 ? opts.filters : null;
  // 04/12: Todas with "Pelo mundo" skips the Tech & Startups mirrors (that origin hides them); read, so the cursor moves past.
  const noMirrors = !!opts.noMirrors;
  const keep =
    needle || f || noMirrors
      ? async (raw: RemoteRaw[]) => {
          const hits = (needle ? raw.filter((r) => foldSearch(`${r.title} ${r.company}`).includes(needle)) : raw).filter((r) => remoteKeeps(r, noMirrors));
          // The visa state needs the registers only when a visa filter is on.
          const lookup = f?.visa.length ? await sponsorRecords(hits.map((r) => r.company)) : () => [];
          return new Set(hits.filter((r) => !f || matchesFilters(remoteListRow(r, ctx, false, none, rights, lookup), f)).map((r) => r.id));
        }
      : undefined;
  const page = await readRemotePage({ after, take: REMOTE_PAGE, since: opts.since, keep });
  // The cursor stays the page's own (a skipped row was read, so paging moves past it).
  const listed = page.rows.filter((r) => remoteRowSlug(r) !== null);
  if (!listed.length) return { items: [], next: page.next, slow: page.slow };
  const slugs = listed.map((r) => remoteRowSlug(r)!);
  const [lookup, apps] = await Promise.all([
    sponsorRecords(listed.map((r) => r.company)),
    appDb().proApplication.findMany({ where: { accountId, jobSlug: { in: slugs } }, select: { jobSlug: true, status: true } }),
  ]);
  const status = new Map(apps.map((a) => [a.jobSlug!, a.status]));
  const rows = withWizard(listed.map((r) => remoteListRow(r, ctx, opts.scored, status, rights, lookup)), ctx, opts.scored) as SojiJob[];
  return { items: rows.map((row, i) => ({ row, key: { id: listed[i].id, postedAt: listed[i].postedAt, firstSeenAt: listed[i].firstSeenAt } })), next: page.next, slow: page.slow };
}

/**
 * 04/12 · How many open remote roles the world store holds (the Remotas caption), from the facets snapshot (`snap:facets`,
 * `mode.remote`; never a COUNT in a request on the VPS). Mirrors of Tech & Startups roles are included (they are the Tech rows
 * of the list). 0 when the section is off or no snapshot exists.
 */
export async function remoteWorldTotal(): Promise<number> {
  if (!worldEnabled()) return 0;
  try {
    return (await worldFacetCounts()).mode.remote ?? 0;
  } catch {
    return 0;
  }
}

/**
 * APP-553 · The Worldwide scope with the App filters: chosen countries replace the person's scope (any country may be
 * explored; "Remoto, todo o mundo" has no Worldwide role), chosen modes narrow hybrid / on-site (remote only → none), and
 * the other filters go to the database. null = no Worldwide role can match.
 */
function filteredScope(ctx: WorldCtx, f: JobFilters | undefined): { countries: string[] | null; modes: WorldMode[] | null; app: WorldAppFilter | null } | null {
  if (!f) return ctx.scope.skip ? null : { countries: ctx.scope.countries, modes: ctx.scope.modes, app: null };
  const chosen = f.countries.filter((c) => /^[A-Z]{2}$/.test(c) && c !== "WW");
  if (f.countries.length && !chosen.length) return null;
  if (!chosen.length && ctx.scope.skip) return null;
  const wanted = f.modes.filter((m): m is WorldMode => m === "hybrid" || m === "onsite");
  if (f.modes.length && !wanted.length) return null;
  const modes = wanted.length ? (ctx.scope.modes && !chosen.length ? wanted.filter((m) => ctx.scope.modes!.includes(m)) : wanted) : ctx.scope.modes;
  if (modes && !modes.length) return null;
  const rights = rightsOf(ctx.p);
  return { countries: chosen.length ? chosen : ctx.scope.countries, modes, app: { ...f, rights: rights ? [...rights].sort() : null } };
}

/**
 * APP-553 · Worldwide counts for the filters, from the snapshot cube (never counted in the request, VPS rule): every option
 * with the other filters applied, the total, and the top cities of the chosen countries. `counts` null when the cube cannot
 * give exact numbers (search, city, salary minimum) or there is no snapshot; the screen then shows no Worldwide count.
 */
export async function worldCountsForAccount(accountId: string, scored: boolean, opts: { q?: string; fresh?: boolean; filters?: JobFilters }): Promise<{ counts: FacetCounts | null; cities: { city: string; n: number }[]; mixed: boolean }> {
  const ctx = await worldContext(accountId, scored);
  const filters = opts.filters ?? EMPTY_FILTERS;
  const [cube, cities] = await Promise.all([appCube(), filters.countries.length ? appCities() : Promise.resolve({} as Record<string, { city: string; n: number }[]>)]);
  const counts = ctx.scope.skip && !filters.countries.length
    ? null
    : cubeCounts(cube, { filters, scope: ctx.scope.countries, scopeModes: ctx.scope.modes, fresh: !!opts.fresh, rights: rightsOf(ctx.p), search: opts.q ?? "" });
  const cityList = filters.countries.flatMap((c) => cities[c] ?? []).sort((a, b) => b.n - a.n).slice(0, 40);
  return { counts, cities: cityList, mixed: ctx.mixed };
}

/** APP-549 · Worldwide rows by reference (a compare link to roles that came with "Ver mais", QA B1). Closed ones are left out. */
export async function worldRowsByRefs(accountId: string, refs: string[], scored: boolean): Promise<SojiJob[]> {
  const slugs = refs.map(parseWorldRowSlug).filter((s): s is string => !!s);
  if (!slugs.length) return [];
  const [ctx, found] = await Promise.all([worldContext(accountId, scored), loadWorldRowsBySlugs(slugs)]);
  return withWizard(found.map((w) => worldListRow(w, ctx, scored)), ctx, scored);
}

/**
 * APP-549 · How many open Worldwide roles this account's list can reach, with the same search and "Novas" filter as the
 * list (QA I3; the "Origem" menu's count). `mixed`: the free plan without a known country.
 */
export async function worldTotalForAccount(accountId: string, scored: boolean, opts: { q?: string; since?: Date | null } = {}): Promise<{ total: number; atLeast: boolean; mixed: boolean }> {
  const ctx = await worldContext(accountId, scored);
  if (ctx.scope.skip) return { total: 0, atLeast: false, mixed: false };
  // APP-553 · VPS rule: no COUNT over the scope in a request. Without a search the snapshot cube gives the total; a
  // search on the VPS store gets no count (the menu then counts the loaded rows).
  if (!opts.q?.trim()) {
    const c = cubeCounts(await appCube(), { filters: EMPTY_FILTERS, scope: ctx.scope.countries, scopeModes: ctx.scope.modes, fresh: !!opts.since, rights: null, search: "" });
    if (c || worldOnVps()) return { total: c?.total ?? 0, atLeast: false, mixed: ctx.mixed };
  } else if (worldOnVps()) return { total: 0, atLeast: true, mixed: ctx.mixed };
  const { n, atLeast } = await countWorldRows({ countries: ctx.scope.countries, modes: ctx.scope.modes, q: opts.q, since: opts.since });
  return { total: n, atLeast, mixed: ctx.mixed };
}


/** APP-553 · The visa state of one Worldwide role for this account (a link to a role outside the loaded list). */
export async function worldVisaForAccount(accountId: string, rowSlug: string): Promise<VisaStatus | null> {
  const slug = parseWorldRowSlug(rowSlug);
  if (!slug) return null;
  const p = await appDb().proProfile.findUnique({ where: { accountId }, select: { nationalities: true, workAuth: true, workCountries: true } });
  const rights = rightsOf(p);
  if (!rights) return null;
  const [w] = await loadWorldRowsBySlugs([slug]);
  if (!w) return null;
  return finishVisa({ source: "world", company: w.company, facets: w.facets }, rights, await sponsorRecords([w.company])).visa;
}
