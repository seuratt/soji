"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";

/** ⌘K search over the person's own applications (APP-024). At most 8 results; plans that cannot view applications get none. */
export async function searchApplications(q: string): Promise<{ id: string; title: string; company: string | null; status: string }[]> {
  const term = q.trim().slice(0, 60);
  if (term.length < 2) return [];
  const { account, ent } = await currentAccess();
  if (!account || !ent.can("applications", "view")) return [];
  return appDb().proApplication.findMany({
    where: { accountId: account.id, OR: [{ title: { contains: term } }, { company: { contains: term } }] },
    select: { id: true, title: true, company: true, status: true },
    orderBy: { lastChangeAt: "desc" },
    take: 8,
  });
}
