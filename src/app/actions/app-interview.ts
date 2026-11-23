"use server";

import { appDb, appJobReader } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale } from "@/lib/app/copy";
import { classifyTitle } from "@/lib/job-taxonomy";
import { MAX_ANSWER, questionsFor, roleFor } from "@/lib/app/interview/core";
import { submitSim } from "@/lib/app/interview/service";

/** Interview simulator actions (spec 2026-11-18 §6): paid plans, switch on. */
type R = { ok: true; id?: string } | { ok: false; error: "off" | "forbidden" | "invalid" | "not_found" | "limit" };

async function gate(): Promise<{ id: string; locale: string } | R> {
  if (!(await getAppSettings()).interviewEnabled) return { ok: false, error: "off" };
  try {
    const { account } = await requireFeature("applications", "edit");
    return { id: account.id, locale: account.locale };
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false, error: "forbidden" };
    throw e;
  }
}
const isR = (x: unknown): x is R => !!x && typeof x === "object" && "ok" in x;

const newSchema = z.object({ applicationId: z.string().max(191).optional(), title: z.string().trim().max(200).optional(), company: z.string().trim().max(120).optional(), description: z.string().max(6000).optional() });

export async function createInterviewSim(input: z.input<typeof newSchema>): Promise<R> {
  const a = await gate();
  if (isR(a)) return a;
  const p = newSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  let title = p.data.title ?? "";
  let company = p.data.company ?? null;
  let jobText = p.data.description?.trim() || null;
  let jobRef: string | null = null;
  if (p.data.applicationId) {
    const app = await appDb().proApplication.findFirst({ where: { id: p.data.applicationId, accountId: a.id } });
    if (!app) return { ok: false, error: "not_found" };
    title = app.title;
    company = app.company;
    jobRef = app.jobSlug ?? null;
    if (!jobText && app.jobSlug) {
      const job = await appJobReader().findUnique({ where: { slug: app.jobSlug }, select: { translations: { where: { locale: "en" }, select: { description: true } } } });
      jobText = job?.translations[0]?.description ?? null;
    }
  }
  if (!title.trim()) return { ok: false, error: "invalid" };
  const l = appLocale(a.locale);
  const role = roleFor(classifyTitle(title).map((c) => c.slug));
  const sim = await appDb().interviewSim.create({ data: { accountId: a.id, jobRef, jobTitle: title.trim().slice(0, 200), company, locale: l, jobText: jobText?.slice(0, 6000) ?? null, questions: questionsFor(l, role, company) } });
  revalidatePath("/[locale]/app/interview", "page");
  return { ok: true, id: sim.id };
}

export async function submitInterviewSim(id: string, answers: string[]): Promise<R> {
  const a = await gate();
  if (isR(a)) return a;
  if (!Array.isArray(answers) || answers.some((x) => typeof x !== "string")) return { ok: false, error: "invalid" };
  const r = await submitSim(a.id, id, answers.map((x) => x.slice(0, MAX_ANSWER)), new Date());
  revalidatePath("/[locale]/app/interview", "layout");
  return r.ok ? { ok: true, id } : r;
}

export async function deleteInterviewSim(id: string): Promise<R> {
  const a = await gate();
  if (isR(a)) return a;
  const r = await appDb().interviewSim.deleteMany({ where: { id, accountId: a.id, status: { in: ["DRAFT", "DONE", "FAILED"] } } });
  revalidatePath("/[locale]/app/interview", "layout");
  return r.count ? { ok: true } : { ok: false, error: "not_found" };
}
