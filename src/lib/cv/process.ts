import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveJobs } from "@/lib/jobs";
import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { analyzeCv } from "./analyze";
import { detectLanguage } from "./lang";
import { findTypos } from "./spell";
import { sojiMatches } from "./match";
import { parsePrefs } from "./prefs";
import { FIELD_TO_JOB_CATEGORIES } from "./fields";
import { isTargetField } from "./constants";
import { transition } from "./events";
import { purgeAfterFrom } from "./purge";
import { sendResultEmail, type EmailJob } from "./emails";
import type { ExtractResult } from "./extract";

const VERIFY_TTL_MS = 48 * 3_600_000;

/** Open roles that match the CV's field; falls back to the newest roles when the field has none. */
export async function relevantJobs(field: string, locale: string, limit = 3) {
  const jobs = await getActiveJobs(locale);
  const cats = isTargetField(field) ? FIELD_TO_JOB_CATEGORIES[field] : [];
  const matched = jobs.filter((j) => j.categories.some((c) => cats.includes(c)));
  return (matched.length >= limit ? matched : [...matched, ...jobs.filter((j) => !matched.includes(j))]).slice(0, limit);
}

type CvRow = NonNullable<Awaited<ReturnType<typeof prisma.cvReview.findUnique>>>;

/** A ticked newsletter box only becomes a subscription once the address is confirmed (double opt-in). */
async function subscribeIfConsented(row: CvRow) {
  if (!row.consentNewsletterAt) return;
  await prisma.newsletterSubscriber
    .upsert({
      where: { email: row.email },
      update: { unsubscribedAt: null },
      create: { email: row.email, locale: row.locale, token: crypto.randomUUID().replace(/-/g, ""), signupSource: `cv-review:${(row.src ?? "direct").slice(0, 60)}` },
    })
    .catch((e) => console.error("cv-review: newsletter opt-in failed", e instanceof Error ? e.message : e));
}

/** The rule check on the stored text, with what is known about the file and the person's goal. Pure: stores nothing. */
async function computeAnalysis(row: CvRow) {
  const meta = (row.extractMeta ?? {}) as Partial<ExtractResult> & { fileType?: "pdf" | "docx" | "text" };
  const extract: ExtractResult = {
    text: row.extractedText ?? "",
    pages: meta.pages ?? 1,
    imageCount: meta.imageCount ?? 0,
    firstPageImages: meta.firstPageImages ?? [],
    hasTextLayer: meta.hasTextLayer ?? true,
    producer: meta.producer ?? null,
    urls: (row.originalUrls as string[] | null) ?? [],
    flags: meta.flags ?? [],
  };
  const field = isTargetField(row.targetField) ? row.targetField : "other_expert";
  const analysis = analyzeCv(extract, { field, country: row.country, fileType: meta.fileType ?? "text", fileName: row.fileName, fileSize: row.fileSize, goal: parsePrefs(row.prefs as Record<string, unknown> | null)?.goal ?? null, typos: await findTypos(extract.text, detectLanguage(extract.text)) });
  return analysis;
}

/**
 * Runs the check again on the stored text, e.g. after the person answers the wizard questions late: the fit to their goal depends on them.
 * Only the result changes; the request keeps its status and its countdown.
 */
export async function reanalyseCv(id: string) {
  const row = await prisma.cvReview.findUnique({ where: { id } });
  if (!row?.extractedText || row.status === "PURGED" || row.paidAt) return null;
  const analysis = await computeAnalysis(row);
  await prisma.cvReview.update({ where: { id }, data: { score: analysis.score, ruleResult: analysis as unknown as Prisma.InputJsonValue, detectedCvLanguage: analysis.cvLanguage } });
  return analysis;
}

/** Runs the rule check on the stored text and moves the request to FREE_READY. Returns the analysis. */
async function analyse(row: CvRow) {
  const analysis = await computeAnalysis(row);
  const now = new Date();
  await prisma.cvReview.update({
    where: { id: row.id },
    data: {
      score: analysis.score,
      ruleResult: analysis as unknown as Prisma.InputJsonValue,
      detectedCvLanguage: analysis.cvLanguage,
      injectionSuspected: analysis.flags.includes("injection_suspected"),
      verifiedAt: now,
      purgeAfter: purgeAfterFrom(now), // the 7-day countdown starts when the result is delivered
    },
  });
  await transition(row.id, ["PENDING_VERIFICATION", "VERIFIED"], "FREE_READY");
  return analysis;
}

/**
 * Right after the upload: the result is ready on screen, no email confirmation needed. A copy of the result goes by email;
 * if the newsletter box was ticked it also carries a confirmation link (the only thing the confirmation is still needed for).
 * Returns false when the analysis itself failed.
 */
export async function completeCvReview(id: string): Promise<boolean> {
  const row = await prisma.cvReview.findUnique({ where: { id } });
  if (!row || row.status === "PURGED") return false;
  const analysis = await analyse(row);
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  let matched: Awaited<ReturnType<typeof sojiMatches>> = [];
  if (prefs) {
    matched = await sojiMatches(prefs, row.targetField, row.reportLocale, row.extractedText).catch(() => []);
    await prisma.cvReview.update({ where: { id }, data: { matchCount: matched.length, matchedJobIds: matched.slice(0, 20).map((m) => m.job.id) } }).catch(() => {});
  }
  try {
    await sendCvResultCopy(row, analysis, matched.map((m) => m.job), !!prefs);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    console.error("cv-review: result email failed", why);
    // Visible on the admin CV page, which can send it again ("Resend result email").
    await prisma.cvEvent.create({ data: { cvId: id, to: "EMAIL_FAILED", note: `result: ${why}`.slice(0, 190) } }).catch(() => {});
  }
  return true;
}

type ResultRow = { id: string; email: string; reportLocale: string; token: string; targetField: string; consentNewsletterAt: Date | null; verifyToken: string | null };

/** The copy of the free result by email (with the newsletter confirmation link when the box was ticked). Throws when it fails. */
export async function sendCvResultCopy(row: ResultRow, analysis: Parameters<typeof sendResultEmail>[1], matchedJobs: Awaited<ReturnType<typeof relevantJobs>>, withAnswers: boolean) {
  // With answers, the email carries the best match (as the free page does); without, the field's newest roles.
  const jobs = withAnswers ? matchedJobs.slice(0, 1) : await relevantJobs(row.targetField, row.reportLocale);
  const emailJobs: EmailJob[] = jobs.map((j) => ({
    title: j.translation?.title ?? j.slug,
    company: j.company,
    url: absoluteUrl(localizedPath(row.reportLocale, `jobs/${j.slug}`)),
  }));
  const confirmUrl = row.consentNewsletterAt && row.verifyToken ? absoluteUrl(localizedPath(row.reportLocale, `cv-review/verify/${row.verifyToken}`)) : undefined;
  await sendResultEmail({ email: row.email, reportLocale: row.reportLocale, token: row.token, targetField: row.targetField }, analysis, emailJobs, confirmUrl);
}

/**
 * The confirmation link. Confirms the address (needed only for the newsletter opt-in) and returns the result token.
 * Rows from before the change that are still waiting for the link are analysed here, as before.
 * Returns null when the link is unknown or expired.
 */
export async function verifyCvReview(verifyToken: string): Promise<string | null> {
  if (!/^[a-f0-9]{48}$/.test(verifyToken)) return null;
  const row = await prisma.cvReview.findUnique({ where: { verifyToken } });
  if (!row || row.status === "PURGED") return null;
  if (row.status === "PENDING_VERIFICATION") {
    if (Date.now() - row.createdAt.getTime() > VERIFY_TTL_MS) return null;
    await completeCvReview(row.id);
  }
  if (!row.emailConfirmedAt) {
    await prisma.cvReview.update({ where: { id: row.id }, data: { emailConfirmedAt: new Date() } });
    await subscribeIfConsented(row);
  }
  return row.token;
}
