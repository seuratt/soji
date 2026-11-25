"use server";

import { mirrorAfterJobWrite } from "@/lib/jobs-mirror";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { ALL_LOCALES } from "@/i18n/config";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sendTestDigest } from "@/lib/newsletter";
import { setExperimentConfig } from "@/lib/experiments";
import { sendTestLifecycle } from "@/lib/lifecycle-emails";
import { MAX_REMINDERS, MODES, runFollowups, setMode, type Mode } from "@/lib/followup-emails";

async function requireAdmin() {
  const session = await auth();
  if (!session) redirect("/admin/login");
}

export async function createJob(formData: FormData) {
  await requireAdmin();

  const company = String(formData.get("company") ?? "");
  const titleEn = String(formData.get("titleEn") ?? "");
  const baseSlug = slugify(`${company}-${titleEn}`);
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.job.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${attempt++}`;
  }

  const expiresAtRaw = String(formData.get("expiresAt") ?? "");
  const salaryMinRaw = String(formData.get("salaryMin") ?? "");
  const salaryMaxRaw = String(formData.get("salaryMax") ?? "");

  const created = await prisma.job.create({
    data: {
      slug,
      company,
      location: String(formData.get("location") ?? ""),
      remote: formData.get("remote") === "on",
      contractType: String(formData.get("contractType") ?? "CONTRACT") as never,
      salaryMin: salaryMinRaw ? Number(salaryMinRaw) : null,
      salaryMax: salaryMaxRaw ? Number(salaryMaxRaw) : null,
      salaryCurrency: String(formData.get("salaryCurrency") ?? "USD"),
      referralUrl: String(formData.get("referralUrl") ?? ""),
      featured: formData.get("featured") === "on",
      active: true,
      expiresAt: expiresAtRaw ? new Date(expiresAtRaw) : null,
      translations: {
        create: ALL_LOCALES.map((locale) => {
          const L = cap(locale);
          return {
            locale,
            title: String(formData.get(`title${L}`) ?? titleEn),
            summary: String(formData.get(`summary${L}`) ?? formData.get("summaryEn") ?? ""),
            description: String(formData.get(`description${L}`) ?? formData.get("descriptionEn") ?? ""),
          };
        }),
      },
    },
  });

  await mirrorAfterJobWrite({ id: created.id });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
  redirect("/admin/jobs");
}

export async function updateJob(jobId: string, formData: FormData) {
  await requireAdmin();

  const expiresAtRaw = String(formData.get("expiresAt") ?? "");
  const salaryMinRaw = String(formData.get("salaryMin") ?? "");
  const salaryMaxRaw = String(formData.get("salaryMax") ?? "");

  await prisma.job.update({
    where: { id: jobId },
    data: {
      company: String(formData.get("company") ?? ""),
      location: String(formData.get("location") ?? ""),
      remote: formData.get("remote") === "on",
      contractType: String(formData.get("contractType") ?? "CONTRACT") as never,
      salaryMin: salaryMinRaw ? Number(salaryMinRaw) : null,
      salaryMax: salaryMaxRaw ? Number(salaryMaxRaw) : null,
      salaryCurrency: String(formData.get("salaryCurrency") ?? "USD"),
      referralUrl: String(formData.get("referralUrl") ?? ""),
      featured: formData.get("featured") === "on",
      expiresAt: expiresAtRaw ? new Date(expiresAtRaw) : null,
    },
  });

  for (const locale of ALL_LOCALES) {
    const title = formData.get(`title${cap(locale)}`);
    const summary = formData.get(`summary${cap(locale)}`);
    const description = formData.get(`description${cap(locale)}`);
    if (title === null) continue;

    await prisma.jobTranslation.upsert({
      where: { jobId_locale: { jobId, locale } },
      update: {
        title: String(title),
        summary: String(summary ?? ""),
        description: String(description ?? ""),
      },
      create: {
        jobId,
        locale,
        title: String(title),
        summary: String(summary ?? ""),
        description: String(description ?? ""),
      },
    });
  }

  await mirrorAfterJobWrite({ id: jobId });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
  redirect("/admin/jobs");
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function toggleJobActive(jobId: string, active: boolean) {
  await requireAdmin();
  await prisma.job.update({ where: { id: jobId }, data: { active } });
  await mirrorAfterJobWrite({ id: jobId });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

/** "Checked by a person" (spec 2026-11-18 §14): only the owner sets it, with today's date; off clears it. */
export async function setJobHumanVerified(jobId: string, on: boolean) {
  await requireAdmin();
  await prisma.job.update({ where: { id: jobId }, data: { humanVerifiedAt: on ? new Date() : null } });
  await mirrorAfterJobWrite({ id: jobId });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

export async function deleteJob(jobId: string) {
  await requireAdmin();
  await prisma.job.delete({ where: { id: jobId } });
  await mirrorAfterJobWrite({ id: jobId }, [jobId]);
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

export async function createArticle(formData: FormData) {
  await requireAdmin();

  const titleEn = String(formData.get("titleEn") ?? "");
  const baseSlug = slugify(titleEn);
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.article.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${attempt++}`;
  }

  await prisma.article.create({
    data: {
      slug,
      published: formData.get("published") === "on",
      translations: {
        create: ALL_LOCALES.map((locale) => {
          const L = cap(locale);
          return {
            locale,
            title: String(formData.get(`title${L}`) ?? titleEn),
            excerpt: String(formData.get(`excerpt${L}`) ?? formData.get("excerptEn") ?? ""),
            content: String(formData.get(`content${L}`) ?? formData.get("contentEn") ?? ""),
          };
        }),
      },
    },
  });

  revalidatePath("/admin/blog");
  revalidatePublicSite();
  redirect("/admin/blog");
}

export async function updateArticle(articleId: string, formData: FormData) {
  await requireAdmin();

  await prisma.article.update({
    where: { id: articleId },
    data: {
      published: formData.get("published") === "on",
    },
  });

  for (const locale of ALL_LOCALES) {
    const title = formData.get(`title${cap(locale)}`);
    const excerpt = formData.get(`excerpt${cap(locale)}`);
    const content = formData.get(`content${cap(locale)}`);
    if (title === null) continue;

    await prisma.articleTranslation.upsert({
      where: { articleId_locale: { articleId, locale } },
      update: {
        title: String(title),
        excerpt: String(excerpt ?? ""),
        content: String(content ?? ""),
      },
      create: {
        articleId,
        locale,
        title: String(title),
        excerpt: String(excerpt ?? ""),
        content: String(content ?? ""),
      },
    });
  }

  revalidatePath("/admin/blog");
  revalidatePublicSite();
  redirect("/admin/blog");
}

export async function toggleArticlePublished(articleId: string, published: boolean) {
  await requireAdmin();
  await prisma.article.update({ where: { id: articleId }, data: { published } });
  revalidatePath("/admin/blog");
  revalidatePublicSite();
}

export async function deleteArticle(articleId: string) {
  await requireAdmin();
  await prisma.article.delete({ where: { id: articleId } });
  revalidatePath("/admin/blog");
  revalidatePublicSite();
}

export async function deleteSubscriber(subscriberId: string) {
  await requireAdmin();
  await prisma.newsletterSubscriber.delete({ where: { id: subscriberId } });
  revalidatePath("/admin/newsletter");
}

export async function deleteNewsletter(newsletterId: string) {
  await requireAdmin();
  await prisma.newsletter.delete({ where: { id: newsletterId } });
  revalidatePath("/admin/newsletter");
}

export async function updateApplicationStatus(applicationId: string, status: string) {
  await requireAdmin();
  await prisma.jobApplication.update({
    where: { id: applicationId },
    data: { status: status as never },
  });
}

export async function deleteApplication(applicationId: string) {
  await requireAdmin();
  await prisma.jobApplication.delete({ where: { id: applicationId } });
}

export async function bulkUpdateApplicationStatus(applicationIds: string[], status: string) {
  await requireAdmin();
  await prisma.jobApplication.updateMany({
    where: { id: { in: applicationIds } },
    data: { status: status as never },
  });
}

export async function bulkDeleteApplications(applicationIds: string[]) {
  await requireAdmin();
  await prisma.jobApplication.deleteMany({ where: { id: { in: applicationIds } } });
}

// ---- Bulk + duplicate actions (list tables) ----

export async function bulkSetJobsActive(jobIds: string[], active: boolean) {
  await requireAdmin();
  if (jobIds.length === 0) return;
  await prisma.job.updateMany({ where: { id: { in: jobIds } }, data: { active } });
  await mirrorAfterJobWrite({ id: { in: jobIds } });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

export async function bulkSetJobsFeatured(jobIds: string[], featured: boolean) {
  await requireAdmin();
  if (jobIds.length === 0) return;
  await prisma.job.updateMany({ where: { id: { in: jobIds } }, data: { featured } });
  await mirrorAfterJobWrite({ id: { in: jobIds } });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

export async function bulkDeleteJobs(jobIds: string[]) {
  await requireAdmin();
  if (jobIds.length === 0) return;
  await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
  await mirrorAfterJobWrite({ id: { in: jobIds } }, jobIds);
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

export async function duplicateJob(jobId: string) {
  await requireAdmin();
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { translations: true },
  });
  if (!job) return;

  const baseSlug = `${job.slug}-copy`;
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.job.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${attempt++}`;
  }

  const created = await prisma.job.create({
    data: {
      slug,
      company: job.company,
      companyLogo: job.companyLogo,
      location: job.location,
      remote: job.remote,
      contractType: job.contractType,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryCurrency: job.salaryCurrency,
      referralUrl: job.referralUrl,
      featured: false,
      active: false,
      expiresAt: job.expiresAt,
      translations: {
        create: job.translations.map((t) => ({
          locale: t.locale,
          title: `${t.title} (copy)`,
          summary: t.summary,
          description: t.description,
        })),
      },
    },
  });
  await mirrorAfterJobWrite({ id: created.id });
  revalidatePath("/admin/jobs");
  revalidatePublicSite();
}

export async function bulkSetArticlesPublished(articleIds: string[], published: boolean) {
  await requireAdmin();
  if (articleIds.length === 0) return;
  await prisma.article.updateMany({ where: { id: { in: articleIds } }, data: { published } });
  revalidatePath("/admin/blog");
  revalidatePublicSite();
}

export async function bulkDeleteArticles(articleIds: string[]) {
  await requireAdmin();
  if (articleIds.length === 0) return;
  await prisma.article.deleteMany({ where: { id: { in: articleIds } } });
  revalidatePath("/admin/blog");
  revalidatePublicSite();
}

export async function duplicateArticle(articleId: string) {
  await requireAdmin();
  const article = await prisma.article.findUnique({
    where: { id: articleId },
    include: { translations: true },
  });
  if (!article) return;

  const baseSlug = `${article.slug}-copy`;
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.article.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${attempt++}`;
  }

  await prisma.article.create({
    data: {
      slug,
      coverImage: article.coverImage,
      published: false,
      translations: {
        create: article.translations.map((t) => ({
          locale: t.locale,
          title: `${t.title} (copy)`,
          excerpt: t.excerpt,
          content: t.content,
        })),
      },
    },
  });
  revalidatePath("/admin/blog");
  revalidatePublicSite();
}

export async function bulkDeleteSubscribers(subscriberIds: string[]) {
  await requireAdmin();
  if (subscriberIds.length === 0) return;
  await prisma.newsletterSubscriber.deleteMany({ where: { id: { in: subscriberIds } } });
  revalidatePath("/admin/newsletter");
}

export async function bulkDeleteNewsletters(newsletterIds: string[]) {
  await requireAdmin();
  if (newsletterIds.length === 0) return;
  await prisma.newsletter.deleteMany({ where: { id: { in: newsletterIds } } });
  revalidatePath("/admin/newsletter");
}


/* ---------------- Follow-up emails (admin) ---------------- */

export async function setFollowupMode(mode: string) {
  await requireAdmin();
  if (!MODES.includes(mode as Mode)) throw new Error("Invalid mode");
  await setMode(mode as Mode);
}

export async function runFollowupsNow() {
  await requireAdmin();
  return runFollowups();
}

/** Send the pending confirmation for one address immediately (real send, ignores the batch window). */
export async function sendFollowupNow(email: string) {
  await requireAdmin();
  return runFollowups({ force: true, sendReal: true, onlyEmail: email });
}

export async function skipFollowup(applicationId: string) {
  await requireAdmin();
  const app = await prisma.jobApplication.findUnique({
    where: { id: applicationId },
    select: { emailSentAt: true },
  });
  if (!app) return;
  await prisma.jobApplication.update({
    where: { id: applicationId },
    data: app.emailSentAt ? { reminderCount: MAX_REMINDERS } : { emailSkipReason: "manual" },
  });
}

export async function markApplicationCompleted(applicationId: string) {
  await requireAdmin();
  await prisma.jobApplication.update({ where: { id: applicationId }, data: { completedAt: new Date() } });
}

export async function stopRemindersFor(email: string) {
  await requireAdmin();
  await prisma.jobApplication.updateMany({ where: { email }, data: { remindersOptOut: true } });
}

export async function sendNewsletterTest(formData: FormData) {
  await requireAdmin();
  const to = String(formData.get("to") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) redirect("/admin/newsletter?test=" + encodeURIComponent("invalid email"));
  let result = "ok";
  try {
    await sendTestDigest(to, "en");
  } catch (err) {
    result = "error: " + (err as Error).message;
  }
  redirect("/admin/newsletter?test=" + encodeURIComponent(result));
}

export async function updateExperiment(formData: FormData) {
  await requireAdmin();
  const split = Number(formData.get("split"));
  await setExperimentConfig(String(formData.get("id") ?? ""), {
    on: formData.get("on") === "on",
    split: Number.isFinite(split) ? Math.min(100, Math.max(0, Math.round(split))) : 50,
  });
  revalidatePath("/admin/experiments");
}

export async function sendLifecycleTest(formData: FormData) {
  await requireAdmin();
  const to = String(formData.get("to") ?? "").trim();
  const kind = formData.get("kind") === "day3" ? "day3" : "welcome";
  const locale = (ALL_LOCALES as readonly string[]).includes(String(formData.get("locale"))) ? String(formData.get("locale")) : "en";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) redirect("/admin/newsletter?test=" + encodeURIComponent("invalid email"));
  let result = "ok: " + kind + " (" + locale + ")";
  try {
    await sendTestLifecycle(to, kind, locale);
  } catch (err) {
    result = "error: " + (err as Error).message;
  }
  redirect("/admin/newsletter?test=" + encodeURIComponent(result));
}

/** Free-check switches. Every change is written to the settings audit trail. */
export async function updateCvSettings(formData: FormData) {
  await requireAdmin();
  const session = await auth();
  const who = session?.user?.email;
  const { getCvSettings, setCvSetting, auditSetting } = await import("@/lib/cv/settings");
  const before = await getCvSettings();
  const enabled = formData.get("enabled") === "on" ? "true" : "false";
  const rebuild = formData.get("rebuild") === "on" ? "true" : "false";
  await setCvSetting("cv_review_enabled", enabled);
  await auditSetting("cv_review_enabled", String(before.enabled), enabled, who);
  await setCvSetting("cv_rebuild_preview", rebuild);
  await auditSetting("cv_rebuild_preview", String(before.rebuildPreview), rebuild, who);
  const cap = Number(formData.get("cap"));
  if (Number.isFinite(cap) && cap > 0 && cap <= 5000) {
    await setCvSetting("cv_daily_cap", String(Math.floor(cap)));
    await auditSetting("cv_daily_cap", String(before.dailyCap), String(Math.floor(cap)), who);
  }
  revalidatePath("/admin/cv");
  redirect("/admin/cv?tab=settings&msg=saved");
}

export async function adminDeleteCv(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id) {
    const { purgeCv } = await import("@/lib/cv/purge");
    await purgeCv(id);
  }
  revalidatePath("/admin/cv");
  redirect("/admin/cv");
}

/** Payments switch, real daily capacity and prices. Everything shown to customers is derived from these on the server. */
export async function updateCvPaidSettings(formData: FormData) {
  await requireAdmin();
  const session = await auth();
  const who = session?.user?.email;
  const { getCvSettings, setCvSetting, auditSetting, paymentPrerequisites } = await import("@/lib/cv/settings");
  const { parsePricing } = await import("@/lib/cv/pricing");
  const before = await getCvSettings();
  const legal = formData.get("legal") === "on" ? "true" : "false";
  await setCvSetting("cv_legal_approved", legal);
  await auditSetting("cv_legal_approved", String(before.legalApproved), legal, who);
  // Payments only go on when every prerequisite is met (keys present, legal texts approved).
  const market = formData.get("market") === "on" ? "true" : "false";
  const flowAdmin = formData.get("flowAdmin") === "on" ? "true" : "false";
  const flowPublic = formData.get("flowPublic") === "on" ? "true" : "false";
  await setCvSetting("cv_flow_v2_admin", flowAdmin);
  await setCvSetting("cv_flow_v2_public", flowPublic);
  await auditSetting("cv_flow_v2_admin", String(before.flowV2Admin), flowAdmin, who);
  await auditSetting("cv_flow_v2_public", String(before.flowV2Public), flowPublic, who);
  const scout = formData.get("scout") === "on" ? "true" : "false";
  await setCvSetting("cv_scout_enabled", scout);
  await auditSetting("cv_scout_enabled", String(before.scoutEnabled), scout, who);
  const campaign = formData.get("campaign") === "on" ? "true" : "false";
  await setCvSetting("cv_campaign_active", campaign);
  await auditSetting("cv_campaign_active", String(before.campaignActive), campaign, who);
  await setCvSetting("cv_market_enabled", market);
  await auditSetting("cv_market_enabled", String(before.marketEnabled), market, who);
  const wantPaid = formData.get("paid") === "on";
  const ready = paymentPrerequisites().every((x) => x.ok);
  const paid = wantPaid && ready ? "true" : "false";
  await setCvSetting("cv_paid_enabled", paid);
  await auditSetting("cv_paid_enabled", String(before.paidEnabled), paid, who);
  const cap = Math.floor(Number(formData.get("rebuildCap")));
  const capValue = Number.isFinite(cap) && cap > 0 && cap <= 500 ? String(cap) : "0";
  await setCvSetting("cv_rebuild_daily_cap", capValue);
  await auditSetting("cv_rebuild_daily_cap", String(before.rebuildDailyCap), capValue, who);
  const cents = (k: string) => Math.round(Number(String(formData.get(k) ?? "").replace(",", ".")) * 100);
  const band = (k: string) => ({ standard: cents(`${k}_standard`), low: cents(`${k}_low`) });
  const pricing = JSON.stringify(parsePricing(JSON.stringify({ tier1: band("tier1"), tier2: band("tier2"), upgrade: band("upgrade") })));
  await setCvSetting("cv_pricing", pricing);
  await auditSetting("cv_pricing", before.pricingRaw ?? undefined, pricing, who);
  revalidatePath("/admin/cv");
  redirect(`/admin/cv?tab=settings&msg=${wantPaid && !ready ? "payments_blocked" : "saved"}`);
}

/** Review of an analysed CV Rebuild: save edits, approve and deliver, send back to the queue, reject (refunds), or refund. */
export async function adminReviewCv(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  const back = (msg: string) => redirect(`/admin/cv/${id}?msg=${encodeURIComponent(msg.slice(0, 300))}`);
  const row = await prisma.cvReview.findUnique({ where: { id } });
  if (!row) redirect("/admin/cv");

  const { validateAnalysis } = await import("@/lib/cv/validate");
  const { packValidationCtx } = await import("@/lib/cv/pack");
  const { extraOf, validationSource } = await import("@/lib/cv/extra");
  const extra = extraOf(row.fills);
  const ctx = { sourceText: validationSource(row), jobText: extra.jobText, originalUrls: (row.originalUrls as string[] | null) ?? [], injectionByRules: row.injectionSuspected, ...(await packValidationCtx(id)) };
  const { Prisma } = await import("@prisma/client");
  type Fills = import("@/lib/cv/schema").CvFills;
  const fills = (row.fills ?? {}) as Fills;

  if (intent === "save" || intent === "approve") {
    let raw: unknown = extra.pending ?? row.aiResult;
    if (intent === "save") {
      try {
        raw = JSON.parse(String(formData.get("json") ?? ""));
      } catch {
        back("The JSON is not valid.");
      }
    }
    const v = validateAnalysis(raw, ctx);
    if (!v.cleaned) back(`Not saved: ${v.checks.filter((c) => !c.ok).map((c) => `${c.id} ${c.detail ?? ""}`).join("; ")}`);
    if (intent === "save") {
      await prisma.cvReview.update({ where: { id }, data: extra.pending ? { fills: { ...fills, extra: { ...extra, pending: v.cleaned } } as never } : { aiResult: v.cleaned as never } });
      back(v.blocked ? `Saved, but blocked: ${v.checks.filter((c) => c.blocking && !c.ok).map((c) => `${c.id} ${c.detail ?? ""}`).join("; ")}` : "Saved.");
    }
    if (v.blocked) back(`Blocked: ${v.checks.filter((c) => c.blocking && !c.ok).map((c) => `${c.id} ${c.detail ?? ""}`).join("; ")}`);
    if (row.tier === 2) {
      const pack = await prisma.cvPack.findUnique({ where: { cvId: id }, select: { status: true } });
      if (pack?.status !== "READY") back("Market Match: the pack is not ready (build it first).");
    }
    if (extra.pending) {
      // The re-run replaces the delivered analysis. The customer's earlier text edits were made on the old one, so they are dropped.
      const { edits: _dropped, ...rest } = fills;
      void _dropped;
      await prisma.cvReview.update({ where: { id }, data: { aiResult: v.cleaned as never, fills: { ...rest, extra: { ...extra, pending: undefined } } as never } });
    }
    const { deliverRebuild } = await import("@/lib/cv/rebuild");
    back((await deliverRebuild(id)) ? "Approved and delivered." : "Could not deliver (wrong status or already refunded).");
  }
  if (intent === "requeue") {
    const { transition } = await import("@/lib/cv/events");
    // After a delivery the delivered analysis must stay: only the waiting re-run result is cleared.
    await prisma.cvReview.update({ where: { id }, data: row.deliveredAt ? { fills: { ...fills, extra: { ...extra, pending: undefined } } as never, attempts: 0 } : { aiResult: Prisma.DbNull, attempts: 0 } });
    back((await transition(id, ["REVIEW_PENDING_PAID", "FAILED"], "QUEUED_PAID", "sent back to the queue")) ? "Back in the queue." : "Not in a state that can be re-queued.");
  }
  if (intent === "rerun") {
    // Re-run the analysis with what the customer added after delivery. The delivered CV stays visible until the new one is approved.
    if (!row.extractedText) back("The original CV text is already deleted: it cannot be analysed again.");
    if (!extra.submittedAt) back("The customer has not sent any details.");
    const { transition } = await import("@/lib/cv/events");
    await prisma.cvReview.update({ where: { id }, data: { fills: { ...fills, extra: { ...extra, pending: undefined } } as never, attempts: 0 } });
    back((await transition(id, "DELIVERED_PAID", "QUEUED_PAID", "re-run with the customer's details")) ? "Back in the queue with the customer's details." : "Only a delivered request can be re-run.");
  }
  if (intent === "discard_pending") {
    const { transition } = await import("@/lib/cv/events");
    await prisma.cvReview.update({ where: { id }, data: { fills: { ...fills, extra: { ...extra, pending: undefined } } as never } });
    back((await transition(id, ["REVIEW_PENDING_PAID", "QUEUED_PAID", "ANALYZING_PAID"], "DELIVERED_PAID", "re-run discarded")) ? "Re-run discarded; the delivered CV is unchanged." : "Nothing to discard.");
  }
  if (intent === "reject") {
    const { failPaid } = await import("@/lib/cv/queue");
    const note = String(formData.get("note") ?? "rejected").slice(0, 120) || "rejected";
    back((await failPaid(id, `rejected: ${note}`, { refund: true })) ? "Rejected and refunded." : "Could not reject from this status.");
  }
  if (intent === "refund") {
    const { refundCv } = await import("@/lib/cv/refund");
    try {
      back((await refundCv(id, "manual refund")) ? "Refunded." : "Nothing to refund.");
    } catch (e) {
      if (e && typeof e === "object" && "digest" in e) throw e; // redirect
      back(`Refund failed: ${e instanceof Error ? e.message : "unknown"}`);
    }
  }
  back("Nothing done.");
}

/** Market Match pack: build it (or rebuild it from the live sources), hide or show one role. Only the owner decides what ships. */
export async function adminPack(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  const back = (msg: string) => redirect(`/admin/cv/${id}?msg=${encodeURIComponent(msg.slice(0, 300))}`);
  if (!(await prisma.cvReview.count({ where: { id } }))) redirect("/admin/cv");
  const { buildPack, packJobs } = await import("@/lib/cv/pack");
  if (intent === "build") {
    const pack = await buildPack(id, { rebuild: true });
    back(`Pack built: ${packJobs(pack).length} verified roles.`);
  }
  if (intent === "toggle") {
    const jobId = String(formData.get("jobId") ?? "");
    const pack = await prisma.cvPack.findUnique({ where: { cvId: id } });
    if (!pack) back("No pack yet.");
    const jobs = packJobs(pack).map((j) => (j.id === jobId ? { ...j, hidden: !j.hidden } : j));
    await prisma.cvPack.update({ where: { cvId: id }, data: { jobs: jobs as never } });
    back("Updated.");
  }
  back("Nothing done.");
}

/** Sends the delivery email again. No limit: the owner can press it as often as needed (SMTP daily limits, spam folders, typos fixed by support). */
export async function adminResendCvDelivery(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const back = (msg: string) => redirect(`/admin/cv/${id}?msg=${encodeURIComponent(msg.slice(0, 300))}`);
  const row = await prisma.cvReview.findUnique({ where: { id }, select: { id: true, email: true, reportLocale: true, token: true, status: true, refundedAt: true } });
  if (!row) redirect("/admin/cv");
  if (row.status !== "DELIVERED_PAID" || row.refundedAt) back("Only a delivered, not refunded request can be resent.");
  const { sendDeliveryEmail } = await import("@/lib/cv/emails");
  try {
    await sendDeliveryEmail({ email: row.email, reportLocale: row.reportLocale, token: row.token, gaps: 0 });
  } catch (e) {
    const why = e instanceof Error ? e.message : "unknown";
    await prisma.cvEvent.create({ data: { cvId: id, to: "EMAIL_FAILED", note: `resend: ${why}`.slice(0, 190) } }).catch(() => {});
    back(`Email not sent: ${why}`);
  }
  await prisma.cvEvent.create({ data: { cvId: id, to: "EMAIL_RESENT", note: "delivery email resent by admin" } }).catch(() => {});
  back("Delivery email sent again.");
}

/** Sends the free result copy again (e.g. after "Connection closed unexpectedly", 2026-11-25). Same content as the first send. */
export async function adminResendCvResult(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const back = (msg: string) => redirect(`/admin/cv/${id}?msg=${encodeURIComponent(msg.slice(0, 300))}`);
  const row = await prisma.cvReview.findUnique({ where: { id } });
  if (!row) redirect("/admin/cv");
  if (row.status === "PURGED" || !row.ruleResult) back("No result to send: the request has no analysis or its data was deleted.");
  const { sendCvResultCopy } = await import("@/lib/cv/process");
  const { sojiMatches } = await import("@/lib/cv/match");
  const { parsePrefs } = await import("@/lib/cv/prefs");
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  const matched = prefs && row.extractedText ? await sojiMatches(prefs, row.targetField, row.reportLocale, row.extractedText).catch(() => []) : [];
  try {
    await sendCvResultCopy(row, row.ruleResult as never, matched.map((m) => m.job), matched.length > 0);
  } catch (e) {
    const why = e instanceof Error ? e.message : "unknown";
    await prisma.cvEvent.create({ data: { cvId: id, to: "EMAIL_FAILED", note: `result resend: ${why}`.slice(0, 190) } }).catch(() => {});
    back(`Email not sent: ${why}`);
  }
  await prisma.cvEvent.create({ data: { cvId: id, to: "EMAIL_RESENT", note: "result email resent by admin" } }).catch(() => {});
  back("Result email sent again.");
}

/**
 * One email to everyone who clicked "tell me when it's ready" and has not paid: only with payments really on (live key),
 * once per address (WAITLIST_SENT event), never to anonymised rows.
 */
export async function sendCvWaitlist() {
  await requireAdmin();
  const { getCvSettings } = await import("@/lib/cv/settings");
  const { stripeConfigured, stripeTestMode } = await import("@/lib/cv/stripe");
  const settings = await getCvSettings();
  if (!settings.paidEnabled || !stripeConfigured() || stripeTestMode()) redirect("/admin/cv?tab=settings&msg=waitlist_blocked");
  const { sendWaitlistEmail } = await import("@/lib/cv/emails");
  const { promoCents } = await import("@/lib/cv/campaign");
  const { effectivePrice, formatEur, parsePricing } = await import("@/lib/cv/pricing");
  const pricing = parsePricing(settings.pricingRaw);
  const rows = await prisma.cvReview.findMany({
    where: { offerClickedAt: { not: null }, paidAt: null, NOT: { email: { startsWith: "deleted+" } } },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, reportLocale: true, priceTier: true },
  });
  const sent = new Set((await prisma.cvEvent.findMany({ where: { to: "WAITLIST_SENT" }, select: { note: true } })).map((e) => e.note));
  let n = 0;
  for (const r of rows) {
    const key = r.email.toLowerCase();
    if (sent.has(key)) continue;
    sent.add(key);
    try {
      await sendWaitlistEmail({ email: r.email, reportLocale: r.reportLocale, price: formatEur(effectivePrice(r.priceTier, pricing, 1).amountCents), ...(settings.campaignActive ? { campaignPrice: formatEur(promoCents(effectivePrice(r.priceTier, pricing, 1).amountCents)) } : {}) });
      await prisma.cvEvent.create({ data: { cvId: r.id, to: "WAITLIST_SENT", note: key.slice(0, 200) } });
      n++;
    } catch (e) {
      console.error("waitlist email failed", e instanceof Error ? e.message : e);
    }
  }
  revalidatePath("/admin/cv");
  redirect(`/admin/cv?tab=settings&msg=waitlist_sent_${n}`);
}

export async function saveApplicationRules(id: string, form: FormData) {
  await requireAdmin();
  const { rulesSchema } = await import("@/lib/app/preparation");
  const job = await prisma.job.findUniqueOrThrow({where:{id}});
  const meta = job.meta && typeof job.meta === "object" && !Array.isArray(job.meta) ? {...job.meta} : {};
  if(form.get("mode")==="clear") delete meta.applicationRules;
  else {
    const value=(name:string)=>String(form.get(name)??"").trim();
    const list=(name:string)=>value(name)?value(name).split(/[,\s]+/).map(x=>name==="languages"?x.toLowerCase():x.toUpperCase()):undefined;
    const auth=value("authorization");
    const reviewed=rulesSchema.parse({source:value("source"),checkedAt:value("checkedAt"),
      authorization:auth==="none"?null:auth?auth.toUpperCase():undefined, residence:list("residence"),excluded:list("excluded"),
      languages:list("languages"),signupCountries:list("signupCountries"),payoutCountries:list("payoutCountries"),
      rateOrigin:value("rateOrigin")||undefined});
    meta.applicationRules=JSON.parse(JSON.stringify(reviewed));
  }
  const result = await prisma.job.updateMany({where:{id, updatedAt:new Date(String(form.get("version")))},data:{meta:meta as import("@prisma/client").Prisma.InputJsonValue}});
  if (!result.count) throw new Error("Listing changed. Reload before saving.");
  await mirrorAfterJobWrite({id});
  revalidatePath("/admin/jobs/"+id+"/edit");
}

export async function acknowledgeMatchFeedback(id:string,version:string,jobId:string) {
  await requireAdmin();
  const {appDb}=await import("@/lib/app/db");
  await appDb().matchFeedback.updateMany({where:{id,updatedAt:new Date(version),reviewedAt:null},data:{reviewedAt:new Date()}});
  revalidatePath("/admin/jobs/"+jobId+"/edit");
}
