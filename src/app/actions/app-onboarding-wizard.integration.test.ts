import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-544/546 · profile wizard actions against the local MySQL (never a remote database):
 * - setWizardProgress: forward only over the step graph, two visible steps at a time, keeps onboardingStep in step;
 * - saveWizardAnswers: validated, partial (absent keys kept);
 * - wizardResult: the count equals forYouCandidates() of the same list Vagas loads, Worldwide included (Para ti = its first
 *   10); the list carries every Worldwide fit (no 80 cap), so the total is reachable (02/12, Lead);
 * - the data export carries the answers and the wizard progress.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-onboarding-wizard.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", paid: true }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => {
    if (!user.id) return { account: null, ent: { can: () => false } };
    const { prisma } = await import("@/test-support/dual-db");
    const account = await prisma.academyLearner.findUnique({ where: { id: user.id } });
    return { account, ent: { can: () => user.paid, paid: user.paid } };
  },
}));

import { prisma, testAppDb } from "@/test-support/dual-db";
import { saveWizardAnswers, setWizardProgress, wizardResult } from "./app-onboarding";
import { jobWorkTypes } from "@/lib/app/job-work-types";
import { allJobsForAccount, clearWorldFitPages, moreWorldFits, WORLD_FIT_PAGE } from "@/lib/app/jobs-feed";
import { forYouCandidates, pickForYou } from "@/lib/app/for-you-pick";
import { exportAccount } from "@/lib/app/account-data";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-544 wizard in local MySQL", () => {
  let id = "";
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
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
    expect(await setWizardProgress("goals")).toEqual({ ok: false }); // behind
    expect(await setWizardProgress("roles")).toEqual({ ok: true });
    const a = await prisma.academyLearner.findUnique({ where: { id }, select: { wizardAt: true, wizardStep: true, onboardingStep: true } });
    expect(a).toEqual({ wizardAt: "roles", wizardStep: 4, onboardingStep: 3 });
    // APP-546 B/C: section 3 (where) then 4 (experience), 5 (conditions), 6 (access, result); two visible steps at a time.
    for (const s of ["languages", "remote", "workAuth", "skills", "pay", "equipment", "access", "result"]) expect(await setWizardProgress(s)).toEqual({ ok: true });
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
    const rows = await allJobsForAccount(id, "pt", { scored: true, world: true });
    const fits = forYouCandidates(rows);
    // One source (02/12): the wizard total is the list's fits, Worldwide included.
    expect(r?.count).toBe(fits.length);
    expect(r?.world).toBe(fits.filter((j) => j.source === "world").length);
    expect(r?.jobs.map((j) => j.slug)).toEqual(fits.slice(0, 3).map((j) => j.slug));
    expect(pickForYou(rows).map((j) => j.slug)).toEqual(fits.slice(0, 10).map((j) => j.slug));
    expect(r?.scored).toBe(true);
  });

  it("kinds of work narrow the count; the result equals the Vagas fits for the same answers", async () => {
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: ["fulltime"] } });
    const r = await wizardResult("pt");
    const fits = forYouCandidates(await allJobsForAccount(id, "pt", { scored: true, world: true }));
    expect(r?.count).toBe(fits.length);
    expect(fits.every((j) => j.source === "tech" || j.source === "world")).toBe(true);
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: [] } });
  });

  it("free plan: count without early access, titles only", async () => {
    user.paid = false;
    const r = await wizardResult("pt");
    const fits = forYouCandidates(await allJobsForAccount(id, "pt", { scored: true, early: false, world: true }));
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
  it("APP-546 C · experience and conditions: validated, partial; min pay per kind in its own formats; skills capped", async () => {
    // Pay: a format the kind does not use, or a currency outside the list, is refused.
    expect(await saveWizardAnswers({ minPay: { hourly: { amount: 20, period: "MONTH", currency: "USD" } } })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ minPay: { fulltime: { amount: 30000, period: "YEAR", currency: "XYZ" } } })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ seniority: "boss" })).toEqual({ ok: false, error: "invalid" });
    expect(
      await saveWizardAnswers({
        seniority: "senior",
        educationLevel: "master",
        situation: "employed",
        searchingFor: "m1_3",
        noticePeriod: "m1",
        schedules: ["weekends"],
        companySizes: ["startup", "scaleup"],
        inclusiveHints: true,
        minPay: { fulltime: { amount: 36000, period: "YEAR", currency: "EUR" }, hourly: { amount: 18, period: "HOUR", currency: "USD" }, parttime: "undisclosed" },
      }),
    ).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: id } });
    const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
    expect(p).toMatchObject({ seniority: "senior", educationLevel: "master", situation: "employed", searchingFor: "m1_3", noticePeriod: "m1", inclusiveHints: true, minHourlyUsd: 18 });
    expect(json(p?.schedules)).toEqual(["weekends"]);
    expect(json(p?.companySizes)).toEqual(["startup", "scaleup"]);
    expect(json(p?.minPay)).toEqual({ fulltime: { amount: 36000, period: "YEAR", currency: "EUR" }, hourly: { amount: 18, period: "HOUR", currency: "USD" }, parttime: "undisclosed" });
    // Partial: other answers stay.
    expect(await saveWizardAnswers({ schedules: [] })).toEqual({ ok: true });
    const q = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { seniority: true, schedules: true } });
    expect({ ...q, schedules: json(q?.schedules) }).toEqual({ seniority: "senior", schedules: [] });
    // "Prefiro não dizer" on the hourly minimum clears the engine's hourly floor.
    expect(await saveWizardAnswers({ minPay: { hourly: "undisclosed" } })).toEqual({ ok: true });
    expect((await prisma.proProfile.findUnique({ where: { accountId: id }, select: { minHourlyUsd: true } }))?.minHourlyUsd).toBeNull();
    // Skills (APP-550: up to 50 from the screen, was 10); first spelling wins; only the ones removed there are deleted.
    expect(await saveWizardAnswers({ skills: Array.from({ length: 51 }, (_, i) => `S${i}`) })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ skills: ["Figma", "figma", ...Array.from({ length: 8 }, (_, i) => `Skill ${i}`)] })).toEqual({ ok: true });
    let names = (await prisma.proSkill.findMany({ where: { accountId: id }, select: { name: true } })).map((s) => s.name);
    expect(names).toHaveLength(9);
    expect(names).toContain("Figma");
    // A CV list longer than 10 keeps the skills the screen did not show.
    await prisma.proSkill.createMany({ data: ["CV a", "CV b", "CV c"].map((name) => ({ accountId: id, name })) });
    expect(await saveWizardAnswers({ skills: ["Figma", "SQL"], skillsRemoved: ["Skill 0", "Skill 1", "Skill 2", "Skill 3", "Skill 4", "Skill 5", "Skill 6", "Skill 7"] })).toEqual({ ok: true });
    names = (await prisma.proSkill.findMany({ where: { accountId: id }, select: { name: true } })).map((s) => s.name).sort();
    expect(names).toEqual(["CV a", "CV b", "CV c", "Figma", "SQL"]);
    // Cents and other ISO currencies (QA M4, M5); freelance per hour (M3).
    expect(await saveWizardAnswers({ minPay: { contract: { amount: 42.5, period: "HOUR", currency: "MXN" } } })).toEqual({ ok: true });
    expect((await prisma.proProfile.findUnique({ where: { accountId: id }, select: { minPay: true } }))?.minPay).toEqual({ contract: { amount: 42.5, period: "HOUR", currency: "MXN" } });
    const payload = JSON.stringify(await exportAccount(id));
    expect(payload).toContain('"seniority":"senior"');
    expect(payload).toContain('"minPay":');
    await prisma.proSkill.deleteMany({ where: { accountId: id } });
  });

  it("APP-550 · profession, secondary areas with a level, 50 skills; export carries them", async () => {
    const OCC = "8a7f0e7b-3c41-4f3e-9b1a-0f6c2a5d9e11";
    expect(await saveWizardAnswers({ professionEsco: "not-an-id" })).toEqual({ ok: false, error: "invalid" });
    expect(await saveWizardAnswers({ secondaryAreas: Array.from({ length: 6 }, (_, i) => ({ label: `A${i}` })) })).toEqual({ ok: false, error: "invalid" });
    expect(
      await saveWizardAnswers({
        profession: " Product Designer ",
        professionEsco: OCC,
        secondaryAreas: [
          { label: "Gestão de produto", level: "adv", kind: "o", esco: OCC, en: "product manager" },
          { label: "Liderança de equipas", level: "mid" },
          { label: "liderança de equipas", level: "basic" },
        ],
      }),
    ).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: id }, select: { profession: true, professionEsco: true, secondaryAreas: true } });
    expect(p?.profession).toBe("Product Designer");
    expect(p?.professionEsco).toBe(OCC);
    expect(p?.secondaryAreas).toEqual([
      { label: "Gestão de produto", level: "adv", kind: "o", esco: OCC, en: "product manager" },
      { label: "Liderança de equipas", level: "mid", kind: "free" },
    ]);
    // Clearing the profession also clears its ESCO id.
    expect(await saveWizardAnswers({ profession: "", professionEsco: OCC })).toEqual({ ok: true });
    expect(await prisma.proProfile.findUnique({ where: { accountId: id }, select: { profession: true, professionEsco: true } })).toEqual({ profession: null, professionEsco: null });
    expect(await saveWizardAnswers({ skills: Array.from({ length: 50 }, (_, i) => `Skill ${i}`) })).toEqual({ ok: true });
    expect(await prisma.proSkill.count({ where: { accountId: id } })).toBe(50);
    expect(JSON.stringify(await exportAccount(id))).toContain('"secondaryAreas":');
    await prisma.proSkill.deleteMany({ where: { accountId: id } });
  });

  it("APP-546 C · result per kind: each count equals the Vagas fits of that kind; +N elsewhere = matched rows outside the person's work countries", async () => {
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: ["hourly", "fulltime"], workTypeMain: "hourly", workCountries: ["PT"], visaNeed: null, relocate: "no" } });
    const r = await wizardResult("pt");
    const rows = await allJobsForAccount(id, "pt", { scored: true, world: true });
    const fits = forYouCandidates(rows);
    expect(r?.count).toBe(fits.length);
    expect(r?.main).toBe("hourly");
    expect(r?.kinds.map((k) => k.kind)).toEqual(["hourly", "fulltime"]);
    for (const k of r?.kinds ?? []) {
      expect(k.count).toBe(fits.filter((j) => (jobWorkTypes(j) ?? []).includes(k.kind)).length);
    }
    // Top 3: the principal kind first, completed with the other fits when it has fewer than 3 (QA M1).
    const ofMain = fits.filter((j) => (jobWorkTypes(j) ?? []).includes("hourly"));
    expect(r?.jobs.map((j) => j.slug)).toEqual([...ofMain, ...fits.filter((j) => !ofMain.includes(j))].slice(0, 3).map((j) => j.slug));
    // "+N noutro visto" (QA M2): same base as the count (role-matched, of that kind), only the eligibility differs.
    const outside = rows.filter((j) => j.matched && j.elig?.status !== "no" && j.fit?.eligible === false);
    for (const k of r?.kinds ?? []) expect(k.elsewhere).toBe(outside.filter((j) => (jobWorkTypes(j) ?? []).includes(k.kind)).length);
    // Alerts: paid can choose; the frequency is read back.
    expect(r?.alerts.can).toBe(true);
    user.paid = false;
    expect((await wizardResult("pt"))?.alerts.can).toBe(false);
    user.paid = true;
    await prisma.proProfile.update({ where: { accountId: id }, data: { workTypes: [], workTypeMain: null, workCountries: [] } });
  });

  it("02/12 · more than 80 Worldwide fits: the wizard total equals the reachable list (no 80 cap)", async () => {
    // A Portuguese driver, on-site only (QA persona C): the local world copy has ~1 000 driver roles for this scope.
    await prisma.proProfile.update({ where: { accountId: id }, data: { profession: "Motorista", targetRoles: ["domain_expert"], targetTitles: [], secondaryAreas: [], workplaces: ["ONSITE"], workTypes: [], workTypeMain: null, workCountries: ["PT"], relocate: null, nationalities: ["PT"], country: "PT", seniority: null } });
    const r = await wizardResult("pt");
    const rows = await allJobsForAccount(id, "pt", { scored: true, world: true });
    const fits = forYouCandidates(rows);
    const world = fits.filter((j) => j.source === "world").length;
    expect(world).toBeGreaterThan(80);
    expect(r?.count).toBe(fits.length);
    expect(r?.world).toBe(world);
    // Every fit is a row of the list (reachable with "Mostrar mais"), none dropped after a cut.
    const slugs = new Set(rows.map((j) => j.slug));
    expect(fits.every((j) => slugs.has(j.slug))).toBe(true);

    // 02/12 paging: the list sends the first 30 scored Worldwide rows; pages 2 and 3 come from the server's set (page 3
    // after the set expired: recomputed, continued after the cursor). 1 + 2 + 3 = the first 90 of the full set, no repeats.
    const full = rows.filter((j) => j.source === "world" && j.score != null).map((j) => j.slug);
    const first = await allJobsForAccount(id, "pt", { scored: true, world: true, worldPage: true });
    const p1 = first.filter((j) => j.source === "world" && j.score != null).map((j) => j.slug);
    expect(p1).toHaveLength(WORLD_FIT_PAGE);
    expect(first.worldScored?.total).toBe(full.length);
    const p2 = await moreWorldFits(id, "pt", { early: true, cursor: first.worldScored!.next! });
    clearWorldFitPages();
    const p3 = await moreWorldFits(id, "pt", { early: true, cursor: p2.next! });
    const got = [...p1, ...p2.rows.map((j) => j.slug), ...p3.rows.map((j) => j.slug)];
    expect(got).toEqual(full.slice(0, 90));
    expect(new Set(got).size).toBe(90);
    // The first load is light: every unscored row plus 30 scored Worldwide rows, not the whole set.
    expect(first.length).toBe(rows.length - (full.length - WORLD_FIT_PAGE));
    await prisma.proProfile.update({ where: { accountId: id }, data: { profession: null, workplaces: [], workCountries: [], nationalities: [] } });
  });
});
