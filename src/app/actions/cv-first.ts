"use server";

import { headers } from "next/headers";
import { createRateLimiter } from "@/lib/rate-limit";
import { trustedClientIp } from "@/lib/client-ip";
import { ipHash } from "@/lib/cv/tokens";
import { getAppSettings } from "@/lib/app/settings";
import { extractFile, ExtractError } from "@/lib/cv/extract";
import { parseCvStructure } from "@/lib/cv/structure";
import { structureToDraft } from "@/lib/app/profile";
import { withDeduced } from "@/lib/app/cv-read";
import { MAX_CV_BYTES } from "@/lib/app/cv-storage";
import { PASTE_MAX, PASTE_MIN } from "@/lib/app/onda-a";
import { signupDeviceHash } from "@/lib/app/invites/service";
import { currentJobPrepConsentVersion } from "@/lib/app/job-prep/core";
import { verifyTurnstile } from "@/lib/app/cv-first/turnstile";
import { cleanupGuestOffers, claimGuestOffer, createGuestOffer, guestOfferState, type OfferRefusal, type OfferState } from "@/lib/app/cv-first/guest-offer";
import { guestMatch, type GuestMatch } from "@/lib/app/cv-first/match";
import { cleanupServerDrafts, finishSchema, takeServerDraft } from "@/lib/app/cv-first/draft-store";
import { countryOfText, cvFirstAnswersSchema, cvFirstOn, cvFirstProfileSchema, suggestedRoles, type CvFirstProfile } from "@/lib/app/cv-first/core";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { applyProfileDraft, saveProfileSection } from "@/app/actions/app-profile";
import { saveWizardAnswers } from "@/app/actions/app-onboarding";
import { ensureCvFromProfile } from "@/lib/app/base-cv";
import { giftJobDetails } from "@/lib/app/job-details-week";
import { DONE, legacyOnboarding, stepsDone } from "@/lib/app/wizard-graph";
import { appLocale, appPath } from "@/lib/app/copy";
import type { CvDoc } from "@/lib/cv/render";

/**
 * Public CV-first wizard (SPEC_WIZARD_CV_PRIMEIRO_2026-12-16). No account until the end: every action checks the switch,
 * is limited per sender, and never stores the CV file (the reading runs in memory; the browser keeps the draft 30 days).
 */
const readLimit = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 2000 });
const matchLimit = createRateLimiter({ limit: 40, windowMs: 3_600_000, globalLimit: 4000 });
const pollLimit = createRateLimiter({ limit: 600, windowMs: 3_600_000 });

async function sender() {
  const h = await headers();
  const ip = trustedClientIp(h);
  return { ip, country: (h.get("cf-ipcountry") ?? "").toUpperCase() || null };
}
const on = async () => cvFirstOn(await getAppSettings().catch(() => ({ cvFirst: "off" as const })));

export type CvFirstRead =
  | { ok: true; profile: CvFirstProfile; name: string; email: string; roles: string[]; weak: boolean }
  | { ok: false; error: "off" | "rate_limited" | "invalid" | "file_too_large" | "file_unreadable" | "unsupported" | string };

/** Step 1: a PDF / Word file or pasted text → the CV's facts (rules + ESCO, no AI). The file is read in memory only. */
export async function cvFirstRead(fd: FormData): Promise<CvFirstRead> {
  if (!(await on())) return { ok: false, error: "off" };
  const { ip, country } = await sender();
  if (!readLimit.check(ip).ok) return { ok: false, error: "rate_limited" };
  let text = "";
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_CV_BYTES) return { ok: false, error: "file_too_large" };
    try {
      text = (await extractFile(new Uint8Array(await file.arrayBuffer()))).result.text;
    } catch (e) {
      return { ok: false, error: e instanceof ExtractError ? e.code : "file_unreadable" };
    }
  } else {
    const t = typeof fd.get("text") === "string" ? String(fd.get("text")).replace(/\r\n?/g, "\n").trim() : "";
    if (t.length < PASTE_MIN || t.length > PASTE_MAX) return { ok: false, error: "invalid" };
    text = t;
  }
  try {
    const s = parseCvStructure(text);
    const draft = withDeduced(structureToDraft(s));
    const d = draft.deduced;
    const profile = cvFirstProfileSchema.parse({
      headline: draft.headline,
      summary: draft.summary,
      country: countryOfText(s.contact.location) ?? countryOfText(text.split("\n").slice(0, 8).join(" ")) ?? (country && /^[A-Z]{2}$/.test(country) ? country : null),
      languages: draft.languages,
      experiences: draft.experiences,
      education: draft.education.map((e) => ({ school: e.school, degree: e.degree })),
      skills: draft.skills,
      profession: d?.profession ?? null,
      professionEsco: d?.professionEsco ?? null,
      seniority: d?.seniority ?? null,
      experience: d?.experience ?? null,
      educationLevel: d?.educationLevel ?? null,
      targetTitles: d?.targetTitles ?? [],
    });
    // Decision 9: a CV we could not read well says so ("Colar o texto" / "Responder a 3 perguntas"), never a fake result.
    const weak = !profile.experiences.length && !profile.profession && !profile.headline;
    return { ok: true, profile, name: s.name.slice(0, 80), email: s.contact.email.slice(0, 190), roles: suggestedRoles(profile), weak };
  } catch {
    return { ok: false, error: "file_unreadable" };
  }
}

/** Step 3: the jobs, from the App's own engine, on the draft (no account). */
export async function cvFirstMatch(input: { locale: string; profile: unknown; answers: unknown; origin?: string | null; timezone?: string | null }): Promise<{ ok: true; match: GuestMatch } | { ok: false; error: "off" | "rate_limited" | "invalid" }> {
  if (!(await on())) return { ok: false, error: "off" };
  const { ip } = await sender();
  if (!matchLimit.check(ip).ok) return { ok: false, error: "rate_limited" };
  const p = cvFirstProfileSchema.safeParse(input.profile);
  const a = input.answers == null ? null : cvFirstAnswersSchema.safeParse(input.answers);
  if (!p.success || (a && !a.success)) return { ok: false, error: "invalid" };
  const origin = typeof input.origin === "string" && input.origin.length <= 200 ? input.origin : null;
  const tz = typeof input.timezone === "string" && input.timezone.length <= 64 ? input.timezone : null;
  const match = await guestMatch(p.data, a?.success ? a.data : null, input.locale, origin, tz);
  return { ok: true, match };
}

/** The CV document the offered message is written from: facts only, no name, no contact (decision 14). */
function docOf(p: CvFirstProfile): CvDoc {
  return {
    headline: p.headline || p.profession || p.targetTitles[0] || "",
    summary: p.summary.slice(0, 1500),
    experience: p.experiences.slice(0, 8).map((e) => ({ company: e.company || "—", title: e.title, start: e.startDate ?? "", end: e.current ? "Present" : (e.endDate ?? ""), location: "", bullets: e.bullets.slice(0, 6) })),
    education: p.education.slice(0, 4).map((e) => ({ institution: e.school, degree: e.degree, year: "" })),
    skills: p.skills.slice(0, 30),
    languages: p.languages.map((l) => ({ language: l.code, level: l.level })),
    certifications: [],
    links: [],
  } as CvDoc;
}

export type CvFirstOfferResult = { ok: true; id: string } | { ok: false; error: OfferRefusal | "off" | "captcha" | "consent" | "invalid" };

/** Step 3: the one AI message offered (not from the 3 free credits; 1 per device; Turnstile; IP/hour; daily cap). */
export async function cvFirstOffer(input: { profile: unknown; jobRef: string; dev: string; token: string; consentVersion: string; locale: string }): Promise<CvFirstOfferResult> {
  const settings = await getAppSettings();
  if (!cvFirstOn(settings)) return { ok: false, error: "off" };
  const p = cvFirstProfileSchema.safeParse(input.profile);
  if (!p.success || typeof input.jobRef !== "string" || input.jobRef.length > 200 || typeof input.dev !== "string" || input.dev.length < 8) return { ok: false, error: "invalid" };
  if (input.consentVersion !== currentJobPrepConsentVersion(settings.aiCodexConsent)) return { ok: false, error: "consent" };
  const { ip } = await sender();
  if (!(await verifyTurnstile(input.token, ip))) return { ok: false, error: "captcha" };
  const now = new Date();
  await cleanupGuestOffers(now).catch(() => 0);
  await cleanupServerDrafts(new Date()).catch(() => 0);
  const r = await createGuestOffer(
    { doc: docOf(p.data), jobRef: input.jobRef, deviceHash: signupDeviceHash(input.dev) ?? "", ipHash: ipHash(ip, now), uiLocale: appLocale(input.locale) },
    { ipHour: settings.cvFirstIpHour, dailyCap: settings.cvFirstDailyCap },
    now,
  );
  return r.ok ? { ok: true, id: r.id } : r;
}

/** Polled by step 3/4 while the message is written. */
export async function cvFirstOfferState(id: string, dev: string): Promise<OfferState | null> {
  if (typeof id !== "string" || id.length > 40 || typeof dev !== "string") return null;
  const { ip } = await sender();
  if (!pollLimit.check(ip).ok) return null;
  return guestOfferState(id, signupDeviceHash(dev) ?? "", new Date());
}

/**
 * After the e-mail code (or the confirmation link of a password sign-up), on the new account: the draft becomes the profile (CV, answers), the 3 result jobs open free, the
 * offered message moves to the account, and the App opens on that job's panel (decision 10). Only for accounts made by
 * the wizard in the last hour (old accounts: nothing changes).
 */
export async function cvFirstFinish(raw: unknown, dev: string): Promise<{ ok: true; href: string } | { ok: false; error: "signed_out" | "invalid" | "not_new" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const l = appLocale(account.locale);
  const acc = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { createdAt: true, signupSrc: true } });
  if (!acc || acc.signupSrc !== "cv-first" || Date.now() - acc.createdAt.getTime() > 3_600_000) return { ok: false, error: "not_new" };
  // Pedro 17/12: with a password sign-up the link may open on another device, where the browser has no draft; the draft
  // kept on the server at sign-up (7 days) takes its place. The kept copy goes either way.
  const local = raw == null ? null : finishSchema(raw);
  const kept = account.email ? await takeServerDraft(account.email.toLowerCase(), new Date()).catch(() => null) : null;
  const d = local ?? kept?.draft ?? null;
  if (!d) return { ok: false, error: "invalid" };
  const offerDevice = local ? signupDeviceHash(dev) : (kept?.deviceHash ?? null);
  const p = d.profile;
  await applyProfileDraft({
    headline: p.headline, summary: p.summary, experiences: p.experiences, education: p.education.map((e) => ({ ...e, startDate: null, endDate: null })), skills: p.skills,
    languages: p.languages as never, links: [], confidence: "medium",
    deduced: { profession: p.profession, professionEsco: p.professionEsco, seniority: p.seniority, experience: p.experience, educationLevel: p.educationLevel, targetTitles: p.targetTitles, months: null } as never,
  }, { quiet: true }).catch(() => undefined);
  const a = d.answers;
  const country = p.country ?? a?.countries[0] ?? null;
  if (country) await saveProfileSection("eligibility", { country }, { quiet: true }).catch(() => undefined);
  if (a?.roles.length) await saveProfileSection("preferences", { targetRoles: a.roles }, { quiet: true }).catch(() => undefined);
  if (a) {
    const work = [...new Set([...(country ? [country] : []), ...a.countries])];
    await saveWizardAnswers({ ...(a.workplaces.length ? { workplaces: a.workplaces } : {}), ...(work.length ? { workCountries: work } : {}), ...(a.anyRemote ? { remoteScope: ["worldwide"], remoteAbroad: true } : {}) } as never).catch(() => undefined);
  }
  await appDb().academyLearner.update({ where: { id: account.id }, data: { wizardAt: DONE, wizardStep: stepsDone(DONE, { goals: [], workTypes: [] }).done, onboardingStep: legacyOnboarding(DONE, account.onboardingStep) } }).catch(() => undefined);
  await giftJobDetails(account.id, d.shown).catch(() => undefined);
  let jobRef = d.shown[0] ?? d.origin ?? null;
  if (d.offerId) {
    const versionId = (await ensureCvFromProfile(account, appLocale(account.locale))) ?? (await appDb().cvVersion.findFirst({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" }, select: { id: true } }))?.id ?? null;
    if (versionId) {
      const c = await claimGuestOffer(d.offerId, offerDevice ?? "", account, versionId, new Date()).catch(() => ({ ok: false as const }));
      if (c.ok) jobRef = c.jobRef;
    }
  }
  // Pedro 17/12: the welcome (Pro offer → 3 Avi screens → "now your job") comes before the job panel.
  return { ok: true, href: jobRef ? appPath(l, `/start/welcome?job=${encodeURIComponent(jobRef)}`) : appPath(l, "/start/welcome") };
}
