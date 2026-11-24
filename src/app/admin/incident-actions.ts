"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createIncident, linkTicket, resendIncident, unlinkTicket, updateIncident } from "@/lib/admin/incidents";

const back = (id: string, outcome: string): never => {
  revalidatePath(`/admin/app/incidents/${id}`);
  redirect(`/admin/app/incidents/${encodeURIComponent(id)}?r=${outcome}`);
};

export async function createIncidentAction(fd: FormData) {
  const result = await createIncident({ title: fd.get("title"), description: fd.get("description") ?? undefined });
  if (result.status !== "created") redirect("/admin/app/incidents?r=invalid");
  back(result.id, "created");
}

export async function linkTicketAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  back(id, await linkTicket(id, String(fd.get("ticket") ?? "")));
}

export async function unlinkTicketAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  back(id, await unlinkTicket(id, String(fd.get("ticket") ?? "")));
}

export async function updateIncidentAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const result = await updateIncident(id, {
    status: fd.get("status"), note: String(fd.get("note") ?? ""), publish: fd.get("publish") === "on",
    publicPt: String(fd.get("publicPt") ?? ""), publicEn: String(fd.get("publicEn") ?? ""), publicEs: String(fd.get("publicEs") ?? ""),
  });
  back(id, result.status === "saved" ? `saved&n=${result.notified}&f=${result.failed}` : result.status);
}

export async function resendIncidentAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const result = await resendIncident(id);
  back(id, result.status === "saved" ? `saved&n=${result.notified}&f=${result.failed}` : result.status);
}
