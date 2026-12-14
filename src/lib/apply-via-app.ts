import { prisma } from "@/lib/prisma";
import { APPLY_APP_SIGNUP_SRC } from "@/lib/app/apply-app-entry";

/**
 * Switch "apply_via_app" (PLANO_NOINDEX_VAGAS_WORLD_TECH_2026-12-14, phase 2; Pedro's poll 14/12).
 * On: the Worldwide and Tech & Startups role pages stop sending people to the employer's site. "Apply" opens a modal that
 * takes the person into the SOJI App (free account with the job saved → setup wizard → that job's panel, or straight to the
 * panel when signed in). USAJOBS roles keep the direct link (OPM terms: users must apply on USAJOBS).
 * Off (default, no row): the pages behave exactly as before. The /go/* routes stay either way (the App and USAJOBS use them).
 * Read at most once a minute per server process, like role_pages_noindex: role pages render on every request.
 */
export const APPLY_VIA_APP_KEY = "apply_via_app";

export const isApplyViaAppOn = (value: string | null | undefined) => value === "true";

const TTL = 60_000;
let cached: { at: number; on: Promise<boolean> } | null = null;

export function applyViaAppOn(now = Date.now()): Promise<boolean> {
  if (cached && now - cached.at < TTL) return cached.on;
  const on = prisma.appSetting
    .findUnique({ where: { key: APPLY_VIA_APP_KEY }, select: { value: true } })
    .then((r) => isApplyViaAppOn(r?.value))
    .catch(() => false);
  cached = { at: now, on };
  return on;
}

/** After the admin flips the switch: this process reads it again on the next request. */
export function forgetApplyViaAppSetting() {
  cached = null;
}

/** Sources that must keep the employer's own link (USAJOBS: OPM terms of use). */
const DIRECT_SOURCES = new Set(["usajobs"]);

/** Whether this role page applies through the App: switch on and the source is not one that keeps the direct link. */
export const appliesViaApp = (switchOn: boolean, source: string | null | undefined) => switchOn && !DIRECT_SOURCES.has((source ?? "").toLowerCase());

export type ApplySection = "world" | "tech";

/** The App's reference for a site role ("tech:<slug>" / "world:<slug>", lib/app/job-ref.ts); null for a slug it would refuse. */
export function appJobRef(section: ApplySection, slug: string): string | null {
  return /^[a-z0-9][a-z0-9-]{0,184}$/.test(slug) ? `${section}:${slug}` : null;
}

/** The App exists in en/pt/es; other site languages land on the English App. */
const appLang = (locale: string) => (locale === "pt" || locale === "es" ? locale : "en");
const appBase = (locale: string) => `${appLang(locale) === "en" ? "" : `/${appLang(locale)}`}/app`;

/** The three destinations of the modal, all same-origin App paths. */
export function applyAppLinks(locale: string, ref: string) {
  const base = appBase(locale);
  const panel = `${base}/jobs?job=${encodeURIComponent(ref)}`;
  return {
    /** New account with the job saved (entryJobSlug); /prepare sends it to the wizard, the wizard ends on the panel. */
    register: `${base}/register?src=${APPLY_APP_SIGNUP_SRC}&job=${encodeURIComponent(ref)}`,
    /** Existing account: sign in, then straight to the job's panel (`next` is checked by safeNext on the App side). */
    login: `${base}/login?next=${encodeURIComponent(panel)}`,
    /** Signed in: the job's panel in the App. */
    panel,
  };
}

/** Funnel counters of the modal (PageHit "event/apply-app/<name>"; no visitor data). */
export const APPLY_APP_EVENTS = ["open-world", "open-tech", "register-world", "register-tech", "login-world", "login-tech", "panel-world", "panel-tech"] as const;
export type ApplyAppEvent = (typeof APPLY_APP_EVENTS)[number];
export const isApplyAppEvent = (v: unknown): v is ApplyAppEvent => typeof v === "string" && (APPLY_APP_EVENTS as readonly string[]).includes(v);
