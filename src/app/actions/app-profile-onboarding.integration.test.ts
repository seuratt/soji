import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-533 QA · partial profile saves against the local MySQL (never a remote database):
 * - I2: saving the onboarding's step 3 (preferences) and step 4 (eligibility) keeps the fields the onboarding does not
 *   ask about, even when they changed in another tab after the onboarding page was opened.
 * - I1: a language list with the same code twice is refused.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-profile-onboarding.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", paid: true }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({ account: { id: user.id, onboardingStep: 2 }, ent: { can: () => user.paid } }),
}));

import { ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { saveProfileSection } from "./app-profile";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-533 partial profile saves in local MySQL", () => {
  const account = `app533-${randomUUID().slice(0, 12)}`;
  // Supabase has foreign keys from App rows to the account (MySQL does not): the throwaway ids need a row there.
  beforeAll(() => ensureTestAccounts(account));

  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = account;
  });
  afterAll(async () => {
    await prisma.proProfile.deleteMany({ where: { accountId: account } });
  });

  it("keeps timezones, excluded platforms, work authorisation and payment methods changed in another tab", async () => {
    await prisma.proProfile.create({ data: { accountId: account, timezones: ["Europe/Lisbon"], excludedPlatforms: ["outlier"], workAuth: [{ country: "PT", status: "citizen" }], paymentMethods: ["paypal"], country: "PT", languages: [{ code: "en", level: "B2" }] } });
    // Another tab (Perfil) changes them after the onboarding was opened.
    expect(await saveProfileSection("preferences", { targetRoles: [], targetField: null, minHourlyUsd: null, hoursPerWeek: null, timezones: ["America/New_York"], excludedPlatforms: ["mercor"] })).toEqual({ ok: true });
    expect(await saveProfileSection("eligibility", { country: "PT", languages: [{ code: "en", level: "B2" }], workAuth: [{ country: "ES", status: "resident" }], paymentMethods: ["wise"] })).toEqual({ ok: true });
    // The onboarding saves only what it asks.
    expect(await saveProfileSection("preferences", { targetRoles: ["rlhf"], targetField: null, minHourlyUsd: 25, hoursPerWeek: 20 })).toEqual({ ok: true });
    expect(await saveProfileSection("eligibility", { country: "ES", languages: [{ code: "pt", level: "native" }] })).toEqual({ ok: true });
    const p = await prisma.proProfile.findUnique({ where: { accountId: account } });
    expect(p?.timezones).toEqual(["America/New_York"]);
    expect(p?.excludedPlatforms).toEqual(["mercor"]);
    expect(p?.workAuth).toEqual([{ country: "ES", status: "resident" }]);
    expect(p?.paymentMethods).toEqual(["wise"]);
    expect(p?.targetRoles).toEqual(["rlhf"]);
    expect(p?.minHourlyUsd).toBe(25);
    expect(p?.country).toBe("ES");
    expect(p?.languages).toEqual([{ code: "pt", level: "native" }]);
  });

  it("refuses the same language twice", async () => {
    const r = await saveProfileSection("eligibility", { country: "ES", languages: [{ code: "en", level: "B2" }, { code: "EN", level: "C1" }] });
    expect(r).toMatchObject({ ok: false, error: "invalid" });
    expect((await prisma.proProfile.findUnique({ where: { accountId: account } }))?.languages).toEqual([{ code: "pt", level: "native" }]);
  });
});
