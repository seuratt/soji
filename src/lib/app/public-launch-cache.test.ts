import { beforeEach, describe, expect, it, vi } from "vitest";

// QA 2026-12-07: readPublicLaunch goes through the Next data cache (one tag the admin save expires) and reads the DB directly
// only when there is no Next cache (tests, scripts). The audit field records which launch switch moved.
const h = vi.hoisted(() => ({
  findMany: vi.fn(),
  unstableCache: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { appSetting: { findMany: h.findMany } } }));
vi.mock("next/cache", () => ({ unstable_cache: h.unstableCache, updateTag: h.updateTag, revalidateTag: h.revalidateTag }));

import { PUBLIC_LAUNCH_TAG, PUBLIC_LAUNCH_TTL_S, expirePublicLaunchCache, launchSwitchAuditField, readPublicLaunch } from "./settings";

const rows = (o: Record<string, string>) => Object.entries(o).map(([key, value]) => ({ key, value }));

beforeEach(() => {
  h.findMany.mockReset();
  h.updateTag.mockReset();
  h.revalidateTag.mockReset();
});

describe("readPublicLaunch", () => {
  it("wraps the DB read in unstable_cache with the launch tag and the TTL, and answers from it", async () => {
    h.unstableCache.mockImplementation((fn: () => Promise<boolean>) => fn);
    h.findMany.mockResolvedValue(rows({ app_public_launch: "true", app_enabled: "true" }));
    await expect(readPublicLaunch()).resolves.toBe(true);
    expect(h.unstableCache).toHaveBeenCalledWith(expect.any(Function), [PUBLIC_LAUNCH_TAG], { tags: [PUBLIC_LAUNCH_TAG], revalidate: PUBLIC_LAUNCH_TTL_S });
    expect(h.findMany).toHaveBeenCalledWith({ where: { key: { in: ["app_public_launch", "app_enabled", "app_admissions_open"] } } });
  });

  it("falls back to a direct DB read when the Next cache is not available (outside a request)", async () => {
    h.unstableCache.mockImplementation(() => () => Promise.reject(new Error("Invariant: incrementalCache missing")));
    h.findMany.mockResolvedValue(rows({ app_public_launch: "true", app_enabled: "true", app_admissions_open: "false" }));
    // A fresh module instance so the memoised cache wrapper is rebuilt with the failing implementation.
    vi.resetModules();
    const fresh = await import("./settings");
    await expect(fresh.readPublicLaunch()).resolves.toBe(false); // admissions paused: no launch
    expect(h.findMany).toHaveBeenCalledTimes(1);
  });

  it("is off when the DB read fails", async () => {
    h.unstableCache.mockImplementation((fn: () => Promise<boolean>) => fn);
    h.findMany.mockRejectedValue(new Error("pool"));
    vi.resetModules();
    const fresh = await import("./settings");
    await expect(fresh.readPublicLaunch()).resolves.toBe(false);
  });
});

describe("expirePublicLaunchCache", () => {
  it("expires the launch tag with updateTag (Server Action)", () => {
    expirePublicLaunchCache();
    expect(h.updateTag).toHaveBeenCalledWith(PUBLIC_LAUNCH_TAG);
    expect(h.revalidateTag).not.toHaveBeenCalled();
  });
  it("falls back to revalidateTag, and never throws", () => {
    h.updateTag.mockImplementation(() => {
      throw new Error("only in Server Actions");
    });
    expirePublicLaunchCache();
    expect(h.revalidateTag).toHaveBeenCalledWith(PUBLIC_LAUNCH_TAG, { expire: 0 });
    h.revalidateTag.mockImplementation(() => {
      throw new Error("no store");
    });
    expect(() => expirePublicLaunchCache()).not.toThrow();
  });
});

describe("launchSwitchAuditField", () => {
  it("names the switch and the move, within AdminAccessLog.field (80 chars)", () => {
    expect(launchSwitchAuditField("app_public_launch", false, true)).toBe("app_public_launch: off -> on");
    expect(launchSwitchAuditField("app_enabled", true, false)).toBe("app_enabled: on -> off");
    expect(launchSwitchAuditField("app_admissions_open", true, false)).toBe("app_admissions_open: on -> off");
    for (const k of ["app_public_launch", "app_enabled", "app_admissions_open"] as const) expect(launchSwitchAuditField(k, true, false).length).toBeLessThanOrEqual(80);
  });
});
