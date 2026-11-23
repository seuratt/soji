"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { MAX_RESUME_BYTES, MIN_TEXT_CHARS, MAX_TEXT_CHARS, CONSENT_VERSION, PLATFORM_EXPERIENCE, TARGET_PLATFORMS, cvLocale, isTargetField, priceTierFor } from "@/lib/cv/constants";
import { getCvSettings } from "@/lib/cv/settings";
import { isCountry } from "@/lib/cv/countries";
import { extractFile, extractPasted, ExtractError, type ExtractResult } from "@/lib/cv/extract";
import { ipHash, newCvToken } from "@/lib/cv/tokens";
import { purgeAfterFrom } from "@/lib/cv/purge";
import { sendVerifyEmail } from "@/lib/cv/emails";
import { normalizeLocale } from "@/i18n/config";
import { prefsFromForm } from "@/lib/cv/prefs";
import { trustedClientIp } from "@/lib/client-ip";

export type CvSubmitState = { status: "idle" | "success" | "error"; code?: string; token?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HOUR = 3_600_000;

const err = (code: string): CvSubmitState => ({ status: "error", code });

async function senderIp() {
  const h = await headers();
  return trustedClientIp(h);
}

/** Cleans the entry context ("popup", "article:slug"...). Never holds personal data. */
function cleanSrc(v: FormDataEntryValue | null) {
  return String(v ?? "").toLowerCase().replace(/[^a-z0-9._:/-]/g, "").slice(0, 80) || null;
}

/** The whole current flow: upload, read, check and (optionally) leave the check for a second call, so a progress screen can show each phase for real. */
async function submitCore(formData: FormData, defer: boolean): Promise<CvSubmitState> {
  const settings = await getCvSettings();
  if (!settings.enabled) return err("service_paused");

  // Honeypot: bots fill the hidden field; pretend it worked without storing anything.
  if (String(formData.get("website") ?? "").trim()) return { status: "success", token: newCvToken() };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  // The guided flow asks for the role after the check, so the area starts as the general profile and is refined once the role is chosen.
  const field = String(formData.get("targetField") ?? "") || (defer ? "other_expert" : "");
  const country = String(formData.get("country") ?? "").toUpperCase();
  const locale = normalizeLocale(String(formData.get("locale") ?? "en"));
  const reportLocale = cvLocale(String(formData.get("reportLocale") ?? locale));
  const role = String(formData.get("targetRoleOrPlatform") ?? "").trim().slice(0, 80) || null;
  const mode = String(formData.get("mode") ?? "file");
  // Optional tailoring answers: only known values survive, anything else is ignored (never an error).
  const oneOf = <T extends readonly string[]>(list: T, v: FormDataEntryValue | null) => (list as readonly string[]).includes(String(v ?? "")) ? String(v) : null;
  const platform = oneOf(TARGET_PLATFORMS, formData.get("targetPlatform"));
  const experience = oneOf(PLATFORM_EXPERIENCE, formData.get("platformExperience"));
  // Wizard answers (steps 1-4); null when the person skipped them.
  const prefs = prefsFromForm(formData);
  const firstName = String(formData.get("firstName") ?? "").replace(/https?:\/\/\S+|[<>@]/g, "").trim().slice(0, 40) || null;
  const jobSlugRaw = String(formData.get("targetJobSlug") ?? "");
  const targetJobSlug = /^[a-z0-9-]{1,191}$/.test(jobSlugRaw) ? jobSlugRaw : null;
  const countrySource = oneOf(["lang", "tz", "user"] as const, formData.get("countrySource"));
  const file = formData.get("cv");
  const pasted = String(formData.get("cvText") ?? "");

  if (!email) return err("invalid_email");
  if (!field) return err("missing_area");
  if (!country) return err("missing_country");
  if (!EMAIL_RE.test(email) || email.length > 190) return err("invalid_email");
  if (!isTargetField(field)) return err("missing_area");
  if (!isCountry(country)) return err("missing_country");
  if (formData.get("consentAnalysis") !== "on") return err("consent_required");

  // Limits per sender and per address, and a global daily cap.
  const now = new Date();
  const hash = ipHash(await senderIp(), now);
  const [byIpHour, byIpDay, byEmailHour, today] = await Promise.all([
    prisma.cvReview.count({ where: { ipHash: hash, createdAt: { gte: new Date(now.getTime() - HOUR) } } }),
    prisma.cvReview.count({ where: { ipHash: hash, createdAt: { gte: new Date(now.getTime() - 24 * HOUR) } } }),
    prisma.cvReview.count({ where: { email, createdAt: { gte: new Date(now.getTime() - HOUR) } } }),
    prisma.cvReview.count({ where: { createdAt: { gte: new Date(now.getTime() - 24 * HOUR) } } }),
  ]);
  if (byIpHour >= 5 || byIpDay >= 15 || byEmailHour >= 3) return err("rate_limited");
  if (today >= settings.dailyCap) return err("service_paused");

  const used = await prisma.cvReview.findFirst({ where: { email, status: { notIn: ["PENDING_VERIFICATION", "PURGED"] } }, select: { id: true } });
  if (used) return err("already_used_free");

  // Read the CV: an uploaded file or pasted text.
  let extract: ExtractResult;
  let fileType: "pdf" | "docx" | "text" = "text";
  let buffer: Buffer | null = null;
  let fileName: string | null = null;
  try {
    if (mode === "text") {
      const len = pasted.trim().length;
      if (len < MIN_TEXT_CHARS) return err("text_too_short");
      if (len > MAX_TEXT_CHARS) return err("text_too_long");
      extract = extractPasted(pasted);
    } else {
      if (!(file instanceof File) || file.size === 0) return err("missing_file");
      if (file.size > MAX_RESUME_BYTES) return err("file_too_large");
      buffer = Buffer.from(await file.arrayBuffer());
      const res = await extractFile(new Uint8Array(buffer));
      fileType = res.type;
      extract = res.result;
      fileName = file.name.slice(0, 180);
      if (extract.text.length < 50 && extract.hasTextLayer) return err("file_unreadable");
    }
  } catch (e) {
    if (e instanceof ExtractError) return err(e.code);
    console.error("cv-review: extraction failed", e instanceof Error ? e.message : e);
    return err("file_unreadable");
  }

  const token = newCvToken();
  const verifyToken = newCvToken();
  const { text, ...meta } = extract;
  try {
    const row = await prisma.cvReview.create({
      data: {
        token,
        verifyToken,
        email,
        locale,
        reportLocale,
        country,
        priceTier: priceTierFor(country),
        targetField: field,
        targetRoleOrPlatform: role,
        targetPlatform: platform,
        targetJobSlug,
        platformExperience: experience,
        goal: prefs?.goal ?? null,
        prefs: prefs ?? undefined,
        firstName,
        countrySource,
        src: cleanSrc(formData.get("src")),
        status: "PENDING_VERIFICATION",
        fileName,
        fileType,
        fileSize: buffer?.length ?? null,
        fileHash: buffer ? createHash("sha256").update(buffer).digest("hex") : createHash("sha256").update(text).digest("hex"),
        fileData: buffer ? new Uint8Array(buffer) : null,
        extractedText: text,
        extractMeta: { ...meta, fileType },
        originalUrls: extract.urls,
        injectionSuspected: false,
        consentAnalysisAt: now,
        consentAnalysisVer: CONSENT_VERSION,
        consentNewsletterAt: formData.get("consentNewsletter") === "on" ? now : null,
        ipHash: hash,
        purgeAfter: purgeAfterFrom(now),
      },
    });
    await prisma.cvEvent.create({ data: { cvId: row.id, to: "PENDING_VERIFICATION" } });
    if (defer) return { status: "success", token };
    // The result is produced right away; a copy is emailed (a failed email never blocks the result).
    const { completeCvReview } = await import("@/lib/cv/process");
    if (!(await completeCvReview(row.id))) {
      await prisma.cvReview.delete({ where: { id: row.id } }).catch(() => {});
      return err("generic");
    }
  } catch (e) {
    console.error("cv-review: save failed", e instanceof Error ? e.message : e);
    return err("generic");
  }
  return { status: "success", token };
}

export async function submitCvReview(_prev: CvSubmitState, formData: FormData): Promise<CvSubmitState> {
  return submitCore(formData, false);
}

/** Guided flow, phase 1 and 2: the file is read and stored. The check itself runs in `analyseCvUpload`. */
export async function startCvUpload(_prev: CvSubmitState, formData: FormData): Promise<CvSubmitState> {
  return submitCore(formData, true);
}

/** Guided flow, phase 3: runs the rule check on what was stored (and sends the copy by email). Only for a fresh upload that has not been checked yet. */
export async function analyseCvUpload(token: string): Promise<{ ok: boolean }> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { ok: false };
  const row = await prisma.cvReview.findUnique({ where: { token }, select: { id: true, status: true, createdAt: true } });
  if (!row || row.status !== "PENDING_VERIFICATION" || Date.now() - row.createdAt.getTime() > 30 * 60_000) return { ok: row?.status === "FREE_READY" };
  const { completeCvReview } = await import("@/lib/cv/process");
  if (!(await completeCvReview(row.id))) {
    await prisma.cvReview.delete({ where: { id: row.id } }).catch(() => {});
    return { ok: false };
  }
  return { ok: true };
}

/** Sends the confirmation link again: 60 s between sends, at most 3 per hour. */
export async function resendCvVerification(token: string): Promise<{ ok: boolean; wait?: number }> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { ok: false };
  const row = await prisma.cvReview.findUnique({ where: { token } });
  if (!row || row.status !== "PENDING_VERIFICATION" || !row.verifyToken) return { ok: false };
  const now = Date.now();
  const sends = await prisma.cvEvent.findMany({ where: { cvId: row.id, note: "resend", createdAt: { gte: new Date(now - HOUR) } }, orderBy: { createdAt: "desc" } });
  const last = sends[0]?.createdAt.getTime() ?? row.createdAt.getTime();
  if (now - last < 60_000) return { ok: false, wait: Math.ceil((60_000 - (now - last)) / 1000) };
  if (sends.length >= 2) return { ok: false };
  await prisma.cvEvent.create({ data: { cvId: row.id, from: "PENDING_VERIFICATION", to: "PENDING_VERIFICATION", note: "resend" } });
  try {
    await sendVerifyEmail({ email: row.email, reportLocale: row.reportLocale, token: row.token, verifyToken: row.verifyToken, targetField: row.targetField });
  } catch {
    return { ok: false };
  }
  return { ok: true };
}

export async function setCvHelpful(token: string, helpful: boolean) {
  if (!/^[a-f0-9]{48}$/.test(token)) return;
  await prisma.cvReview.updateMany({ where: { token, status: { not: "PURGED" } }, data: { helpful } });
}

/** Counts a click on "full report" (Phase 1 funnel signal; the paid report is not on sale yet). */
export async function markCvUnlockClick(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return;
  await prisma.cvReview.updateMany({ where: { token, checkoutStartedAt: null, status: { not: "PURGED" } }, data: { checkoutStartedAt: new Date() } });
}

/** "Delete my data now": immediate and final. */
export async function deleteCvData(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return false;
  const row = await prisma.cvReview.findUnique({ where: { token }, select: { id: true, status: true } });
  if (!row || row.status === "PURGED") return false;
  const { purgeCv } = await import("@/lib/cv/purge");
  return purgeCv(row.id);
}

/**
 * Counts the first time the offer is seen and a click on it (funnel). A click on a specific plan (1 = CV Rebuild,
 * 2 = CV Rebuild + Market Match) is also stored as a PLAN_CLICK event, so the admin can show interest per plan.
 */
export async function markCvOffer(token: string, kind: "view" | "click", plan?: 1 | 2, placement?: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return;
  const field = kind === "view" ? "offerViewedAt" : "offerClickedAt";
  await prisma.cvReview.updateMany({ where: { token, [field]: null, status: { not: "PURGED" } }, data: { [field]: new Date(), ...(kind === "click" ? { checkoutStartedAt: new Date() } : {}) } });
  if (kind === "click" && (plan === 1 || plan === 2)) {
    const row = await prisma.cvReview.findUnique({ where: { token }, select: { id: true } });
    const at = String(placement ?? "").replace(/[^a-z0-9_]/g, "").slice(0, 40);
    if (row) await prisma.cvEvent.create({ data: { cvId: row.id, to: "PLAN_CLICK", note: `plan:${plan}${at ? `;at:${at}` : ""}` } }).catch(() => {});
  }
}

const FUNNEL_EVENTS = new Set(["wizard_open", "wizard_skip", ...Array.from({ length: 9 }, (_, i) => `wizard_step_${i}`)]);
const funnelBuckets = new Map<string, { n: number; reset: number }>();

/**
 * Top of the wizard funnel, counted in the database (GA4 misses visitors who refuse cookies). Stored like page views
 * (PageHit, path "event/cv/<name>"): one counter per day, no visitor data.
 */
export async function countCvFunnel(name: string, locale: string) {
  if (!FUNNEL_EVENTS.has(name)) return;
  const h = await headers();
  const sender = trustedClientIp(h);
  const now = Date.now();
  const b = funnelBuckets.get(sender);
  if (!b || b.reset < now) {
    if (funnelBuckets.size > 5000) funnelBuckets.clear();
    funnelBuckets.set(sender, { n: 1, reset: now + 60_000 });
  } else if (++b.n > 40) return;
  const { randomUUID } = await import("node:crypto");
  await prisma
    .$executeRawUnsafe(
      "INSERT INTO `PageHit` (`id`, `day`, `path`, `locale`, `source`, `country`, `count`) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      new Date().toISOString().slice(0, 10),
      `event/cv/${name}`,
      normalizeLocale(locale),
      "event",
      "--",
    )
    .catch(() => {});
}

/**
 * "Tell us what you want to see roles": the questions answered after a skip, on the result page.
 * Stores the answers and the matches; the page then shows the roles block.
 */
export async function saveCvPrefs(token: string, _prev: { error?: boolean; ok?: number }, formData: FormData): Promise<{ error?: boolean; ok?: number }> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { error: true };
  const prefs = prefsFromForm(formData);
  if (!prefs) return { error: true };
  const row = await prisma.cvReview.findUnique({ where: { token }, select: { id: true, status: true, targetField: true, reportLocale: true, extractedText: true } });
  if (!row || row.status === "PURGED") return { error: true };
  const { sojiMatches } = await import("@/lib/cv/match");
  const matched = await sojiMatches(prefs, row.targetField, row.reportLocale, row.extractedText).catch(() => []);
  await prisma.cvReview.update({
    where: { id: row.id },
    data: { prefs, goal: prefs.goal, matchCount: matched.length, matchedJobIds: matched.slice(0, 20).map((m) => m.job.id) },
  });
  // The fit to the person's goal is part of the analysis: run it again with the new answers (it stores only the result).
  await (await import("@/lib/cv/process")).reanalyseCv(row.id).catch((e) => console.error("cv-review: reanalysis failed", e instanceof Error ? e.message : e));
  const { revalidatePath } = await import("next/cache");
  revalidatePath(`/[locale]/cv-review/r/${token}`, "page");
  return { ok: Date.now() };
}

/**
 * Wizard micro-reward: how many open SOJI roles already match the answers so far (a real count, never an estimate).
 * Only enums and country codes come in; nothing is stored. Returns null when the answers are not enough to match.
 */
export async function previewCvMatches(answers: Record<string, unknown>, targetField: string): Promise<number | null> {
  const { parsePrefs } = await import("@/lib/cv/prefs");
  const prefs = parsePrefs(answers);
  if (!prefs) return null;
  const { sojiMatches } = await import("@/lib/cv/match");
  return (await sojiMatches(prefs, /^[a-z_]{1,40}$/.test(targetField) ? targetField : "", "en").catch(() => [])).length;
}

export type EvidenceFixResult = { ok: boolean; items?: { bullet: string; sentence: string | null; counts: boolean }[]; score?: number; delta?: number };

/**
 * "Fix this bullet": builds the sentence from the numbers the person typed and says what it would change in a new check.
 * Pure arithmetic over the stored text: nothing is stored, the official score never changes, and only bullets that really are in the CV are accepted.
 */
export async function previewEvidenceFixes(token: string, fixes: import("@/lib/cv/evidence-fix").FixInput[]): Promise<EvidenceFixResult> {
  if (!/^[a-f0-9]{48}$/.test(token) || !Array.isArray(fixes) || fixes.length === 0 || fixes.length > 3) return { ok: false };
  const row = await prisma.cvReview.findUnique({ where: { token }, select: { status: true, extractedText: true, ruleResult: true } });
  if (!row || row.status === "PURGED" || !row.extractedText) return { ok: false };
  const analysis = row.ruleResult as (import("@/lib/cv/score").CvScore & { cvLanguage?: string }) | null;
  if (!analysis || analysis.version < 3 || !["en", "pt", "es"].includes(analysis.cvLanguage ?? "")) return { ok: false };
  const { buildSentence, evidenceCandidates, previewFixes } = await import("@/lib/cv/evidence-fix");
  const { bulletEvidence } = await import("@/lib/cv/evidence");
  const lang = analysis.cvLanguage as "en" | "pt" | "es";
  const allowed = new Set(evidenceCandidates(row.extractedText, 10));
  const items = fixes
    .filter((f) => allowed.has(String(f.bullet ?? "").replace(/\s+/g, " ").trim()))
    .map((f) => {
      const sentence = buildSentence({ bullet: f.bullet, kind: f.kind === "change" ? "change" : "volume", n: String(f.n ?? ""), unit: String(f.unit ?? ""), per: f.per, approx: !!f.approx, direction: f.direction, measure: String(f.measure ?? "") }, lang);
      return { bullet: f.bullet, sentence, counts: !!sentence && bulletEvidence(sentence).supported };
    });
  const usable = items.filter((i) => i.sentence && i.counts).map((i) => ({ bullet: i.bullet, sentence: i.sentence! }));
  const p = previewFixes(analysis, row.extractedText, usable);
  return { ok: true, items, score: p.score, delta: p.delta };
}

/** One tap on a suggested role: adds it to what the person is looking for (three at most) and refreshes the matching roles. */
export async function addCvRole(token: string, role: string): Promise<{ ok: boolean }> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { ok: false };
  const row = await prisma.cvReview.findUnique({ where: { token }, select: { id: true, status: true, prefs: true, targetField: true, reportLocale: true, extractedText: true } });
  if (!row || row.status === "PURGED") return { ok: false };
  const { parsePrefs } = await import("@/lib/cv/prefs");
  const { rolesForGoal } = await import("@/lib/cv/constants");
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  if (!prefs || prefs.roleTypes.length >= 3 || !(rolesForGoal(prefs.goal) as readonly string[]).includes(role) || (prefs.roleTypes as string[]).includes(role)) return { ok: false };
  const next = parsePrefs({ ...prefs, roleTypes: [...prefs.roleTypes, role] });
  if (!next) return { ok: false };
  const { sojiMatches } = await import("@/lib/cv/match");
  const matched = await sojiMatches(next, row.targetField, row.reportLocale, row.extractedText).catch(() => []);
  await prisma.cvReview.update({ where: { id: row.id }, data: { prefs: next, matchCount: matched.length, matchedJobIds: matched.slice(0, 20).map((m) => m.job.id) } });
  const { revalidatePath } = await import("next/cache");
  revalidatePath(`/[locale]/cv-review/r/${token}`, "page");
  return { ok: true };
}
