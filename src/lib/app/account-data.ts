import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { unlinkAudit, unlinkSupportAudit } from "@/lib/admin/app-audit";
import { deleteAccountInvitations } from "./invitation-data";
import { publicSupportTicketSelect } from "./support-data";
import { deleteCv, getCv } from "@/lib/app/cv-storage";
import { drainDataCleanup, enqueueCleanup } from "@/lib/app/data-cleanup";
import { sdb } from "@/lib/supabase-db";
import { appDb, appDbNull, lockAppAccount, usingAppPostgres } from "@/lib/app/db";
import { open as openSecret } from "./secret-box";

/**
 * Account data rights for the SOJI App (spec §12, APP-130): e-mail choices, full export, deletion.
 * Deletion removes every app row of the account and anonymises the account the way the Academy does; SubEvent rows stay
 * (invoices/tax records, legal retention) but only point to an anonymised id.
 */
/** Onda C: `tips` = activation e-mails in the first week and the weekly follow-up reminder. */
export type EmailPrefs = { reminders: boolean; weeklyMatch: boolean; tips: boolean };
export function readEmailPrefs(raw: unknown): EmailPrefs {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { reminders: o.reminders !== false, weeklyMatch: o.weeklyMatch !== false, tips: o.tips !== false };
}

/** Every table that holds app data keyed by accountId (keep in sync with prisma/schema.prisma "SOJI App" block). */
export const ACCOUNT_TABLES = [
  "proProfile",
  "proCvFile",
  "proExperience",
  "proEducation",
  "proSkill",
  "proCertificate",
  "cvVersion",
  "proApplication",
  "jobAlertPref",
  "appNotification",
  "calcSim",
  "finEntry",
  "finGoal",
  "finStatement",
  "weeklyMatch",
  "cancelReason",
  "jobReport",
  "matchFeedback",
  "aiCvRequest",
  "jobPrep",
  "proWork",
  "proReminder",
  "proReminderCategory",
  "proReminderOccurrence",
  "proPlatform",
  "proSession",
  "platformPulse",
  "taxProfile",
  "interviewSim",
  "proCredit",
  // Onda B · job details opened per week on the free plan.
  "jobDetailView",
  "humanReview",
  "trialNotice",
  "supportTicket",
  "appInvitation",
  "proGrant",
  "billingState",
  "serviceMessage",
  "supportIncidentNotice",
  "subscriptionChange",
  // APP-554 · gamification state and ledger.
  "proGameState",
  "proGameEvent",
  "proGameDaily",
  // APP-554 phase 2 · league memberships, invite code and invites sent.
  "proLeagueMember",
  "proReferralCode",
  "proReferral",
  // APP-555 r3 · renewal-date changes (founder free month, invite days) of the account's subscription.
  "subscriptionExtension",
  // Avi agent (17/12) · followed companies, found jobs, web searches and the weekly-repeat choice.
  "aviFollow",
  "aviFind",
  "aviSearch",
  "aviPrefs",
  // Site table (MySQL): Tech & Startups clicks, exported and deleted with the account.
  "techJobApply",
] as const;

/** Everything SOJI holds about the account, as one JSON document (the CV file is included as base64). */
export async function exportAccount(accountId: string) {
  const acc = await appDb().academyLearner.findUnique({
    where: { id: accountId },
    select: { entryJobSlug: true, trialCoverage: true, email: true, name: true, locale: true, timezone: true, plan: true, createdAt: true, emailVerifiedAt: true, newsletterOptIn: true, emailPrefs: true, uiTips: true, wizardStep: true, wizardAt: true, trialUsedAt: true, currentPeriodEnd: true, cvAiConsentAt: true },
  });
  const [profile, cvFile, experiences, education, skills, certificates, cvVersions, applications, alerts, notifications, simulations, subscription, finance, statements, goals, weeklyMatches, aiRequests, jobPreps, works, reminders, reminderCategories, reminderOccurrences, platforms, sessions, pulses, taxProfiles, interviews, credits, humanReviews, trialNotices, cancelReasons, feedback, jobReports, academyModules, academySteps, academyAttempts, academyCertificates, supportTickets, invitations, proGrants, billing, serviceMessages, subscriptionChanges] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    getCv(accountId),
    appDb().proExperience.findMany({ where: { accountId }, orderBy: { order: "asc" } }),
    appDb().proEducation.findMany({ where: { accountId }, orderBy: { order: "asc" } }),
    appDb().proSkill.findMany({ where: { accountId } }),
    appDb().proCertificate.findMany({ where: { accountId } }),
    appDb().cvVersion.findMany({ where: { accountId } }),
    appDb().proApplication.findMany({ where: { accountId } }),
    appDb().jobAlertPref.findUnique({ where: { accountId } }),
    appDb().appNotification.findMany({ where: { accountId } }),
    appDb().calcSim.findMany({ where: { accountId } }),
    appDb().subEvent.findMany({ where: { accountId }, select: { type: true, amountCents: true, at: true } }),
    appDb().finEntry.findMany({ where: { accountId }, orderBy: { date: "asc" } }),
    appDb().finStatement.findMany({ where: { accountId } }),
    appDb().finGoal.findMany({ where: { accountId } }),
    appDb().weeklyMatch.findMany({ where: { accountId }, select: { id: true, weekOf: true, status: true, jobs: true, gaps: true, deliveredAt: true } }),
    appDb().aiCvRequest.findMany({ where: { accountId }, select: { kind: true, targetLocale: true, status: true, versionId: true, resultVersionId: true, report: true, createdAt: true, finishedAt: true } }),
    appDb().jobPrep.findMany({ where: { accountId }, select: { jobRef: true, jobTitle: true, company: true, note: true, status: true, versionId: true, resultVersionId: true, message: true, report: true, createdAt: true, finishedAt: true } }),
    appDb().proWork.findMany({ where: { accountId } }),
    appDb().proReminder.findMany({ where: { accountId } }),
    appDb().proReminderCategory.findMany({ where: { accountId } }),
    appDb().proReminderOccurrence.findMany({ where: { accountId } }),
    appDb().proPlatform.findMany({ where: { accountId } }),
    appDb().proSession.findMany({ where: { accountId }, orderBy: { date: "asc" } }),
    appDb().platformPulse.findMany({ where: { accountId } }),
    appDb().taxProfile.findMany({ where: { accountId } }),
    appDb().interviewSim.findMany({ where: { accountId }, select: { jobTitle: true, company: true, questions: true, answers: true, feedback: true, status: true, createdAt: true, doneAt: true } }),
    appDb().proCredit.findMany({ where: { accountId }, select: { kind: true, qty: true, createdAt: true } }),
    appDb().humanReview.findMany({ where: { accountId }, select: { kind: true, via: true, note: true, status: true, response: true, createdAt: true, doneAt: true } }),
    appDb().trialNotice.findMany({ where: { accountId }, select: { kind: true, dueAt: true, sentAt: true, skippedAt: true } }),
    appDb().cancelReason.findMany({ where: { accountId } }),
    appDb().matchFeedback.findMany({ where: { accountId } }),
    appDb().jobReport.findMany({ where: { accountId } }),
    appDb().academyProgress.findMany({ where: { learnerId: accountId }, select: { moduleId: true, completedAt: true, bestScore: true } }),
    appDb().academyStepProgress.findMany({ where: { learnerId: accountId }, select: { stepId: true, completedAt: true } }),
    appDb().academyAttempt.findMany({
      where: { learnerId: accountId, submittedAt: { not: null } },
      select: { startedAt: true, endsAt: true, submittedAt: true, answers: true, score: true, passed: true, locale: true },
    }),
    appDb().academyCertificate.findMany({
      where: { learnerId: accountId },
      select: { code: true, displayName: true, issuedAt: true, courseVersion: true, revokedAt: true, locale: true },
    }),
    appDb().supportTicket.findMany({
      where: { accountId, account: { deletedAt: null } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: publicSupportTicketSelect,
    }),
    appDb().appInvitation.findMany({
      where: { accountId, account: { deletedAt: null } },
      select: { locale: true, delivery: true, createdAt: true, attemptedAt: true, acceptedAt: true, expiresAt: true, grantState: true },
    }),
    // Offered PRO periods, without internal notes or who on the team gave them.
    appDb().proGrant.findMany({
      where: { accountId }, orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      select: { origin: true, startsAt: true, endsAt: true, revokedAt: true },
    }),
    // What Stripe last reported about the subscription (APP-138), without internal sync details.
    appDb().billingState.findUnique({
      where: { accountId },
      select: { status: true, cadence: true, amountCents: true, currency: true, periodStart: true, periodEnd: true, cancelAtPeriodEnd: true, invoiceKind: true, invoiceAt: true },
    }),
    // Service messages sent to the person (APP-141): what and when, not the team's notes.
    appDb().serviceMessage.findMany({ where: { accountId }, orderBy: { createdAt: "asc" }, select: { kind: true, locale: true, state: true, createdAt: true, sentAt: true } }),
    appDb().subscriptionChange.findMany({ where: { accountId }, orderBy: { createdAt: "asc" }, select: { kind: true, state: true, effectiveAt: true, createdAt: true } }),
  ]);
  const [events, matchItems] = await Promise.all([
    applications.length ? appDb().proApplicationEvent.findMany({ where: { applicationId: { in: applications.map((a) => a.id) } } }) : [],
    weeklyMatches.length ? appDb().weeklyMatchItem.findMany({ where: { weeklyMatchId: { in: weeklyMatches.map((w) => w.id) } }, orderBy: { rank: "asc" } }) : [],
  ]);
  // Tech & Startups clicks live with the site in MySQL, keyed by the account id (no personal data besides that link).
  const techApplies = await prisma.techJobApply.findMany({ where: { accountId }, orderBy: { createdAt: "asc" }, select: { jobId: true, weekKey: true, createdAt: true } });
  const techTitles = new Map((techApplies.length ? await prisma.techJob.findMany({ where: { id: { in: [...new Set(techApplies.map((t) => t.jobId))] } }, select: { id: true, title: true, company: true } }) : []).map((j) => [j.id, j]));
  const itemsByMatch = new Map<string, Omit<(typeof matchItems)[number], "weeklyMatchId">[]>();
  for (const { weeklyMatchId, ...item } of matchItems) {
    const items = itemsByMatch.get(weeklyMatchId) ?? [];
    items.push(item);
    itemsByMatch.set(weeklyMatchId, items);
  }
  // APP-554 · gamification: the person's choices and the ledger of views, follow-ups and measurement days.
  const [gameState, gameEvents, gameDays, leagues, refCode, referrals, extensions] = await Promise.all([
    appDb().proGameState.findUnique({ where: { accountId } }),
    appDb().proGameEvent.findMany({ where: { accountId }, select: { kind: true, ref: true, day: true, xp: true, createdAt: true }, orderBy: { createdAt: "asc" } }),
    appDb().proGameDaily.findMany({ where: { accountId }, orderBy: { day: "asc" } }),
    appDb().proLeagueMember.findMany({ where: { accountId }, select: { week: true, pseudonym: true, xp: true, rank: true, outcome: true, joinedAt: true } }),
    appDb().proReferralCode.findUnique({ where: { accountId }, select: { code: true, createdAt: true } }),
    appDb().proReferral.findMany({ where: { OR: [{ accountId }, { inviteeId: accountId }] }, select: { accountId: true, status: true, reason: true, days: true, createdAt: true, rewardedAt: true } }),
    // APP-555 r3 · changes to the renewal date (founder free month, invite days).
    appDb().subscriptionExtension.findMany({ where: { accountId }, select: { kind: true, paidEnd: true, seconds: true, status: true, appliedAt: true, removedAt: true }, orderBy: { appliedAt: "asc" } }),
  ]);
  const strip = <T extends Record<string, unknown>>(rows: T[]) =>
    rows.map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== "accountId")) as Omit<T, "accountId">);
  return {
    exportedAt: new Date().toISOString(),
    account: acc,
    profile: profile ? strip([profile])[0] : null,
    cvFile: cvFile?.fileData ? { fileName: cvFile.fileName, fileType: cvFile.fileType, fileSize: cvFile.fileSize, base64: Buffer.from(cvFile.fileData).toString("base64") } : null,
    experiences: strip(experiences),
    education: strip(education),
    skills: strip(skills),
    certificates: strip(certificates),
    cvVersions: strip(cvVersions),
    applications: strip(applications).map((a) => ({ ...a, history: events.filter((e) => e.applicationId === (a as { id: string }).id).map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "applicationId"))) })),
    jobAlerts: alerts ? { frequency: alerts.frequency, lastSentAt: alerts.lastSentAt } : null,
    notifications: strip(notifications),
    calculatorSimulations: strip(simulations),
    // Notes are the person's own words: exported decrypted.
    finance: { entries: strip(finance).map(({ noteEnc, ...e }) => ({ ...e, note: openSecret(noteEnc), fxRate: e.fxRate?.toString() ?? null, hours: e.hours?.toString() ?? null })), statements: strip(statements), goals: strip(goals) },
    subscriptionHistory: subscription,
    weeklyMatches: weeklyMatches.map(({ id, ...match }) => ({ ...match, items: itemsByMatch.get(id) ?? [] })),
    cancelReasons: strip(cancelReasons),
    matchFeedback: strip(feedback),
    jobReports: strip(jobReports),
    academy: { progress: academyModules, steps: academySteps, attempts: academyAttempts, certificates: academyCertificates },
    cvAiRequests: aiRequests,
    jobPreparations: jobPreps,
    works: strip(works),
    reminders: { series: strip(reminders), categories: strip(reminderCategories), occurrences: strip(reminderOccurrences) },
    platforms: strip(platforms),
    platformStatusAnswers: strip(pulses),
    taxProfiles: strip(taxProfiles),
    interviewSimulations: interviews,
    techStartupApplications: techApplies.map((t) => ({ week: t.weekKey, at: t.createdAt, role: techTitles.get(t.jobId)?.title ?? null, company: techTitles.get(t.jobId)?.company ?? null })),
    credits,
    humanReviews,
    supportTickets,
    invitations,
    offeredPro: proGrants,
    subscriptionState: billing,
    serviceMessages,
    subscriptionChanges,
    avi: await aviExport(accountId),
    renewalExtensions: extensions.map((x) => ({ kind: x.kind === "BONUS" ? "founder_free_month" : "invite_days", days: Math.round(x.seconds / 86_400), afterPaidPeriodEnding: x.paidEnd, status: x.status, appliedAt: x.appliedAt, removedAt: x.removedAt })),
    trialNotices,
    hourSessions: strip(sessions),
    progress: { state: gameState ? strip([gameState])[0] : null, events: gameEvents, days: strip(gameDays), leagues, inviteCode: refCode, invites: referrals.map((r) => ({ role: r.accountId === accountId ? "inviter" : "invited", status: r.status, reason: r.reason, days: r.days, createdAt: r.createdAt, rewardedAt: r.rewardedAt })) },
  };
}

/**
 * The caller locks the shared account first. Cascades remove messages and history.
 * Keep only the administrative audit event, without its ticket reference.
 */
export async function deleteAccountSupport(
  tx: Prisma.TransactionClient,
  accountId: string,
  unlink = (ids: string[]) => unlinkSupportAudit(tx, ids),
) {
  const tickets = await tx.supportTicket.findMany({ where: { accountId }, select: { id: true } });
  if (!tickets.length) return;
  await tx.supportTicket.deleteMany({ where: { accountId } });
  await unlink(tickets.map((ticket) => ticket.id));
}

/**
 * Receipt of a GDPR request (APP-140, spec §12 "ficam registados"): DATA_EXPORT when the file is downloaded, ACCOUNT_DELETED
 * after erasure. SubEvent rows are kept on deletion (billing history), carry no personal data and only the account id.
 * Never blocks the request itself.
 */
export async function recordDataEvent(accountId: string, type: "DATA_EXPORT" | "ACCOUNT_DELETED") {
  try {
    await appDb().subEvent.create({ data: { accountId, type } });
  } catch (e) {
    console.error("[app] data event record failed", type, e instanceof Error ? e.message : e);
  }
}

/** Removes the app data and anonymises the account. Returns the Stripe subscription id to cancel (the caller does it). */
export async function deleteAccountData(accountId: string): Promise<{ stripeSubId: string | null }> {
  const postgres = usingAppPostgres();
  const db = appDb();
  const acc = await db.academyLearner.findUnique({ where: { id: accountId }, select: { stripeSubId: true } });
  const apps = await db.proApplication.findMany({ where: { accountId }, select: { id: true } });
  const weekly = await db.weeklyMatch.findMany({ where: { accountId }, select: { id: true } });
  // APP-555 r3 · the renewal-date ledger and the lock rows of the account's subscriptions go with the account.
  const extSubs = [...new Set([...(await db.subscriptionExtension.findMany({ where: { accountId }, select: { subscriptionId: true } })).map((r) => r.subscriptionId), ...(acc?.stripeSubId ? [acc.stripeSubId] : [])])];
  const remove = (client: Prisma.TransactionClient) => [
    client.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } }),
    client.proProfile.deleteMany({ where: { accountId } }),
    ...(postgres ? [] : [client.proCvFile.deleteMany({ where: { accountId } })]),
    client.proExperience.deleteMany({ where: { accountId } }),
    client.proEducation.deleteMany({ where: { accountId } }),
    client.proSkill.deleteMany({ where: { accountId } }),
    client.proCertificate.deleteMany({ where: { accountId } }),
    client.cvVersion.deleteMany({ where: { accountId } }),
    client.proApplication.deleteMany({ where: { accountId } }),
    client.jobAlertPref.deleteMany({ where: { accountId } }),
    client.appNotification.deleteMany({ where: { accountId } }),
    client.calcSim.deleteMany({ where: { accountId } }),
    client.finEntry.deleteMany({ where: { accountId } }),
    client.finStatement.deleteMany({ where: { accountId } }),
    client.finGoal.deleteMany({ where: { accountId } }),
    client.weeklyMatchItem.deleteMany({ where: { weeklyMatchId: { in: weekly.map((w) => w.id) } } }),
    client.weeklyMatch.deleteMany({ where: { accountId } }),
    client.cancelReason.deleteMany({ where: { accountId } }),
    client.matchFeedback.deleteMany({ where: { accountId } }),
    client.jobReport.deleteMany({ where: { accountId } }),
    client.aiCvRequest.deleteMany({ where: { accountId } }),
    client.jobPrep.deleteMany({ where: { accountId } }),
    client.proWork.deleteMany({ where: { accountId } }),
    client.proReminderOccurrence.deleteMany({ where: { accountId } }),
    client.proReminder.deleteMany({ where: { accountId } }),
    client.proReminderCategory.deleteMany({ where: { accountId } }),
    client.proPlatform.deleteMany({ where: { accountId } }),
    client.proSession.deleteMany({ where: { accountId } }),
    client.platformPulse.deleteMany({ where: { accountId } }),
    client.taxProfile.deleteMany({ where: { accountId } }),
    client.interviewSim.deleteMany({ where: { accountId } }),
    client.proCredit.deleteMany({ where: { accountId } }),
    client.jobDetailView.deleteMany({ where: { accountId } }),
    client.humanReview.deleteMany({ where: { accountId } }),
    client.trialNotice.deleteMany({ where: { accountId } }),
    client.proGrant.deleteMany({ where: { accountId } }),
    client.billingState.deleteMany({ where: { accountId } }),
    client.serviceMessage.deleteMany({ where: { accountId } }),
    client.supportIncidentNotice.deleteMany({ where: { accountId } }),
    client.subscriptionChange.deleteMany({ where: { accountId } }),
    client.proGameState.deleteMany({ where: { accountId } }),
    client.proGameEvent.deleteMany({ where: { accountId } }),
    client.proGameDaily.deleteMany({ where: { accountId } }),
    client.proLeagueMember.deleteMany({ where: { accountId } }),
    client.proReferralCode.deleteMany({ where: { accountId } }),
    client.proReferral.deleteMany({ where: { accountId } }),
    client.subscriptionExtension.deleteMany({ where: { accountId } }),
    client.aviFind.deleteMany({ where: { accountId } }),
    client.aviSearch.deleteMany({ where: { accountId } }),
    client.aviFollow.deleteMany({ where: { accountId } }),
    client.aviPrefs.deleteMany({ where: { accountId } }),
    client.subscriptionLock.deleteMany({ where: { subscriptionId: { in: extSubs } } }),
    // F2-I4: an invited account deleted later still counts toward its inviter's monthly limit: the row stays, anonymised.
    client.proReferral.updateMany({ where: { inviteeId: accountId }, data: { ipHash: null, deviceHash: null } }),
    // The founder-list row is its own sign-up (by e-mail): only the link to this account goes.
    client.proWaitlist.updateMany({ where: { OR: [{ accountId }, { linkAccountId: accountId }] }, data: { accountId: null, linkAccountId: null, linkTokenHash: null, linkTokenAt: null } }),
    // Same anonymisation as the Academy's deleteAccount (certificates stay valid without a name).
    client.academyCertificate.updateMany({ where: { learnerId: accountId }, data: { displayName: null } }),
    ...(postgres ? [] : [client.academyAuthToken.deleteMany({ where: { learnerId: accountId } })]),
    client.academyAttempt.updateMany({ where: { learnerId: accountId }, data: { answers: null } }),
    client.academyLearner.update({
      where: { id: accountId },
      data: { email: `deleted-${accountId}@deleted.invalid`, name: "", ...(!postgres ? { passwordHash: null } : {}), deletedAt: new Date(), entryJobSlug:null, trialCoverage:null, newsletterOptIn: false, src: null, emailPrefs: appDbNull(), uiTips: appDbNull(), plan: "FREE", stripeSubId: null, proGrantEndsAt: null, calendarToken: null, publicSlug: null, publicOn: false, publicIndex: false },
    }),
  ];
  if (postgres) {
    const ids = await sdb().$transaction(async (tx) => {
      const [owner] = await lockAppAccount(tx, accountId);
      if (!owner || owner.deletedAt) return [];
      const account = await tx.academyLearner.findUniqueOrThrow({ where: { id: accountId }, select: { authUserId: true } });
      const cv = await deleteCv(tx, accountId);
      await tx.appAuthSession.deleteMany({ where: { accountId } });
      await tx.legacyCredential.deleteMany({ where: { accountId } });
      const auth = account.authUserId ? await enqueueCleanup(tx, "auth", account.authUserId) : null;
      const mysqlShape = tx as unknown as Prisma.TransactionClient;
      const pending = [cv, auth?.id].filter((id): id is string => !!id);
      await deleteAccountSupport(mysqlShape, accountId, async (ticketIds) => {
        await unlinkAudit(tx, "SUPPORT_TICKET", ticketIds);
        for (const ticketId of ticketIds) {
          pending.push((await enqueueCleanup(tx, "supportAudit", ticketId)).id);
        }
      });
      const { email } = await tx.academyLearner.findUniqueOrThrow({ where: { id: accountId }, select: { email: true } });
      await deleteAccountInvitations(mysqlShape, { id: accountId, email }, async (inviteIds) => {
        await unlinkAudit(tx, "APP_INVITE", inviteIds);
        for (const inviteId of inviteIds) {
          pending.push((await enqueueCleanup(tx, "inviteAudit", inviteId)).id);
        }
      });
      await Promise.all(remove(mysqlShape));
      return pending;
    }, { timeout: 20_000 });
    await drainDataCleanup(ids).catch(() => {});
  } else {
    await db.$transaction(async (tx) => {
      const [owner] = await tx.$queryRaw<{ deletedAt: Date | null; email: string }[]>`
        SELECT deletedAt, email FROM AcademyLearner WHERE id = ${accountId} FOR UPDATE
      `;
      if (!owner || owner.deletedAt) return;
      await deleteAccountSupport(tx, accountId);
      await deleteAccountInvitations(tx, { id: accountId, email: owner.email });
      await Promise.all(remove(tx));
    }, { timeout: 20_000 });
  }
  // Tech & Startups clicks (site, MySQL) go on both backends; on MySQL this runs after the account is anonymised.
  await prisma.techJobApply.deleteMany({ where: { accountId } });
  return { stripeSubId: acc?.stripeSubId ?? null };
}

/** Avi agent · what Avi keeps for the person (the found jobs themselves are public roles and stay in the job base). */
async function aviExport(accountId: string) {
  const [follows, finds, searches, prefs] = await Promise.all([
    appDb().aviFollow.findMany({ where: { accountId }, select: { ats: true, board: true, company: true, createdAt: true, lastCheckedAt: true } }),
    appDb().aviFind.findMany({ where: { accountId }, select: { jobRef: true, title: true, company: true, url: true, origin: true, level: true, why: true, createdAt: true } }),
    appDb().aviSearch.findMany({ where: { accountId }, select: { status: true, weekly: true, found: true, good: true, createdAt: true, finishedAt: true } }),
    appDb().aviPrefs.findUnique({ where: { accountId }, select: { weeklySearch: true, nextSearchAt: true } }),
  ]);
  return { follows, finds, searches, prefs };
}
