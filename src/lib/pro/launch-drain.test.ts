import { beforeEach, describe, expect, it, vi } from "vitest";

const settings = new Map<string, string>();
const rows = [
  { id: "a", email: "a@example.test", locale: "en", accountId: null, wave: 1, seat: 1, confirmedAt: new Date("2026-11-20T10:00:00Z"), consentAt: new Date("2026-11-20T10:00:00Z"), confirmedBy: null },
  { id: "b", email: "b@example.test", locale: "pt", accountId: null, wave: 1, seat: 2, confirmedAt: new Date("2026-11-20T10:00:00Z"), consentAt: new Date("2026-11-20T10:00:00Z"), confirmedBy: null },
  { id: "c", email: "c@example.test", locale: "es", accountId: null, wave: 2, seat: 1, confirmedAt: new Date("2026-11-20T10:00:00Z"), consentAt: new Date("2026-11-20T10:00:00Z"), confirmedBy: null },
];

vi.mock("@/lib/prisma", () => ({
  prisma: {
    appSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null),
      upsert: async ({ where, create, update }: { where: { key: string }; create: { value: string }; update: { value: string } }) =>
        void settings.set(where.key, settings.has(where.key) ? update.value : create.value),
      update: async ({ where, data }: { where: { key: string }; data: { value: string } }) => void settings.set(where.key, data.value),
    },
  },
}));
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    proWaitlist: {
      findMany: async () => rows,
      findUnique: async ({ where }: { where: { id: string } }) => rows.find((r) => r.id === where.id) ?? null,
      update: async () => ({}),
    },
    academyLearner: { findFirst: async () => null },
  }),
}));

import { LAUNCH_DRAIN_KEY, LAUNCH_SENT_KEY, drainLaunchMail, startLaunchDrain } from "./launch-mail";

describe("drainLaunchMail (send to everyone left)", () => {
  beforeEach(() => settings.clear());

  it("does nothing until Pedro presses the button", async () => {
    const send = vi.fn(async () => ({ ok: true as const, provider: "brevo" as const }));
    expect(await drainLaunchMail(2, send)).toEqual({ launchSent: 0, launchFailed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends in batches, never twice, then marks itself done", async () => {
    const to: string[] = [];
    const send = vi.fn(async (m: { to: string }) => (to.push(m.to), { ok: true as const, provider: "brevo" as const }));
    await startLaunchDrain();
    expect(await drainLaunchMail(2, send)).toEqual({ launchSent: 2, launchFailed: 0 });
    expect(await drainLaunchMail(2, send)).toEqual({ launchSent: 1, launchFailed: 0 });
    expect(settings.get(LAUNCH_DRAIN_KEY)).toBe("on");
    expect(await drainLaunchMail(2, send)).toEqual({ launchSent: 0, launchFailed: 0 });
    expect(settings.get(LAUNCH_DRAIN_KEY)).toBe("done");
    expect(to.sort()).toEqual(["a@example.test", "b@example.test", "c@example.test"]);
    expect(JSON.parse(settings.get(LAUNCH_SENT_KEY)!).sent).toHaveLength(3);
  });
});
