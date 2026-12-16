import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Pedro 16/12: a CV import fills profession, level, years and schooling read from the CV (rules + ESCO), only where the
 * profile has no answer yet. Local database only (MySQL, or the local Supabase with SOJI_TEST_APP_DB=supabase).
 * Run with: SOJI_APPS_MYSQL_TEST=1 [SOJI_TEST_APP_DB=supabase] npx vitest run src/app/actions/app-cv-deduce.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", email: "" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({ account: { id: user.id, email: user.email, onboardingStep: 0, wizardAt: null, wizardStep: 0 }, ent: { paid: false, can: () => false } }),
}));
vi.mock("@/lib/app/gamification/service", () => ({ gameProfileCheck: async () => undefined }));

import { ensureTestAccounts, prisma } from "@/test-support/dual-db";
import * as P from "@/lib/cv/__fixtures__/professions";
import { applyProfileDraft, readCvText } from "./app-profile";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("CV import deductions in a local database", () => {
  const account = `cvded-${randomUUID().slice(0, 12)}`;
  beforeAll(async () => {
    await ensureTestAccounts(account);
    await prisma.academyLearner.upsert({ where: { id: account }, update: {}, create: { id: account, email: `${account}@example.test`, name: "Test account" } });
    user.id = account;
    user.email = `${account}@example.test`;
  });
  afterAll(async () => {
    await prisma.proSkill.deleteMany({ where: { accountId: account } });
    await prisma.proExperience.deleteMany({ where: { accountId: account } });
    await prisma.proEducation.deleteMany({ where: { accountId: account } });
    await prisma.proProfile.deleteMany({ where: { accountId: account } });
  });

  it("a nurse's CV fills profession (ESCO), level, years, schooling and titles", async () => {
    const r = await readCvText(P.NURSE_PT);
    if (!r.ok) throw new Error(r.error);
    expect(r.draft.deduced?.profession).toMatch(/^Enfermeira/);
    expect(await applyProfileDraft(r.draft, { quiet: true })).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: account } });
    expect(p?.profession).toMatch(/^Enfermeira/);
    expect(p?.professionEsco).toBeTruthy();
    expect(p).toMatchObject({ seniority: "senior", experience: "y5p", educationLevel: "bachelor" });
    expect(Array.isArray(p?.targetTitles) && p.targetTitles.length).toBeGreaterThan(0);
    expect((await prisma.proExperience.findMany({ where: { accountId: account }, orderBy: { startDate: "desc" } })).map((e) => e.company)).toEqual(["Hospital de São João", "Centro Hospitalar do Porto"]);
  });

  it("never overwrites what the person already answered", async () => {
    await prisma.proProfile.update({ where: { accountId: account }, data: { seniority: "lead", profession: "Enfermeira chefe", professionEsco: null, educationLevel: "master" } });
    const r = await readCvText(P.DRIVER_PT);
    if (!r.ok) throw new Error(r.error);
    expect(await applyProfileDraft(r.draft, { quiet: true })).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: account } });
    expect(p).toMatchObject({ seniority: "lead", profession: "Enfermeira chefe", educationLevel: "master" });
  });

  it("drops tampered deductions from the browser", async () => {
    await prisma.proProfile.update({ where: { accountId: account }, data: { seniority: null, profession: null, educationLevel: null, experience: null } });
    const r = await readCvText(P.CHEF_EN);
    if (!r.ok) throw new Error(r.error);
    const bad = { ...r.draft, deduced: { ...r.draft.deduced!, seniority: "god" as never, professionEsco: "x'; drop" , educationLevel: "phd" as const } };
    expect(await applyProfileDraft(bad, { quiet: true })).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: account } });
    expect(p?.seniority).toBeNull();
    expect(p?.professionEsco).toBeNull();
    expect(p?.profession).toBe("Head Chef");
    expect(p?.educationLevel).toBe("phd");
  });
});
