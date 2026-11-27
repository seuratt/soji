import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-544/546 · profile wizard actions against the local MySQL (never a remote database):
 * - setWizardProgress: forward only over the step graph, two visible steps at a time, keeps onboardingStep in step;
 * - saveWizardAnswers: validated, partial (absent keys kept);
 * - wizardResult: the count equals forYouCandidates() of the same list Vagas loads (Para ti = its first 10);
 * - the data export carries the answers and the wizard progress.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-onboarding-wizard.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", paid: true }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => {
    if (!user.id) return { account: null, ent: { can: () => false } };
    const { prisma } = await import("@/lib/prisma");
    const account = await prisma.academyLearner.findUnique({ where: { id: user.id } });
    return { account, ent: { can: () => user.paid, paid: user.paid } };
  },
}));

import { prisma } from "@/lib/prisma";
import { saveWizardAnswers, setWizardProgress, wizardResult } from "./app-onboarding";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { forYouCandidates, pickForYou } from "@/lib/app/for-you-pick";
import { exportAccount } from "@/lib/app/account-data";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-544 wizard in local MySQL", () => {
  let id = "";
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", "mysql");
    const acc = await prisma.academyLearner.create({ data: { email: `app544-${randomUUID().slice(0, 8)}@example.test`, name: "Wizard" } });
    id = acc.id;
    user.id = id;
  });
  afterAll(async () => {
    await prisma.proProfile.deleteMany({ where: { accountId: id } });
    await prisma.subEvent.deleteMany({ where: { accountId: id } });
    await prisma.academyLearner.deleteMany({ where: { id } });
    vi.unstubAllEnvs();
  });

  it("setWizardProgress: forward over the visible steps, at most two at a time, onboardingStep follows (3, 4, 5)", async () => {
    expect(await setWizardProgress("workTypes")).toEqual({ ok: false });
    expect(await setWizardProgress("cv")).toEqual({ ok: true });
    expect(await setWizardProgress("workTypes")).toEqual({ ok: true }); // goals + workTypes
    expect(await setWizardProgress("goalMain")).toEqual({ ok: false }); // behind and not visible
    expect(await setWizardProgress("roles")).toEqual({ ok: true });
    const a = await prisma.academyLearner.findUnique({ where: { id }, select: { wizardAt: true, wizardStep: true, onboardingStep: true } });
    expect(a).toEqual({ wizardAt: "roles", wizardStep: 4, onboardingStep: 3 });
    // APP-546 B: section 3 sits between country and experience (workplace, remote, nationality, workAuth, remote abroad).
    for (const s of ["languages", "country", "remote", "workAuth", "experience", "rate", "equipment"]) expect(await setWizardProgress(s)).toEqual({ ok: true });
    expect(await setWizardProgress("done")).toEqual({ ok: true });
    const b = await prisma.academyLearner.findUnique({ where: { id }, select: { wizardAt: true, onboardingStep: true } });
    expect(b).toEqual({ wizardAt: "done", onboardingStep: 5 });
  });

  it("saveWizardAnswers: several goals keep `goal` = principal; a principal not in the list is refused or dropped", async () => {
    expect(await saveWizardAnswers({ goals: ["extra", "stable"], goalMain: "switch" })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ goals: ["extra", "stable"], goalMain: "stable" })).toEqual({ ok: true });
    let p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { goal: true, goalMain: true } });
    expect(p).toEqual({ goal: "stable", goalMain: "stable" });
    expect(await saveWizardAnswers({ goals: ["extra"] })).toEqual({ ok: true });
    p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { goal: true, goalMain: true } });
    expect(p).toEqual({ goal: "extra", goalMain: null });
    expect(await saveWizardAnswers({ workTypes: ["hourly", "fulltime"], workTypeMain: "fulltime" })).toEqual({ ok: true });
    expect(await saveWizardAnswers({ workTypes: ["hourly"] })).toEqual({ ok: true });
    const w = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { workTypeMain: true } });
    expect(w?.workTypeMain).toBeNull();
    expect(await saveWizardAnswers({ sectorsSeek: ["ai"], sectorsAvoid: ["ai"] })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ targetTitles: ["a", "b", "c", "d", "e", "f"] })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ targetTitles: [" Product Designer ", "Product Designer"] })).toEqual({ ok: true });
    const t = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { targetTitles: true } });
    expect(typeof t?.targetTitles === "string" ? JSON.parse(t.targetTitles) : t?.targetTitles).toEqual(["Product Designer"]);
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: [], targetTitles: [] } });
  });

  it("saveWizardAnswers: validated and partial", async () => {
    expect(await saveWizardAnswers({ goals: ["rich"] })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ goals: ["extra"], startWhen: "now" })).toEqual({ ok: true });
    expect(await saveWizardAnswers({ equipment: ["laptop", "laptop", "headset"] })).toEqual({ ok: true });
    expect(await saveWizardAnswers({ experience: "y1_3" })).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { goal: true, startWhen: true, experience: true, equipment: true } });
    const equip = typeof p?.equipment === "string" ? JSON.parse(p.equipment) : p?.equipment;
    expect({ ...p, equipment: equip }).toEqual({ goal: "extra", startWhen: "now", experience: "y1_3", equipment: ["laptop", "headset"] });
  });

  it("equipment: [] is an explicit 'none of these' (kept as []), not 'not answered' (null)", async () => {
    expect(await saveWizardAnswers({ equipment: [] })).toEqual({ ok: true });
    let p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { equipment: true } });
    expect(typeof p?.equipment === "string" ? JSON.parse(p.equipment) : p?.equipment).toEqual([]);
    expect(await saveWizardAnswers({ equipment: ["laptop", "headset"] })).toEqual({ ok: true });
    p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { equipment: true } });
    expect(typeof p?.equipment === "string" ? JSON.parse(p.equipment) : p?.equipment).toEqual(["laptop", "headset"]);
  });

  it("wizardResult: null without a kind of work (the screen asks for one), never '0 jobs'", async () => {
    await prisma.proProfile.update({ where: { accountId: id }, data: { targetRoles: [] } });
    expect(await wizardResult("pt")).toBeNull();
  });

  it("wizardResult: same count as the Vagas list (Para ti is its first 10)", async () => {
    await prisma.proProfile.update({ where: { accountId: id }, data: { targetRoles: ["rlhf", "language", "data_qa"], country: "PT", languages: [{ code: "pt", level: "native" }, { code: "en", level: "C1" }] } });
    const r = await wizardResult("pt");
    const rows = await allJobsForAccount(id, "pt", { scored: true });
    const fits = forYouCandidates(rows);
    expect(r?.count).toBe(fits.length);
    expect(r?.jobs.map((j) => j.slug)).toEqual(fits.slice(0, 3).map((j) => j.slug));
    expect(pickForYou(rows).map((j) => j.slug)).toEqual(fits.slice(0, 10).map((j) => j.slug));
    expect(r?.scored).toBe(true);
  });

  it("kinds of work narrow the count; the result equals the Vagas fits for the same answers", async () => {
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: ["fulltime"] } });
    const r = await wizardResult("pt");
    const fits = forYouCandidates(await allJobsForAccount(id, "pt", { scored: true }));
    expect(r?.count).toBe(fits.length);
    expect(fits.every((j) => j.source === "tech")).toBe(true);
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: [] } });
  });

  it("free plan: count without early access, titles only", async () => {
    user.paid = false;
    const r = await wizardResult("pt");
    const fits = forYouCandidates(await allJobsForAccount(id, "pt", { scored: true, early: false }));
    expect(r?.count).toBe(fits.length);
    expect(r?.scored).toBe(false);
    for (const j of r?.jobs ?? []) expect(Object.keys(j).sort()).toEqual(["company", "slug", "title"]);
    user.paid = true;
  });

  it("export carries the answers and the progress", async () => {
    const payload = JSON.stringify(await exportAccount(id));
    expect(payload).toContain('"goal":"extra"');
    expect(payload).toContain('"wizardAt":"done"');
    expect(payload).toContain('"goals":');
  });

  it("APP-546 B · section 3 answers: validated, normalised, partial; the move step follows the saved answers", async () => {
    expect(await saveWizardAnswers({ workplaces: ["ONSITE", "MOON"] })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ maxDistanceKm: 33 })).toEqual({ ok: false, error: "invalid" });
    expect(
      await saveWizardAnswers({
        workplaces: ["HYBRID", "REMOTE"],
        remoteScope: ["eu", "Mars", "de"],
        tzRange: "h3",
        cities: [{ city: "lisbon", country: "PT" }, { city: "Toronto", country: "CA" }],
        maxDistanceKm: 25,
        nationalities: ["pt"],
        workCountries: ["EU", "worldwide"],
        relocate: "any",
        relocateCountries: ["CA"],
        relocateWhen: "m6",
        visaNeed: "sponsor",
        remoteAbroad: true,
      }),
    ).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { workplaces: true, remoteScope: true, cities: true, nationalities: true, workCountries: true, relocate: true, relocateCountries: true, relocateWhen: true, visaNeed: true, remoteAbroad: true } });
    expect(p?.workplaces).toEqual(["REMOTE", "HYBRID"]);
    expect(p?.remoteScope).toEqual(["EU", "DE"]);
    expect((p?.cities as { city: string }[]).map((c) => c.city)).toEqual(["Lisboa", "Toronto"]);
    expect(p?.workCountries).toEqual(["EU"]);
    // "any" clears the country list (it only means something with "countries").
    expect(p).toMatchObject({ nationalities: ["PT"], relocate: "any", relocateCountries: [], relocateWhen: "m6", visaNeed: "sponsor", remoteAbroad: true });
    expect(await saveWizardAnswers({ relocate: "no" })).toEqual({ ok: true });
    const q = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { relocate: true, relocateWhen: true, visaNeed: true } });
    expect(q).toEqual({ relocate: "no", relocateWhen: null, visaNeed: "sponsor" });
  });
});
