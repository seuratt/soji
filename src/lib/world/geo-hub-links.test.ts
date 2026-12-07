import { beforeEach, describe, expect, it, vi } from "vitest";

// Cross-links into the hubs (QA B 2026-12-05): a link only while the switch is on and the snapshot has roles there.
const appSetting = vi.hoisted(() => ({ findUnique: vi.fn() }));
const readSnapshot = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { appSetting } }));
vi.mock("./db", () => ({ worldEnabled: () => true, wdb: () => ({}) }));
vi.mock("./queries", () => ({ readSnapshot }));

const snaps: Record<string, unknown> = {
  facets: { countryAll: [{ code: "PT", n: 20_000 }, { code: "VA", n: 60_000 }, { code: "LU", n: 0 }] },
  worldCities: { lisbon: { n: 300, ids: ["a"] }, porto: { n: 0, ids: [] } },
};

describe("hub cross-links", () => {
  beforeEach(async () => {
    (await import("./geo-hubs")).resetWorldNavCache();
    appSetting.findUnique.mockReset();
    readSnapshot.mockReset();
    readSnapshot.mockImplementation(async (name: string, fallback: unknown) => snaps[name] ?? fallback);
  });

  it("gives no link while the switch is off", async () => {
    appSetting.findUnique.mockResolvedValue(null);
    const { countryHubLink, cityHubLink } = await import("./geo-hubs");
    expect(await countryHubLink("PT")).toBeNull();
    expect(await cityHubLink("lisbon")).toBeNull();
  });

  it("links only to hubs that have roles and are not guarded", async () => {
    appSetting.findUnique.mockResolvedValue({ value: "true" });
    const { countryHubLink, cityHubLink } = await import("./geo-hubs");
    expect(await countryHubLink("PT")).toBe("/jobs/worldwide/country/portugal");
    expect(await countryHubLink("VA")).toBeNull(); // above the guard cap
    expect(await countryHubLink("LU")).toBeNull(); // no roles
    expect(await cityHubLink("lisbon")).toBe("/jobs/worldwide/city/lisbon");
    expect(await cityHubLink("porto")).toBeNull();
  });

  it("never throws when the world database is away", async () => {
    appSetting.findUnique.mockResolvedValue({ value: "true" });
    readSnapshot.mockRejectedValue(new Error("down"));
    const { countryHubLink, cityHubLink } = await import("./geo-hubs");
    expect(await countryHubLink("PT")).toBeNull();
    expect(await cityHubLink("lisbon")).toBeNull();
  });
});
