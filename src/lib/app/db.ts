import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, type PrismaClient as MysqlClient } from "@prisma/client";
import { Prisma as PostgresPrisma } from "@/generated/prisma-supabase";
import { prisma } from "@/lib/prisma";
import { appDbTarget, sdb } from "@/lib/supabase-db";

export function usingAppPostgres() {
  const env = process.env;
  if (appDbTarget(env) !== "supabase" || env.NODE_ENV === "production") return false;
  const url = new URL(env.SUPABASE_DB_URL ?? "");
  if (!["postgresql:", "postgres:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("The app PostgreSQL integration requires a local connection");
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

/** The public site keeps MySQL. Only app callers ask for the mirror. */
export function appJobReader(): JobReader {
  return usingAppPostgres() ? sdb().jobMirror as unknown as JobReader : prisma.job;
}

export function appDbNull(): typeof Prisma.DbNull {
  return usingAppPostgres() ? PostgresPrisma.DbNull as unknown as typeof Prisma.DbNull : Prisma.DbNull;
}

export function lockAppAccount(tx: PostgresPrisma.TransactionClient, accountId: string) {
  return tx.$queryRaw<{ deletedAt: Date | null }[]>`
    SELECT "deletedAt" FROM "AcademyLearner" WHERE id = ${accountId} FOR UPDATE
  `;
}
