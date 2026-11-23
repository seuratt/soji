/**
 * One-off (spec CV IA §3): writes `score` for CV versions made before scoring existed. Rule engine only, no AI.
 * Idempotent: only versions with score = null. Run on the server once after deploy:  npx tsx scripts/backfill-cv-score.ts
 */
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { safeScore } from "@/lib/app/cv-score";
import type { CvDoc } from "@/lib/cv/render";

async function main() {
  const rows = await prisma.cvVersion.findMany({ where: { score: null }, select: { id: true, accountId: true, locale: true, doc: true } });
  let done = 0;
  let failed = 0;
  const ctxBy = new Map<string, Awaited<ReturnType<typeof loadScoreCtx>>>();
  for (const v of rows) {
    const parsed = cvDocSchema.safeParse(v.doc);
    const acc = await prisma.academyLearner.findUnique({ where: { id: v.accountId }, select: { name: true, email: true } });
    if (!parsed.success || !acc) {
      failed++;
      continue;
    }
    if (!ctxBy.has(v.accountId)) ctxBy.set(v.accountId, await loadScoreCtx(v.accountId));
    const score = safeScore(parsed.data as CvDoc, { name: acc.name || undefined, email: acc.email }, v.locale, ctxBy.get(v.accountId)!);
    if (score === null) {
      failed++;
      continue;
    }
    await prisma.cvVersion.update({ where: { id: v.id }, data: { score, scoreAt: new Date() } });
    done++;
  }
  console.log(`scored ${done}, skipped ${failed}, of ${rows.length}`);
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
