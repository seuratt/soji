"use server";

import { jobCvChecklist } from "@/lib/app/job-prep/service";
import { prepLettersFor } from "@/lib/app/prep-letters-server";
import type { ChecklistItem } from "@/lib/app/job-cv-checklist";

import { ondaBFor } from "@/lib/pro/onda-b-server";
import { openJobDetail } from "@/lib/app/job-details-week";
import { appliedWeek } from "@/lib/app/applied-week";
import { jobPrepState } from "./app-job-prep";
import { loadApplyData, type ApplyData } from "@/lib/app/apply-data";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { loadJobDetail, loadJobPanel, type ClosedJob, type JobDetail } from "@/lib/app/job-detail";
import { appDb } from "@/lib/app/db";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { asEducation, asExperience, asNotice, asSeniority, asStart, equipmentAnswer, profileHints, schedulesAnswer } from "@/lib/app/profile-wizard";
import { asMinPay, payBelow } from "@/lib/app/wizard-pay";
import { jobWorkTypes } from "@/lib/app/job-work-types";
import { kindsOf, moreRemoteForAccount, remoteWorldTotal, moreWorldFits as moreWorldFitsFor, type WorldFitCursor, moreAllForAccount, worldCountsForAccount, worldVisaForAccount, worldRowsByRefs, worldTotalForAccount, type SojiJob } from "@/lib/app/jobs-feed";
import { parseJobFilters, type FacetCounts } from "@/lib/app/job-filters";
import { parseJobRef, isJobRef } from "@/lib/app/job-ref";
import { WORLD_EXCLUDE_MAX } from "@/lib/app/world-feed";
import { ALL_START, decodeAllCursor } from "@/lib/app/world-cursor";
import { JOBS_NEW_DAYS } from "@/lib/app/jobs-query";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { jobWhere } from "@/lib/app/job-row";
import { fitReasonTexts } from "@/lib/app/fit-text";
import { recordJobView } from "@/lib/app/gamification/service";
import { visaRowText } from "@/lib/app/visa-text";
import { withListTexts } from "@/lib/app/job-list-texts";

/**
 * Everything the v2 job panel needs on open, in ONE server action (APP-517 Lead review): server actions run one after the
 * other, so two calls (detail, then preparation state) doubled the wait. The preparation state is only read on paid plans
 * and only for an open role. `closed`: the role exists but is no longer open; `missing`: unknown slug (QA I5).
 */
export type JobPanelData = {
  detail: JobDetail | null;
  closed: ClosedJob | null;
  missing: boolean;
  prep: Awaited<ReturnType<typeof jobPrepState>> | undefined;
  /** APP-544: what the posting asks that the person said in the wizard they don't have (equipment, years). Texts, every plan. */
  hints?: string[];
  /** APP-551 QA R2-M6: the level hint among `hints`, so the panel can leave it out when "Não conta como compatível" says it. */
  levelHint?: string;
  /** APP-552: the person's CVs and the role's application, for "Candidatar" (open roles only). */
  apply?: ApplyData;
  /** APP-553: the visa state of a Worldwide role opened by link (rows in the list carry their own). */
  visa?: SojiJob["visa"];
  /** Part 2 (prep_letters on): the Pro card offers the letter and message, no tailored CV. */
  letters?: boolean;
  /** Part 2: "O que esta vaga pede e o teu CV não mostra" (rules only, every plan); absent when off. */
  checklist?: { items: ChecklistItem[]; versionId: string | null };
  /**
   * Onda B (free plan): the week's job details. `limited` = this job was not opened because the week's limit is reached;
   * the panel then shows only the apply link (applying stays free) and the limit. `week` = the counter after this open.
   */
  limited?: { applyHref: string | null; used: number; limit: number };
  week?: { used: number; limit: number; left: number };
  /** Free plan: applications marked this week (10 a week, Pedro 2026-12-13). Absent on Pro. */
  applied?: { used: number; limit: number; left: number };
};

export async function jobPanelData(locale: string, slug: string, opts: { prep: boolean }): Promise<JobPanelData> {
  const { account, ent } = await currentAccess();
  if (!account || typeof slug !== "string" || slug.length > 200) return { detail: null, closed: null, missing: true, prep: undefined };
  const view = await loadJobPanel(slug, appLocale(locale), { early: ent.paid });
  const detail = "detail" in view ? view.detail : null;
  // Onda B: a free account opens a limited number of different jobs a week (the same job again is free).
  let week: JobPanelData["week"];
  if (detail && !ent.paid) {
    const b = await ondaBFor(account);
    if (b.on) {
      const gate = await openJobDetail(account.id, slug, b.settings.freeJobDetailsWeek);
      if (!gate.allowed) return { detail: null, closed: null, missing: false, prep: undefined, limited: { applyHref: detail.applyHref ?? null, used: gate.used, limit: gate.limit } };
      week = { used: gate.used, limit: gate.limit, left: gate.left };
    }
  }
  const [prep, profile, apply, applied] = await Promise.all([
    detail && opts.prep ? jobPrepState(slug) : Promise.resolve(undefined),
    detail
      ? appDb().proProfile.findUnique({
          where: { accountId: account.id },
          select: { experience: true, equipment: true, educationLevel: true, schedules: true, startWhen: true, noticePeriod: true, hoursPerWeek: true, seniority: true, inclusiveHints: true, minPay: true },
        })
      : Promise.resolve(null),
    detail ? loadApplyData(account, ent, slug) : Promise.resolve(undefined),
    // Free plan: this week's applications for "Faltam X de 10" (never fails the panel).
    detail && !ent.paid ? appliedWeek(account.id).catch(() => undefined) : Promise.resolve(undefined),
    // APP-554 · a role seen counts for the daily "see 3 roles" task (only while the game is visible; never fails the panel).
    detail ? recordJobView(account, slug).catch(() => undefined) : Promise.resolve(undefined),
  ]);
  const visa = detail && parseJobRef(slug)?.source === "world" ? await worldVisaForAccount(account.id, slug).catch(() => null) : undefined;
  const letters = detail ? await prepLettersFor(account) : false;
  const checklist = letters ? ((await jobCvChecklist(account.id, slug, locale, new Date()).catch(() => null)) ?? undefined) : undefined;
  const h = detail && profile ? hintTexts(detail, profile, appLocale(locale)) : { texts: [] as string[], level: undefined };
  return { detail, closed: "closed" in view ? view.closed : null, missing: "missing" in view, prep, hints: h.texts, levelHint: h.level, apply, visa, ...(letters ? { letters, checklist } : {}), ...(week ? { week } : {}), ...(applied ? { applied } : {}) };
}

/**
 * Facts the compare dialog (APP-518) needs and the list rows do not carry: hours per week, for up to 3 roles, in ONE
 * server action (the rows already give pay, place, eligibility, score and reasons). Paid plans only (compare is a Pro
 * tool); unknown, closed or repeated slugs are left out.
 */
export type JobsCompareFacts = Record<string, { hoursPerWeek: string | null }>;

export async function jobsCompareFacts(locale: string, slugs: string[]): Promise<JobsCompareFacts> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.paid || !Array.isArray(slugs)) return {};
  // QA B1: one parser for every source (SOJI, tech:, world:).
  const list = [...new Set(slugs.filter(isJobRef))].slice(0, 3);
  const out: JobsCompareFacts = {};
  await Promise.all(
    list.map(async (slug) => {
      const d = await loadJobDetail(slug, appLocale(locale), { early: true });
      if (d) out[slug] = { hoursPerWeek: d.hoursPerWeek };
    }),
  );
  return out;
}

type HintProfile = {
  experience: string | null;
  equipment: unknown;
  educationLevel: string | null;
  schedules: unknown;
  startWhen: string | null;
  noticePeriod: string | null;
  hoursPerWeek: number | null;
  seniority: string | null;
  inclusiveHints: boolean | null;
  minPay: unknown;
};

/** The wizard notes on a role (APP-544, APP-546 C): only claims backed by the posting, its facts or its title. */
function hintTexts(detail: JobDetail, p: HintProfile, l: ReturnType<typeof appLocale>): { texts: string[]; level?: string } {
  const w = WIZARD_V2_COPY[l];
  let level: string | undefined;
  const seniority = asSeniority(p.seniority);
  const out = profileHints(
    detail.description,
    {
      experience: asExperience(p.experience),
      equipment: equipmentAnswer(p.equipment),
      education: asEducation(p.educationLevel),
      schedules: schedulesAnswer(p.schedules),
      startWhen: asStart(p.startWhen),
      notice: asNotice(p.noticePeriod),
      hoursPerWeek: p.hoursPerWeek,
      seniority,
      inclusive: p.inclusiveHints === true,
    },
    { title: detail.title, hoursPerWeek: detail.hoursPerWeek },
  ).map((h) => {
    switch (h.kind) {
      case "years":
        return w.hints.years.replace("{asks}", String(h.asks)).replace("{have}", w.exp.options[h.have].toLowerCase());
      case "degree":
        return w.hints.degree.replace("{asks}", w.education.options[h.asks].toLowerCase()).replace("{have}", w.education.options[h.have].toLowerCase());
      case "hours":
        return w.hints.hours.replace("{asks}", String(h.asks)).replace("{have}", String(h.have));
      case "level":
        level = (h.asks === "senior" ? w.hints.levelSenior : w.hints.levelJunior).replace("{have}", w.seniority.options[h.have].toLowerCase());
        return level;
      default:
        return w.hints[h.kind];
    }
  });
  // Minimum pay (APP-546 C): only when the role states a salary in the same currency and the periods convert exactly.
  if (detail.facts) {
    const kinds = kindsOf(detail.facts) ?? jobWorkTypes({ source: detail.source ?? "soji", title: detail.title });
    const below = payBelow(detail.facts.salary, kinds, asMinPay(p.minPay));
    if (below) {
      const money = (n: number, cur: string) => new Intl.NumberFormat(l === "en" ? "en-GB" : l === "pt" ? "pt-PT" : "es-ES", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
      const per = `/${w.pay.period[below.period]}`;
      out.push(w.hints.pay.replace("{asks}", money(below.top, below.min.currency) + per).replace("{have}", money(below.min.amount, below.min.currency) + per));
    }
  }
  return { texts: out, level };
}

/**
 * APP-549 · "Ver mais vagas pelo mundo": the next page of Worldwide roles (keyset cursor = id of the last row shown), shaped
 * exactly like the list rows (place line, eligibility texts for paid plans), so the screen just appends them.
 */
const WORLD_ID = /^[a-z0-9]{10,40}$/i;
const since = (fresh: unknown) => (fresh === true ? new Date(Date.now() - JOBS_NEW_DAYS * 86_400_000) : null);

/** Rows as the v2 list shows them (place line, wizard notes for paid plans). */
function worldForList(rows: SojiJob[], l: ReturnType<typeof appLocale>, scored: boolean): SojiJob[] {
  const c = JOBS_COPY[l];
  return rows.map((j) => ({
    ...j,
    where: jobWhere(j, l, { ...c.v2, hybrid: c.v2.bar.mode.hybrid }),
    visaText: visaRowText(j.visa, l),
    fitText: scored ? fitReasonTexts(j.fit?.reasons, l, WIZARD_V2_COPY[l].reasons, c.v2.world) : undefined,
  }));
}

/**
 * APP-549 · Todas's "Ver mais" (QA I1): the next page after `after`, without the Worldwide roles already shown (`exclude`,
 * world ids). `fresh` = "Novas esta semana". 04/12: Worldwide hybrid / on-site and remote roles merged, newest first
 * (`moreAllForAccount`).
 */
export async function moreWorldJobs(locale: string, after: string | null, q: string, opts: { fresh?: boolean; exclude?: string[]; filters?: string; origin?: string | null } = {}): Promise<{ rows: SojiJob[]; next: string | null; slow?: boolean }> {
  const { account, ent } = await currentAccess();
  if (!account) return { rows: [], next: null };
  // 04/12: Todas pages the Worldwide and the remote streams together; `after` is their compound cursor (a bare world id from
  // an older page reads as that world position). Anything else starts nothing.
  const cursor = after === null ? ALL_START : decodeAllCursor(after);
  if (!cursor) return { rows: [], next: null };
  const exclude = Array.isArray(opts?.exclude) ? opts.exclude.filter((x): x is string => typeof x === "string" && WORLD_ID.test(x)).slice(0, WORLD_EXCLUDE_MAX) : [];
  const l = appLocale(locale);
  const scored = ent.can("alerts", "view");
  // APP-553: the App filters as the URL writes them (parsed and validated here, unknown values dropped).
  const filters = typeof opts?.filters === "string" ? parseJobFilters(new URLSearchParams(opts.filters.slice(0, 2000))) : undefined;
  // 04/12: origin "Pelo mundo" → the remote stream skips the Tech & Startups mirrors (that origin hides them).
  const noMirrors = opts?.origin === "world";
  const { rows, next, slow } = await moreAllForAccount(account.id, { scored, after: null, cursor, q: typeof q === "string" ? q.slice(0, 80) : "", since: since(opts?.fresh), exclude, filters, noMirrors });
  return { next, slow, rows: worldForList(rows, l, scored) };
}

/**
 * 04/12 · "Ver mais vagas remotas" (Vagas › Remotas): the next page of the world store's remote roles after `after` (the
 * opaque cursor of the previous page; anything else starts nothing), with the list's search, "Novas" and App filters. Every
 * plan, like "Ver mais vagas pelo mundo"; scores and eligibility notes only on paid plans.
 */
export async function moreRemoteJobs(locale: string, after: string | null, q: string, opts: { fresh?: boolean; filters?: string } = {}): Promise<{ rows: SojiJob[]; next: string | null; slow?: boolean }> {
  const { account, ent } = await currentAccess();
  if (!account) return { rows: [], next: null };
  if (after !== null && (typeof after !== "string" || after.length > 80)) return { rows: [], next: null };
  const l = appLocale(locale);
  const scored = ent.can("alerts", "view");
  const filters = typeof opts?.filters === "string" ? parseJobFilters(new URLSearchParams(opts.filters.slice(0, 2000))) : undefined;
  const { rows, next, slow } = await moreRemoteForAccount(account.id, { scored, after, q: typeof q === "string" ? q.slice(0, 80) : "", since: since(opts?.fresh), filters });
  return { next, slow, rows: worldForList(rows, l, scored) };
}

/** 04/12 · Open remote roles in the world store (the Remotas caption), from the facets snapshot. Signed-in accounts only. */
export async function remoteJobsTotal(): Promise<number> {
  const { account } = await currentAccess();
  if (!account) return 0;
  return remoteWorldTotal();
}

/** APP-549 · Worldwide rows by reference (a compare link to roles loaded with "Ver mais", QA B1). Paid plans only (compare). */
export async function worldJobsByRefs(locale: string, refs: string[]): Promise<SojiJob[]> {
  const { account, ent } = await currentAccess();
  if (!account || !Array.isArray(refs)) return [];
  const scored = ent.can("alerts", "view");
  if (!scored) return [];
  const list = [...new Set(refs.filter((r) => parseJobRef(r)?.source === "world"))].slice(0, 3);
  if (!list.length) return [];
  return worldForList(await worldRowsByRefs(account.id, list, scored), appLocale(locale), scored);
}

/** APP-549 · The "Origem" count of Worldwide roles with the list's search and "Novas" filter (QA I3), cached 5 minutes. */
export async function worldJobsCount(q: string, fresh: boolean): Promise<{ n: number; atLeast: boolean }> {
  const { account, ent } = await currentAccess();
  if (!account) return { n: 0, atLeast: false };
  const { total, atLeast } = await worldTotalForAccount(account.id, ent.can("alerts", "view"), { q: typeof q === "string" ? q.slice(0, 80) : "", since: since(fresh) });
  return { n: total, atLeast };
}

/**
 * APP-553 · Worldwide counts for the filters (each option with the other filters applied), from the snapshot cube, and the
 * top cities of the chosen countries. `counts` null = no exact Worldwide count for this combination (search, city, minimum).
 */
export async function worldFilterCounts(filters: string, q: string, fresh: boolean): Promise<{ counts: FacetCounts | null; cities: { city: string; n: number }[] }> {
  const { account, ent } = await currentAccess();
  if (!account) return { counts: null, cities: [] };
  const f = parseJobFilters(new URLSearchParams(typeof filters === "string" ? filters.slice(0, 2000) : ""));
  const { counts, cities } = await worldCountsForAccount(account.id, ent.can("alerts", "view"), { q: typeof q === "string" ? q.slice(0, 80) : "", fresh: fresh === true, filters: f });
  return { counts, cities };
}

/**
 * 02/12 · The next page of the person's scored Worldwide rows (fits first, the list's order), from the server's 5-minute
 * set (recomputed when it expired), after `cursor`. Paid plans only (scores).
 */
export async function moreWorldFits(locale: string, cursor: WorldFitCursor): Promise<{ rows: SojiJob[]; next: WorldFitCursor | null }> {
  const { account, ent } = await currentAccess();
  if (!account || !cursor || typeof cursor.slug !== "string" || cursor.slug.length > 200 || !Number.isInteger(cursor.offset) || cursor.offset < 0) return { rows: [], next: null };
  const scored = ent.can("alerts", "view");
  if (!scored) return { rows: [], next: null };
  const l = appLocale(locale);
  const { rows, next } = await moreWorldFitsFor(account.id, l, { early: scored, cursor: { slug: cursor.slug, offset: cursor.offset } });
  return { rows: withListTexts(rows, l, true), next };
}
