import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Onda A (2026-12-13) against a local database only (MySQL, or the local Supabase with SOJI_TEST_APP_DB=supabase):
 * - the free plan saves the whole CV only with the switch on (off: languages only, as before);
 * - the 3-step wizard's essentials (country, role, areas, workplace) and its end (`wizardAt = done`), refused with the switch off;
 * - free weekly alerts (daily stays Pro), refused with the switch off;
 * - pasted text read by the local parser (no AI).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-onda-a.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", email: "", paid: false, onda: false, wizardAt: null as string | null }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({ account: { id: user.id, email: user.email, onboardingStep: 0, wizardAt: user.wizardAt, wizardStep: 0 }, ent: { paid: user.paid, can: () => user.paid } }),
}));
vi.mock("@/lib/app/onda-a-server", () => ({ ondaAFor: async () => user.onda }));
vi.mock("@/lib/app/gamification/service", () => ({ gameProfileCheck: async () => undefined }));

import { ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { applyProfileDraft, readCvText } from "./app-profile";
import { quickFinish, quickSaveBasics } from "./app-quickstart";
import { setAlertFrequency } from "./app-alerts";
import type { ProfileDraft } from "@/lib/app/profile";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

const draft: ProfileDraft = {
  headline: "Customer support specialist",
  summary: "Four years helping customers.",
  experiences: [{ title: "Customer Support Specialist", company: "Acme", startDate: "2021-01", endDate: null, current: true, bullets: ["Handled 60 tickets a day"] }],
  education: [{ school: "Universidade de Lisboa", degree: "BA", startDate: null, endDate: null }],
  skills: ["Zendesk", "Customer service"],
  languages: [{ code: "en", level: "C1" }],
  links: [],
  confidence: "high",
};

describe.skipIf(!run)("Onda A in a local database", () => {
  const account = `ondaa-${randomUUID().slice(0, 12)}`;
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    await ensureTestAccounts(account);
    await prisma.academyLearner.upsert({ where: { id: account }, update: {}, create: { id: account, email: `${account}@example.test`, name: "Test account" } });
    user.id = account;
    user.email = `${account}@example.test`;
  });
  afterAll(async () => {
    await prisma.proSkill.deleteMany({ where: { accountId: account } });
    await prisma.proExperience.deleteMany({ where: { accountId: account } });
    await prisma.proEducation.deleteMany({ where: { accountId: account } });
    await prisma.jobAlertPref.deleteMany({ where: { accountId: account } });
    await prisma.proProfile.deleteMany({ where: { accountId: account } });
  });

  it("switch off: the free plan also saves the whole CV (Pedro 2026-12-13: every plan keeps the imported CV)", async () => {
    user.onda = false;
    expect(await applyProfileDraft(draft, { quiet: true })).toEqual({ ok: true });
    expect((await prisma.proExperience.findMany({ where: { accountId: account } })).map((e) => e.title)).toEqual(["Customer Support Specialist"]);
    expect((await prisma.proProfile.findUnique({ where: { accountId: account } }))?.languages).toEqual([{ code: "en", level: "C1" }]);
  });

  it("switch on: the free plan saves the whole CV", async () => {
    user.onda = true;
    expect(await applyProfileDraft(draft, { quiet: true })).toEqual({ ok: true });
    const exps = await prisma.proExperience.findMany({ where: { accountId: account } });
    expect(exps.map((e) => e.title)).toEqual(["Customer Support Specialist"]);
    expect((await prisma.proSkill.findMany({ where: { accountId: account } })).map((s) => s.name).sort()).toEqual(["Customer service", "Zendesk"]);
    expect(await prisma.proEducation.count({ where: { accountId: account } })).toBe(1);
    expect((await prisma.proProfile.findUnique({ where: { accountId: account } }))?.headline).toBe("Customer support specialist");
  });

  it("essentials: refused with the switch off or a bad country; saved with it on", async () => {
    const basics = { country: "pt", profession: "Customer support", roles: ["support" as const], workplaces: ["REMOTE" as const, "HYBRID" as const] };
    user.onda = false;
    expect(await quickSaveBasics(basics)).toEqual({ ok: false, error: "forbidden" });
    user.onda = true;
    expect(await quickSaveBasics({ ...basics, country: "XX" })).toEqual({ ok: false, error: "invalid" });
    expect(await quickSaveBasics({ ...basics, roles: [] })).toEqual({ ok: false, error: "invalid" });
    expect(await quickSaveBasics(basics)).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: account } });
    expect(p?.country).toBe("PT");
    expect(p?.targetRoles).toEqual(["support"]);
    expect(p?.profession).toBe("Customer support");
    expect(p?.targetTitles).toEqual(["Customer support"]);
    expect(p?.workplaces).toEqual(expect.arrayContaining(["REMOTE", "HYBRID"]));
    expect(p?.workCountries).toEqual(["PT"]);
    // CV data saved before is kept.
    expect(await prisma.proExperience.count({ where: { accountId: account } })).toBe(1);
  });

  it("free alerts: weekly or off with the switch on; daily stays Pro; nothing with the switch off", async () => {
    user.onda = false;
    expect(await setAlertFrequency("WEEKLY")).toEqual({ ok: false, error: "forbidden" });
    user.onda = true;
    expect(await setAlertFrequency("DAILY")).toEqual({ ok: false, error: "forbidden" });
    expect(await setAlertFrequency("WEEKLY")).toEqual({ ok: true });
    expect((await prisma.jobAlertPref.findUnique({ where: { accountId: account } }))?.frequency).toBe("WEEKLY");
    expect(await setAlertFrequency("OFF")).toEqual({ ok: true });
    user.paid = true;
    expect(await setAlertFrequency("DAILY")).toEqual({ ok: true });
    user.paid = false;
  });

  it("the end of the 3 steps finishes the wizard (and only with the switch on)", async () => {
    user.onda = false;
    expect(await quickFinish()).toEqual({ ok: false });
    user.onda = true;
    expect(await quickFinish()).toEqual({ ok: true });
    const a = await prisma.academyLearner.findUnique({ where: { id: account }, select: { wizardAt: true, onboardingStep: true } });
    expect(a?.wizardAt).toBe("done");
    expect(a?.onboardingStep).toBe(5);
  });

  it("pasted text: too short refused, a real paragraph read locally", async () => {
    expect(await readCvText("too short")).toEqual({ ok: false, error: "invalid" });
    const r = await readCvText("Customer Support Specialist\nAcme · 2021 – present\nHandled 60 tickets a day in Zendesk.\nSkills: Zendesk, Customer service\nLanguages: English (C1), Portuguese (native)");
    expect(r.ok).toBe(true);
  });
});
