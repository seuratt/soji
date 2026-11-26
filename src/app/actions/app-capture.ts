"use server";

import { appDb, appJobReader } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { currentAccess } from "@/lib/app/entitlements-server";
import { CLOSED_APPLICATION_STATUSES, FREE_ACTIVE_APPLICATIONS } from "@/lib/app/entitlements";
import { FX_CURRENCIES } from "@/lib/app/fx";
import { openJobWhere, publicJobWhere } from "@/lib/jobs";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { techRowSlug } from "@/lib/app/tech-feed";

/**
 * Quick capture ("Registar", APP-513): read-only data the dialog needs. Every write goes through the existing actions
 * (addEntry / logSession / createApplication / createReminders) and their inverse for "Desfazer" (deleteEntry /
 * deleteSession / deleteApplication / deleteReminder). Nothing here writes.
 */
export type CaptureContext = {
  ok: true;
  plan: { paid: boolean; readOnly: boolean; trial: boolean };
  can: { finance: boolean; applications: boolean; reminders: boolean };
  platforms: string[];
  works: { id: string; title: string; platform: string | null }[];
  currencies: string[];
  lastCurrency: string;
  baseCurrency: string;
  /** YYYY-MM-DD in the account's time zone. */
  today: string;
  applications: { active: number; limit: number | null };
  goal: GoalProgress | null;
};
export type GoalProgress = { month: string; targetCents: number; paidCents: number };

const ymd = (d: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

async function goalFor(accountId: string, base: string, month: string): Promise<GoalProgress | null> {
  const goal = await appDb().finGoal.findUnique({ where: { accountId_month: { accountId, month } } });
  if (!goal || goal.currency !== base) return null;
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const sum = await appDb().finEntry.aggregate({
    where: { accountId, kind: "INCOME", status: "PAID", baseCurrency: base, date: { gte: start, lt: end } },
    _sum: { amountBaseCents: true },
  });
  return { month, targetCents: goal.targetCents, paidCents: sum._sum.amountBaseCents ?? 0 };
}

export async function captureContext(): Promise<CaptureContext | { ok: false; error: "signed_out" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const tz = account.timezone || "Europe/Lisbon";
  const today = ymd(new Date(), tz);
  const can = { finance: ent.can("finance", "edit"), applications: ent.can("applications", "edit"), reminders: ent.can("reminders", "edit") };
  const base = account.financeCurrency || "EUR";
  const [platforms, entryPlatforms, works, last, active, goal] = await Promise.all([
    can.finance ? appDb().proPlatform.findMany({ where: { accountId: account.id }, select: { name: true }, orderBy: { name: "asc" }, take: 200 }) : [],
    can.finance
      ? appDb().finEntry.findMany({ where: { accountId: account.id, kind: "INCOME", platform: { not: null } }, select: { platform: true }, orderBy: { date: "desc" }, take: 60 })
      : [],
    can.finance ? appDb().proWork.findMany({ where: { accountId: account.id, status: "ACTIVE" }, select: { id: true, title: true, company: true }, orderBy: { title: "asc" }, take: 100 }) : [],
    can.finance ? appDb().finEntry.findFirst({ where: { accountId: account.id }, select: { currency: true }, orderBy: { createdAt: "desc" } }) : null,
    appDb().proApplication.count({ where: { accountId: account.id, status: { notIn: CLOSED_APPLICATION_STATUSES } } }),
    can.finance ? goalFor(account.id, base, today.slice(0, 7)) : null,
  ]);
  const names = [...new Set([...platforms.map((p) => p.name), ...entryPlatforms.map((e) => e.platform!).filter(Boolean)])].sort((a, b) => a.localeCompare(b));
  return {
    ok: true,
    plan: { paid: ent.paid, readOnly: ent.readOnly, trial: ent.plan === "TRIAL" },
    can,
    platforms: names,
    works: works.map((w) => ({ id: w.id, title: w.title, platform: w.company })),
    currencies: [...FX_CURRENCIES],
    lastCurrency: last?.currency && (FX_CURRENCIES as readonly string[]).includes(last.currency) ? last.currency : base,
    baseCurrency: base,
    today,
    applications: { active, limit: ent.paid ? null : FREE_ACTIVE_APPLICATIONS },
    goal,
  };
}

/** Goal progress after a save, to tell whether this entry crossed the month's goal (APP-535 celebration). */
export async function captureGoal(month: string): Promise<GoalProgress | null> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.can("finance", "view") || !/^\d{4}-\d{2}$/.test(month)) return null;
  return goalFor(account.id, account.financeCurrency || "EUR", month);
}

/** Escapes `%`, `_` and `\\` so a LIKE/contains search treats them as literal characters. */
function likeLiteral(s: string) {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export type CaptureJob = { slug: string; title: string; company: string; source: "soji" | "tech" };

/**
 * Open SOJI jobs for the application picker, read once when the dialog opens (titles only, filtered in the browser so the
 * mirror is not queried on every key). Paid plans also see early-access jobs, like the jobs page.
 */
export async function captureSojiJobs(locale: string): Promise<CaptureJob[]> {
  const { account, ent } = await currentAccess();
  if (!account) return [];
  const now = new Date();
  const loc = [...new Set([locale, "en"])];
  const rows = await appJobReader().findMany({
    where: ent.paid ? openJobWhere(now) : publicJobWhere(now),
    include: { translations: { where: { locale: { in: loc } }, select: { locale: true, title: true } } },
    orderBy: [{ createdAt: "desc" }],
    take: 400,
  });
  return rows.map((r) => {
    const t = (r as unknown as { translations: { locale: string; title: string }[] }).translations;
    const title = t.find((x) => x.locale === locale)?.title ?? t.find((x) => x.locale === "en")?.title ?? r.slug;
    return { slug: r.slug, title, company: r.company, source: "soji" as const };
  });
}

/** Tech & Startups roles matching the typed text (server side: thousands of rows). Empty when the section is off. */
export async function captureTechJobs(q: string): Promise<CaptureJob[]> {
  const { account } = await currentAccess();
  const raw = q.trim().slice(0, 80);
  if (!account || raw.length < 2 || !(await getTechSettings()).publicOn) return [];
  // LIKE wildcards typed by the person are literal characters (QA observation 5).
  const text = likeLiteral(raw);
  const rows = await prisma.techJob.findMany({
    where: { closedAt: null, OR: [{ title: { contains: text } }, { company: { contains: text } }] },
    orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
    take: 6,
    select: { slug: true, title: true, company: true },
  });
  return rows.map((r) => ({ slug: techRowSlug(r.slug), title: r.title, company: r.company, source: "tech" as const }));
}
