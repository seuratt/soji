"use server";
import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/app/entitlements-server";
import { accountTransaction } from "@/lib/app/account-transaction";
import { appJobReader } from "@/lib/app/db";
import { statusPatch } from "@/lib/app/applications";
import { classifyTitle } from "@/lib/job-taxonomy";
import { z } from "zod";

export async function saveMatchFeedback(
  matchId: string,
  ref: string,
  form: FormData,
) {
  const { account } = await requireFeature("weeklyMatch", "edit");
  const reason = z
    .enum(["applied", "country", "rate", "area"])
    .parse(form.get("reason"));
  const issue =
    reason === "country"
      ? z
          .enum(["residence", "permit", "signup", "payout"])
          .parse(form.get("issue"))
      : reason === "rate" && form.has("error")
        ? "rate"
        : null;
  const job = await appJobReader().findFirst({
    where: { slug: ref },
    include: { translations: { where: { locale: "en" } } },
  });
  const title = job?.translations[0]?.title;
  const area = title ? classifyTitle(title)[0]?.slug : null;
  const minRate =
    reason === "rate" && form.has("persist")
      ? z.coerce.number().int().min(1).max(100000).parse(form.get("minimum"))
      : null;
  const currency = minRate
    ? z
        .string()
        .regex(/^[A-Z]{3}$/)
        .parse(form.get("currency"))
    : null;
  await accountTransaction(account.id, async (tx) => {
    const match = await tx.weeklyMatch.findFirst({
      where: { id: matchId, accountId: account.id, status: "DELIVERED" },
    });
    const delivered =
      Array.isArray(match?.jobs) &&
      match.jobs.find(
        (j) => j && typeof j === "object" && !Array.isArray(j) && j.ref === ref,
      );
    if (!delivered || typeof delivered !== "object" || Array.isArray(delivered))
      throw new Error("Invalid suggestion");
    if (reason === "applied") {
      if (!form.has("confirm")) throw new Error("Confirm application");
      const selected = String(form.get("application") ?? "");
      let row = await tx.proApplication.findFirst({
        where: { accountId: account.id, jobSlug: ref },
      });
      if (selected && selected !== row?.id) {
        if (row) throw new Error("Already linked");
        row = await tx.proApplication.findFirst({
          where: { id: selected, accountId: account.id, jobSlug: null },
        });
        if (!row) throw new Error("Invalid application");
        await tx.proApplication.update({
          where: { id: row.id },
          data: { jobSlug: ref },
        });
      }
      if (!row) {
        row = await tx.proApplication.create({
          data: {
            accountId: account.id,
            jobSlug: ref,
            status: "SAVED",
            title: String(delivered.title).slice(0, 200),
            company: String(delivered.company).slice(0, 120),
            source: "MM_WEEKLY",
          },
        });
      }
      if (row.status === "SAVED") {
        await tx.proApplication.update({
          where: { id: row.id },
          data: statusPatch(row, "APPLIED", new Date())!,
        });
        await tx.proApplicationEvent.create({
          data: { applicationId: row.id, from: "SAVED", to: "APPLIED" },
        });
      }
    }
    const where = { accountId_jobRef: { accountId: account.id, jobRef: ref } };
    const previous = await tx.matchFeedback.findUnique({ where });
    const reporting = issue !== null;
    const data = {
      matchId,
      reason,
      issue: reporting ? issue : (previous?.issue ?? null),
      source: reporting
        ? (job?.referralUrl ?? previous?.source ?? null)
        : (previous?.source ?? null),
      reviewedAt: reporting ? null : (previous?.reviewedAt ?? null),
      minRate: reason === "rate" ? minRate : (previous?.minRate ?? null),
      currency: reason === "rate" ? currency : (previous?.currency ?? null),
      excludedArea:
        reason === "area"
          ? form.has("persist")
            ? (area ?? previous?.excludedArea ?? null)
            : null
          : (previous?.excludedArea ?? null),
    };
    await tx.matchFeedback.upsert({
      where,
      create: { accountId: account.id, jobRef: ref, ...data },
      update: data,
    });
  });
  revalidatePath("/[locale]/app", "layout");
}
