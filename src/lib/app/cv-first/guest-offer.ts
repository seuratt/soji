import "server-only";
import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { aiRequestsPaused } from "@/lib/app/ai/cost";
import { quotaWeek } from "@/lib/app/cv-ai/core";
import { currentJobPrepConsentVersion, requestProviders } from "@/lib/app/job-prep/core";
import { jobSource } from "@/lib/app/job-prep/service";
import { adLanguageOf } from "@/lib/app/job-detail";
import { isCvDocLocale } from "@/lib/cv/cv-options";
import { getAppSettings } from "@/lib/app/settings";
import type { CvDoc } from "@/lib/cv/render";

/**
 * SPEC_WIZARD_CV_PRIMEIRO (Pedro 16/12) · the AI message offered by the public wizard, before an account exists.
 *
 * It runs through the normal job-prep queue (same worker, same validation, same AI cost cap) as a MESSAGE preparation of one
 * system account. Nothing of the person stays there: the CV (a CvVersion) is deleted as soon as the message is written or
 * fails, the message after 7 days or when the person takes it at sign-up. The `GuestOffer` row keeps only hashes, so the
 * limits still hold later: 1 per device, `cv_first_ip_hour` per IP an hour (5), `cv_first_daily_cap` a day in all (300).
 * Above the daily cap (or with the AI paused) the message is written only after the account (decision 13).
 */
export const GUEST_OFFER_EMAIL = "guest-offers@system.soji.invalid";
export const OFFER_TTL_MS = 7 * 86_400_000;
const HOUR_MS = 3_600_000;

export type OfferRefusal = "device_used" | "ip_limit" | "daily_cap" | "paused" | "not_found" | "invalid";

export const isGuestAccountEmail = (email: string | null | undefined) => email === GUEST_OFFER_EMAIL;

/** The system account that holds the offered messages while they are written (created once). */
export async function guestAccountId(): Promise<string> {
  const db = appDb();
  const found = await db.academyLearner.findUnique({ where: { email: GUEST_OFFER_EMAIL }, select: { id: true } });
  if (found) return found.id;
  const codexOn = (await getAppSettings()).aiCodexConsent;
  const row = await db.academyLearner
    .create({
      data: {
        email: GUEST_OFFER_EMAIL,
        name: "SOJI guest offers (system)",
        locale: "en",
        // The person ticks the same consent text in the wizard before the message is asked for (checked by the action).
        jobPrepConsentAt: new Date(),
        jobPrepConsentVersion: currentJobPrepConsentVersion(codexOn),
        // No mail ever goes to this address (it cannot sign in: no auth user).
        emailPrefs: { reminders: false, weeklyMatch: false },
      },
      select: { id: true },
    })
    .catch(async () => db.academyLearner.findUniqueOrThrow({ where: { email: GUEST_OFFER_EMAIL }, select: { id: true } }));
  return row.id;
}

export type OfferLimits = { ipHour: number; dailyCap: number };

/** Why a new offer is refused right now, or null when it may be made. Pure counts, no writes. */
export async function offerRefusal(deviceHash: string, ipHash: string, limits: OfferLimits, now: Date): Promise<OfferRefusal | null> {
  const db = appDb();
  const [device, ip, day] = await Promise.all([
    db.guestOffer.count({ where: { deviceHash } }),
    db.guestOffer.count({ where: { ipHash, createdAt: { gt: new Date(now.getTime() - HOUR_MS) } } }),
    db.guestOffer.count({ where: { createdAt: { gt: new Date(now.getTime() - 24 * HOUR_MS) } } }),
  ]);
  if (device > 0) return "device_used";
  if (ip >= limits.ipHour) return "ip_limit";
  if (day >= limits.dailyCap) return "daily_cap";
  return null;
}

/**
 * Queues the offered message for one job. The CV document must already be free of the person's name and contact (the
 * wizard sends only roles, skills, education and languages; the server removes contact data again in itemFor).
 */
export async function createGuestOffer(
  input: { doc: CvDoc; jobRef: string; deviceHash: string; ipHash: string; uiLocale: string },
  limits: OfferLimits,
  now: Date,
): Promise<{ ok: true; id: string; prepId: string } | { ok: false; error: OfferRefusal }> {
  const refused = await offerRefusal(input.deviceHash, input.ipHash, limits, now);
  if (refused) return { ok: false, error: refused };
  const settings = await getAppSettings();
  if (!settings.jobPrepEnabled) return { ok: false, error: "paused" };
  const accountId = await guestAccountId();
  const consent = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  if (await aiRequestsPaused(now, requestProviders(consent, settings.aiCodexConsent))) return { ok: false, error: "paused" };
  const job = await jobSource(input.jobRef, input.uiLocale, false, null);
  if (!job) return { ok: false, error: "not_found" };
  if (job.elig?.status === "no") return { ok: false, error: "not_found" };
  // Decision 12: the message is written in the language of the ad (else the wizard's language).
  const adLang = adLanguageOf(job.text);
  const language = isCvDocLocale(adLang) ? adLang : isCvDocLocale(input.uiLocale) ? input.uiLocale : "en";
  const db = appDb();
  return db.$transaction(async (tx) => {
    const version = await tx.cvVersion.create({ data: { accountId, label: "guest", source: "MANUAL", locale: language, doc: input.doc as unknown as Prisma.InputJsonValue } });
    const prep = await tx.jobPrep.create({
      data: { accountId, jobRef: input.jobRef, jobTitle: job.title.slice(0, 300), company: job.company.slice(0, 160), versionId: version.id, status: "QUEUED", kind: "MESSAGE", weekOf: new Date(`${quotaWeek(now)}T00:00:00Z`), language },
    });
    const offer = await tx.guestOffer.create({ data: { jobPrepId: prep.id, jobRef: input.jobRef, deviceHash: input.deviceHash, ipHash: input.ipHash, expiresAt: new Date(now.getTime() + OFFER_TTL_MS) } });
    return { ok: true as const, id: offer.id, prepId: prep.id };
  });
}

export type OfferState =
  | { status: "QUEUED" | "RUNNING" }
  | { status: "READY"; message: string; highlights: string[]; jobRef: string; jobTitle: string; company: string; language: string | null }
  | { status: "FAILED" | "GONE" };

/** The offer as the wizard shows it; only for the device that asked for it. Deletes the CV once the message is done. */
export async function guestOfferState(id: string, deviceHash: string, now: Date): Promise<OfferState | null> {
  const db = appDb();
  const offer = await db.guestOffer.findUnique({ where: { id } });
  if (!offer || offer.deviceHash !== deviceHash) return null;
  if (!offer.jobPrepId || offer.claimedBy || offer.expiresAt <= now) return { status: "GONE" };
  const prep = await db.jobPrep.findUnique({ where: { id: offer.jobPrepId } });
  if (!prep) return { status: "GONE" };
  if (prep.status === "READY" || prep.status === "FAILED") await dropGuestCv(prep.versionId);
  if (prep.status === "READY" && prep.message) {
    const notes = (prep.report as { notes?: unknown } | null)?.notes;
    return { status: "READY", message: prep.message, highlights: Array.isArray(notes) ? notes.filter((n): n is string => typeof n === "string").slice(0, 3) : [], jobRef: prep.jobRef, jobTitle: prep.jobTitle, company: prep.company, language: prep.language };
  }
  if (prep.status === "FAILED") return { status: "FAILED" };
  return { status: prep.status === "RUNNING" ? "RUNNING" : "QUEUED" };
}

async function dropGuestCv(versionId: string) {
  const accountId = await guestAccountId();
  await appDb().cvVersion.deleteMany({ where: { id: versionId, accountId } }).catch(() => undefined);
}

/**
 * At sign-up: the offered message moves to the new account as a ready, free message for that job (it never uses the
 * account's credits: `freeRegen`), on the CV version the account starts with. The guest copy is deleted.
 */
export async function claimGuestOffer(offerId: string, deviceHash: string, account: { id: string }, versionId: string, now: Date): Promise<{ ok: true; jobRef: string } | { ok: false }> {
  const db = appDb();
  const offer = await db.guestOffer.findUnique({ where: { id: offerId } });
  if (!offer || offer.deviceHash !== deviceHash || offer.claimedBy || !offer.jobPrepId || offer.expiresAt <= now) return { ok: false };
  const prep = await db.jobPrep.findUnique({ where: { id: offer.jobPrepId } });
  if (!prep || prep.status !== "READY" || !prep.message) return { ok: false };
  const taken = await db.guestOffer.updateMany({ where: { id: offerId, claimedBy: null }, data: { claimedBy: account.id, claimedAt: now } });
  if (taken.count !== 1) return { ok: false };
  await db.$transaction(async (tx) => {
    let app = await tx.proApplication.findFirst({ where: { accountId: account.id, jobSlug: prep.jobRef }, orderBy: { createdAt: "asc" } });
    if (!app) {
      app = await tx.proApplication.create({ data: { accountId: account.id, jobSlug: prep.jobRef, title: prep.jobTitle.slice(0, 200), company: prep.company.slice(0, 120), status: "SAVED", source: "SITE", preparedMessage: prep.message, preparedAt: now } });
      await tx.proApplicationEvent.create({ data: { applicationId: app.id, from: null, to: "SAVED" } });
    }
    await tx.jobPrep.create({
      data: {
        accountId: account.id, jobRef: prep.jobRef, jobTitle: prep.jobTitle, company: prep.company, versionId, status: "READY", kind: "MESSAGE", weekOf: prep.weekOf, applicationId: app.id,
        message: prep.message, report: prep.report ?? undefined, language: prep.language, freeRegen: true, model: prep.model, finishedAt: prep.finishedAt ?? now,
      },
    });
    await tx.jobPrep.delete({ where: { id: prep.id } });
    await tx.guestOffer.update({ where: { id: offerId }, data: { jobPrepId: null } });
  });
  await dropGuestCv(prep.versionId);
  return { ok: true, jobRef: prep.jobRef };
}

/** Housekeeping (any request may run it): CVs of finished offers, messages past 7 days. Hash rows stay for the limits. */
export async function cleanupGuestOffers(now: Date): Promise<number> {
  const db = appDb();
  const accountId = await guestAccountId();
  const preps = await db.jobPrep.findMany({ where: { accountId }, select: { id: true, versionId: true, status: true, createdAt: true } });
  const old = preps.filter((p) => p.createdAt.getTime() <= now.getTime() - OFFER_TTL_MS || (p.status === "FAILED" && p.createdAt.getTime() <= now.getTime() - HOUR_MS));
  const done = preps.filter((p) => p.status === "READY" || p.status === "FAILED");
  const versionIds = [...new Set([...old, ...done].map((p) => p.versionId))];
  if (versionIds.length) await db.cvVersion.deleteMany({ where: { accountId, id: { in: versionIds } } });
  if (old.length) {
    await db.jobPrep.deleteMany({ where: { accountId, id: { in: old.map((p) => p.id) } } });
    await db.guestOffer.updateMany({ where: { jobPrepId: { in: old.map((p) => p.id) } }, data: { jobPrepId: null } });
  }
  // AI results stored as new versions of the guest account (none for MESSAGE, kept defensive).
  await db.cvVersion.deleteMany({ where: { accountId, createdAt: { lte: new Date(now.getTime() - HOUR_MS) } } });
  return old.length;
}
