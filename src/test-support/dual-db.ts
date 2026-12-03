import { Prisma as PgPrisma } from "@/generated/prisma-supabase";
import { prisma as mysql } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";

/**
 * APP-540 rehearsal · lets the MySQL-written integration suites run against the App's real production backend too.
 * SOJI_TEST_APP_DB=supabase: App models (those in prisma/supabase/schema.prisma) go to the LOCAL Supabase Postgres (sdb()),
 * site models (AppSetting, AdminAccessLog, User, Job…) stay on the local MySQL, exactly like production after the cutover.
 * Without it everything stays on MySQL, as before.
 */
export const testAppDb = (): "mysql" | "supabase" => (process.env.SOJI_TEST_APP_DB === "supabase" ? "supabase" : "mysql");

const PG_MODELS = new Set(Object.values(PgPrisma.ModelName).map((m) => m.charAt(0).toLowerCase() + m.slice(1)));

/** Refuses anything but the local Supabase stack (supabase/config.toml ports) when running on Postgres. */
export function assertLocalTestBackends() {
  const my = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(my.hostname)) throw new Error("Local MySQL only");
  if (testAppDb() === "supabase") {
    const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(pg.hostname) || !/^554\d\d$/.test(pg.port)) throw new Error("Local Supabase only (supabase/config.toml)");
  }
}

export const prisma = new Proxy(mysql, {
  get(target, key, receiver) {
    if (testAppDb() === "supabase" && typeof key === "string" && PG_MODELS.has(key)) {
      // sdb() builds the client on first use, so MySQL-only runs never open a Postgres connection.
      return (sdb() as unknown as Record<string, unknown>)[key];
    }
    return Reflect.get(target, key, receiver);
  },
}) as typeof mysql;

/**
 * MySQL has no foreign key from App rows to the account, so several suites use a throwaway account id with no row. Supabase has
 * the foreign keys (ProApplication_accountId_fkey…): create the account row there first. No-op on MySQL.
 */
export async function ensureTestAccounts(...ids: string[]) {
  if (testAppDb() !== "supabase") return;
  for (const id of ids) {
    await (sdb() as unknown as { academyLearner: { upsert: (a: unknown) => Promise<unknown> } }).academyLearner.upsert({
      where: { id }, update: {}, create: { id, email: `${id}@example.test`, name: "Test account" },
    });
  }
}
