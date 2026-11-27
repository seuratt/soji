import { preparationList } from "../preparation-load";
import { accountTransaction } from "../account-transaction";
import { fitsConfirmedPreferences } from "./preferences";
import { appDb, appJobReader } from "@/lib/app/db";
import { Prisma } from "@prisma/client";
import { getEntitlement } from "@/lib/app/entitlements";
import { jobsForAccount } from "@/lib/app/jobs-feed";
import { buildBaseDoc } from "@/lib/app/base-cv";
import { redactForAgent } from "@/lib/cv/redact";
import { appLocale } from "@/lib/app/copy";
import { CV_V2_COPY } from "@/lib/app/copy-cv-v2";
import { ITEMS, LEASE_MS, lisbonDay, MAX_ATTEMPTS, MAX_CANDIDATES, TOP, deliveryMonday, moduleForSkill, runnerResultSchema, validateRunnerResult } from "./core";
import { REPORTS_TO_HIDE, verifyJob } from "./verify";
import type { CvDoc } from "@/lib/cv/render";

/**
 * Weekly Market Match service (spec §9, APP-201/202/203/205/209). The executor (Claude routine today, Anthropic API later — §9.8)
 * only talks to claim() and storeResult(); everything else here is plain database work, no AI.
 */
const DAY = 86_400_000;
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const asDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);

export type Candidate = { preparation?:string; country?:string|null; languages?:string[]; rate?:{min:number|null;max:number|null;currency:string;origin:string}; ref: string; slug: string; title: string; company: string; score: number; elig: string; verified: boolean; checkedAt: string };

/** Jobs that 2+ different people reported: hidden from every weekly match until the owner reviews them. */
async function hiddenRefs(): Promise<Set<string>> {
  const rows = await appDb().jobReport.groupBy({ by: ["jobRef"], _count: true });
  return new Set(rows.filter((r) => r._count >= REPORTS_TO_HIDE).map((r) => r.jobRef));
}

/** Pre-selection without AI (APP-201): up to 40 open roles that fit, not ruled out, not already shown in the last 4 weeks or applied to. */
export async function preselect(accountId: string, locale: string, now: Date): Promise<Candidate[]> {
  const [feed, recent, hidden, preferences] = await Promise.all([
    jobsForAccount(accountId, locale, Number.MAX_SAFE_INTEGER, { early: true, preparation:true }),
    appDb().weeklyMatch.findMany({ where: { accountId, status: "DELIVERED", weekOf: { gte: new Date(now.getTime() - 28 * DAY) } }, select: { jobs: true } }),
    hiddenRefs(), appDb().matchFeedback.findMany({where:{accountId},select:{minRate:true,currency:true,excludedArea:true}}),
  ]);
  if (!feed) return [];
  const shown = new Set(recent.flatMap((w) => arr<{ ref: string }>(w.jobs).map((j) => j.ref)));
  const rows = await appJobReader().findMany({
    where: { slug: { in: feed.map((j) => j.slug) } },
    select: { slug: true, active: true, verifiedAt: true, referralUrl: true, translations: { where: { locale: "en" }, select: { description: true } } },
  });
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const out: Candidate[] = [];
  for (const j of feed) {
    if (out.length >= MAX_CANDIDATES) break;
    if (j.elig.status === "no" || j.status || shown.has(j.slug) || hidden.has(j.slug)) continue;
    const row = bySlug.get(j.slug);
    const details = j.preparation;
    if (!row || !details || !fitsConfirmedPreferences(details,preferences)) continue;
    const v = verifyJob({ active: row.active, verifiedAt: row.verifiedAt, referralUrl: row.referralUrl, text: row.translations[0]?.description ?? "" }, now);
    if (v.exclude) continue;
    out.push({ preparation:details.status,country:details.country,languages:details.languages,rate:details.rate, ref: j.slug, slug: j.slug, title: j.title, company: j.company, score: j.score, elig: j.elig.status, verified: v.verified, checkedAt: v.checkedAt });
  }
  return out;
}

/** Sunday 18:00 queue (APP-201): one row per eligible account for next Monday. Idempotent (unique account+week). */
export async function queueWeek(now: Date, opts: { onlyAccountId?: string; priority?: number } = {}) {
  const weekOf = asDate(deliveryMonday(now));
  const accounts = await appDb().academyLearner.findMany({
    where: { deletedAt: null, OR: [{ plan: { in: ["TRIAL", "ACTIVE", "CANCELED_UNTIL_END"] } }, { proGrantEndsAt: { gt: now } }], onboardingStep: { gte: 4 }, ...(opts.onlyAccountId ? { id: opts.onlyAccountId } : {}) },
  });
  let queued = 0;
  let skipped = 0;
  for (const a of accounts) {
    if (!getEntitlement(a, now).can("weeklyMatch", "edit")) continue;
    if (await appDb().weeklyMatch.findUnique({ where: { accountId_weekOf: { accountId: a.id, weekOf } }, select: { id: true } })) continue;
    const candidates = await preselect(a.id, appLocale(a.locale), now);
    await appDb().weeklyMatch.create({
      data: { accountId: a.id, weekOf, status: candidates.length ? "QUEUED" : "SKIPPED", priority: opts.priority ?? 0, candidates: candidates as unknown as Prisma.InputJsonValue },
    });
    if (candidates.length) queued++;
    else skipped++;
  }
  return { weekOf: weekOf.toISOString().slice(0, 10), queued, skipped };
}

/**
 * Extra Market Match from a one-off pack (spec 2026-11-18 §11): same candidates rule (jobs sent in the last 4 weeks are left
 * out), delivered as soon as it is READY (priority 1). Keyed on a non-Monday date so it never collides with the weekly one.
 */
export async function queueExtraMatch(accountId: string, now: Date): Promise<"queued" | "empty" | "busy"> {
  const a = await appDb().academyLearner.findUnique({ where: { id: accountId } });
  if (!a) return "empty";
  if (await appDb().weeklyMatch.findFirst({ where: { accountId, status: { in: ["QUEUED", "CLAIMED", "READY"] }, priority: 1 }, select: { id: true } })) return "busy";
  const day = new Date(`${lisbonDay(now)}T00:00:00Z`);
  if (day.getUTCDay() === 1) day.setUTCDate(day.getUTCDate() + 1);
  if (await appDb().weeklyMatch.findUnique({ where: { accountId_weekOf: { accountId, weekOf: day } }, select: { id: true } })) return "busy";
  const candidates = await preselect(accountId, appLocale(a.locale), now);
  if (!candidates.length) return "empty";
  await appDb().weeklyMatch.create({ data: { accountId, weekOf: day, status: "QUEUED", priority: 1, candidates: candidates as unknown as Prisma.InputJsonValue } });
  return "queued";
}

/** Trial started mid-week (§9.6): a first match that does not wait for Monday (priority, delivered as soon as READY). */
export async function queueTrialFirstMatch(accountId: string, now: Date) {
  // Audit 2026-11-25 step 5: the free week starts with AI preparation per role (2) instead of a first AI Market Match.
  void accountId;
  void now;
  return { weekOf: "", queued: 0, skipped: 0 };
}

export type AgentItem = {
  id: string;
  locale: string;
  trialLimited: boolean;
  profile: { headline: string; summary: string; targetRoles: string[]; languages: { code: string; level: string }[]; country: string | null };
  baseCv: CvDoc;
  candidates: (Candidate & { description: string })[];
  instructions: { top: number; items: number; messageMaxWords: number; rules: string[] };
};

/** Gives the runner up to `limit` items (APP-202). Expired leases go back to the queue; too many attempts → FAILED. */
export async function claim(limit: number, now: Date): Promise<AgentItem[]> {
  const expired = await appDb().weeklyMatch.findMany({ where: { status: "CLAIMED", leaseUntil: { lt: now } } });
  for (const e of expired) {
    await appDb().weeklyMatch.updateMany({ where: { id: e.id, status: "CLAIMED", leaseUntil: e.leaseUntil, attempts: e.attempts }, data: e.attempts + 1 >= MAX_ATTEMPTS ? { status: "FAILED", error: "lease expired too many times" } : { status: "QUEUED", attempts: { increment: 1 }, leaseUntil: null } });
  }
  const rows = await appDb().weeklyMatch.findMany({ where: { status: "QUEUED" }, orderBy: [{ priority: "desc" }, { createdAt: "asc" }], take: Math.min(Math.max(limit, 1), 10) });
  const out: AgentItem[] = [];
  for (const r of rows) {
    const got = await appDb().weeklyMatch.updateMany({ where: { id: r.id, status: "QUEUED" }, data: { status: "CLAIMED", claimedAt: now, leaseUntil: new Date(now.getTime() + LEASE_MS) } });
    if (!got.count) continue; // another runner took it
    const acc = await appDb().academyLearner.findUnique({ where: { id: r.accountId } });
    const p = await appDb().proProfile.findUnique({ where: { accountId: r.accountId } });
    if (!acc) continue;
    const l = appLocale(acc.locale);
    const cands = arr<Candidate>(r.candidates);
    const jobs = await appJobReader().findMany({ where: { slug: { in: cands.map((c) => c.slug) } }, select: { slug: true, translations: { where: { locale: "en" }, select: { description: true } } } });
    const desc = new Map(jobs.map((j) => [j.slug, (j.translations[0]?.description ?? "").slice(0, 3000)]));
    const current = cands.filter((c) => desc.has(c.slug));
    if (!current.length) {
      await appDb().weeklyMatch.updateMany({ where: { id: r.id, status: "CLAIMED" }, data: { status: "SKIPPED", leaseUntil: null } });
      continue;
    }
    out.push({
      id: r.id,
      locale: l,
      trialLimited: getEntitlement(acc, now).trialLimited,
      // Redacted: no name, e-mail, phone; free text passes through the same redaction as the CV Review runner.
      profile: {
        headline: redactForAgent(p?.headline ?? ""),
        summary: redactForAgent(p?.summary ?? ""),
        targetRoles: arr<string>(p?.targetRoles),
        languages: arr<{ code: string; level: string }>(p?.languages),
        country: p?.country ?? null,
      },
      baseCv: await buildBaseDoc(r.accountId, l),
      candidates: current.map((c) => ({ ...c, description: desc.get(c.slug) ?? "" })),
      instructions: {
        top: TOP,
        items: getEntitlement(acc, now).trialLimited ? Number(current.some(c=>c.preparation==="ok")) : ITEMS,
        messageMaxWords: 120,
        rules: [
          "For trialLimited accounts, produce tailored materials only for candidates with preparation equal to ok.",
          "Rank only the given candidates, best fit first, with one sentence of why based only on the profile and the ad.",
          "Tailored CVs may reword the headline, summary, skills order and bullets. Employers, titles and dates must stay exactly as in baseCv.",
          "Never add a fact, number, employer, tool or certificate that is not in baseCv.",
          "Application message: in the language of the ad, at most 120 words, no promises.",
          "Gaps: skills asked by 3 or more of the ranked ads that are missing from baseCv.",
        ],
      },
    });
  }
  return out;
}

/** Stores and validates a runner answer (APP-203). Ranking problems → retry (or FAILED); bad items are dropped, not fixed. */
export async function storeResult(id: string, raw: unknown, now: Date): Promise<{ ok: boolean; status: number; issues?: unknown }> {
  const row = await appDb().weeklyMatch.findUnique({ where: { id } });
  if (!row || row.status !== "CLAIMED") return { ok: false, status: 409 };
  const parsed = runnerResultSchema.safeParse(raw);
  const retry = async (error: string) => {
    const failed = row.attempts + 1 >= MAX_ATTEMPTS;
    await appDb().weeklyMatch.update({ where: { id }, data: { status: failed ? "FAILED" : "QUEUED", attempts: { increment: 1 }, leaseUntil: null, error } });
    return { ok: false, status: 422 };
  };
  if (!parsed.success) return retry(`schema: ${parsed.error.issues[0]?.message ?? "invalid"}`.slice(0, 500));
  const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId } });
  if (!acc) return retry("account gone");
  const l = appLocale(acc.locale);
  const cands = arr<Candidate>(row.candidates);
  const base = await buildBaseDoc(row.accountId, l);
  const v = validateRunnerResult(parsed.data, new Set(cands.map((c) => c.ref)), base);
  if (!v.ok) return { ...(await retry(`ranking: ${v.issues.map((i) => i.code).join(",")}`)), issues: v.issues };

  const byRef = new Map(cands.map((c) => [c.ref, c]));
  const jobs = parsed.data.ranking.map((r) => ({ ...byRef.get(r.ref)!, score: r.score, why: r.why }));
  const gaps = parsed.data.gaps.map((g) => ({ skill: g.skill, seenIn: g.seenIn, module: moduleForSkill(g.skill) }));
  const trial = getEntitlement(acc,now).trialLimited;
  const eligible = trial ? new Set((await preparationList(row.accountId,l,true)).filter(j=>j.status==="ok").map(j=>j.slug)) : null;
  const limit = trial ? 1 : ITEMS;
  const items = parsed.data.items.filter((item, i) => !v.badItems.has(i) && (!eligible || eligible.has(item.ref))).slice(0, limit);

  await accountTransaction(row.accountId,async (tx) => {
    const current=await tx.weeklyMatch.findUnique({where:{id},select:{status:true}});
    if(current?.status!=="CLAIMED") return;
    const previousMatches=trial ? await tx.weeklyMatch.findMany({where:{accountId:row.accountId,id:{not:id}},select:{id:true}}) : [];
    const alreadyPrepared=previousMatches.length>0 && await tx.weeklyMatchItem.findFirst({where:{weeklyMatchId:{in:previousMatches.map(m=>m.id)}},select:{id:true}});
    await tx.weeklyMatchItem.deleteMany({ where: { weeklyMatchId: id } });
    let rank = 1;
    for (const it of alreadyPrepared ? [] : items) {
      const title = byRef.get(it.ref)?.title ?? it.ref;
      const version = await tx.cvVersion.create({ data: { accountId: row.accountId, label: `${CV_V2_COPY[l].source.MM_WEEKLY} · ${title}`.slice(0, 80), source: "MM_WEEKLY", jobId: it.ref, locale: l, doc: it.cv as unknown as Prisma.InputJsonValue } });
      await tx.weeklyMatchItem.create({ data: { weeklyMatchId: id, rank: rank++, jobRef: it.ref, cvVersionId: version.id, message: it.message, messageLocale: it.messageLocale } });
    }
    await tx.weeklyMatch.update({
      where: { id },
      data: { status: "READY", jobs: jobs as unknown as Prisma.InputJsonValue, gaps: gaps as unknown as Prisma.InputJsonValue, leaseUntil: null, error: v.issues.length ? `dropped items: ${v.issues.map((i) => i.code).join(",")}` : null },
    });
  });
  return { ok: true, status: 200, issues: v.issues };
}
