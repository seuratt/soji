import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Public launch (Pedro 2026-12-07): every new account pays the normal price; only people who already saved a seat keep 19/24 €.
 * So with the launch effective, nothing offers the remaining group-2 seats: not the Plan page invite, not the App "reserve" action,
 * not the site join action. With the launch off, all three behave as before.
 */

const state = vi.hoisted(() => ({ settings: {} as Record<string, string>, row: null as unknown, joined: 0 }));

vi.mock("@/lib/pro/waitlist", () => ({
  founderRowFor: async () => state.row,
  waitlistState: async () => ({ wave: 2, total: 50, taken: 12, left: 38, price: { month: 2400, year: 24000 } }),
  joinWaitlist: async () => {
    state.joined++;
    return { mailed: true };
  },
  confirmLink: async () => ({ state: "invalid" }),
  startLink: async () => ({ ok: true }),
  confirmToken: async () => ({ state: "invalid" }),
  leaveWaitlist: async () => false,
  viewToken: async () => ({ state: "invalid" }),
}));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  const s = () => real.parseAppSettings((k) => state.settings[k]);
  return { ...real, getAppSettings: async () => s(), readPublicLaunch: async () => real.publicLaunchLive(s()) };
});
vi.mock("@/lib/app/founder-bonus", () => ({ bonusPromised: () => false, bonusDeadlineText: () => "" }));
vi.mock("@/lib/app/gate", () => ({ appVisible: async () => true }));
vi.mock("@/lib/app/entitlements-server", () => ({ currentAccess: async () => ({ account: { id: "acc", email: "new@example.test", locale: "en" } }) }));
vi.mock("@/lib/academy/session", () => ({ senderIp: async () => "203.0.113.9" }));
vi.mock("@/lib/landing-conversion", () => ({ countLandingConversionFromRequest: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { founderState } = await import("./billing-load");
const { joinWaitlistFromApp } = await import("@/app/actions/app-founder");
const { joinProWaitlist } = await import("@/app/actions/pro-waitlist");

const LAUNCH = { app_public_launch: "true", app_enabled: "true" };
const account = { id: "acc", email: "new@example.test", plan: "FREE", trialEndsAt: null, founderWindowEndsAt: null, timezone: "Europe/Lisbon" };
const plan = (settings: Record<string, string>) => {
  state.settings = settings;
  return founderState(account, "FREE", "en", "en", new Date("2026-12-10T10:00:00Z"), false);
};
const form = (n: number) => {
  const fd = new FormData();
  fd.set("email", `p${n}@example.test`);
  fd.set("consent", "on");
  fd.set("locale", "en");
  return fd;
};

beforeEach(() => {
  state.settings = {};
  state.row = null;
  state.joined = 0;
});

describe("Plan page founder card for an account not on the list", () => {
  it("off: invites to reserve a group-2 seat at 24 € and offers to link a list e-mail", async () => {
    expect(await plan({})).toMatchObject({ invite: true, link: true, text: expect.stringContaining("€24") });
  });
  it("launch: no invite and no seat price; linking a list e-mail used elsewhere stays", async () => {
    expect(await plan(LAUNCH)).toEqual({ text: null, urgent: false, invite: false, link: true, bonus: null });
  });
  it("launch saved but not effective (admissions paused): as off", async () => {
    expect(await plan({ ...LAUNCH, app_admissions_open: "false" })).toMatchObject({ invite: true });
  });
  it("launch: a founder who holds a seat still sees their price", async () => {
    state.row = { id: "r1", email: account.email, wave: 2, seat: 4, confirmedAt: new Date("2026-11-20"), forfeitedAt: null, accountId: null };
    expect(await plan(LAUNCH)).toMatchObject({ text: expect.stringContaining("€24") });
  });
});

describe("founder seat actions", () => {
  it("off: the site form and the App button still join the list", async () => {
    expect(await joinProWaitlist(form(1))).toEqual({ ok: true });
    expect(await joinWaitlistFromApp()).toEqual({ ok: true });
    expect(state.joined).toBe(2);
  });
  it("launch: both refuse and nothing is stored or mailed", async () => {
    state.settings = LAUNCH;
    expect(await joinProWaitlist(form(2))).toEqual({ ok: false, error: "server" });
    expect(await joinWaitlistFromApp()).toEqual({ ok: false, error: "server" });
    expect(state.joined).toBe(0);
  });
});
