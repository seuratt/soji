"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";

/** Report a role from the weekly Market Match (APP-205): one report per person and role; 2 people → hidden until reviewed. */
export async function reportJob(ref: string, reason: string): Promise<{ ok: boolean }> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.can("weeklyMatch", "view")) return { ok: false };
  const jobRef = ref.slice(0, 191);
  await appDb().jobReport.upsert({
    where: { accountId_jobRef: { accountId: account.id, jobRef } },
    update: { reason: reason.slice(0, 40) },
    create: { accountId: account.id, jobRef, reason: reason.slice(0, 40) },
  });
  revalidatePath("/[locale]/app/matches", "page");
  return { ok: true };
}
