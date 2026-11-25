import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { RETENTION_DAYS } from "./constants";

const DAY = 86_400_000;

/** Stage 2 / user request: clears everything personal and keeps only anonymous aggregates (score, field, country tier, timestamps). */
export async function purgeCv(id: string) {
  const row = await prisma.cvReview.findUnique({ where: { id }, select: { paidAt: true, status: true } });
  // Already anonymised: nothing left to clear, and no second PURGED event.
  if (!row || row.status === "PURGED") return false;
  await prisma.cvReview.update({
    where: { id },
    data: {
      status: "PURGED",
      purgedAt: new Date(),
      fileData: null,
      fileName: null,
      fileHash: null,
      extractedText: null,
      extractMeta: Prisma.DbNull,
      originalUrls: Prisma.DbNull,
      aiResult: Prisma.DbNull,
      fills: Prisma.DbNull,
      wizard: Prisma.DbNull,
      prefs: Prisma.DbNull,
      ruleResult: Prisma.DbNull,
      verifyToken: null,
      ipHash: null,
      targetRoleOrPlatform: null,
      // paid records keep the address for the tax retention period; everything else loses it
      ...(row.paidAt ? {} : { email: `deleted+${id}@invalid` }),
    },
  });
  await prisma.cvPack.deleteMany({ where: { cvId: id } }).catch(() => {});
  await prisma.cvEvent.create({ data: { cvId: id, to: "PURGED" } }).catch(() => {});
  return true;
}

/**
 * Cron. Stage 1 (purgeAfter, 7 days): the uploaded file, the extracted text and the address hash go; the result stays readable.
 * Stage 2 (30 days after upload): the whole record is anonymised.
 */
export async function purgeExpiredCvReviews(now = new Date()) {
  let n = 0;
  const stage1 = await prisma.cvReview.findMany({
    where: { purgeAfter: { lte: now }, status: { not: "PURGED" }, OR: [{ fileData: { not: null } }, { extractedText: { not: null } }, { ipHash: { not: null } }, { paidAt: null, wizard: { not: Prisma.DbNull } }] },
    select: { id: true, paidAt: true },
    take: 200,
  });
  for (const r of stage1) {
    await prisma.cvReview.update({ where: { id: r.id }, data: { fileData: null, fileName: null, extractedText: null, originalUrls: Prisma.DbNull, ipHash: null, // the CV as built in the guided flow is as personal as the text: unpaid ones go now, paid ones with the record (downloads need them)
        ...(r.paidAt ? {} : { wizard: Prisma.DbNull }) } });
    n++;
  }
  const cutoff = new Date(now.getTime() - RETENTION_DAYS.neverPaid * DAY);
  const stage2 = await prisma.cvReview.findMany({
    where: {
      status: { not: "PURGED" },
      OR: [
        { paidAt: null, createdAt: { lte: cutoff } },
        // paid: 30 days after delivery (editing and downloads end), or 30 days after the payment if it was refunded without delivery
        { paidAt: { not: null }, deliveredAt: { lte: cutoff } },
        { paidAt: { lte: cutoff }, refundedAt: { not: null } },
      ],
    },
    select: { id: true },
    take: 200,
  });
  for (const r of stage2) {
    await purgeCv(r.id);
    n++;
  }
  return n;
}

export const purgeAfterFrom = (from: Date) => new Date(from.getTime() + RETENTION_DAYS.afterDelivery * DAY);
