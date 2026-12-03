import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { absoluteUrl } from "@/lib/site";
import { notify } from "@/lib/app/notifications";
import { appLocale, appPath, type AppLocale } from "@/lib/app/copy";
import { getEntitlement } from "@/lib/app/entitlements";
import { readEmailPrefs } from "@/lib/app/account-data";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { pickForYou } from "@/lib/app/for-you-pick";
import { sendTransactional } from "@/lib/mail/transactional";
import { renderAppEmail } from "@/lib/mail/layout";
import { lisbonClock } from "./core";
import { quotaWeek } from "@/lib/app/cv-ai/core";
import { getAppSettings } from "@/lib/app/settings";
import { weeklySummaryForEmail } from "@/lib/app/gamification/phase2-service";
import { summaryEmailBlock } from "@/lib/app/copy-gamification-2";

/**
 * "For you" (audit 2026-11-25 step 5; Pedro: the Market Match brand goes, the weekly ritual stays without AI). Monday from
 * 08:00 Lisbon: the 10 best fits of the week (SOJI and Tech & Startups, never "not eligible") in the bell and by e-mail, each
 * linking to the job panel where the person can prepare a CV and message with AI. One per account per week: the row in
 * WeeklyMatch (status DIGEST) is the receipt.
 */

const COPY: Record<AppLocale, { subject: string; heading: string; intro: string; button: string; bell: string; more: string }> = {
  en: { subject: "Your 10 picks for this week", heading: "10 roles that fit you this week", intro: "Open the ones you like: you see the whole role and can prepare a CV and message with AI for it.", button: "See my picks", bell: "Your 10 picks for this week are in", more: "and more in the App" },
  pt: { subject: "As tuas 10 vagas desta semana", heading: "10 vagas que servem ao teu perfil esta semana", intro: "Abre as que gostares: vês a vaga toda e podes preparar o CV e a mensagem com IA para ela.", button: "Ver as minhas vagas", bell: "Já chegaram as tuas 10 vagas da semana", more: "e mais na App" },
  es: { subject: "Tus 10 ofertas de esta semana", heading: "10 ofertas que encajan contigo esta semana", intro: "Abre las que te gusten: ves la oferta completa y puedes preparar el CV y el mensaje con IA.", button: "Ver mis ofertas", bell: "Ya llegaron tus 10 ofertas de la semana", more: "y más en la App" },
};

type Pick = { slug: string; title: string; company: string; score: number | null; source: "soji" | "tech" | "world" };

/** The week's picks for one account: matched, not ruled out, best score first. */
export async function forYouPicks(accountId: string, locale: string): Promise<Pick[]> {
  const rows = await allJobsForAccount(accountId, locale, { scored: true });
  return pickForYou(rows).map((j) => ({ slug: j.slug, title: j.title, company: j.company, score: j.score, source: j.source }));
}

/**
 * APP-554 phase 2 · the "For you" e-mail body: intro, the Monday summary block when the game is on for the account
 * (no new e-mail; the caller respects the weekly e-mail preference), then the list. Pure, tested.
 */
export function forYouBody(intro: string, list: string, summary: string | null): string {
  return summary ? `${intro}\n\n${summary}\n\n${list}` : `${intro}\n\n${list}`;
}

export async function sendForYouDigests(now: Date, opts: { force?: boolean } = {}) {
  const settings = await getAppSettings();
  const { hour, weekday } = lisbonClock(now);
  if (!opts.force && !(weekday === 1 && hour >= 8)) return { sent: 0, note: "not Monday 08:00" };
  const weekOf = new Date(`${quotaWeek(now)}T00:00:00Z`);
  const accounts = await appDb().academyLearner.findMany({
    where: { deletedAt: null, onboardingStep: { gte: 4 }, OR: [{ plan: { in: ["TRIAL", "ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"] } }, { proGrantEndsAt: { gt: now } }] },
    take: 500,
  });
  let sent = 0;
  let empty = 0;
  for (const a of accounts) {
    if (!getEntitlement(a, now).paid) continue;
    if (await appDb().weeklyMatch.findUnique({ where: { accountId_weekOf: { accountId: a.id, weekOf } }, select: { id: true } })) continue;
    const l = appLocale(a.locale);
    const picks = await forYouPicks(a.id, l);
    // The receipt first, so a second run (or a crash after the e-mail) never sends twice.
    const created = await appDb()
      .weeklyMatch.create({ data: { accountId: a.id, weekOf, status: picks.length ? "DIGEST" : "SKIPPED", jobs: picks as unknown as Prisma.InputJsonValue, deliveredAt: picks.length ? now : null } })
      .catch(() => null);
    if (!created || !picks.length) {
      if (created) empty++;
      continue;
    }
    const c = COPY[l];
    const href = appPath(l, "/jobs?view=foryou");
    await notify(a.id, "MM_READY", c.bell, { href }).catch(() => undefined);
    if (readEmailPrefs(a.emailPrefs).weeklyMatch) {
      const list = picks.map((p) => `• ${p.title} · ${p.company}`).join("\n\n");
      const week = await weeklySummaryForEmail(a, settings, now).catch(() => null);
      const { html, text } = renderAppEmail({ locale: l, heading: c.heading, body: forYouBody(c.intro, list, week ? summaryEmailBlock(week, l) : null), button: { label: c.button, href: absoluteUrl(href) } });
      const r = await sendTransactional({ to: a.email, subject: c.subject, html, text, tag: "weekly_for_you", locale: l });
      if (r.ok) await appDb().weeklyMatch.update({ where: { id: created.id }, data: { emailedAt: now } });
    }
    sent++;
  }
  return { weekOf: weekOf.toISOString().slice(0, 10), sent, empty };
}
