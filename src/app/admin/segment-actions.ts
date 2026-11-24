"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { recordAppAdminAudit } from "@/lib/admin/app-audit";
import { parseAccountsParams } from "@/lib/admin/app-accounts-config";
import { appSegmentReport, type AppSegment } from "@/lib/app-segments";

/**
 * APP-142 · Draft a Newsletter campaign from the current Accounts filter. Promotional by default (marketing consent only);
 * the owner writes the content, tests, schedules and pauses it in the existing campaign tools. Nothing is sent here.
 */
export async function createCampaignFromSegment(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const f = parseAccountsParams({
    scope: String(fd.get("scope") ?? "app"), q: String(fd.get("q") ?? ""), state: String(fd.get("state") ?? ""),
    origin: String(fd.get("origin") ?? ""), verification: String(fd.get("verification") ?? ""),
  });
  if (f.scope !== "app" && f.scope !== "academy") redirect("/admin/app?tab=accounts");
  const label = String(fd.get("label") ?? "").trim().slice(0, 120) || "Segmento App";
  const segment: AppSegment = {
    filters: { scope: f.scope, q: f.q, state: f.state, origin: f.origin, verification: f.verification },
    label, version: 1, createdAt: new Date().toISOString(), createdBy: access.actor.email,
  };
  const snapshot = await appSegmentReport(segment, true);
  const campaign = await prisma.newsletter.create({
    data: {
      subject: `[Rascunho] ${label}`, body: "<p>Escreve aqui o conteúdo da campanha.</p>", status: "DRAFT", promotional: true,
      audience: { appSegment: { ...segment, snapshot } } as unknown as Prisma.InputJsonValue,
    },
    select: { id: true },
  });
  await recordAppAdminAudit(prisma, access, { targetId: campaign.id, targetType: "SETTINGS", action: "CONFIGURE", reason: "CAMPAIGN_FROM_SEGMENT", field: `${snapshot.eligible}/${snapshot.accounts}` });
  revalidatePath("/admin/newsletter");
  redirect(`/admin/newsletter/${campaign.id}`);
}
