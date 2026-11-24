"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { applySubscriptionChange } from "@/lib/app/subscription-changes";

/** APP-147 · confirm a previewed change; the outcome comes back in the query string. */
export async function applySubscriptionChangeAction(fd: FormData) {
  const accountId = String(fd.get("id") ?? "");
  const outcome = await applySubscriptionChange({
    accountId, kind: fd.get("kind"), reason: String(fd.get("reason") ?? ""), ticket: String(fd.get("ticket") ?? ""),
    fingerprint: fd.get("fingerprint"), prorationDate: fd.get("prorationDate"),
  });
  revalidatePath(`/admin/app/${accountId}`);
  redirect(`/admin/app/${encodeURIComponent(accountId)}?sub=${outcome}#billing`);
}
