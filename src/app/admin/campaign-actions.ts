"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ALL_LOCALES } from "@/i18n/config";
import { ALERT_COUNTRY_OPTIONS, ALERT_FIELD_OPTIONS } from "@/lib/alerts";
import { CAMPAIGN_LOCALES, parseAudience, utmSlug, type Audience, type CampaignLocale } from "@/lib/newsletter-campaign-render";
import { audienceCount, retryFailed, sendCampaignTest, syncCampaignStats } from "@/lib/newsletter-campaigns";

async function requireAdmin() {
  const session = await auth();
  if (!session) redirect("/admin/login");
}

const detail = (id: string, q?: string) => `/admin/newsletter/${id}${q ? `?msg=${encodeURIComponent(q)}` : ""}`;

function readCampaign(formData: FormData) {
  const str = (k: string, max: number) => String(formData.get(k) ?? "").slice(0, max);
  const opt = (k: string, max: number) => str(k, max).trim() || null;
  const locales = formData.getAll("aLocales").map(String).filter((l) => (ALL_LOCALES as readonly string[]).includes(l));
  const fields = formData.getAll("aFields").map(String).filter((f) => ALERT_FIELD_OPTIONS.some((o) => o.slug === f));
  const country = String(formData.get("aCountry") ?? "");
  const audience: Audience = {};
  if (locales.length) audience.locales = locales;
  if (fields.length) audience.fields = fields;
  if (ALERT_COUNTRY_OPTIONS.some((o) => o.slug === country)) audience.country = country;
  const subject = str("subject", 255).trim();
  return {
    subject,
    body: str("body", 1_000_000),
    subjectPt: opt("subjectPt", 255),
    bodyPt: opt("bodyPt", 1_000_000),
    subjectEs: opt("subjectEs", 255),
    bodyEs: opt("bodyEs", 1_000_000),
    promotional: formData.get("promotional") === "on",
    audience: (Object.keys(audience).length ? audience : null) as Prisma.InputJsonValue | null,
    utmCampaign: utmSlug(str("utmCampaign", 80) || subject) || null,
  };
}

/** Create (id null) or update a campaign. Content is locked once sending has started. */
export async function saveCampaign(id: string | null, formData: FormData) {
  await requireAdmin();
  const data = readCampaign(formData);
  if (!data.subject || !data.body.trim()) redirect(id ? `/admin/newsletter/${id}/edit?msg=${encodeURIComponent("English subject and HTML are required")}` : `/admin/newsletter/new`);
  let campaignId = id;
  if (id) {
    const c = await prisma.newsletter.findUnique({ where: { id }, select: { startedAt: true, audience: true } });
    if (!c) redirect("/admin/newsletter?tab=campaigns");
    if (c.startedAt) redirect(detail(id, "Already started: content can no longer change"));
    // APP-142: the App segment is not part of the form; keep it when the content or filters are edited.
    const segment = parseAudience(c.audience).appSegment;
    const audience = segment ? { ...((data.audience as Audience | null) ?? {}), appSegment: segment } : data.audience;
    await prisma.newsletter.update({ where: { id }, data: { ...data, audience: (audience ?? Prisma.DbNull) as Prisma.InputJsonValue } });
  } else {
    campaignId = (await prisma.newsletter.create({ data: { ...data, audience: data.audience ?? Prisma.DbNull, status: "DRAFT" } })).id;
  }
  revalidatePath("/admin/newsletter");
  redirect(detail(campaignId as string, "Saved"));
}

export async function duplicateCampaign(id: string) {
  await requireAdmin();
  const c = await prisma.newsletter.findUnique({ where: { id } });
  if (!c) redirect("/admin/newsletter?tab=campaigns");
  const copy = await prisma.newsletter.create({
    data: {
      subject: `${c.subject} (copy)`,
      body: c.body,
      subjectPt: c.subjectPt,
      bodyPt: c.bodyPt,
      subjectEs: c.subjectEs,
      bodyEs: c.bodyEs,
      promotional: c.promotional,
      audience: (c.audience ?? undefined) as Prisma.InputJsonValue | undefined,
      status: "DRAFT",
    },
  });
  revalidatePath("/admin/newsletter");
  redirect(`/admin/newsletter/${copy.id}/edit`);
}

export async function sendCampaignTestAction(id: string, formData: FormData) {
  await requireAdmin();
  const to = String(formData.get("to") ?? "").trim();
  const locale = String(formData.get("locale") ?? "en") as CampaignLocale;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to) || !CAMPAIGN_LOCALES.includes(locale)) redirect(detail(id, "Test: invalid email or language"));
  const c = await prisma.newsletter.findUnique({ where: { id } });
  if (!c) redirect("/admin/newsletter?tab=campaigns");
  let msg: string;
  try {
    const used = await sendCampaignTest(c, to, locale);
    msg = used === locale ? `Test (${locale.toUpperCase()}) sent to ${to}` : `Test sent to ${to}: no ${locale.toUpperCase()} version, the English one went out`;
  } catch (err) {
    msg = `Test failed: ${(err as Error).message}`;
  }
  redirect(detail(id, msg));
}

/**
 * Starts sending. The form carries the recipient count the owner saw; if the audience changed since, nothing starts and the
 * page shows the new number. The cron then sends within the daily limit.
 */
export async function startCampaign(id: string, formData: FormData) {
  await requireAdmin();
  const c = await prisma.newsletter.findUnique({ where: { id } });
  if (!c) redirect("/admin/newsletter?tab=campaigns");
  if (c.startedAt) redirect(detail(id, "Already started"));
  const { total } = await audienceCount(c);
  if (total === 0) redirect(detail(id, "Nobody in this audience: nothing started"));
  if (Number(formData.get("expected")) !== total) redirect(detail(id, `The audience changed to ${total} people. Check and confirm again.`));
  await prisma.newsletter.update({ where: { id }, data: { startedAt: new Date(), recipients: total, status: "READY", pausedAt: null } });
  revalidatePath("/admin/newsletter");
  redirect(detail(id, `Started: ${total} recipients. The cron sends every 10 minutes within the daily limit.`));
}

export async function pauseCampaign(id: string) {
  await requireAdmin();
  await prisma.newsletter.update({ where: { id }, data: { pausedAt: new Date() } });
  redirect(detail(id, "Paused"));
}

export async function resumeCampaign(id: string) {
  await requireAdmin();
  await prisma.newsletter.update({ where: { id }, data: { pausedAt: null } });
  redirect(detail(id, "Resumed"));
}

export async function retryFailedCampaign(id: string) {
  await requireAdmin();
  const n = await retryFailed(id);
  redirect(detail(id, n ? `${n} failed send(s) queued again` : "No failed sends"));
}

export async function syncCampaignStatsAction(id: string) {
  await requireAdmin();
  let msg: string;
  try {
    const r = await syncCampaignStats(id);
    msg = `Stats updated from Brevo (${r.events} events)`;
  } catch (err) {
    msg = `Could not reach Brevo: ${(err as Error).message}`;
  }
  revalidatePath(`/admin/newsletter/${id}`);
  redirect(detail(id, msg));
}
