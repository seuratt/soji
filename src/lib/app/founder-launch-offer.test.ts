import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Public launch (Pedro 2026-12-07): every new account pays the normal price; only people who already saved a seat keep 19/24 €.
 * So with the launch effective, nothing offers the remaining group-2 seats: not the Plan page invite, not the App "reserve" action,
 * not the site join action. With the launch off, all three behave as before.
 */

const state = vi.hoisted(() => ({ settings: {} as Record<string, string>, row: null as unknown, joined: 0, listed: false, calls: [] as Array<{ email: string; existingOnly?: boolean }>, resent: [] as string[], hang: false, view: "expired" as string }));

vi.mock("@/lib/pro/waitlist", () => ({
  founderRowFor: async () => state.row,
  waitlistState: async () => ({ wave: 2, total: 50, taken: 12, left: 38, price: { month: 2400, year: 24000 } }),
  // Like the real joinWaitlist: with existingOnly, an e-mail not on the list is neither stored nor mailed.
  joinWaitlist: async (i: { email: string; existingOnly?: boolean }) => {
    state.calls.push({ email: i.email, existingOnly: i.existingOnly });
    if (state.hang) return new Promise(() => {}); // a sender that never answers
    if (i.existingOnly && !state.listed) return { mailed: false, found: false };
    state.joined++;
    return { mailed: true, found: state.listed };
  },
  resendConfirmation: async (t: string) => {
    state.resent.push(t);
    if (state.hang) return new Promise(() => {});
    return "sent";
  },
  confirmLink: async () => ({ state: "invalid" }),
  startLink: async () => ({ ok: true }),
  confirmToken: async () => ({ state: "invalid" }),
  leaveWaitlist: async () => false,
  viewToken: async () => ({ state: state.view }),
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
vi.mock("@/lib/rate-limit", () => ({ createRateLimiter: () => ({ check: () => ({ ok: true }) }) }));

const { founderState } = await import("./billing-load");
const { joinWaitlistFromApp } = await import("@/app/actions/app-founder");
const { joinProWaitlist, resendProSeatLink } = await import("@/app/actions/pro-waitlist");
const { launchCopy, appLinks } = await import("@/lib/pro/launch");
const { routing } = await import("@/i18n/routing");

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
  state.listed = false;
  state.calls = [];
  state.resent = [];
  state.hang = false;
  state.view = "expired";
});

const TIMEOUT = Symbol("timeout");
const quick = <T,>(p: Promise<T>) => Promise.race([p, new Promise<typeof TIMEOUT>((r) => setTimeout(() => r(TIMEOUT), 200))]);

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
  it("launch: a new e-mail is refused with 'launched' (App sign-up notice) and nothing is stored or mailed", async () => {
    state.settings = LAUNCH;
    expect(await joinProWaitlist(form(2))).toEqual({
      ok: false,
      error: "launched",
      launch: { text: launchCopy("en").closed, cta: launchCopy("en").signup, href: "/app/register?src=waitlist" },
    });
    expect(await joinWaitlistFromApp()).toEqual({ ok: false, error: "launched" });
    expect(state.calls.every((c) => c.existingOnly)).toBe(true);
    expect(state.joined).toBe(0);
  });
  it("launch: someone already on the list gets a fresh link, and the site answer is the same as for a new e-mail", async () => {
    state.settings = LAUNCH;
    const fresh = await joinProWaitlist(form(3));
    state.listed = true;
    expect(await joinProWaitlist(form(4))).toEqual(fresh);
    expect(await joinWaitlistFromApp()).toEqual({ ok: true });
    expect(state.joined).toBe(2);
  });
  it("launch: the notice is in every site language and points to that language's App sign-up", async () => {
    state.settings = LAUNCH;
    for (const l of routing.locales) {
      const fd = form(5);
      fd.set("locale", l);
      const r = await joinProWaitlist(fd);
      expect(r, l).toEqual({ ok: false, error: "launched", launch: { text: launchCopy(l).closed, cta: launchCopy(l).signup, href: appLinks(l, "waitlist").signup } });
      expect(launchCopy(l).closed.length, l).toBeGreaterThan(20);
    }
  });
  it("launch: the answer does not wait for the lookup or the e-mail (a sender that never answers still gets it at once)", async () => {
    state.settings = LAUNCH;
    state.hang = true;
    state.listed = true;
    const r = await quick(joinProWaitlist(form(7)));
    expect(r).toEqual({ ok: false, error: "launched", launch: { text: launchCopy("en").closed, cta: launchCopy("en").signup, href: "/app/register?src=waitlist" } });
    expect(state.calls).toEqual([{ email: "p7@example.test", existingOnly: true }]); // the work did start
  });
  it("launch saved but not effective: the site form joins as before", async () => {
    state.settings = { ...LAUNCH, app_admissions_open: "false" };
    expect(await joinProWaitlist(form(6))).toEqual({ ok: true });
    expect(state.calls[0].existingOnly).toBeUndefined();
  });
});

describe("new link for an expired confirmation", () => {
  it("off: refused (the button only exists at launch)", async () => {
    expect(await resendProSeatLink("a".repeat(64))).toBe("off");
    expect(state.resent).toEqual([]);
  });
  it("launch: re-sends to the row behind an expired link, without waiting for the e-mail", async () => {
    state.settings = LAUNCH;
    state.hang = true;
    expect(await quick(resendProSeatLink("b".repeat(64)))).toBe("sent");
    expect(state.resent).toEqual(["b".repeat(64)]);
  });
  it("launch: a still-valid, unknown or confirmed link does not renew", async () => {
    state.settings = LAUNCH;
    state.view = "pending";
    expect(await resendProSeatLink("c".repeat(64))).toBe("invalid");
    state.view = "invalid";
    expect(await resendProSeatLink("c".repeat(64))).toBe("invalid");
    state.view = "confirmed";
    expect(await resendProSeatLink("c".repeat(64))).toBe("confirmed");
    expect(state.resent).toEqual([]);
  });
});
