import type { Prisma } from "@prisma/client";
import { appDb, usingAppPostgres } from "./db";

/** Serialize dependent reads/writes for one account on either SQL backend. */
export function accountTransaction<T>(
  accountId: string,
  apply: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  const postgres = usingAppPostgres();
  return appDb().$transaction(
    async (tx) => {
      const rows = postgres
        ? await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM "AcademyLearner" WHERE id = ${accountId} AND "deletedAt" IS NULL FOR UPDATE`
        : await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM AcademyLearner WHERE id = ${accountId} AND deletedAt IS NULL FOR UPDATE`;
      if (!rows.length) throw new Error("Account unavailable");
      return apply(tx);
    },
    { maxWait: 10000, timeout: 30000 },
  );
}
