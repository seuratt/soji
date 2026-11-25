import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * App + Academy maintenance (spec D18, used during the Supabase cutover and a rollback). The public site is never affected.
 * Stored in MySQL (AppSetting app_maintenance_until = ISO time people are told to come back, "" = off), because MySQL stays
 * up for the site during the whole cutover. Read through a 5-second cache; a failed read counts as "off" so the switch can
 * never take pages down by itself.
 */
export const MAINTENANCE_KEY = "app_maintenance_until";
const TTL = 5_000;
let cache: { at: number; until: Date | null; on: boolean } | null = null;

/** maxAgeMs = 0 always reads the stored value (guards, the admin card); the default serves the proxy from the cache. */
export async function readMaintenance(maxAgeMs = TTL) {
  const now = Date.now();
  if (cache && now - cache.at < maxAgeMs) return cache;
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: MAINTENANCE_KEY } });
    const value = row?.value.trim() ?? "";
    const until = value ? new Date(value) : null;
    cache = { at: now, on: !!value, until: until && !Number.isNaN(until.getTime()) ? until : null };
  } catch {
    cache = { at: now, on: false, until: null };
  }
  return cache;
}

/** Forget the cached value (after the admin changes it in this process). */
export const resetMaintenanceCache = () => { cache = null; };

/** Paths that read or write App/Academy data: pages, their server actions, sessionless support, auth callback and app APIs. */
const PAGES = /^\/(?:(?:pt|es)\/)?(?:app|academy|ajuda-soji-app)(?:\/|$)|^\/auth\/callback$/;
const APIS = /^\/api\/(?:app|academy|calendar)\/|^\/api\/cron\/(?:academy-reminders|app-alerts|app-data-cleanup|app-reminders|app-support|app-weekly|job-prep)(?:\/|$)/;
export const maintenanceScope = (path: string) => (PAGES.test(path) ? "page" : APIS.test(path) ? "api" : null);

const COPY = {
  en: { title: "SOJI App is moving", body: "We are moving the SOJI App and the Academy to a new server. Your data is safe.", back: "Back around {time} (Lisbon time).", soon: "Back shortly.", site: "Remote jobs on SOJI are still available" },
  pt: { title: "A SOJI App está a mudar de casa", body: "Estamos a passar a SOJI App e a Academy para um servidor novo. Os teus dados estão seguros.", back: "Voltamos por volta das {time} (hora de Lisboa).", soon: "Voltamos dentro de pouco tempo.", site: "As vagas remotas da SOJI continuam disponíveis" },
  es: { title: "SOJI App se está mudando", body: "Estamos pasando SOJI App y la Academy a un servidor nuevo. Tus datos están seguros.", back: "Volvemos hacia las {time} (hora de Lisboa).", soon: "Volvemos en poco tiempo.", site: "Las ofertas remotas de SOJI siguen disponibles" },
} as const;

/** Self-contained page (no database, no React) returned with 503 and Retry-After while maintenance is on. */
export function maintenancePage(path: string, until: Date | null) {
  const locale = /^\/pt(\/|$)/.test(path) ? "pt" : /^\/es(\/|$)/.test(path) ? "es" : "en";
  const c = COPY[locale];
  const time = until ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" }).format(until) : null;
  const home = locale === "en" ? "/" : `/${locale}`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(c.title)}</title>
<style>:root{color-scheme:light dark;--bg:#fafafa;--fg:#18181b;--muted:#52525b;--brand:#4f46e5}@media (prefers-color-scheme:dark){:root{--bg:#0a0a0a;--fg:#fafafa;--muted:#a1a1aa;--brand:#a5b4fc}}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:32rem;padding:2rem 1rem}h1{font-size:1.6rem;line-height:1.2;margin:0 0 .75rem}p{margin:.5rem 0;color:var(--muted)}a{color:var(--brand);font-weight:600}</style></head>
<body><main><h1>${esc(c.title)}</h1><p>${esc(c.body)}</p><p>${esc(time ? c.back.replace("{time}", time) : c.soon)}</p><p><a href="${home}">${esc(c.site)}</a></p></main></body></html>`;
}

/** Seconds to put in Retry-After: until the announced time (at least a minute), or five minutes when none was given. */
export const retryAfter = (until: Date | null, now = Date.now()) => String(until ? Math.max(60, Math.ceil((until.getTime() - now) / 1000)) : 300);

/**
 * Lets the operator who switched maintenance on check the App before reopening it: a cookie bound to this maintenance window
 * (HMAC of the stored value with AUTH_SECRET), set by the admin action. A new window invalidates old cookies.
 */
export const BYPASS_COOKIE = "soji_mx";
export function bypassToken(windowValue: string, secret = process.env.AUTH_SECRET ?? "") {
  return createHmac("sha256", secret || "unset").update(`maintenance:${windowValue}`).digest("hex").slice(0, 40);
}
export async function maintenanceBypass(cookie: string | undefined) {
  if (!cookie || !process.env.AUTH_SECRET) return false;
  const row = await prisma.appSetting.findUnique({ where: { key: MAINTENANCE_KEY } }).catch(() => null);
  if (!row?.value) return false;
  const want = Buffer.from(bypassToken(row.value));
  const got = Buffer.from(cookie);
  return want.length === got.length && timingSafeEqual(want, got);
}
