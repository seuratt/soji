import { shownGiven } from "@/lib/pro/black-friday";
import { appDb } from "@/lib/app/db";
import { SITE_URL } from "@/lib/site";
import { appLocale, appPath } from "./copy";
import { fillTrial, TRIAL_EMAIL_COPY } from "./copy-trial-emails";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { founderRowFor, seatsGiven } from "@/lib/pro/waitlist";
import { openWave, PRO_NORMAL, priceForWave } from "@/lib/pro/waves";
import { seatTransaction } from "./seats";
import { getAppSettings } from "./settings";
import { ONDA_B_PRICE, ONDA_B_WAS, ondaBOn } from "@/lib/pro/onda-b";
import { ONDA_B_SITE, withPrices } from "@/lib/pro/onda-b-copy";
import { ondaCOn } from "./onda-c";
import { ONDA_C_COPY, fillC } from "./copy-onda-c";
import type { Prisma } from "@prisma/client";
import { founderWindowNotices, holdsSeat, noticesDue, tooLate, WINDOW_MS, type DueNotice } from "@/lib/pro/window";

// A worker may die after reserving a message. An expired lease lets the next
// run resume it. An uncertain first send can extend the window, never shorten it.
const CLAIM_MS = 5 * 60_000;
const RECENT_MS = 30 * 86_400_000;
const LOOKAHEAD_MS = 2 * 86_400_000 + 60_000;

export type TrialNoticeSummary = { accounts: number; sent: number; skipped: number; failed: number; forfeited: number; deferred: number };

type Account = { id: string; email: string; locale: string; timezone: string | null; plan: string; trialEndsAt: Date | null; founderWindowEndsAt: Date | null; checkoutRef: string | null };

const eur = (cents: number, locale: string) => {
  const tag = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-GB";
  return new Intl.NumberFormat(tag, { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
};

const when = (d: Date, locale: string, tz: string | null) => {
  const tag = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-GB";
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz || "UTC", timeZoneName: "short" };
  try {
    return new Intl.DateTimeFormat(tag, opts).format(d);
  } catch {
    return new Intl.DateTimeFormat(tag, { ...opts, timeZone: "UTC" }).format(d);
  }
};

/** The e-mail for one notice, as plain values (exported for the admin preview and tests). */
export function buildTrialEmail(n: DueNotice["kind"], ctx: { locale: string; timezone: string | null; trialEndsAt: Date; groupWave: number | null; openMonth: number | null; onList: boolean; founderWindowEndsAt?: Date | null; /** Onda B on for this account: every price is 19 €, the normal one with the old 29 € ("anchor"). */ ondaB?: { anchor: boolean } | null; /** Onda C: what the person did in the free week (lines with 0 are left out). */ value?: { views: number; applied: number; preps: number } | null }) {
  const l = appLocale(ctx.locale);
  const c = TRIAL_EMAIL_COPY[l];
  const vars = {
    date: when(ctx.trialEndsAt, l, ctx.timezone),
    deadline: when(ctx.founderWindowEndsAt ?? new Date(ctx.trialEndsAt.getTime() + WINDOW_MS), l, ctx.timezone),
    price: eur(ctx.ondaB ? ONDA_B_PRICE.month : priceForWave(ctx.groupWave).month, l),
    open: eur(ctx.ondaB ? ONDA_B_PRICE.month : ctx.openMonth ?? PRO_NORMAL.month, l),
    normal: ctx.ondaB ? withPrices(ctx.ondaB.anchor ? "{month} ({wasLower})" : "{month}", l, ctx.ondaB.anchor, { wasLower: ONDA_B_SITE[l].was.replace("{was}", eur(ONDA_B_WAS.month!, l)).toLowerCase() }) : eur(PRO_NORMAL.month, l),
  };
  const m = c[n];
  let body = m.body;
  if (n === "trial_ends_soon" && ctx.groupWave) body = c.soonFounder;
  if (n === "trial_ended" && !ctx.onList && ctx.openMonth !== null) body += `\n\n${c.endedInvite}`;
  if ((n === "trial_ends_soon" || n === "trial_ended") && ctx.value) {
    const v = ONDA_C_COPY[l].value;
    const lines = [ctx.value.views ? fillC(v.views, { n: ctx.value.views }) : "", ctx.value.applied ? fillC(v.applied, { n: ctx.value.applied }) : "", ctx.value.preps ? fillC(v.preps, { n: ctx.value.preps }) : ""].filter(Boolean);
    if (lines.length) body = `${v.intro}\n${lines.map((x) => `• ${x}`).join("\n")}\n\n${body}`;
  }
  const subject = fillTrial(m.subject, vars);
  const { html, text } = renderAppEmail({ locale: l, heading: fillTrial(m.heading, vars), body: fillTrial(body, vars), button: { label: c.button, href: `${SITE_URL}${appPath(l, "/billing")}` } });
  return { subject, html, text, locale: l };
}

/** Onda C: the free week in numbers, for the "ends soon" / "ended" e-mails. Only real counts. */
async function trialValue(accountId: string) {
  const [views, applied, preps] = await Promise.all([
    appDb().jobDetailView.count({ where: { accountId } }),
    appDb().proApplication.count({ where: { accountId, appliedAt: { not: null } } }),
    appDb().jobPrep.count({ where: { accountId, status: "READY" } }),
  ]);
  return { views, applied, preps };
}

async function claimNotice(accountId: string, n: DueNotice, now: Date, db: Pick<Prisma.TransactionClient, "trialNotice"> = appDb()) {
  const claimedUntil = new Date(now.getTime() + CLAIM_MS);
  // APP-540 rehearsal: skipDuplicates (ON CONFLICT DO NOTHING / INSERT IGNORE) instead of catching P2002. On PostgreSQL a failed
  // INSERT aborts the surrounding transaction (25P02), so the catch-and-continue only ever worked on MySQL.
  const created = await db.trialNotice.createMany({ data: [{ accountId, kind: n.kind, dueAt: n.dueAt, claimedUntil }], skipDuplicates: true });
  if (created.count) return claimedUntil;
  const resumed = await db.trialNotice.updateMany({
    where: { accountId, kind: n.kind, sentAt: null, skippedAt: null, OR: [{ claimedUntil: null }, { claimedUntil: { lte: now } }] },
    data: { claimedUntil },
  });
  return resumed.count ? claimedUntil : null;
}

export async function sendTrialNotices(now = new Date(), limit = 40, clock: () => Date = () => now): Promise<TrialNoticeSummary> {
  const sum: TrialNoticeSummary = { accounts: 0, sent: 0, skipped: 0, failed: 0, forfeited: 0, deferred: 0 };
  const accounts: Account[] = await appDb().academyLearner.findMany({
    where: { deletedAt: null, plan: "TRIAL", trialEndsAt: { lte: new Date(now.getTime() + LOOKAHEAD_MS) } },
    select: { id: true, email: true, locale: true, timezone: true, plan: true, trialEndsAt: true, founderWindowEndsAt: true, checkoutRef: true },
    orderBy: { trialEndsAt: "asc" },
  });
  if (!accounts.length) return sum;
  const open = openWave(shownGiven(await seatsGiven(), now));
  const settings = await getAppSettings();
  const openMonth = open.wave ? open.price.month : null;
  const processed = await appDb().trialNotice.findMany({
    where: { accountId: { in: accounts.map((a) => a.id) }, OR: [{ sentAt: { not: null } }, { skippedAt: { not: null } }] },
    select: { accountId: true, kind: true },
  });
  const done = new Set(processed.map((notice) => `${notice.accountId}:${notice.kind}`));
  for (const acc of accounts) {
    const row = await founderRowFor(acc);
    if (!holdsSeat(row) && !acc.founderWindowEndsAt && acc.trialEndsAt!.getTime() < now.getTime() - RECENT_MS) continue;
    // A notice sent by the previous implementation did not persist a window.
    // Start a fresh one so the recipient still receives a full 72 hours.
    if (holdsSeat(row) && !acc.founderWindowEndsAt && done.has(`${acc.id}:window_day1`)) {
      const restarted = await appDb().$transaction(async (tx) => {
        const learner = await tx.academyLearner.updateMany({
          where: { id: acc.id, plan: "TRIAL", deletedAt: null, founderWindowEndsAt: null },
          data: { founderWindowEndsAt: null },
        });
        if (!learner.count) return false;
        const oldFirst = await tx.trialNotice.deleteMany({
          where: { accountId: acc.id, kind: "window_day1", sentAt: { not: null } },
        });
        if (!oldFirst.count) return false;
        await tx.trialNotice.deleteMany({ where: { accountId: acc.id, kind: { in: ["window_day2", "window_day3", "window_forfeit"] } } });
        return true;
      });
      if (restarted) for (const kind of ["window_day1", "window_day2", "window_day3", "window_forfeit"]) done.delete(`${acc.id}:${kind}`);
    }
    const todo = noticesDue(acc, row, now).filter((n) => !done.has(`${acc.id}:${n.kind}`));
    if (!todo.length) continue;
    sum.accounts++;

    for (const n of todo) {
      if (sum.sent + sum.failed >= limit) {
        sum.deferred++;
        continue;
      }
      const fresh = await appDb().academyLearner.findUnique({ where: { id: acc.id }, select: { plan: true, deletedAt: true, checkoutRef: true, founderWindowEndsAt: true } });
      if (!fresh || fresh.deletedAt || fresh.plan !== "TRIAL") break;
      if (n.kind === "window_forfeit" && fresh.checkoutRef) continue;
      const claim = founderWindowNotices.includes(n.kind) ? await seatTransaction(async (tx, _now, settings) => {
        if (!settings.trialEmailsEnabled) return null;
        const learner = await tx.academyLearner.findUnique({ where: { id: acc.id } });
        if (!learner || learner.deletedAt || learner.plan !== "TRIAL" ||
            learner.founderWindowEndsAt?.getTime() !== acc.founderWindowEndsAt?.getTime()) return null;
        const reservation = await founderRowFor(learner, tx);
        if (!reservation || reservation.id !== row?.id ||
            (reservation.forfeitedAt && n.kind !== "window_forfeit")) return null;
        return claimNotice(acc.id, n, now, tx);
      }) : await claimNotice(acc.id, n, now);
      if (!claim) continue;
      const notice = { accountId: acc.id, kind: n.kind, claimedUntil: claim };
      const reminder = n.kind === "window_day2" || n.kind === "window_day3";
      if (tooLate(n, now) || (reminder && fresh.founderWindowEndsAt && fresh.founderWindowEndsAt <= now)) {
        await appDb().trialNotice.updateMany({ where: notice, data: { skippedAt: now, claimedUntil: null } });
        sum.skipped++;
        continue;
      }
      if (n.kind === "window_forfeit") {
        const outcome = await seatTransaction(async (tx, _now, settings) => {
          const learner = await tx.academyLearner.findUnique({ where: { id: acc.id } });
          if (!settings.trialEmailsEnabled || !learner || learner.deletedAt || learner.plan !== "TRIAL" || learner.checkoutRef ||
              !learner.founderWindowEndsAt || learner.founderWindowEndsAt.getTime() !== acc.founderWindowEndsAt?.getTime() || learner.founderWindowEndsAt > now) return "wait";
          const reservation = await founderRowFor(learner, tx);
          if (!reservation || reservation.id !== row?.id) return "wait";
          const result = await tx.proWaitlist.updateMany({ where: { id: reservation.id, forfeitedAt: null }, data: { forfeitedAt: now } });
          return result.count ? "new" : "recorded";
        });
        if (outcome === "wait") {
          await appDb().trialNotice.updateMany({ where: notice, data: { claimedUntil: null } });
          continue;
        }
        if (outcome === "new") sum.forfeited++;
      }
      const mail = buildTrialEmail(n.kind, {
        locale: acc.locale, timezone: acc.timezone, trialEndsAt: acc.trialEndsAt!, groupWave: row?.wave ?? null,
        openMonth, onList: !!row, founderWindowEndsAt: fresh.founderWindowEndsAt,
        ondaB: ondaBOn(settings, acc, { env: "production" }) ? { anchor: settings.ondaBAnchor } : null,
        value: ondaCOn(settings, acc, { env: "production" }) ? await trialValue(acc.id).catch(() => null) : null,
      });
      const res = await sendTransactional({ to: acc.email, subject: mail.subject, html: mail.html, text: mail.text, tag: `trial_${n.kind}`, locale: mail.locale });
      if (res.ok) {
        const acceptedAt = clock();
        if (n.kind === "window_day1") {
          await appDb().$transaction(async (tx) => {
            const updated = await tx.academyLearner.updateMany({
              where: { id: acc.id, deletedAt: null, plan: "TRIAL", founderWindowEndsAt: null },
              data: { founderWindowEndsAt: new Date(acceptedAt.getTime() + WINDOW_MS) },
            });
            const sent = await tx.trialNotice.updateMany({ where: notice, data: { sentAt: acceptedAt, claimedUntil: null, error: null } });
            if (updated.count && !sent.count) throw new Error("Founder notice lease expired");
          });
        } else {
          await appDb().trialNotice.updateMany({ where: notice, data: { sentAt: acceptedAt, claimedUntil: null, error: null } });
        }
        sum.sent++;
      } else {
        await appDb().trialNotice.updateMany({ where: notice, data: { claimedUntil: null, error: (res.error ?? "send failed").slice(0, 300) } });
        sum.failed++;
      }
    }
  }
  return sum;
}
