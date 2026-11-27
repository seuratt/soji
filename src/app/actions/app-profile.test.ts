import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = { account: { id: "acc1" } as { id: string } | null, paid: false };
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: vi.fn(async () => ({ account: state.account, ent: { can: (_f: string, mode: string) => mode === "view" || state.paid } })),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    proProfile: { upsert: vi.fn(async () => ({})), findUnique: vi.fn(async () => null) },
    proExperience: { deleteMany: vi.fn(), createMany: vi.fn() },
    $transaction: vi.fn(async () => []),
  },
}));

import { prisma } from "@/lib/prisma";
import { saveProfileSection } from "./app-profile";

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv("APP_DB", "mysql");
  state.account = { id: "acc1" };
  state.paid = false;
  vi.mocked(prisma.proProfile.upsert).mockClear();
});

describe("saveProfileSection guards (spec §5)", () => {
  it("free plan: country and languages save, paid fields are ignored", async () => {
    const r = await saveProfileSection("eligibility", { country: "pt", languages: [{ code: "pt", level: "native" }], paymentMethods: ["paypal"], workAuth: [] });
    expect(r).toEqual({ ok: true });
    const update = vi.mocked(prisma.proProfile.upsert).mock.calls[0]![0].update as Record<string, unknown>;
    expect(update).toEqual({ country: "PT", languages: [{ code: "pt", level: "native" }] });
  });
  it("free plan: other sections are forbidden and nothing is written", async () => {
    expect(await saveProfileSection("about", { headline: "x" })).toEqual({ ok: false, error: "forbidden" });
    expect(await saveProfileSection("experience", { items: [] })).toEqual({ ok: false, error: "forbidden" });
    expect(prisma.proProfile.upsert).not.toHaveBeenCalled();
  });
  it("paid plan: about saves", async () => {
    state.paid = true;
    expect(await saveProfileSection("about", { headline: "AI rater", summary: "" })).toEqual({ ok: true });
  });
  it("invalid payloads and signed-out", async () => {
    state.paid = true;
    expect(await saveProfileSection("preferences", { targetRoles: ["nope"], minHourlyUsd: null, hoursPerWeek: null, timezones: [], excludedPlatforms: [] })).toMatchObject({ ok: false, error: "invalid", fields: expect.arrayContaining(["targetRoles.0"]) });
    // APP-529 QA I1: the rejected paths come back so the editor marks the field.
    expect(await saveProfileSection("links", { links: [{ type: "other", url: "javascript:alert(1)" }] })).toEqual({ ok: false, error: "invalid", fields: ["links.0.url"] });
    expect(await saveProfileSection("preferences", { targetRoles: [], minHourlyUsd: null, hoursPerWeek: null, timezones: ["a", "b", "c", "d", "e", "f", "g"], excludedPlatforms: [] })).toMatchObject({ error: "invalid", fields: expect.arrayContaining(["timezones"]) });
    state.account = null;
    expect(await saveProfileSection("about", {})).toEqual({ ok: false, error: "signed_out" });
  });
});
