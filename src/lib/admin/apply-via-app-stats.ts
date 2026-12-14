import { prisma } from "@/lib/prisma";
import { appDb } from "@/lib/app/db";
import { APPLY_APP_SIGNUP_SRC } from "@/lib/app/apply-app-entry";

/**
 * Funnel of "apply through the SOJI App" (switch apply_via_app, plan phase 2), for the admin Vagas tab:
 * modal opened (PageHit "event/apply-app/open-*") → button pressed → account created (signupSrc "apply-app") → the job it came
 * for in the App's applications (saved, then applied). To compare with the /go clicks of the weeks before (Cliques por vaga).
 */
export type ApplyAppFunnel = {
  days: number;
  opened: { world: number; tech: number };
  clicks: { register: number; login: number; panel: number };
  accounts: number;
  /** Accounts whose entry job is in their App applications (any status). */
  saved: number;
  /** Accounts whose entry job was marked applied (any status past SAVED). */
  applied: number;
};

/** Pure: PageHit rows ("event/apply-app/<name>") into the opened / clicks part. */
export function eventCounts(rows: { path: string; n: number }[]) {
  const opened = { world: 0, tech: 0 };
  const clicks = { register: 0, login: 0, panel: 0 };
  for (const r of rows) {
    const m = /^event\/apply-app\/(open|register|login|panel)-(world|tech)$/.exec(r.path);
    if (!m) continue;
    if (m[1] === "open") opened[m[2] as "world" | "tech"] += r.n;
    else clicks[m[1] as "register" | "login" | "panel"] += r.n;
  }
  return { opened, clicks };
}

/** Pure: accounts from the modal and their applications into accounts / saved / applied (each account counted once). */
export function accountCounts(accounts: { id: string; entryJobSlug: string | null }[], apps: { accountId: string; jobSlug: string | null; status: string }[]) {
  const entry = new Map(accounts.map((a) => [a.id, a.entryJobSlug]));
  const saved = new Set<string>();
  const applied = new Set<string>();
  for (const a of apps) {
    const job = entry.get(a.accountId);
    if (!job || a.jobSlug !== job) continue;
    saved.add(a.accountId);
    if (a.status !== "SAVED") applied.add(a.accountId);
  }
  return { accounts: accounts.length, saved: saved.size, applied: applied.size };
}

type FunnelDb = {
  academyLearner: { findMany(args: { where: Record<string, unknown>; select: { id: true; entryJobSlug: true }; take: number }): Promise<{ id: string; entryJobSlug: string | null }[]> };
  proApplication: { findMany(args: { where: Record<string, unknown>; select: { accountId: true; jobSlug: true; status: true } }): Promise<{ accountId: string; jobSlug: string | null; status: string }[]> };
};

/** The App part (accounts and their applications), on the App database (Supabase in production). */
export async function applyAppAccounts(db: FunnelDb, since: Date) {
  const accounts = await db.academyLearner.findMany({
    where: { signupSrc: APPLY_APP_SIGNUP_SRC, createdAt: { gte: since }, deletedAt: null },
    select: { id: true, entryJobSlug: true },
    take: 20_000,
  });
  const apps = accounts.length
    ? await db.proApplication.findMany({ where: { accountId: { in: accounts.map((a) => a.id) } }, select: { accountId: true, jobSlug: true, status: true } })
    : [];
  return accountCounts(accounts, apps);
}

export async function applyAppFunnel(days = 30, now = new Date()): Promise<ApplyAppFunnel> {
  const since = new Date(now.getTime() - (days - 1) * 86_400_000);
  const day = since.toISOString().slice(0, 10);
  const [rows, app] = await Promise.all([
    prisma.$queryRawUnsafe<{ path: string; n: bigint | number }[]>(
      "SELECT `path`, SUM(`count`) AS n FROM `PageHit` WHERE `day` >= ? AND `path` LIKE 'event/apply-app/%' GROUP BY `path`",
      day,
    ),
    applyAppAccounts(appDb() as unknown as FunnelDb, new Date(`${day}T00:00:00Z`)),
  ]);
  return { days, ...eventCounts(rows.map((r) => ({ path: r.path, n: Number(r.n) }))), ...app };
}
