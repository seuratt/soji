"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { issueCertificate, revokeCertificates } from "@/lib/academy/certificate";
import { revokeAllSessions } from "@/lib/academy/session";
import { parseCorrect, type QType } from "@/lib/academy/grading";
import { importDraftContent } from "@/lib/academy/import-draft";

const LOCALES = ["en", "pt", "es"] as const;
const STEP_KINDS = ["read", "example", "quiz"] as const;

async function requireAdmin() {
  if (!(await auth())) redirect("/admin/login");
}
const str = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);
const int = (v: FormDataEntryValue | null, d: number, min = 0, max = 10_000) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : d;
};
const setting = (key: string, value: string) => prisma.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });

export async function saveAcademySettings(fd: FormData) {
  await requireAdmin();
  await setting("academy_enabled", fd.get("enabled") === "on" ? "true" : "false");
  await setting("academy_legal_approved", fd.get("legal") === "on" ? "true" : "false");
  await setting("academy_voucher_level", fd.get("voucherLevel") === "1" ? "1" : "2");
  await setting("academy_price_cents", String(int(fd.get("price"), 3900, 100, 100_000)));
  await setting("academy_launch_price_cents", String(int(fd.get("launchPrice"), 2900, 100, 100_000)));
  const until = str(fd.get("launchUntil"), 40);
  await setting("academy_launch_price_until", until && !Number.isNaN(new Date(until).getTime()) ? new Date(until).toISOString() : "");
  revalidatePath("/admin/academy");
}

/** Creates or updates a module with its three fixed steps and their texts in EN/PT/ES. */
export async function saveModule(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"), 40);
  const titleEn = str(fd.get("title_en"), 160);
  if (!titleEn) throw new Error("English title is required");
  const slug = slugify(str(fd.get("slug"), 80) || titleEn);
  const data = { slug, order: int(fd.get("order"), 1, 1, 99), free: fd.get("free") === "on", minutes: int(fd.get("minutes"), 30, 1, 600), published: fd.get("published") === "on" };
  const mod = id && id !== "new" ? await appDb().academyModule.update({ where: { id }, data }) : await appDb().academyModule.create({ data });
  for (const loc of LOCALES) {
    const title = str(fd.get(`title_${loc}`), 160);
    if (!title) {
      await appDb().academyModuleTranslation.deleteMany({ where: { moduleId: mod.id, locale: loc } });
      continue;
    }
    const t = { title, summary: str(fd.get(`summary_${loc}`), 600), goals: str(fd.get(`goals_${loc}`), 2000) };
    await appDb().academyModuleTranslation.upsert({ where: { moduleId_locale: { moduleId: mod.id, locale: loc } }, update: t, create: { moduleId: mod.id, locale: loc, ...t } });
  }
  for (let n = 1; n <= 3; n++) {
    const kind = STEP_KINDS[n - 1];
    // Only the first (read) step of a paid module can be a free sample.
    const free = n === 1 && !data.free && fd.get("step1_free") === "on";
    const step = await appDb().academyStep.upsert({ where: { moduleId_order: { moduleId: mod.id, order: n } }, update: { kind, free }, create: { moduleId: mod.id, order: n, kind, free } });
    for (const loc of LOCALES) {
      const title = str(fd.get(`s${n}_title_${loc}`), 160);
      const body = String(fd.get(`s${n}_body_${loc}`) ?? "").slice(0, 200_000);
      if (!title && !body.trim()) {
        await appDb().academyStepTranslation.deleteMany({ where: { stepId: step.id, locale: loc } });
        continue;
      }
      await appDb().academyStepTranslation.upsert({ where: { stepId_locale: { stepId: step.id, locale: loc } }, update: { title: title || kind, body }, create: { stepId: step.id, locale: loc, title: title || kind, body } });
    }
  }
  revalidatePath("/admin/academy");
  redirect(`/admin/academy/modules/${mod.id}?saved=1`);
}

/** Options one per line; `correct` is a comma list of option numbers (for "order": the right sequence). Validated before saving. */
export async function saveQuestion(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"), 40);
  const type = (["single", "multiple", "order"].includes(str(fd.get("type"))) ? str(fd.get("type")) : "single") as QType;
  const moduleId = str(fd.get("moduleId"), 40) || null;
  const published = fd.get("published") === "on";
  const nums = str(fd.get("correct"), 80).split(/[,\s]+/).filter(Boolean).map((x) => Number(x) - 1);
  const correctRaw = JSON.stringify(type === "single" ? nums[0] : nums);
  const correct = parseCorrect(correctRaw, type);
  const en = str(fd.get("options_en"), 4000).split("\n").map((s) => s.trim()).filter(Boolean);
  const bad = (m: string) => redirect(`/admin/academy/questions/${id || "new"}?error=${encodeURIComponent(m)}`);
  if (!str(fd.get("prompt_en"), 1000)) return bad("English question text is required");
  if (en.length < 2 || en.length > 8) return bad("Give 2 to 8 options, one per line");
  if (!correct || correct.some((n) => !Number.isInteger(n) || n < 0 || n >= en.length)) return bad("The right answer(s) must be option numbers that exist");
  if (type === "order" && (correct.length !== en.length || new Set(correct).size !== en.length)) return bad("An ordering question needs every option exactly once in the right order");
  if (type === "multiple" && new Set(correct).size !== correct.length) return bad("Repeated option number");
  const data = { moduleId, type, correct: correctRaw, inExam: fd.get("inExam") === "on", published };
  const q = id && id !== "new" ? await appDb().academyQuestion.update({ where: { id }, data }) : await appDb().academyQuestion.create({ data });
  for (const loc of LOCALES) {
    const prompt = str(fd.get(`prompt_${loc}`), 1000);
    if (!prompt) {
      await appDb().academyQuestionTranslation.deleteMany({ where: { questionId: q.id, locale: loc } });
      continue;
    }
    const options = str(fd.get(`options_${loc}`), 4000).split("\n").map((s) => s.trim()).filter(Boolean);
    // Every language has the same number of options in the same order (the right answer is stored once).
    if (options.length !== en.length) return bad(`${loc.toUpperCase()} must have the same number of options as English (${en.length})`);
    const t = { prompt, options: JSON.stringify(options), explanation: str(fd.get(`explanation_${loc}`), 2000), topic: str(fd.get(`topic_${loc}`), 80) };
    await appDb().academyQuestionTranslation.upsert({ where: { questionId_locale: { questionId: q.id, locale: loc } }, update: t, create: { questionId: q.id, locale: loc, ...t } });
  }
  revalidatePath("/admin/academy");
  redirect(`/admin/academy/questions/${q.id}?saved=1`);
}

export async function deleteQuestion(fd: FormData) {
  await requireAdmin();
  await appDb().academyQuestion.deleteMany({ where: { id: str(fd.get("id"), 40) } });
  revalidatePath("/admin/academy");
  redirect("/admin/academy?tab=questions");
}

export async function adminRevokeSessions(fd: FormData) {
  await requireAdmin();
  await revokeAllSessions(str(fd.get("learnerId"), 40));
  revalidatePath("/admin/academy");
}

export async function adminRevokeCertificate(fd: FormData) {
  await requireAdmin();
  await revokeCertificates(str(fd.get("learnerId"), 40), "admin");
  revalidatePath("/admin/academy");
}

/** One name correction per request: the old certificate is revoked (reason name_correction) and a new one with a new code replaces it. */
export async function adminCorrectName(fd: FormData) {
  await requireAdmin();
  const learnerId = str(fd.get("learnerId"), 40);
  const name = str(fd.get("name"), 120);
  if (name.length < 2) return;
  const learner = await appDb().academyLearner.update({ where: { id: learnerId }, data: { name } });
  const old = await appDb().academyCertificate.findFirst({ where: { learnerId, revokedAt: null } });
  if (old) {
    await appDb().academyCertificate.update({ where: { id: old.id }, data: { revokedAt: new Date(), revokedReason: "name_correction" } });
    const fresh = await issueCertificate({ id: learner.id, name, locale: old.locale });
    await appDb().academyCertificate.update({ where: { id: old.id }, data: { replacedById: fresh.id } });
  }
  revalidatePath("/admin/academy");
}

/** Adds the drafted course (12 modules, quizzes, exam bank; EN/PT/ES) as UNPUBLISHED drafts. Never overwrites or duplicates. */
export async function adminImportDraftContent() {
  await requireAdmin();
  await importDraftContent(prisma);
  revalidatePath("/admin/academy");
  redirect("/admin/academy?tab=content&imported=1");
}
