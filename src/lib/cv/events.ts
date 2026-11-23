import { prisma } from "@/lib/prisma";
import type { CvStatus } from "./constants";

/** Atomic status change: only succeeds if the row is still in `from`. Logs the transition. */
export async function transition(id: string, from: CvStatus | CvStatus[], to: CvStatus, note?: string, extra: Record<string, unknown> = {}) {
  const froms = Array.isArray(from) ? from : [from];
  const res = await prisma.cvReview.updateMany({ where: { id, status: { in: froms } }, data: { status: to, ...extra } });
  if (res.count === 1) await prisma.cvEvent.create({ data: { cvId: id, from: froms.length === 1 ? froms[0] : null, to, note: note?.slice(0, 200) } }).catch(() => {});
  return res.count === 1;
}
