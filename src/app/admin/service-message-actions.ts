"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendServiceMessage } from "@/lib/app/service-messages";

/** APP-141 · send one service message from the account file; the outcome comes back in the query string. */
export async function sendServiceMessageAction(fd: FormData) {
  const accountId = String(fd.get("id") ?? "");
  const result = await sendServiceMessage({
    accountId, kind: fd.get("kind"), reason: String(fd.get("reason") ?? ""), ticket: String(fd.get("ticket") ?? ""),
  });
  revalidatePath(`/admin/app/${accountId}`);
  redirect(`/admin/app/${encodeURIComponent(accountId)}?msg=${result.status}#service`);
}
