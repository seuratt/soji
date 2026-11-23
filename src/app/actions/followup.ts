"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { localizedPath } from "@/lib/seo";

export async function confirmCompleted(token: string, locale: string) {
  const app = await prisma.jobApplication.findUnique({ where: { token }, select: { id: true, completedAt: true } });
  if (app && !app.completedAt) {
    await prisma.jobApplication.update({ where: { id: app.id }, data: { completedAt: new Date() } });
  }
  redirect(`${localizedPath(locale, `done/${token}`)}?ok=1`);
}

export async function stopReminders(token: string, locale: string) {
  const app = await prisma.jobApplication.findUnique({ where: { token }, select: { email: true } });
  if (app) {
    await prisma.jobApplication.updateMany({ where: { email: app.email }, data: { remindersOptOut: true } });
  }
  redirect(`${localizedPath(locale, `stop/${token}`)}?ok=1`);
}
