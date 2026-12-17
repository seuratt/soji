import type { Prisma } from "@prisma/client";
import { cache } from "react";
import * as nextCache from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * SOJI App switches (spec §6 "Feature flag", §9.7). Same pattern as the Academy: a pure parser plus one read of AppSetting.
 * Everything defaults to safe values: the app is off, sign-up is open, and the seat cap is 50 while the weekly Market Match runs
 * on the Claude routine (risk R1).
 */
export const SUPPORT_PILOT_INTAKE_KEY = "support_pilot_intake_open";
/** New App identities: registration, social sign-up, trial, waitlist and invitations for people without App access. */
export const APP_ADMISSIONS_KEY = "app_admissions_open";
/**
 * Public launch of SOJI Pro on the site (launch plan §5.7, Pedro 2026-12-07): /pro drops the founder waitlist and shows sign-in /
 * create-account buttons, and the home band, header, announcement bar and Apply popup advertise the App. Off by default. It changes
 * only the public site: the App gate stays `app_enabled`, and the launch shows only while the App is reachable and takes new
 * accounts (see `publicLaunchLive`).
 */
export const APP_PUBLIC_LAUNCH_KEY = "app_public_launch";

export type AppSettingKey = typeof SUPPORT_PILOT_INTAKE_KEY | typeof APP_ADMISSIONS_KEY | "app_enabled" | "app_signup_open" | "app_seat_cap" | "cv_ai_enabled" | "app_billing_enabled" | "pro_early_days" | "app_pulse_enabled" | "app_interview_enabled" | "app_public_profile_enabled" | "app_plus_enabled" | "app_packs_enabled" | "app_plus_capacity" | "app_trial_emails_enabled" | "job_prep_enabled" | "app_v2" | "app_v2_preview" | "gamification" | "gamification_preview" | "gamification_chest_reward" | "gamification_peers" | "app_invites" | "ai_daily_alert_eur" | "ai_monthly_cap_eur" | "ai_executor" | "ai_soft_flags_mode" | typeof APP_PUBLIC_LAUNCH_KEY | "ai_codex_consent" | "pro_landing_v3" | "onda_a" | "onda_a_preview" | "onda_b" | "onda_b_preview" | "onda_b_since" | "onda_b_anchor" | "onda_b_moments" | "free_job_details_week" | "onda_c" | "onda_c_preview" | "app_v3" | "app_v3_preview" | "cv_studio_public" | "cv_first" | "cv_first_preview" | "cv_first_ip_hour" | "cv_first_daily_cap" | "prep_letters" | "prep_letters_preview" | "password_auth" | "avi_agent" | "avi_agent_preview" | "avi_monthly_cap_eur";
export const APP_SETTING_KEYS: AppSettingKey[] = [SUPPORT_PILOT_INTAKE_KEY, APP_ADMISSIONS_KEY, "app_enabled", "app_signup_open", "app_seat_cap", "cv_ai_enabled", "app_billing_enabled", "pro_early_days", "app_pulse_enabled", "app_interview_enabled", "app_public_profile_enabled", "app_plus_enabled", "app_packs_enabled", "app_trial_emails_enabled", "job_prep_enabled", "app_v2", "app_v2_preview", "gamification", "gamification_preview", "gamification_chest_reward", "gamification_peers", "app_invites", "ai_daily_alert_eur", "ai_monthly_cap_eur", "ai_executor", "ai_soft_flags_mode", APP_PUBLIC_LAUNCH_KEY, "ai_codex_consent", "pro_landing_v3", "onda_a", "onda_a_preview", "onda_b", "onda_b_preview", "onda_b_since", "onda_b_anchor", "onda_b_moments", "free_job_details_week", "onda_c", "onda_c_preview", "app_v3", "app_v3_preview", "cv_studio_public", "cv_first", "cv_first_preview", "cv_first_ip_hour", "cv_first_daily_cap", "prep_letters", "prep_letters_preview", "password_auth", "avi_agent", "avi_agent_preview", "avi_monthly_cap_eur"];

export const DEFAULT_SEAT_CAP = 50;
/**
 * SOJI Pro early access: days a new routine job stays Pro-only before it goes public. Decision 2026-11-12: 3; reversed
 * 2026-11-13 (competitor analysis: hiding jobs costs search, referral clicks and AI-assistant traffic) → 0, Pro gets instant alerts.
 */
export const DEFAULT_EARLY_DAYS = 0;
export const MAX_EARLY_DAYS = 14;
const MAX_SEAT_CAP = 100_000;

export type AppSettings = {
  /** Off: every /app page answers 404 (a signed-in admin still sees it, to test). */
  enabled: boolean;
  /** Off: new trials go to the waiting list even below the cap. */
  signupOpen: boolean;
  supportPilotIntakeOpen: boolean;
  appAdmissionsOpen: boolean;
  /** Most accounts in TRIAL/ACTIVE/PAST_DUE at once. */
  seatCap: number;
  /** CV AI review / other language (spec CV IA §13 phase 3). Off by default: only on with the runner tested and the legal text approved. */
  cvAiEnabled: boolean;
  /** SOJI Pro checkout and customer portal (APP-040/043). Off by default: the Stripe product is live, so real charges. */
  billingEnabled: boolean;
  /** Days new routine jobs stay inside SOJI Pro before the site shows them. */
  earlyDays: number;
  /** Platform status pilot (spec 2026-11-18 §3): off until there are users to answer. */
  pulseEnabled: boolean;
  /** Interview simulator (§6): off until the interview routine runs. */
  interviewEnabled: boolean;
  /** Public expert profiles (§8): off until there are paying subscribers. */
  publicProfileEnabled: boolean;
  /** Pro+ plan with human review (§10): off until billing is on and the price is set. */
  plusEnabled: boolean;
  /** One-off packs (§11): off until billing is on and prices are set. */
  packsEnabled: boolean;
  /**
   * Free-week and founder-window e-mails plus the 3-day founder window itself (spec 2026-11-19 §5). Off: no e-mails and founders
   * keep their price after the free week (nobody loses a seat without having been told).
   */
  trialEmailsEnabled: boolean;
  /** "Prepare CV and message with AI" per role (audit 2026-11-25 step 4). Off until the API key is set and Pedro says yes. */
  jobPrepEnabled: boolean;
  /** CV Studio on the public site (/cv-review/editor, 2026-12-14): free editor + checker without an account; CV Rebuild sales off. */
  cvStudioPublic: boolean;
  /**
   * IGNORED since APP-539 (v2 is the only App UI; the keys stay readable, nothing deletes them, admin shows them read-only).
   * Was: UX/UI redesign v2 switch (PLANO_REDESIGN_UX_UI.md §3, APP-500). off: everyone sees v1; preview: only the e-mails in `uiV2Preview`;
   * on: everyone. Any other stored value counts as off.
   */
  uiV2: UiV2Mode;
  /** Lower-case e-mails allowed to see v2 while `uiV2` is "preview". */
  uiV2Preview: string[];
  /**
   * APP-554 · gamification (streak, weekly goal, XP, missions, Progresso). Same modes as `uiV2`: off (default, the App looks
   * exactly as before), preview (only the e-mails in `gamificationPreview`), on (everyone on v2).
   */
  gamification: UiV2Mode;
  gamificationPreview: string[];
  /**
   * Onda A (sales plan 2026-12-13): the 3-step wizard, the free match level (forte/bom/fraco) with the exact % locked behind
   * Pro, the full CV import and weekly job alerts on the free plan. Same modes as `gamification`: off (default, the App is
   * exactly as before), preview (only the e-mails in `ondaAPreview`), on (everyone).
   */
  ondaA: UiV2Mode;
  ondaAPreview: string[];
  /**
   * Onda C (activation + trust, 13/12): first prepared application at the end of the wizard, "3 jobs today", activation and
   * follow-up e-mails, abandoned checkout and renewal notices, value summary at trial end, pause, "Pedro, fundador" support.
   * Same modes as `ondaA`.
   */
  ondaC: UiV2Mode;
  ondaCPreview: string[];
  /** Wizard "CV primeiro" (SPEC_WIZARD_CV_PRIMEIRO_2026-12-16): off · preview (the public page works by its URL, the site's "Começar" links stay as they were) · on (every start link goes there). */
  cvFirst: UiV2Mode;
  cvFirstPreview: string[];
  /** Guest AI offer limits (Pedro 16/12: 5 an hour per IP, 300 a day in all). */
  cvFirstIpHour: number;
  cvFirstDailyCap: number;
  /** Part 2 of the same spec: no new AI-tailored CV per job; letter + message 1 credit (off · preview · on). */
  prepLetters: UiV2Mode;
  prepLettersPreview: string[];
  /** Sign-up and login with a password (Pedro 17/12, fewer auth e-mails): off (e-mail code, as since 13/12) · preview (only pages opened with `?pw=1`) · on (everyone). Sign-up confirms the e-mail with a link. */
  passwordAuth: UiV2Mode;
  /** Avi agent (SPEC_AVI_AGENTE 2026-12-17): paste a job link, follow companies, web search outside our base, assisted applying (off · preview · on). */
  aviAgent: UiV2Mode;
  aviAgentPreview: string[];
  /** The Avi's own monthly AI budget in euros (Claude fallback + web search), apart from the App's cap. Reached: searches pause until the 1st. 0 = no cap. */
  aviMonthlyCapEur: number;
  /**
   * Onda B (sales plan 2026-12-13): new prices (7-day pass 6,90 €, 19 €/month, 45 €/3 months, 190 €/year), no free week for
   * accounts created after `ondaBSince`, 1 free AI preparation, the weekly limit of job details opened in the App and the sale
   * moments. Same modes as `ondaA`. The public site (no account) follows only "on".
   */
  ondaB: UiV2Mode;
  ondaBPreview: string[];
  /** Accounts created before this instant keep the free week they were promised. Null = every account keeps it. */
  ondaBSince: Date | null;
  /** The struck-through old price next to the new one (29 € → 19 €). On by default (Pedro 2026-12-13); "off" hides it. */
  ondaBAnchor: boolean;
  /** Sale moments switched on one by one (pct, prep, counter, cvcheck, email). Empty by default. */
  ondaBMoments: OndaBMoment[];
  /** Job details a free account opens in the App per week (Lisbon Monday). Default 15. */
  freeJobDetailsWeek: number;
  /** APP-554 · the full-week chest grants 1 extra AI preparation. Off by default (billing and AI are not live). */
  gamificationChestReward: boolean;
  /** APP-554 phase 2 · anonymous comparison (k ≥ 20). Off by default: Pedro reviews the privacy text first. */
  gamificationPeers: boolean;
  /**
   * Invites spec 2026-12-07 · `app_invites`: the inviter gets 1 free month when an invited friend pays. Off by default and
   * independent of the gamification. The page shows with this on; links, attribution and rewards also need billing on.
   */
  appInvites: boolean;
  /** APP-559 · e-mail the owner the first time the AI spend of one Lisbon day passes this many euros (0 = never). */
  aiDailyAlertEur: number;
  /**
   * APP-559 · monthly AI spend cap in euros (Lisbon calendar month). Reached: the worker's claim returns nothing and new
   * requests are refused with an honest message, without using anyone's allowance. 0 = no cap.
   */
  aiMonthlyCapEur: number;
  /**
   * APP-559 I3 · who runs job preparations. "worker" (default): only the agent API (the VPS worker, or the routine) claims
   * them; the in-app executor never runs, even with a key on the host. "app": only the in-app executor (ANTHROPIC_API_KEY on
   * the web host) runs them and the claim endpoint returns nothing for job preparations. Never both. CV AI requests have no
   * in-app executor: they always go through the claim endpoint. The monthly cap and the cost record apply to both modes.
   */
  aiExecutor: AiExecutor;
  /**
   * APP-556 round 7 (R7-I4) · "soft" (default since APP-557 shows names to confirm): accepted and returned in `flags` for
   * the person to confirm. "hard": an unknown organisation after a preposition
   * is rejected like any invented employer.
   */
  aiSoftFlagsMode: SoftFlagsMode;
  /** `app_public_launch`: the site's public launch of SOJI Pro. Off by default; only effective with `enabled` and `appAdmissionsOpen`. */
  publicLaunch: boolean;
  /** `pro_landing_v3` (Pedro, 2026-12-11): the v3 /pro landing while the launch is live. On unless the row says "off". */
  proLandingV3: boolean;
  /**
   * Codex provider (Pedro, 2026-12-08) · "ai_codex_consent", off by default. Off: the consent texts and versions are exactly
   * the production ones (Anthropic only: job-prep "2026-11-30", the CV-AI consent without a version), the privacy notice
   * does not name OpenAI, and every item is Claude-only. On (the go-live step, together with AI_PROVIDER=codex): the new
   * texts naming Anthropic and OpenAI are asked (job-prep "2026-12-08", CV-AI "2026-12-08") and only items whose consent is
   * the new text may run on Codex.
   */
  aiCodexConsent: boolean;
  /**
   * App v3 (Pedro, 2026-12-13, AUDITORIA_MOTION_OPENBOT_PRO_V3): the OpenBot-like layer over v2 (faster motion, /pro dark
   * palette with indigo + amber, dark by default, no first-visit tips, list + detail on wide screens). "off" (default),
   * "preview" (only the e-mails in `app_v3_preview`) or "on" (everyone).
   */
  uiV3: UiV2Mode;
  uiV3Preview: string[];
};

export type SoftFlagsMode = "hard" | "soft";
/** APP-557/558 · the review shows names to confirm (FlagNote), so "soft" is the default now; "hard" only when set. */
export const parseSoftFlagsMode = (raw: string | undefined): SoftFlagsMode => (raw?.trim() === "hard" ? "hard" : "soft");

export type AiExecutor = "worker" | "app";
export const parseAiExecutor = (raw: string | undefined): AiExecutor => (raw?.trim() === "app" ? "app" : "worker");

export const DEFAULT_AI_DAILY_ALERT_EUR = 10;
export const DEFAULT_AI_MONTHLY_CAP_EUR = 100;
export const DEFAULT_AVI_MONTHLY_CAP_EUR = 25;
/** A euro amount from an AppSetting: 0–100 000, two decimals; anything else → the default. */
export function parseEuros(raw: string | undefined, fallback: number): number {
  const v = raw?.trim().replace(",", ".");
  if (!v) return fallback;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 100_000 ? Math.round(n * 100) / 100 : fallback;
}

export type UiV2Mode = "off" | "preview" | "on";

export const ONDA_B_MOMENTS = ["pct", "prep", "counter", "cvcheck", "email"] as const;
export type OndaBMoment = (typeof ONDA_B_MOMENTS)[number];
export const DEFAULT_FREE_JOB_DETAILS_WEEK = 15;

export function parseSince(raw: string | undefined): Date | null {
  const d = raw ? new Date(raw) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
}
export function parseMoments(raw: string | undefined): OndaBMoment[] {
  const set = new Set((raw ?? "").split(",").map((x) => x.trim()));
  return ONDA_B_MOMENTS.filter((m) => set.has(m));
}
export function parseDetailsWeek(raw: string | undefined): number {
  const n = raw === undefined || raw.trim() === "" ? NaN : Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : DEFAULT_FREE_JOB_DETAILS_WEEK;
}

export function parseUiV2Mode(raw: string | undefined): UiV2Mode {
  const v = raw?.trim();
  return v === "preview" || v === "on" ? v : "off";
}

/** "a@x.com, B@Y.com" → ["a@x.com", "b@y.com"]; empty and malformed entries dropped. */
export function parseUiV2Preview(raw: string | undefined): string[] {
  return [...new Set((raw ?? "").split(",").map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+$/.test(e)))];
}

export function parseAppSettings(get: (k: AppSettingKey) => string | undefined): AppSettings {
  const raw = get("app_seat_cap")?.trim();
  const cap = raw ? Number(raw) : NaN;
  return {
    enabled: get("app_enabled") === "true",
    signupOpen: get("app_signup_open") !== "false",
    supportPilotIntakeOpen: get(SUPPORT_PILOT_INTAKE_KEY) !== "false",
    appAdmissionsOpen: get(APP_ADMISSIONS_KEY) !== "false",
    seatCap: Number.isInteger(cap) && cap >= 0 && cap <= MAX_SEAT_CAP ? cap : DEFAULT_SEAT_CAP,
    cvAiEnabled: get("cv_ai_enabled") === "true",
    billingEnabled: get("app_billing_enabled") === "true",
    // Owner 2026-11-13: everyone sees new jobs at the same time. Early access is off for good, whatever the stored value.
    earlyDays: 0,
    pulseEnabled: get("app_pulse_enabled") === "true",
    interviewEnabled: get("app_interview_enabled") === "true",
    publicProfileEnabled: get("app_public_profile_enabled") === "true",
    plusEnabled: get("app_plus_enabled") === "true",
    packsEnabled: get("app_packs_enabled") === "true",
    trialEmailsEnabled: get("app_trial_emails_enabled") === "true",
    jobPrepEnabled: get("job_prep_enabled") === "true",
    cvStudioPublic: get("cv_studio_public") === "true",
    uiV2: parseUiV2Mode(get("app_v2")),
    uiV2Preview: parseUiV2Preview(get("app_v2_preview")),
    gamification: parseUiV2Mode(get("gamification")),
    gamificationPreview: parseUiV2Preview(get("gamification_preview")),
    ondaA: parseUiV2Mode(get("onda_a")),
    ondaAPreview: parseUiV2Preview(get("onda_a_preview")),
    ondaC: parseUiV2Mode(get("onda_c")),
    ondaCPreview: parseUiV2Preview(get("onda_c_preview")),
    cvFirst: parseUiV2Mode(get("cv_first")),
    cvFirstPreview: parseUiV2Preview(get("cv_first_preview")),
    cvFirstIpHour: parseCount(get("cv_first_ip_hour"), 5, 1, 100),
    cvFirstDailyCap: parseCount(get("cv_first_daily_cap"), 300, 0, 100000),
    prepLetters: parseUiV2Mode(get("prep_letters")),
    prepLettersPreview: parseUiV2Preview(get("prep_letters_preview")),
    passwordAuth: parseUiV2Mode(get("password_auth")),
    aviAgent: parseUiV2Mode(get("avi_agent")),
    aviAgentPreview: parseUiV2Preview(get("avi_agent_preview")),
    aviMonthlyCapEur: parseEuros(get("avi_monthly_cap_eur"), DEFAULT_AVI_MONTHLY_CAP_EUR),
    ondaB: parseUiV2Mode(get("onda_b")),
    ondaBPreview: parseUiV2Preview(get("onda_b_preview")),
    ondaBSince: parseSince(get("onda_b_since")),
    ondaBAnchor: get("onda_b_anchor") !== "off",
    ondaBMoments: parseMoments(get("onda_b_moments")),
    freeJobDetailsWeek: parseDetailsWeek(get("free_job_details_week")),
    gamificationChestReward: get("gamification_chest_reward") === "true",
    gamificationPeers: get("gamification_peers") === "true",
    appInvites: get("app_invites") === "true",
    aiDailyAlertEur: parseEuros(get("ai_daily_alert_eur"), DEFAULT_AI_DAILY_ALERT_EUR),
    aiMonthlyCapEur: parseEuros(get("ai_monthly_cap_eur"), DEFAULT_AI_MONTHLY_CAP_EUR),
    aiExecutor: parseAiExecutor(get("ai_executor")),
    aiSoftFlagsMode: parseSoftFlagsMode(get("ai_soft_flags_mode")),
    publicLaunch: get(APP_PUBLIC_LAUNCH_KEY) === "true",
    proLandingV3: get("pro_landing_v3") !== "off",
    aiCodexConsent: get("ai_codex_consent") === "true",
    uiV3: parseUiV2Mode(get("app_v3")),
    uiV3Preview: parseUiV2Preview(get("app_v3_preview")),
  };
}

/**
 * The site shows the public launch (no waitlist, sign-in / create-account buttons) only while `app_public_launch` is on AND the
 * App is reachable (`app_enabled`) AND it takes new accounts (`app_admissions_open`, Pedro 2026-12-07). Otherwise the buttons would
 * lead to a 404 or to "sign-ups paused", so the waitlist stays.
 */
export const publicLaunchLive = (s: Pick<AppSettings, "publicLaunch" | "enabled" | "appAdmissionsOpen">) => s.publicLaunch && s.enabled && s.appAdmissionsOpen;

/** The switches `publicLaunchLive` reads (the admin refreshes the public site when one of them changes). */
export const PUBLIC_LAUNCH_KEYS = [APP_PUBLIC_LAUNCH_KEY, "app_enabled", APP_ADMISSIONS_KEY] as const;

/** Cache tag of `readPublicLaunch`: the admin actions that save one of PUBLIC_LAUNCH_KEYS expire it (updateTag). */
export const PUBLIC_LAUNCH_TAG = "app-public-launch";
/** Safety net: a cached answer is re-read at most this often even if no admin save expired the tag. */
export const PUBLIC_LAUNCH_TTL_S = 60;

async function readPublicLaunchFromDb(): Promise<boolean> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: [...PUBLIC_LAUNCH_KEYS] } } }).catch(() => []);
  const raw = (k: string) => rows.find((r) => r.key === k)?.value;
  return publicLaunchLive({ publicLaunch: raw(APP_PUBLIC_LAUNCH_KEY) === "true", enabled: raw("app_enabled") === "true", appAdmissionsOpen: raw(APP_ADMISSIONS_KEY) !== "false" });
}

let cachedPublicLaunch: (() => Promise<boolean>) | null = null;

/** Called by the admin actions after saving one of PUBLIC_LAUNCH_KEYS: the next request reads the switches again. */
export function expirePublicLaunchCache() {
  try {
    nextCache.updateTag(PUBLIC_LAUNCH_TAG);
  } catch {
    try {
      nextCache.revalidateTag(PUBLIC_LAUNCH_TAG, { expire: 0 });
    } catch {
      /* not inside a Next request: nothing is cached */
    }
  }
}

/** Audit `field` for a launch switch change (QA 2026-12-07): "app_enabled: off -> on". Fits AdminAccessLog.field (80). */
export const launchSwitchAuditField = (key: (typeof PUBLIC_LAUNCH_KEYS)[number], from: boolean, to: boolean) =>
  `${key}: ${from ? "on" : "off"} -> ${to ? "on" : "off"}`;

/**
 * Light read for the site shell (layout, announcement bar, home band, Pro cards): the three switches `publicLaunchLive` needs.
 * QA 2026-12-07 (pool-exhaustion history): one read per request at most (React `cache`) and, across requests, the Next data cache
 * (tag PUBLIC_LAUNCH_TAG, expired by the admin save; TTL as a safety net). Outside a Next request (tests, scripts) it reads the DB.
 */
export const readPublicLaunch = cache(async (): Promise<boolean> => {
  let uc: typeof nextCache.unstable_cache | undefined;
  try {
    uc = nextCache.unstable_cache; // a test may mock next/cache without it
  } catch {
    uc = undefined;
  }
  if (typeof uc !== "function") return readPublicLaunchFromDb();
  cachedPublicLaunch ??= uc(readPublicLaunchFromDb, [PUBLIC_LAUNCH_TAG], { tags: [PUBLIC_LAUNCH_TAG], revalidate: PUBLIC_LAUNCH_TTL_S });
  try {
    return await cachedPublicLaunch();
  } catch {
    return readPublicLaunchFromDb(); // no incremental cache (not inside a Next request)
  }
});

export function parseEarlyDays(raw: string | undefined): number {
  const n = raw === undefined || raw.trim() === "" ? NaN : Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= MAX_EARLY_DAYS ? n : DEFAULT_EARLY_DAYS;
}

/** Codex provider · the "ai_codex_consent" switch alone (see AppSettings.aiCodexConsent). Off on any read error. */
export async function codexConsentOn(): Promise<boolean> {
  return (await getAppSettings()).aiCodexConsent;
}

export async function getAppSettings(): Promise<AppSettings> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: APP_SETTING_KEYS } } }).catch(() => []);
  return parseAppSettings((k) => rows.find((r) => r.key === k)?.value);
}

/**
 * APP-539: the raw stored values of the retired v1/v2 switch, for the admin's read-only note (null = no row stored).
 * Nothing reads them to choose the UI any more.
 */
export async function readRetiredUiSwitch(): Promise<{ appV2: string | null; appV2Preview: string | null }> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: ["app_v2", "app_v2_preview"] } } }).catch(() => []);
  const raw = (k: string) => rows.find((r) => r.key === k)?.value ?? null;
  return { appV2: raw("app_v2"), appV2Preview: raw("app_v2_preview") };
}

/** Writes one switch. Callers (admin actions) must check the admin session first. */
export async function setAppSetting(key: AppSettingKey, value: string, db: Pick<typeof prisma, "appSetting"> = prisma) {
  await db.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

async function readSwitch(key: string) {
  const setting = await prisma.appSetting.findUnique({ where: { key }, select: { value: true } });
  return setting?.value !== "false";
}

/** Serialize an admission with a close of the same switch. Rows that already exist never take this lock. */
async function lockSwitch(tx: Prisma.TransactionClient, key: string) {
  const [setting] = await tx.$queryRaw<{ value: string }[]>`
    SELECT value FROM AppSetting WHERE \`key\` = ${key} LOCK IN SHARE MODE
  `;
  return setting?.value !== "false";
}

/** New support requests (App and public form). Existing conversations stay readable and answerable. */
export const isSupportPilotIntakeOpen = () => readSwitch(SUPPORT_PILOT_INTAKE_KEY);
export const lockSupportPilotIntake = (tx: Prisma.TransactionClient) => lockSwitch(tx, SUPPORT_PILOT_INTAKE_KEY);

/** New App admissions. Sign-in, recovery and existing accounts are unaffected. */
export const isAppAdmissionsOpen = () => readSwitch(APP_ADMISSIONS_KEY);
export const lockAppAdmissions = (tx: Prisma.TransactionClient) => lockSwitch(tx, APP_ADMISSIONS_KEY);

/**
 * Admission gate inside an App transaction. MySQL takes the shared row lock in the same transaction.
 * On PostgreSQL the switch lives in the other database, so it is read just before the write instead.
 */
export async function supportIntakeGate(tx: Prisma.TransactionClient) {
  const { usingAppPostgres } = await import("./db");
  return usingAppPostgres() ? isSupportPilotIntakeOpen() : lockSupportPilotIntake(tx);
}
export async function appAdmissionsGate(tx: Prisma.TransactionClient) {
  const { usingAppPostgres } = await import("./db");
  return usingAppPostgres() ? isAppAdmissionsOpen() : lockAppAdmissions(tx);
}

/** A whole number from a setting, kept between min and max; missing or invalid → the default. */
export function parseCount(raw: string | null | undefined, fallback: number, min: number, max: number): number {
  const n = raw == null || raw.trim() === "" ? NaN : Number(raw.trim());
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
