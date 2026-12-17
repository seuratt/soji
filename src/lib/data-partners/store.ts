import "server-only";
import { prisma } from "@/lib/prisma";
import { ACTIVE_DEAL_STATUSES, QUALIFIED_STATUSES, RETENTION_MONTHS, STOP_TEST_DAYS, eligibilityFor, type LeadInput } from "./programs";

/** Saves one lead. The only writer of DataPartnerLead outside the admin. */
export async function saveLead(lead: LeadInput, now = new Date()) {
  return prisma.dataPartnerLead.create({
    data: {
      locale: lead.locale,
      program: lead.program,
      name: lead.name,
      email: lead.email,
      company: lead.company,
      role: lead.role,
      country: lead.country,
      companyStatus: lead.companyStatus,
      peakHeadcount: lead.peakHeadcount,
      tools: lead.tools.length ? lead.tools.join(",") : null,
      eligibility: eligibilityFor(lead.program, lead.country),
      authorityAt: now,
      privacyAt: now,
      updatesOptInAt: lead.updates ? now : null,
      src: lead.src,
      ref: lead.ref,
      statusChangedAt: now,
    },
  });
}

/**
 * Retention (brief §12, privacy section): a lead with no follow-up is deleted 12 months after its last change. A deal in
 * progress or done (registered → paid) is kept while it lasts. Cheap: one indexed delete, run on each new lead and admin view.
 */
export async function purgeStaleLeads(now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setMonth(cutoff.getMonth() - RETENTION_MONTHS);
  const r = await prisma.dataPartnerLead.deleteMany({ where: { updatedAt: { lt: cutoff }, status: { notIn: [...ACTIVE_DEAL_STATUSES] } } });
  return r.count;
}

/**
 * Stop test (marketing council): 0 qualified leads in the first 60 days → take the page down. The clock starts at the first
 * lead ever (or at DATA_PARTNERS_LIVE_SINCE, YYYY-MM-DD, once the page is public).
 */
export async function stopTest(now = new Date(), env: NodeJS.ProcessEnv = process.env) {
  const since = env.DATA_PARTNERS_LIVE_SINCE && /^\d{4}-\d{2}-\d{2}$/.test(env.DATA_PARTNERS_LIVE_SINCE) ? new Date(`${env.DATA_PARTNERS_LIVE_SINCE}T00:00:00Z`) : null;
  const first = since ?? (await prisma.dataPartnerLead.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }))?.createdAt ?? null;
  if (!first) return { started: false as const, days: 0, daysLeft: STOP_TEST_DAYS, qualified: 0, total: 0, verdict: "waiting" as const };
  const end = new Date(first.getTime() + STOP_TEST_DAYS * 86_400_000);
  const [qualified, total] = await Promise.all([
    prisma.dataPartnerLead.count({ where: { createdAt: { gte: first, lt: end }, status: { in: [...QUALIFIED_STATUSES] } } }),
    prisma.dataPartnerLead.count({ where: { createdAt: { gte: first, lt: end } } }),
  ]);
  const days = Math.max(0, Math.floor((now.getTime() - first.getTime()) / 86_400_000));
  const daysLeft = Math.max(0, STOP_TEST_DAYS - days);
  const verdict = qualified > 0 ? ("keep" as const) : daysLeft === 0 ? ("take_down" as const) : ("running" as const);
  return { started: true as const, since: first, days, daysLeft, qualified, total, verdict };
}
