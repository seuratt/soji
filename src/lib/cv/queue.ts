import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { REBUILD } from "./constants";
import { transition } from "./events";
import { redactForAgent } from "./redact";
import { parsePrefs } from "./prefs";
import { validateAnalysis, type Validation } from "./validate";
import { refundCv } from "./refund";
import { sendOwnerAlert } from "./emails";
import { agentMarket, buildPack, visibleJobs } from "./pack";
import { extraOf, validationSource } from "./extra";
import { buildReport } from "./report";
import { wizardParts } from "./wizard-doc";
import { parseWizard } from "./wizard";
import { structureToDoc, toPdfOrder } from "./structure-doc";
import { docToText } from "./render";
import { cvMessages, fill, ruleText } from "./i18n";
import type { CvScore } from "./score";
import type { CvFills } from "./schema";
import { afterAnalysis, gateBeforeAnalysis, scoutOf, withScout } from "./scout";
import { getCvSettings } from "./settings";

export type EngineBrief = {
  version: number;
  quality: number;
  fit: { mode: string; score: number | null };
  findings: { id: string; severity: string; points: number; scored: boolean; title: string; why: string; fix: string; affected?: { n: number; total: number }; excerpts: string[] }[];
  passed: string[];
  notEvaluated: string[];
  possibleTypos: string[];
};

/** The checker's own report on the original CV, in English, so the analyst can aim the rebuild at the findings that cost points and keep what already works. */
export function engineBrief(r: { ruleResult: unknown; extractedText: string | null; extractMeta: unknown }): EngineBrief | null {
  const a = r.ruleResult as (CvScore & { cvLanguage: string; stats?: Record<string, number> }) | null;
  if (!a || a.version < 3 || !r.extractedText) return null;
  const meta = (r.extractMeta ?? {}) as { fileType?: "pdf" | "docx" | "text" };
  const report = buildReport({ analysis: a, text: r.extractedText, fileType: meta.fileType ?? "text", fileName: null });
  const t = cvMessages("en").cv.result.report.checks as Record<string, { t: string }>;
  const findings: EngineBrief["findings"] = [];
  const passed: string[] = [];
  const notEvaluated: string[] = [];
  for (const g of report.groups)
    for (const c of g.checks) {
      if (c.state === "ok") passed.push(t[c.id]?.t ?? c.id);
      else if (c.state === "notEvaluated") notEvaluated.push(t[c.id]?.t ?? c.id);
      for (const v of c.findings) {
        const params = (v.finding.params ?? {}) as Record<string, string | number>;
        const tx = ruleText("en", v.finding.id, String(params.missing ?? ""));
        findings.push({
          id: v.finding.id,
          severity: v.finding.severity,
          points: v.points,
          scored: !v.finding.advisory && v.points > 0,
          title: tx ? fill(tx.title, params) : v.finding.id,
          why: tx?.why ?? "",
          fix: tx?.fix ?? "",
          ...(v.affected ? { affected: v.affected } : {}),
          excerpts: v.excerpts.map((x) => redactForAgent(x)),
        });
      }
    }
  const typos = findings.find((f) => f.id === "R-F06");
  return {
    version: a.version,
    quality: a.score,
    fit: { mode: a.fit?.mode ?? "none", score: a.fit?.score ?? null },
    findings: findings.sort((x, y) => y.points - x.points).slice(0, 25),
    passed,
    notEvaluated,
    possibleTypos: typos ? String((a.findings.find((f) => f.id === "R-F06")?.params as { words?: string } | undefined)?.words ?? "").split(", ").filter(Boolean) : [],
  };
}

export type AgentItem = {
  id: string;
  kind: "paid_report";
  reportLocale: string;
  targetField: string;
  targetRoleOrPlatform: string | null;
  targetPlatform: string | null;
  /** Wizard answers (enums and country codes only), or null when skipped: the CV is tailored to these. */
  target: { goal: string; roleTypes: string[]; countries: string[]; languages: string[]; englishLevel: string | null; hoursBand: string | null; jobTypes: string[]; platformExperience: string | null } | null;
  detectedCvLanguage: string | null;
  ruleScore: number | null;
  ruleFindingIds: string[];
  text: string;
  /** What our deterministic checker found in the ORIGINAL CV (score, scored findings with points and excerpts, what passed, what was not evaluated). Null for results from before checklist v3. */
  engine: EngineBrief | null;
  /** The CV the customer built in the guided flow, as text (redacted), or null. The review is a proposal compared with it. */
  workingCv: string | null;
  /** A job posting the customer pasted (redacted), or null. The report then includes the job-fit block. */
  jobPosting: string | null;
  /** What the customer answered to the follow-up questions (skipped ones left out), redacted. */
  answers: { question: string; answer: string }[];
  /** Market Match only: the verified roles to write application messages for (id, title, company, short text). */
  market?: { jobs: { id: string; title: string; company: string; location: string; description: string }[] };
  leaseExpiresAt: string;
};

/** Paid requests whose lease ran out go back to the queue; after too many attempts they fail and are refunded. */
async function releaseExpired(now: Date) {
  const stuck = await prisma.cvReview.findMany({ where: { status: "ANALYZING_PAID", leaseExpiresAt: { lt: now } }, select: { id: true, attempts: true, deliveredAt: true } });
  for (const s of stuck) {
    if (s.deliveredAt) {
      // A re-run with the customer's details that did not finish: the delivered CV simply stays as it is.
      await transition(s.id, "ANALYZING_PAID", "DELIVERED_PAID", "re-run abandoned", { leaseExpiresAt: null });
    } else if (s.attempts >= REBUILD.maxAttempts) {
      await failPaid(s.id, "analysis_timeout");
    } else {
      await transition(s.id, "ANALYZING_PAID", "QUEUED_PAID", "lease expired", { leaseExpiresAt: null });
    }
  }
}

/**
 * Marks a paid request as failed. Nothing is refunded here: refunds are always decided and made by the owner
 * (the customer writes by email). With `refund` (the admin "Reject and refund" button) the owner's own click also issues the refund.
 */
export async function failPaid(id: string, reason: string, opts: { refund?: boolean } = {}) {
  const ok = await transition(id, ["QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID"], "FAILED", reason, { failReason: reason.slice(0, 200) });
  if (!ok) return false;
  if (opts.refund) {
    await refundCv(id, reason).catch(async (e) => {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("cv refund failed", msg);
      await sendOwnerAlert("CV Rebuild: refund FAILED", `Request ${id} was rejected (${reason}) and the refund did not go through: ${msg}\nRefund it by hand: /admin/cv/${id}`).catch(() => {});
    });
  } else {
    await sendOwnerAlert("CV Rebuild: a paid request FAILED", `Request ${id} failed (${reason}). Nothing was refunded. Re-queue it or refund it by hand: /admin/cv/${id}`).catch(() => {});
  }
  return true;
}

/** Atomic claim: each row is moved QUEUED_PAID -> ANALYZING_PAID by exactly one caller. Redacted text only; no email, no IP, no file name. */
export async function claimNext(limit: number, now = new Date()): Promise<AgentItem[]> {
  await releaseExpired(now);
  const candidates = await prisma.cvReview.findMany({
    where: { status: "QUEUED_PAID", extractedText: { not: null } },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: Math.min(Math.max(limit, 1), 3),
    select: { id: true, tier: true, wizard: true, paidAt: true, fills: true },
  });
  const items: AgentItem[] = [];
  const scoutOn = (await getCvSettings()).scoutEnabled;
  for (const c of candidates) {
    // Level 2 waits for its verified roles: the messages are written for them. A customer from the guided flow first says which kinds of workplace to search (remote is the default after 6 hours).
    if (c.tier === 2) {
      const w = c.wizard ? parseWizard(c.wizard) : null;
      if (w && !w.jobTypesChosen && c.paidAt && Date.now() - c.paidAt.getTime() < 6 * 3_600_000) continue;
      const pack = await prisma.cvPack.findUnique({ where: { cvId: c.id } });
      if (!pack) void buildPack(c.id).catch(() => {});
      if (!pack || pack.status !== "READY") continue;
      // Few roles from our sources: the scout (a separate routine) looks for more first, when it is switched on.
      const gate = gateBeforeAnalysis(scoutOf(c.fills), visibleJobs(pack).length, now, scoutOn);
      if (gate.state) await prisma.cvReview.update({ where: { id: c.id }, data: { fills: withScout(c.fills, gate.state) as unknown as Prisma.InputJsonValue } });
      if (gate.wait) continue;
    }
    const lease = new Date(now.getTime() + REBUILD.leaseMinutes * 60_000);
    const ok = await transition(c.id, "QUEUED_PAID", "ANALYZING_PAID", "claimed by runner", { leaseExpiresAt: lease, attempts: { increment: 1 } });
    if (!ok) continue;
    const r = await prisma.cvReview.findUnique({ where: { id: c.id } });
    if (!r?.extractedText) continue;
    const rule = r.ruleResult as { top3?: string[]; findings?: { id: string }[] } | null;
    const market = r.tier === 2 ? agentMarket(await prisma.cvPack.findUnique({ where: { cvId: r.id } })) : undefined;
    items.push({
      id: r.id,
      kind: "paid_report",
      reportLocale: r.reportLocale,
      targetField: r.targetField,
      targetRoleOrPlatform: r.targetRoleOrPlatform,
      targetPlatform: r.targetPlatform,
      target: (() => {
        const p = parsePrefs(r.prefs as Record<string, unknown> | null);
        return p ? { goal: p.goal, roleTypes: p.roleTypes, countries: p.countries, languages: p.languages, englishLevel: p.englishLevel, hoursBand: p.hoursBand, jobTypes: p.jobTypes, platformExperience: p.platformExperience } : null;
      })(),
      detectedCvLanguage: r.detectedCvLanguage,
      ruleScore: r.score,
      ruleFindingIds: (rule?.findings ?? []).map((f) => f.id).slice(0, 40),
      text: redactForAgent(r.extractedText).slice(0, 20_000),
      engine: engineBrief(r),
      workingCv: (() => {
        const wp = wizardParts(r);
        if (!wp) return null;
        const { doc, contact } = structureToDoc(wp.structure);
        return redactForAgent(docToText(doc, { ...contact, email: undefined, phone: undefined }, toPdfOrder(wp.order))).slice(0, 20_000);
      })(),
      jobPosting: redactForAgent(extraOf(r.fills).jobText ?? "").slice(0, 6_000) || null,
      answers: (extraOf(r.fills).answers ?? []).filter((a) => !a.skipped && a.answer).map((a) => ({ question: a.question, answer: redactForAgent(a.answer).slice(0, 600) })),
      ...(market ? { market } : {}),
      leaseExpiresAt: lease.toISOString(),
    });
  }
  return items;
}

/** Validates the runner's JSON and, if usable, parks it for human review. Returns the checks so the runner can log a reason. */
export async function storeResult(id: string, raw: unknown): Promise<{ ok: boolean; status: number; checks: Validation["checks"] }> {
  const r = await prisma.cvReview.findUnique({ where: { id }, select: { status: true, tier: true, paidAt: true, extractedText: true, originalUrls: true, injectionSuspected: true, attempts: true, fills: true, deliveredAt: true } });
  if (!r || r.status !== "ANALYZING_PAID") return { ok: false, status: 409, checks: [] };
  const pack = await prisma.cvPack.findUnique({ where: { cvId: id } });
  const given = visibleJobs(pack).slice(0, 40);
  const v = validateAnalysis(raw, {
    sourceText: validationSource(r),
    jobText: extraOf(r.fills).jobText,
    originalUrls: (r.originalUrls as string[] | null) ?? [],
    injectionByRules: r.injectionSuspected,
    extraSourceText: given.map((j) => `${j.title} ${j.company} ${j.description}`).join("\n"),
    allowedJobIds: given.map((j) => j.id),
  });
  // A malformed answer is not stored. The runner may retry inside its lease; if the lease runs out the request returns to the queue,
  // and after too many attempts it fails and is refunded.
  if (!v.cleaned) {
    if (r.attempts >= REBUILD.maxAttempts && !r.deliveredAt) await failPaid(id, "invalid_analysis");
    return { ok: false, status: 422, checks: v.checks };
  }
  // Market Match with fewer than three good roles: ask the scout for more and run the analysis again with them, or stop and say so.
  if (r.tier === 2 && !r.deliveredAt) {
    const picks = (v.cleaned.marketSelection ?? []).filter((x) => x.fit >= 60).length;
    const next = afterAnalysis(scoutOf(r.fills), picks, new Date(), r.paidAt, (await getCvSettings()).scoutEnabled);
    if (next.action === "retry" && next.state) {
      await prisma.cvReview.update({ where: { id }, data: { fills: withScout(r.fills, next.state) as unknown as Prisma.InputJsonValue } });
      // This run does not count against the attempts: the request goes back to the queue to wait for the scout.
      await transition(id, "ANALYZING_PAID", "QUEUED_PAID", `needs more roles (${picks} of 3)`, { leaseExpiresAt: null, attempts: { decrement: 1 } });
      return { ok: true, status: 200, checks: [...v.checks, { id: "more_roles", ok: false, detail: `${picks} role(s) fit: the scout will look for more`, blocking: false }] };
    }
    if (next.action === "give_up" && next.state) {
      await prisma.cvReview.update({ where: { id }, data: { fills: withScout(r.fills, next.state) as unknown as Prisma.InputJsonValue } });
      await sendOwnerAlert("CV Rebuild: Market Match with fewer than 3 roles", `Request ${id}: after the search rounds only ${picks} role(s) fit. Check what the customer gets before you approve it: /admin/cv/${id}`).catch(() => {});
    }
  }
  const injection = r.injectionSuspected || v.checks.some((c) => c.id === "injection" && !c.ok);
  if (r.deliveredAt) {
    // A re-run with the customer's details: the delivered version stays what they see until the owner approves this one.
    const fills = (r.fills ?? {}) as CvFills;
    await prisma.cvReview.update({ where: { id }, data: { fills: { ...fills, extra: { ...fills.extra, pending: v.cleaned } } as unknown as Prisma.InputJsonValue, injectionSuspected: injection } });
  } else {
    await prisma.cvReview.update({ where: { id }, data: { aiResult: v.cleaned as unknown as Prisma.InputJsonValue, injectionSuspected: injection } });
  }
  await transition(id, "ANALYZING_PAID", "REVIEW_PENDING_PAID", v.blocked ? "needs manual fix" : "ready for review", { leaseExpiresAt: null });
  return { ok: true, status: 200, checks: v.checks };
}
