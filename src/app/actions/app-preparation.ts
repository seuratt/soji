"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentAccess, requireFeature } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { preparationList } from "@/lib/app/preparation-load";
import { entrySlug } from "@/lib/app/preparation";
import { accountTransaction } from "@/lib/app/account-transaction";
import { buildBaseDoc } from "@/lib/app/base-cv";
import { setAlertFrequency } from "./app-alerts";
import { statusPatch } from "@/lib/app/applications";
import type { Prisma } from "@prisma/client";

export async function prepareJob(locale: string, ref: string, form: FormData) {
  const { account, ent } = await requireFeature("applications", "edit");
  const l = appLocale(locale),
    slug = entrySlug(ref);
  const path = appPath(l, "/prepare");
  if (!slug) redirect(path);
  const back = (notice: string) =>
    path + "?" + new URLSearchParams({ job: slug, notice });
  const job = (await preparationList(account.id, l, ent.paid)).find(
    (j) => j.slug === slug,
  );
  if (!job) redirect(back("invalid"));
  const mode = form.get("mode");
  const message = String(form.get("message") ?? "").trim();
  const fact = String(form.get("fact") ?? "").trim();
  const version = String(form.get("version") ?? "");
  if (
    mode === "prepare" &&
    (job.status !== "ok" ||
      !message ||
      message.length > 6000 ||
      fact.length > 1200 ||
      (!version && !fact))
  )
    redirect(back("invalid"));
  const base =
    mode === "prepare" && !version ? await buildBaseDoc(account.id, l) : null;
  const result = await accountTransaction(account.id, async (tx) => {
    const where = { accountId: account.id, jobSlug: slug };
    let row = await tx.proApplication.findFirst({
      where,
      orderBy: { createdAt: "asc" },
    });
    if (mode === "sent") {
      if (!row?.preparedAt) return "invalid";
      if (row.status === "SAVED") {
        const patch = statusPatch(row, "APPLIED", new Date())!;
        await tx.proApplication.update({ where: { id: row.id }, data: patch });
        await tx.proApplicationEvent.create({
          data: { applicationId: row.id, from: "SAVED", to: "APPLIED" },
        });
      }
      return "sentOk";
    }
    if (
      (mode === "review" && job.status === "no") ||
      (mode !== "prepare" && mode !== "review")
    )
      return "invalid";
    let cvVersionId: string | null = null;
    if (mode === "prepare") {
      if (version) {
        const cv = await tx.cvVersion.findFirst({
          where: { id: version, accountId: account.id },
        });
        if (!cv) return "invalid";
        cvVersionId = cv.id;
      } else if (base) {
        const doc = { ...base, summary: fact };
        const existing =
          row?.cvVersionId &&
          (await tx.cvVersion.findFirst({
            where: { id: row.cvVersionId, accountId: account.id },
          }));
        cvVersionId =
          existing && (existing.doc as { summary?: string })?.summary === fact
            ? existing.id
            : (
                await tx.cvVersion.create({
                  data: {
                    accountId: account.id,
                    label: job.title.slice(0, 80),
                    locale: l,
                    source: "MANUAL",
                    jobId: slug,
                    doc: doc as unknown as Prisma.InputJsonValue,
                  },
                })
              ).id;
      }
    }
    if (!row) {
      row = await tx.proApplication.create({
        data: {
          ...where,
          title: job.title.slice(0, 200),
          company: job.company.slice(0, 120),
          status: "SAVED",
          source: "SITE",
        },
      });
      await tx.proApplicationEvent.create({
        data: { applicationId: row.id, to: "SAVED" },
      });
    }
    if (mode === "prepare")
      await tx.proApplication.update({
        where: { id: row.id },
        data: {
          cvVersionId,
          preparedMessage: message,
          preparedAt: row.preparedAt ?? new Date(),
          preparedRate: job.rate,
        },
      });
    await tx.academyLearner.update({
      where: { id: account.id },
      data: { entryJobSlug: slug },
    });
    return "saved";
  });
  revalidatePath("/[locale]/app", "layout");
  redirect(back(result));
}

export async function preparationAlert(locale: string, slug: string) {
  const saved = await setAlertFrequency("WEEKLY");
  redirect(
    appPath(
      appLocale(locale),
      "/prepare?" +
        new URLSearchParams({
          job: entrySlug(slug) ?? "",
          notice: saved.ok ? "alertOk" : "invalid",
        }),
    ),
  );
}

export async function rememberJobForTrial(locale: string, ref: string) {
  const l = appLocale(locale),
    slug = entrySlug(ref);
  const { account } = await currentAccess();
  if (account && slug)
    await accountTransaction(account.id, async (tx) => {
      await tx.academyLearner.update({
        where: { id: account.id },
        data: { entryJobSlug: slug },
      });
    });
  redirect(appPath(l, "/billing"));
}
