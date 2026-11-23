"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { notify } from "@/lib/app/notifications";
import { appLocale, appPath } from "@/lib/app/copy";
import { PLUS_COPY } from "@/lib/app/copy-plus";

/** Owner answers a human review request (spec 2026-11-18 §10–11). The person gets a bell notification. */
export async function answerHumanReview(fd: FormData) {
  if (!(await auth())) redirect("/admin/login");
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  const response = String(fd.get("response") ?? "").trim().slice(0, 20000);
  if (!["IN_PROGRESS", "DONE", "CANCELLED"].includes(status)) return;
  const row = await appDb().humanReview.findUnique({ where: { id } });
  if (!row) return;
  await appDb().humanReview.update({ where: { id }, data: { status, response: response || row.response, doneAt: status === "DONE" ? new Date() : row.doneAt } });
  // A cancelled credit review gives the credit back.
  if (status === "CANCELLED" && row.via === "CREDIT" && row.status !== "CANCELLED") await appDb().proCredit.create({ data: { accountId: row.accountId, kind: "HUMAN_REVIEW", qty: 1, ref: `refund-${row.id}` } });
  if (status === "DONE") {
    const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId }, select: { locale: true } });
    const l = appLocale(acc?.locale);
    await notify(row.accountId, "SYSTEM", `${PLUS_COPY[l].review.title}: ${PLUS_COPY[l].review.status.DONE}`, { href: appPath(l, "/human-review") });
  }
  revalidatePath("/admin/human-reviews");
}
