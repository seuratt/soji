import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, type PrismaClient as MysqlClient } from "@prisma/client";
import { Prisma as PostgresPrisma } from "@/generated/prisma-supabase";
import { prisma } from "@/lib/prisma";
import { appDbTarget, sdb } from "@/lib/supabase-db";

/**
 * Whether App + Academy data live in PostgreSQL (Supabase) right now. In production only with the cutover switch
 * APP_DB_PROD_ALLOWED=1; without it production stays on MySQL even if APP_DB=supabase. Outside the switch the database must
 * be local (tests, rehearsals); with it, the Supabase pooler of the project. The MySQL bridge is always on this server.
 */
export function usingAppPostgres() {
  const env = process.env;
  if (appDbTarget(env) !== "supabase") return false;
  const allowed = env.APP_DB_PROD_ALLOWED === "1";
  if (env.NODE_ENV === "production" && !allowed) return false;
  const url = new URL(env.SUPABASE_DB_URL ?? "");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const project = allowed && /(^|\.)pooler\.supabase\.com$|^db\.[a-z0-9]{20}\.supabase\.co$/.test(url.hostname);
  if (!["postgresql:", "postgres:"].includes(url.protocol) || !(local || project)) {
    throw new Error("The app PostgreSQL integration requires a local connection, or the Supabase project with APP_DB_PROD_ALLOWED=1");
  }
  const mysql = new URL(env.DATABASE_URL ?? "");
  if (mysql.protocol !== "mysql:" || !["localhost", "127.0.0.1", "[::1]"].includes(mysql.hostname)) {
    throw new Error("The app PostgreSQL integration requires a local MySQL bridge");
  }
  return true;
}

type AppDelegates = Extract<keyof ReturnType<typeof sdb>, keyof MysqlClient>;
type StripeTransaction = { tx: PostgresPrisma.TransactionClient; effects: (() => Promise<unknown>)[] };
const stripeContext = new AsyncLocalStorage<StripeTransaction>();
export const stripeTransaction = () => stripeContext.getStore()?.tx;

export async function recordPostgresStripeEvent(event: { id: string; type: string }, apply: () => Promise<void>) {
  if (!usingAppPostgres()) throw new Error("PostgreSQL Stripe event storage requires the local app backend");
  const effects: StripeTransaction["effects"] = [];
  const result = await sdb().$transaction(async (tx) => {
    const created = await tx.stripeEventApp.createMany({ data: [{ id: event.id, type: event.type }], skipDuplicates: true });
    if (!created.count) return "duplicate" as const;
    await stripeContext.run({ tx, effects }, apply);
    return "applied" as const;
  }, { timeout: 45_000, maxWait: 10_000 });
  for (const effect of effects) {
    await effect().catch((error: unknown) => console.error("[app] after Stripe commit:", error instanceof Error ? error.message : error));
  }
  return result;
}

export async function afterStripeCommit(effect: () => Promise<unknown>) {
  const context = stripeContext.getStore();
  if (context) context.effects.push(effect);
  else await effect();
}

type AppDb = Pick<MysqlClient, AppDelegates>;

/**
 * Both generated clients share the domain's scalar fields and query arguments.
 * Keep dialect-specific SQL, legacy sessions, and external side effects outside this contract.
 */
export function appDb(): AppDb {
  return usingAppPostgres() ? (stripeTransaction() ?? sdb()) as unknown as AppDb : prisma;
}

export type JobReader = Pick<MysqlClient["job"], "findMany" | "findUnique" | "findFirst" | "count">;

/**
 * Jobs for the App. Always the website's MySQL, the source the Supabase mirror is copied from: it runs on the same host, so
 * reading it costs no Supabase egress (2026-12-14: App job lists from the mirror were ~1 MB each, part of an egress overrun).
 */
export function appJobReader(): JobReader {
  return prisma.job;
}

export function appDbNull(): typeof Prisma.DbNull {
  return usingAppPostgres() ? PostgresPrisma.DbNull as unknown as typeof Prisma.DbNull : Prisma.DbNull;
}

export function lockAppAccount(tx: PostgresPrisma.TransactionClient, accountId: string) {
  return tx.$queryRaw<{ deletedAt: Date | null }[]>`
    SELECT "deletedAt" FROM "AcademyLearner" WHERE id = ${accountId} FOR UPDATE
  `;
}
