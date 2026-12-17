"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MAX_FOLLOW_UPS, isLeadStatus } from "@/lib/data-partners/programs";

/** /admin/partners: the Data Partners lead funnel (brief micro1-empresas §12). Admin only. */
async function requireAdmin() {
  if (!(await auth())) redirect("/admin/login");
}

const back = (id: string) => {
  revalidatePath("/admin/partners");
  redirect(`/admin/partners?lead=${encodeURIComponent(id)}#lead-${id}`);
};

export async function updatePartnerLead(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const lead = await prisma.dataPartnerLead.findUnique({ where: { id } });
  if (!lead) redirect("/admin/partners");
  const status = String(fd.get("status") ?? "");
  const notes = String(fd.get("notes") ?? "").slice(0, 20_000);
  const followRaw = String(fd.get("followUpAt") ?? "");
  const followUpAt = /^\d{4}-\d{2}-\d{2}$/.test(followRaw) ? new Date(`${followRaw}T09:00:00Z`) : null;
  const now = new Date();
  const changed = isLeadStatus(status) && status !== lead.status;
  await prisma.dataPartnerLead.update({
    where: { id },
    data: {
      notes: notes || null,
      // Rule 4 (at most 2 follow-ups): once both are done there is no next date to schedule.
      followUpAt: lead.followUpsDone >= MAX_FOLLOW_UPS ? null : followUpAt,
      ...(changed ? { status, statusChangedAt: now, ...(status === "link_sent" && !lead.linkSentAt ? { linkSentAt: now } : {}) } : {}),
    },
  });
  back(id);
}

export async function markFollowUpDone(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const lead = await prisma.dataPartnerLead.findUnique({ where: { id } });
  if (!lead) redirect("/admin/partners");
  if (lead.followUpsDone < MAX_FOLLOW_UPS) {
    await prisma.dataPartnerLead.update({ where: { id }, data: { followUpsDone: lead.followUpsDone + 1, followUpAt: null } });
  }
  back(id);
}

/** Erasure on request (GDPR) or spam. Permanent. */
export async function deletePartnerLead(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  await prisma.dataPartnerLead.deleteMany({ where: { id } });
  revalidatePath("/admin/partners");
  redirect("/admin/partners");
}
