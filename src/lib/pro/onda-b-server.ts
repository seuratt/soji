import "server-only";
import { ondaBSiteCopy, withPrices } from "./onda-b-copy";
import { headers } from "next/headers";
import { getAppSettings, type AppSettings } from "@/lib/app/settings";
import type { Entitlement } from "@/lib/app/entitlements";
import { ondaBOn, ondaBQueryFromPath, ondaBSiteOn, trialOffered } from "./onda-b";

async function query() {
  // The `?ondab=` override only works in development. Never read headers() elsewhere: the site's static (ISR) pages render
  // the announcement bar and the Pro block through ondaBSite(), and headers() there made every one of them a 500 in
  // production ("Page changed from static to dynamic at runtime", deploy 2026-12-14).
  if (process.env.NODE_ENV !== "development") return null;
  // Outside a request (cron, tests) headers() throws synchronously: no override there.
  let h: Awaited<ReturnType<typeof headers>> | null = null;
  try {
    h = await headers();
  } catch {
    h = null;
  }
  return ondaBQueryFromPath(h?.get("x-app-path") ?? h?.get("x-pathname") ?? null);
}

export type OndaBState = { on: boolean; settings: AppSettings };

/** Onda B for this request's account (switch + preview list; `?ondab=on|off` in development only). */
export async function ondaBFor(account: { email?: string | null } | null): Promise<OndaBState> {
  const [settings, q] = await Promise.all([getAppSettings(), query()]);
  return { on: !!account && ondaBOn(settings, account, { query: q }), settings };
}

/** Onda B on the public site (no account): only "on", or the development override. */
export async function ondaBSite(): Promise<OndaBState> {
  const [settings, q] = await Promise.all([getAppSettings(), query()]);
  return { on: ondaBSiteOn(settings, { query: q }), settings };
}

/** Whether this account may still get the free week (accounts created before Onda B keep it). */
export async function trialOfferedFor(account: { email?: string | null; createdAt?: Date | null } | null): Promise<boolean> {
  if (!account) return false;
  const { on, settings } = await ondaBFor(account);
  return trialOffered(on, settings.ondaBSince, account.createdAt ?? null);
}

/**
 * The entitlement the AI preparation paths use. With Onda B on, a free account (never Pro, or back to free) gets 1 AI
 * preparation in total and then its bought packs: there it reads as paid with the free-week allowance (`freePrep`).
 * Everything else keeps the real entitlement.
 */
export async function prepEntFor(account: { email?: string | null }, ent: Entitlement): Promise<Entitlement> {
  if (ent.paid) return ent;
  if (!(await ondaBFor(account)).on) return ent;
  return { ...ent, paid: true, readOnly: false, trialLimited: true, freePrep: true };
}

/**
 * The one SOJI Pro description for llms.txt, llms-full.txt (site-entity.ts) with the Onda B prices when it is on: 19 € a month
 * (was 29 €), 45 € for 3 months, 190 € a year or the 7-day pass, no free week.
 */
export async function sojiProDefinitionNow(): Promise<string> {
  const { SOJI_PRO_DEFINITION } = await import("@/lib/site-entity");
  const b = await ondaBSite().catch(() => null);
  if (!b?.on) return SOJI_PRO_DEFINITION;
  const lead = SOJI_PRO_DEFINITION.slice(0, SOJI_PRO_DEFINITION.indexOf(" Free plan;"));
  return `${lead} ${withPrices(ondaBSiteCopy("en").plain, "en", b.settings.ondaBAnchor)}`;
}
