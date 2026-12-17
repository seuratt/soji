import type { Account } from "@/lib/app/account";
import { appDb } from "@/lib/app/db";
import { getEntitlement, type Entitlement } from "@/lib/app/entitlements";
import { aiCreditState, type CreditEnt } from "@/lib/app/ai/quota";
import { creditCost } from "@/lib/app/ai/credits";
import { aiPaused, capReached, lisbonDayStart, lisbonMonth, recordAiUsage, sendOwnerAiAlert } from "@/lib/app/ai/cost";
import { microUsdToEur } from "@/lib/app/ai/pricing";
import { appLocale, appPath } from "@/lib/app/copy";
import { notify } from "@/lib/app/notifications";
import { getAppSettings } from "@/lib/app/settings";
import type { MatchLevel } from "@/lib/app/onda-a";
import { wdb } from "@/lib/world/db";
import { storeWorldRole } from "@/lib/world/store";
import { aviOn, nextWeekly, searchRefunds } from "./core";
import { readJobLink, type ReadDeps } from "./read-link";
import { callAviSearch, type SearchCall, type SearchInput } from "./search-ai";
import { fitFor } from "./service";

/**
 * Avi agent · web search outside our base (SPEC_AVI_AGENTE 2026-12-17, Pedro's polls). 2 credits on every plan, counted while
 * the AviSearch row is QUEUED/RUNNING/DONE (quota.ts): FAILED (technical failure, cap) and REFUNDED (fewer than 3 good
 * matches) give them back. Runs right after the request (after()); the 10-minute cron picks up what was left and the
 * weekly repeats. Avi-only monthly cap (avi_monthly_cap_eur, 25 €): new searches wait until the 1st, the owner is told.
 */
export const AVI_KINDS = ["AVI_PARSE", "AVI_SEARCH"] as const;
export const SEARCH_STEPS = 4;
/** Candidates read per search (each through our own rules). */
const READ_CAP = 12;
const STUCK_MS = 20 * 60_000;

export type SearchError = "off" | "no_credits" | "cap" | "paused" | "read_only";
type Acc = Pick<Account, "id" | "email" | "locale">;

/** This month's Avi spend in euros (Lisbon calendar). */
export async function aviMonthEur(now = new Date()): Promise<number> {
  const r = await appDb().aiUsage.aggregate({ where: { kind: { in: [...AVI_KINDS] }, createdAt: { gte: lisbonDayStart(`${lisbonMonth(now)}-01`) } }, _sum: { costMicroUsd: true } });
  return microUsdToEur(r._sum.costMicroUsd ?? 0);
}

export async function aviCapReached(now = new Date()): Promise<boolean> {
  const s = await getAppSettings();
  return capReached(await aviMonthEur(now), s.aviMonthlyCapEur);
}

export async function requestSearch(
  account: Acc,
  ent: CreditEnt & Pick<Entitlement, "readOnly">,
  opts: { weekly?: boolean } = {},
  now = new Date(),
): Promise<{ ok: true; id: string; existing: boolean } | { ok: false; error: SearchError }> {
  const settings = await getAppSettings();
  if (!aviOn(settings, account)) return { ok: false, error: "off" };
  if (ent.readOnly) return { ok: false, error: "read_only" };
  const running = await appDb().aviSearch.findFirst({ where: { accountId: account.id, status: { in: ["QUEUED", "RUNNING"] } }, select: { id: true } });
  if (running) return { ok: true, id: running.id, existing: true };
  if (await aiPaused(now)) return { ok: false, error: "paused" };
  if (capReached(await aviMonthEur(now), settings.aviMonthlyCapEur)) return { ok: false, error: "cap" };
  const credits = await aiCreditState(account.id, ent, now);
  if (credits.left < creditCost("SEARCH")) return { ok: false, error: "no_credits" };
  const row = await appDb().aviSearch.create({ data: { accountId: account.id, weekly: !!opts.weekly, steps: SEARCH_STEPS }, select: { id: true } });
  if (opts.weekly !== undefined) await setWeekly(account.id, opts.weekly, now);
  return { ok: true, id: row.id, existing: false };
}

/** "Repetir todas as semanas": 2 credits each week until turned off. */
export async function setWeekly(accountId: string, on: boolean, now = new Date()) {
  const data = { weeklySearch: on, nextSearchAt: on ? nextWeekly(now) : null };
  await appDb().aviPrefs.upsert({ where: { accountId }, create: { accountId, ...data }, update: data });
}

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** What the model is told about the person: short facts, never the CV text or contact details. */
async function searchInput(account: Acc): Promise<SearchInput | null> {
  const [p, skills, seen] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId: account.id } }),
    appDb().proSkill.findMany({ where: { accountId: account.id }, select: { name: true }, take: 15 }),
    appDb().aviFind.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 60, select: { title: true, company: true } }),
  ]);
  if (!p) return null;
  const titles = arr<string>(p.targetTitles).filter((t) => typeof t === "string").slice(0, 6);
  const profession = p.profession ?? p.headline ?? "";
  if (!profession && !titles.length) return null;
  const countries = [...new Set([p.country, ...arr<string>(p.workCountries), ...arr<string>(p.relocateCountries)].filter((c): c is string => typeof c === "string" && /^[A-Z]{2}$/.test(c)))].slice(0, 6);
  return {
    profile: {
      profession: profession.slice(0, 120), titles, level: p.seniority ?? null, skills: skills.map((s) => s.name.slice(0, 40)),
      countries, modes: arr<string>(p.workplaces).filter((m) => typeof m === "string"), languages: arr<{ code?: string }>(p.languages).map((l) => l.code ?? "").filter(Boolean),
    },
    country: p.country ?? null,
    uiLanguage: appLocale(account.locale),
    seen: seen.map((s) => `${s.company} · ${s.title}`),
  };
}

const finish = (id: string, data: { status: "DONE" | "FAILED" | "REFUNDED"; reason?: string; found?: number; good?: number }, now: Date) =>
  appDb().aviSearch.update({ where: { id }, data: { ...data, step: SEARCH_STEPS, finishedAt: now } });

export type RunDeps = { call?: (input: SearchInput) => Promise<SearchCall>; read?: ReadDeps; now?: () => Date };

/** Runs one queued search to its end. Never throws; a second runner on the same row does nothing. */
export async function runSearch(id: string, deps: RunDeps = {}): Promise<"done" | "refunded" | "failed" | "skipped"> {
  const now = deps.now ?? (() => new Date());
  const claimed = await appDb().aviSearch.updateMany({ where: { id, status: "QUEUED" }, data: { status: "RUNNING", claimedAt: now(), step: 1 } });
  if (!claimed.count) return "skipped";
  const row = await appDb().aviSearch.findUniqueOrThrow({ where: { id } });
  try {
    const account = await appDb().academyLearner.findUnique({ where: { id: row.accountId }, select: { id: true, email: true, locale: true } });
    if (!account) return (await finish(id, { status: "FAILED", reason: "no_account" }, now()), "failed");
    if (await aviCapReached(now())) {
      await finish(id, { status: "FAILED", reason: "cap" }, now());
      await sendOwnerAiAlert("Avi: limite mensal atingido", `A pesquisa ${id} foi parada: o gasto do Avi chegou ao limite deste mês (avi_monthly_cap_eur). Os créditos foram devolvidos. As pesquisas voltam no dia 1.`).catch(() => false);
      return "failed";
    }
    const input = await searchInput(account);
    if (!input) return (await finish(id, { status: "FAILED", reason: "no_profile" }, now()), "failed");
    const res = await (deps.call ?? callAviSearch)(input);
    await recordAiUsage({ kind: "AVI_SEARCH", queue: "AVI", itemId: id, learnerId: account.id }, res.calls, now(), `avi:${id}`);
    if (!res.ok) return (await finish(id, { status: "FAILED", reason: res.error.slice(0, 40) }, now()), "failed");

    // Step 2: every address through our own reader (public, readable, open, recent, not LinkedIn/Indeed).
    await appDb().aviSearch.update({ where: { id }, data: { step: 2 } });
    const reads = [];
    for (const c of res.candidates.slice(0, READ_CAP)) reads.push({ c, r: await readJobLink(c.url, { ...deps.read, now: now() }).catch(() => null) });

    // Step 3: store, match, keep.
    await appDb().aviSearch.update({ where: { id }, data: { step: 3 } });
    let found = 0;
    let good = 0;
    for (const { c, r } of reads) {
      if (!r?.ok) continue;
      const outcome = await storeWorldRole({ primary: r.job, title: r.job.title, countries: r.job.countries, location: r.job.location, postedAt: r.job.postedAt ?? null, variants: null }, now()).catch(() => "full" as const);
      if (outcome === "full") continue;
      const stored = await wdb().worldJob.findUnique({ where: { externalId: r.job.id }, select: { slug: true } });
      if (!stored) continue;
      const fit = await fitFor(account.id, r.job);
      if (fit.level === "weak" || fit.levelGap) continue;
      found++;
      if (fit.level === "strong" || fit.level === "good") good++;
      const jobRef = `world:${stored.slug}`;
      const data = { title: r.job.title.slice(0, 300), company: r.job.company.slice(0, 160), url: r.job.url.slice(0, 1000), level: fit.level, why: c.why.slice(0, 300), searchId: id };
      await appDb().aviFind.upsert({ where: { accountId_jobRef: { accountId: account.id, jobRef } }, create: { accountId: account.id, origin: "search", jobRef, ...data }, update: data });
    }
    const refunded = searchRefunds(good);
    await finish(id, { status: refunded ? "REFUNDED" : "DONE", found, good }, now());
    const l = appLocale(account.locale);
    const title = { en: `Avi found ${found} jobs for you`, pt: `O Avi encontrou ${found} vagas para ti`, es: `Avi ha encontrado ${found} ofertas para ti` }[l];
    const body = refunded ? { en: "Fewer than 3 strong matches: your 2 credits are back.", pt: "Menos de 3 vagas que te servem bem: os teus 2 créditos voltaram.", es: "Menos de 3 ofertas que encajan: tus 2 créditos han vuelto." }[l] : undefined;
    await notify(account.id, "NEW_JOBS", title, { body, href: appPath(l, "") }).catch(() => undefined);
    return refunded ? "refunded" : "done";
  } catch (e) {
    console.warn("[avi] search failed", id, e instanceof Error ? e.message : e);
    await finish(id, { status: "FAILED", reason: "error" }, now()).catch(() => undefined);
    return "failed";
  }
}

/** Cron: runs a search left queued, fails one stuck mid-run (credits back), and starts the weekly repeats that are due. */
export async function searchCron(now = new Date(), deps: RunDeps = {}) {
  const stuck = await appDb().aviSearch.updateMany({ where: { status: "RUNNING", claimedAt: { lt: new Date(now.getTime() - STUCK_MS) } }, data: { status: "FAILED", reason: "stuck", finishedAt: now } });
  const due = await appDb().aviPrefs.findMany({ where: { weeklySearch: true, nextSearchAt: { lte: now } }, take: 5 });
  let weekly = 0;
  for (const p of due) {
    await appDb().aviPrefs.update({ where: { accountId: p.accountId }, data: { nextSearchAt: nextWeekly(now) } });
    const acc = await appDb().academyLearner.findUnique({ where: { id: p.accountId } });
    if (!acc) continue;
    const r = await requestSearch(acc, getEntitlement(acc, now), {}, now).catch(() => null);
    if (r?.ok && !r.existing) {
      weekly++;
      await appDb().aviSearch.update({ where: { id: r.id }, data: { weekly: true } });
    }
  }
  const left = await appDb().aviSearch.findFirst({ where: { status: "QUEUED", createdAt: { lt: new Date(now.getTime() - 2 * 60_000) } }, orderBy: { createdAt: "asc" }, select: { id: true } });
  const ran = left ? await runSearch(left.id, deps) : null;
  return { stuck: stuck.count, weekly, ran };
}

/** For the progress sheet ("A procurar… 2 de 4") and the result cards. */
export async function searchStatus(accountId: string, id: string) {
  const s = await appDb().aviSearch.findFirst({ where: { id, accountId }, select: { id: true, status: true, step: true, steps: true, found: true, good: true, reason: true } });
  if (!s) return null;
  const finds = s.status === "DONE" || s.status === "REFUNDED" ? await appDb().aviFind.findMany({ where: { accountId, searchId: id }, orderBy: [{ level: "desc" }, { createdAt: "asc" }], take: 15 }) : [];
  return { ...s, finds: finds.map((f) => ({ jobRef: f.jobRef, title: f.title, company: f.company, url: f.url, why: f.why, level: (f.level as MatchLevel | null) ?? null })) };
}
