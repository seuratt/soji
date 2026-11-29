import { beforeEach, describe, expect, it, vi } from "vitest";

const store: { value: string | null } = { value: null };
vi.mock("@/lib/prisma", () => ({
  prisma: { appSetting: { findUnique: vi.fn(async () => (store.value === null ? null : { value: store.value })) } },
}));

import { getExperimentConfig } from "./experiments";

beforeEach(() => {
  store.value = null;
});

describe("experiment switches", () => {
  it("starts e9-hub-titles on at 50 % and everything else off when nothing is stored", async () => {
    const cfg = await getExperimentConfig();
    expect(cfg["e9-hub-titles"]).toEqual({ on: true, split: 50 });
    expect(cfg["e8-job-titles"]).toEqual({ on: false, split: 50 });
  });
  it("lets a stored choice win over the default", async () => {
    store.value = JSON.stringify({ "e9-hub-titles": { on: false, split: 30 }, "e8-job-titles": { on: true, split: 50 } });
    const cfg = await getExperimentConfig();
    expect(cfg["e9-hub-titles"]).toEqual({ on: false, split: 30 });
    expect(cfg["e8-job-titles"]).toEqual({ on: true, split: 50 });
  });
  it("keeps the default for an experiment the stored settings do not mention yet", async () => {
    store.value = JSON.stringify({ "e8-job-titles": { on: true, split: 50 } });
    expect((await getExperimentConfig())["e9-hub-titles"].on).toBe(true);
  });
});
