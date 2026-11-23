import { usingAppPostgres } from "../src/lib/app/db";
import { cvHash, getCv, putCv } from "../src/lib/app/cv-storage";
import { prisma } from "../src/lib/prisma";
import { sdb } from "../src/lib/supabase-db";
import { requireLocalHttp, supabaseUrl } from "../src/lib/supabase/env";

async function migrate() {
  if (!usingAppPostgres()) throw new Error("Use local MySQL and PostgreSQL with APP_DB=supabase");
  requireLocalHttp(supabaseUrl());
  let after: string | undefined;
  let verified = 0;
  let skipped = 0;
  for (;;) {
    // Keep memory bounded even when all CVs are 5 MiB.
    const batch = await prisma.proCvFile.findMany({
      where: after ? { id: { gt: after } } : undefined,
      orderBy: { id: "asc" },
      take: 10,
    });
    if (!batch.length) break;
    for (const file of batch) {
      const { accountId, fileData, fileType, fileName, id, createdAt } = file;
      const lookup = { where: { id: accountId }, select: { email: true, deletedAt: true } } as const;
      const [source, target] = await Promise.all([prisma.academyLearner.findUnique(lookup), sdb().academyLearner.findUnique(lookup)]);
      if (!source || !target || target.deletedAt || source.deletedAt || target.email.toLowerCase() !== source.email.toLowerCase()) {
        skipped++;
        continue;
      }
      const stored = await putCv(accountId, fileData, fileType, fileName, { id, createdAt });
      const readback = await getCv(accountId, stored.id);
      if (!readback || cvHash(readback.fileData) !== cvHash(fileData)) throw new Error("Destination CV differs from the source; no encrypted CV was overwritten");
      verified++;
    }
    after = batch[batch.length - 1].id;
  }
  console.log({ verified, skipped });
  if (skipped) process.exitCode = 1;
}

migrate()
  .catch(() => { console.error("Local CV import failed"); process.exitCode = 1; })
  .finally(() => Promise.all([prisma.$disconnect(), sdb().$disconnect()]));
