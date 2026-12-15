import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";
import type { Prisma } from "@prisma/client";
import { appDb } from "./db";
import { appLocale, appPath, type AppLocale } from "./copy";
import { ONDA_C_COPY, fillC } from "./copy-onda-c";
import { readEmailPrefs } from "./account-data";
import { getAppSettings, type AppSettings } from "./settings";
import { activationDue, actKind, CHECKOUT_DELAY_MS, CHECKOUT_KIND, followupApps, followupKind, ondaCOn, renewalDue, type ActStep } from "./onda-c";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { SITE_URL } from "@/lib/site";
import { ONDA_B_PRICE, eur } from "@/lib/pro/onda-b";

/**
 * Onda C e-mails (activation + trust). Every send is claimed in TrialNotice (accountId + kind unique) before it goes out, so
 * a cron that runs twice, or two servers, never send the same e-mail twice. Kinds: act_d0..act_d7, fu_<ISO week>,
 * renew_<period end>, ckout. Signed by Pedro with the response time (poll 13/12).
 */
const CLAIM_MS = 10 * 60_000;
const DAY = 86_400_000;

export type OndaCMail =
  | { kind: "act"; step: ActStep }
  | { kind: "followup"; apps: { title: string; company: string; days: number; date: string }[]; name: string }
  | { kind: "checkout"; priceCents: number }
  | { kind: "renew"; date: string; priceCents: number | null };

const link = (l: AppLocale, path: string) => `${SITE_URL}${appPath(l, path)}`;

function signed(l: AppLocale, body: string) {
  const s = ONDA_C_COPY[l].sign;
  return `${body}\n\n${s.name}\n${s.reply}`;
}

/** Subject, HTML and text of one Onda C e-mail. Pure apart from the layout. */
/** `voice` (Avi fase 5, avi_voice on): Avi opens the e-mail with one line; the signature stays. */
export function buildOndaCMail(locale: string, m: OndaCMail, voice = false) {
  const l = appLocale(locale);
  const c = ONDA_C_COPY[l];
  const money = (cents: number) => eur(cents, l === "en" ? "en-IE" : l === "es" ? "es-ES" : "pt-PT");
  let subject: string, heading: string, body: string, button: { label: string; href: string };
  if (m.kind === "act") {
    const a = c.act[m.step];
    const href = m.step === "cv" ? link(l, "/onboarding") : m.step === "alerts" ? link(l, "/settings") : link(l, "/jobs");
    ({ subject, heading } = a);
    body = signed(l, a.body);
    button = { label: a.cta, href };
  } else if (m.kind === "followup") {
    const f = c.followup;
    const items = m.apps.map((x) => `• ${fillC(f.item, { title: x.title, company: x.company || "—", days: x.days })}`).join("\n");
    const first = m.apps[0];
    const draft = first ? `${f.draftTitle}:\n\n${fillC(f.draft, { title: first.title, date: first.date, name: m.name || "" })}` : "";
    subject = f.subject;
    heading = f.heading;
    body = signed(l, [f.intro, items, draft].filter(Boolean).join("\n\n"));
    button = { label: f.cta, href: link(l, "/applications") };
  } else if (m.kind === "checkout") {
    const k = c.checkout;
    subject = k.subject;
    heading = k.heading;
    body = signed(l, fillC(k.body, { price: money(m.priceCents) }));
    button = { label: k.cta, href: link(l, "/billing") };
  } else {
    const r = c.renew;
    const price = m.priceCents != null ? money(m.priceCents) : "";
    subject = fillC(r.subject, { date: m.date });
    heading = r.heading;
    // Without a known amount the sentence keeps its meaning without the price.
    body = signed(l, fillC(price ? r.body : r.body.replace(" {price}", ""), { date: m.date, price }));
    button = { label: r.cta, href: link(l, "/billing") };
  }
  const v = AVI_VOICE_COPY[l].mail;
  const avi = voice ? { line: v[m.kind], alt: v.alt } : undefined;
  const { html, text } = renderAppEmail({ locale: l, heading, body, button, avi });
  return { subject, html, text, locale: l };
}

async function claim(accountId: string, kind: string, now: Date, db: Pick<Prisma.TransactionClient, "trialNotice"> = appDb()) {
  const claimedUntil = new Date(now.getTime() + CLAIM_MS);
  const created = await db.trialNotice.createMany({ data: [{ accountId, kind, dueAt: now, claimedUntil }], skipDuplicates: true });
  if (created.count) return claimedUntil;
  const resumed = await db.trialNotice.updateMany({
    where: { accountId, kind, sentAt: null, skippedAt: null, dueAt: { lte: now }, OR: [{ claimedUntil: null }, { claimedUntil: { lte: now } }] },
    data: { claimedUntil },
  });
  return resumed.count ? claimedUntil : null;
}

async function deliver(acc: { id: string; email: string; locale: string }, kind: string, mail: OndaCMail, now: Date, voice = false): Promise<"sent" | "failed" | "skip"> {
  const until = await claim(acc.id, kind, now);
  if (!until) return "skip";
  const m = buildOndaCMail(acc.locale, mail, voice);
  const res = await sendTransactional({ to: acc.email, subject: m.subject, html: m.html, text: m.text, tag: `onda_c_${kind.split("_")[0]}`, locale: m.locale });
  const where = { accountId: acc.id, kind, claimedUntil: until };
  if (res.ok) {
    await appDb().trialNotice.updateMany({ where, data: { sentAt: new Date(), claimedUntil: null, error: null } });
    return "sent";
  }
  await appDb().trialNotice.updateMany({ where, data: { claimedUntil: null, error: (res.error ?? "send failed").slice(0, 300) } });
  return "failed";
}

/** Stripe said the App checkout session expired: one e-mail an hour later, if the account still has not paid. Once ever. */
export async function noteAbandonedCheckout(accountId: string, now = new Date()) {
  await appDb().trialNotice.createMany({ data: [{ accountId, kind: CHECKOUT_KIND, dueAt: new Date(now.getTime() + CHECKOUT_DELAY_MS) }], skipDuplicates: true });
}

const LOCALE_OF = (l: string | null) => l || "pt";
const fmtDate = (d: Date, l: AppLocale, tz: string | null) =>
  new Intl.DateTimeFormat(l === "en" ? "en-GB" : l === "es" ? "es-ES" : "pt-PT", { day: "numeric", month: "long", timeZone: tz || "Europe/Lisbon" }).format(d);

export type OndaCSummary = { act: number; followup: number; renew: number; checkout: number; failed: number; skipped: number };

/** The cron step (application-emails, every few minutes). Quiet while onda_c is off. `limit` caps sends per run. */
export async function sendOndaCMails(now = new Date(), limit = 40, settingsIn?: AppSettings): Promise<OndaCSummary> {
  const sum: OndaCSummary = { act: 0, followup: 0, renew: 0, checkout: 0, failed: 0, skipped: 0 };
  const settings = settingsIn ?? (await getAppSettings());
  if (settings.ondaC === "off" && !(process.env.NODE_ENV === "development" && process.env.SOJI_DEV_ONDA === "on")) return sum;
  const on = (a: { email: string }) => ondaCOn(settings, a, { env: "production" });
  // Avi fase 5: with avi_voice on, Avi opens each Onda C e-mail with one line.
  const voice = settings.aviVoice;
  const budget = () => sum.act + sum.followup + sum.renew + sum.checkout + sum.failed < limit;
  const count = (r: "sent" | "failed" | "skip", key: "act" | "followup" | "renew" | "checkout") => {
    if (r === "sent") sum[key]++;
    else if (r === "failed") sum.failed++;
    else sum.skipped++;
  };
  const select = { id: true, email: true, name: true, locale: true, timezone: true, emailPrefs: true, createdAt: true, plan: true, currentPeriodEnd: true, pausedUntil: true, proGrantEndsAt: true } as const;

  // 1. Activation, accounts of the last 9 days with a verified e-mail and tips on.
  const fresh = await appDb().academyLearner.findMany({ where: { deletedAt: null, emailVerifiedAt: { not: null }, createdAt: { gte: new Date(now.getTime() - 9 * DAY) } }, select });
  for (const a of fresh) {
    if (!budget()) break;
    if (!on(a) || !readEmailPrefs(a.emailPrefs).tips) continue;
    const [sent, cvFile, cvVersion, prep, alert, app] = await Promise.all([
      appDb().trialNotice.findMany({ where: { accountId: a.id, kind: { startsWith: "act_" } }, select: { kind: true } }),
      appDb().proCvFile.count({ where: { accountId: a.id } }),
      appDb().cvVersion.count({ where: { accountId: a.id } }),
      appDb().jobPrep.count({ where: { accountId: a.id } }),
      appDb().jobAlertPref.findUnique({ where: { accountId: a.id }, select: { frequency: true } }),
      appDb().proApplication.count({ where: { accountId: a.id } }),
    ]);
    const due = activationDue(a.createdAt, now, new Set(sent.map((s) => s.kind)), { cv: cvFile + cvVersion > 0, prep: prep > 0, alerts: !!alert && alert.frequency !== "OFF", applied: app > 0 });
    if (due) count(await deliver({ ...a, locale: LOCALE_OF(a.locale) }, actKind(due.day), { kind: "act", step: due.step }, now, voice), "act");
  }

  // 2. Follow-up: applications 7–14 days old with no answer recorded. At most once a week per account.
  const apps = await appDb().proApplication.findMany({
    where: { status: "APPLIED", appliedAt: { gte: new Date(now.getTime() - 14 * DAY), lte: new Date(now.getTime() - 7 * DAY) } },
    select: { id: true, accountId: true, title: true, company: true, status: true, appliedAt: true, lastChangeAt: true },
  });
  const byAccount = new Map<string, typeof apps>();
  for (const x of apps) byAccount.set(x.accountId, [...(byAccount.get(x.accountId) ?? []), x]);
  const kindFu = followupKind(now);
  for (const [accountId, list] of byAccount) {
    if (!budget()) break;
    const a = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { ...select, deletedAt: true } });
    if (!a || a.deletedAt || !on(a) || !readEmailPrefs(a.emailPrefs).tips) continue;
    const l = appLocale(LOCALE_OF(a.locale));
    const due = followupApps(list.map((x) => ({ ...x, company: x.company ?? "", updatedAt: x.lastChangeAt })), now);
    if (!due.length) continue;
    const items = due.map((x) => ({ title: x.title, company: x.company, days: Math.floor((now.getTime() - x.appliedAt!.getTime()) / DAY), date: fmtDate(x.appliedAt!, l, a.timezone) }));
    count(await deliver({ ...a, locale: l }, kindFu, { kind: "followup", apps: items, name: (a.name ?? "").trim() }, now, voice), "followup");
  }

  // 3. Renewal notice 3 days before (paying plans, not set to end, not paused). The amount is the last payment.
  const renewing = await appDb().academyLearner.findMany({
    where: { deletedAt: null, plan: "ACTIVE", currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + 3 * DAY) } },
    select,
  });
  for (const a of renewing) {
    if (!budget()) break;
    if (!on(a)) continue;
    const kind = renewalDue(a, now);
    if (!kind) continue;
    const last = await appDb().subEvent.findFirst({ where: { accountId: a.id, type: "PAID" }, orderBy: { at: "desc" }, select: { amountCents: true } });
    const l = appLocale(LOCALE_OF(a.locale));
    count(await deliver({ ...a, locale: l }, kind, { kind: "renew", date: fmtDate(a.currentPeriodEnd!, l, a.timezone), priceCents: last?.amountCents ?? null }, now, voice), "renew");
  }

  // 4. Abandoned checkout, noted by the Stripe webhook; only if the account still has nothing paid.
  const pending = await appDb().trialNotice.findMany({ where: { kind: CHECKOUT_KIND, sentAt: null, skippedAt: null, dueAt: { lte: now } }, select: { accountId: true } });
  for (const p of pending) {
    if (!budget()) break;
    const a = await appDb().academyLearner.findUnique({ where: { id: p.accountId }, select: { ...select, deletedAt: true, checkoutRef: true } });
    const paidNow = !!a && (["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"].includes(a.plan) || (!!a.proGrantEndsAt && a.proGrantEndsAt > now) || !!a.checkoutRef);
    if (!a || a.deletedAt || !on(a) || paidNow) {
      await appDb().trialNotice.updateMany({ where: { accountId: p.accountId, kind: CHECKOUT_KIND, sentAt: null }, data: { skippedAt: now } });
      sum.skipped++;
      continue;
    }
    count(await deliver({ ...a, locale: LOCALE_OF(a.locale) }, CHECKOUT_KIND, { kind: "checkout", priceCents: ONDA_B_PRICE.month }, now, voice), "checkout");
  }
  return sum;
}
