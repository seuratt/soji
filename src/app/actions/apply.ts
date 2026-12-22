"use server";

import { prisma } from "@/lib/prisma";
import { sendMailStrict } from "@/lib/mailer";
import { esc } from "@/lib/newsletter-templates";
import { absoluteUrl } from "@/lib/site";
import { newToken } from "@/lib/followup-emails";
import { normalizeLocale } from "@/i18n/config";
import { headers } from "next/headers";
import { createRateLimiter } from "@/lib/rate-limit";
import { trustedClientIp } from "@/lib/client-ip";
import { countLandingConversionFromRequest } from "@/lib/landing-conversion";
import { classifyTitle } from "@/lib/job-taxonomy";
import { subscribeToNewsletter } from "@/app/actions/newsletter";

export type ApplyState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** Set when the person ticked "similar roles by email" and it was stored. */
  alerts?: { isNew: boolean; reactivated: boolean };
};

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
// Audit S5: public form that stores a PDF and sends e-mails. Per IP 5/h (all IPs 200/h), per e-mail 3/day.
const ipLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 200 });
const emailLimit = createRateLimiter({ limit: 3, windowMs: 86_400_000 });

export async function submitApplication(
  _prevState: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  // Honeypot: real visitors never fill it. Pretend success so bots learn nothing.
  if (String(formData.get("website") ?? "")) return { status: "success" };
  const jobId = String(formData.get("jobId") ?? "").slice(0, 191);
  const firstName = String(formData.get("firstName") ?? "").trim().slice(0, 80);
  const lastName = String(formData.get("lastName") ?? "").trim().slice(0, 80);
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 191);
  const linkedin = String(formData.get("linkedin") ?? "").trim().slice(0, 300);
  const resume = formData.get("resume");
  const locale = normalizeLocale(String(formData.get("locale") ?? "en"));

  if (!jobId || !firstName || !lastName || !email || !linkedin) {
    return { status: "error", message: "missing_fields" };
  }
  if (!EMAIL_RE.test(email)) {
    return { status: "error", message: "invalid_email" };
  }
  if (!ipLimit.check(trustedClientIp(await headers())).ok || !emailLimit.check(email).ok) {
    return { status: "error", message: "rate_limited" };
  }
  if (!(resume instanceof File) || resume.size === 0) {
    return { status: "error", message: "missing_resume" };
  }
  if (resume.type !== "application/pdf") {
    return { status: "error", message: "invalid_resume_type" };
  }
  if (resume.size > MAX_RESUME_BYTES) {
    return { status: "error", message: "resume_too_large" };
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { translations: true },
  });
  // SOJI Pro early access: the public apply form opens only once the job is public.
  if (!job || !job.active || (job.expiresAt && job.expiresAt <= new Date()) || (job.publicAt && job.publicAt > new Date())) {
    return { status: "error", message: "job_not_found" };
  }

  const buffer = Buffer.from(await resume.arrayBuffer());
  // The declared type comes from the browser; check the bytes really are a PDF.
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return { status: "error", message: "invalid_resume_type" };
  }

  await prisma.jobApplication.create({
    data: {
      jobId,
      firstName,
      lastName,
      email,
      linkedin,
      resumeName: resume.name.slice(0, 191),
      resumeType: resume.type,
      resumeData: buffer,
      // follow-up email automation: confirmation + reminders (see src/lib/followup-emails.ts)
      autoEmail: true,
      locale,
      token: newToken(),
    },
  });

  await countLandingConversionFromRequest("apply_ai");

  const jobTitle =
    job.translations.find((t) => t.locale === "en")?.title ?? job.translations[0]?.title ?? job.slug;
  const notifyEmail = process.env.APPLICATION_NOTIFY_EMAIL;

  // Optional box, unticked by default: the weekly email with roles in this job's fields. Same rules as every other form (existing
  // preferences are never overwritten). The application is already stored, so a failure here never shows as an error.
  let alerts: ApplyState["alerts"];
  if (formData.get("similarJobs") === "on") {
    const sub = new FormData();
    sub.set("email", email);
    sub.set("locale", locale);
    sub.set("context", "apply");
    sub.set("source", job.slug);
    for (const c of classifyTitle(jobTitle)) sub.append("fields", c.slug);
    const r = await subscribeToNewsletter({ status: "idle" }, sub).catch(() => null);
    if (r?.status === "success") alerts = { isNew: !!r.isNew, reactivated: !!r.reactivated };
  }

  if (notifyEmail) {
    const adminUrl = absoluteUrl("/admin/applications");
    try {
      await sendMailStrict({
        to: notifyEmail,
        subject: `New application: ${jobTitle} — ${firstName} ${lastName}`,
        text: `New job application received.

Job: ${jobTitle} (${job.company})
Candidate: ${firstName} ${lastName}
Email: ${email}
LinkedIn: ${linkedin}

Review it in the admin panel: ${adminUrl}`,
        html: `
          <div style="font-family: -apple-system, sans-serif; max-width: 480px;">
            <h2 style="margin-bottom: 4px;">New job application</h2>
            <p style="color: #555; margin-top: 0;">A candidate just applied on SOJI.</p>
            <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
              <tr><td style="padding: 6px 0; color: #888;">Job</td><td style="padding: 6px 0;"><strong>${esc(jobTitle)}</strong> (${esc(job.company)})</td></tr>
              <tr><td style="padding: 6px 0; color: #888;">Candidate</td><td style="padding: 6px 0;">${esc(firstName)} ${esc(lastName)}</td></tr>
              <tr><td style="padding: 6px 0; color: #888;">Email</td><td style="padding: 6px 0;">${esc(email)}</td></tr>
              <tr><td style="padding: 6px 0; color: #888;">LinkedIn</td><td style="padding: 6px 0;">${esc(linkedin)}</td></tr>
            </table>
            <a href="${adminUrl}" style="display: inline-block; background: #5b5bf0; color: #fff; padding: 10px 18px; border-radius: 999px; text-decoration: none; font-weight: 600;">Review in admin</a>
          </div>
        `,
      });
    } catch (err) {
      console.error("Failed to send application notification email:", err);
    }
  }

  return { status: "success", ...(alerts ? { alerts } : {}) };
}
