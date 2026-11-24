"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { parseAccountsReturn } from "@/lib/admin/account-support-navigation";
import { issueAppInvitation, resendAppInvitation, withdrawInvitationOffer } from "@/lib/app/invitations";
import type { InvitationAdminFeedback } from "@/lib/admin/invitation-feedback";

export async function submitInvitation(_: InvitationAdminFeedback, form: FormData): Promise<InvitationAdminFeedback> {
  const offer = form.get("offerPro") === "on"
    ? { reason: String(form.get("grantReason") ?? ""), ticket: String(form.get("grantTicket") ?? "") }
    : undefined;
  if (offer && offer.reason.trim().length < 3) return "offerInvalid";
  const result = await issueAppInvitation({ email: form.get("email"), name: form.get("name"), locale: form.get("locale") }, offer);
  if (result.status === "created" || result.status === "duplicate") {
    const query = new URLSearchParams();
    const back = parseAccountsReturn(String(form.get("back") ?? ""));
    if (back) query.set("back", back);
    if (result.status === "duplicate") query.set("existing", "1");
    revalidatePath("/admin/app");
    redirect(`/admin/app/invites/${encodeURIComponent(result.id)}${query.size ? `?${query}` : ""}`);
  }
  return result.status;
}

export async function retryInvitation(id: string, revision: number): Promise<InvitationAdminFeedback> {
  const result = await resendAppInvitation(id, revision);
  revalidatePath("/admin/app");
  revalidatePath(`/admin/app/invites/${id}`);
  return result === "sent" ? "" : result;
}

export async function withdrawOffer(id: string): Promise<InvitationAdminFeedback> {
  const result = await withdrawInvitationOffer(id);
  revalidatePath("/admin/app");
  revalidatePath(`/admin/app/invites/${id}`);
  return result === "withdrawn" ? "" : result;
}
