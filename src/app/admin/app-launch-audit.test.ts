import { beforeEach, describe, expect, it, vi } from "vitest";

// QA 2026-12-07: saving a public launch switch writes one extra audit row with the switch name and old -> new value; the existing
// APP_SETTINGS_UPDATE / intake rows keep their format. The launch cache is expired only when a launch switch moved.
const h = vi.hoisted(() => ({
  audit: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  setAppSetting: vi.fn(),
  expire: vi.fn(),
  revalidatePublicSite: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/admin/app-access", () => ({ requireAppAdmin: async () => ({ adminId: "a1" }) }));
vi.mock("@/lib/admin/app-audit", () => ({ recordAppAdminAudit: h.audit, founderRestoreReasons: [], afterAuditedWrite: vi.fn() }));
vi.mock("@/lib/app/db", () => ({ appDb: vi.fn() }));
vi.mock("@/lib/revalidate", () => ({ revalidatePublicSite: h.revalidatePublicSite }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    appSetting: { findMany: h.findMany, findUnique: h.findUnique },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
  },
}));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, setAppSetting: h.setAppSetting, expirePublicLaunchCache: h.expire };
});

const { saveAppSettings, setIntakeSwitch } = await import("./app-actions");

const form = (on: string[]) => {
  const fd = new FormData();
  for (const f of on) fd.set(f, "on");
  return fd;
};
const fields = () => h.audit.mock.calls.map((c) => [c[2].field, c[2].reason]);

beforeEach(() => {
  for (const f of Object.values(h)) f.mockReset();
});

describe("launch switch audit", () => {
  it("saveAppSettings: turning the launch on adds 'app_public_launch: off -> on' after the usual row", async () => {
    h.findMany.mockResolvedValue([{ key: "app_enabled", value: "true" }, { key: "app_public_launch", value: "false" }]);
    await saveAppSettings(form(["enabled", "publicLaunch"]));
    const rows = fields();
    expect(rows).toContainEqual([undefined, "APP_SETTINGS_UPDATE"]);
    expect(rows.filter(([, r]) => r === "PUBLIC_LAUNCH_SWITCH")).toEqual([["app_public_launch: off -> on", "PUBLIC_LAUNCH_SWITCH"]]);
    expect(h.expire).toHaveBeenCalledTimes(1);
    expect(h.revalidatePublicSite).toHaveBeenCalledTimes(1);
  });
  it("saveAppSettings: both switches moving give two rows; nothing moving gives none and no cache expiry", async () => {
    h.findMany.mockResolvedValue([{ key: "app_enabled", value: "true" }, { key: "app_public_launch", value: "true" }]);
    await saveAppSettings(form([]));
    expect(fields().filter(([, r]) => r === "PUBLIC_LAUNCH_SWITCH").map(([f]) => f)).toEqual(["app_public_launch: on -> off", "app_enabled: on -> off"]);
    h.audit.mockReset();
    h.expire.mockReset();
    h.findMany.mockResolvedValue([{ key: "app_enabled", value: "true" }, { key: "app_public_launch", value: "true" }]);
    await saveAppSettings(form(["enabled", "publicLaunch"]));
    expect(fields().filter(([, r]) => r === "PUBLIC_LAUNCH_SWITCH")).toEqual([]);
    expect(h.audit).toHaveBeenCalled(); // the usual settings row is still written
    expect(h.expire).not.toHaveBeenCalled();
  });
  it("setIntakeSwitch(admissions): pausing open admissions adds 'app_admissions_open: on -> off'; repeating it adds nothing", async () => {
    h.findUnique.mockResolvedValue(null); // never stored: open
    await setIntakeSwitch("admissions", "pause");
    expect(fields().filter(([, r]) => r === "PUBLIC_LAUNCH_SWITCH")).toEqual([["app_admissions_open: on -> off", "PUBLIC_LAUNCH_SWITCH"]]);
    expect(fields()[0][0]).toBe("app_admissions_open"); // the existing row keeps its format
    expect(h.expire).toHaveBeenCalledTimes(1);
    h.audit.mockReset();
    h.findUnique.mockResolvedValue({ value: "false" });
    await setIntakeSwitch("admissions", "pause");
    expect(fields().filter(([, r]) => r === "PUBLIC_LAUNCH_SWITCH")).toEqual([]);
  });
});
