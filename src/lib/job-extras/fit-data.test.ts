import { describe, expect, it, vi } from "vitest";

/** Q-D2-4: a hybrid/on-site Worldwide role gets no yes/no (the page itself says where the job is, server-side). */
const world = {
  remote: { countries: ["GB"], area: "product", closedAt: null, workMode: "remote", country: "GB" },
  onsite: { countries: ["GB"], area: "product", closedAt: null, workMode: "hybrid", country: "GB" },
};
vi.mock("@/lib/prisma", () => ({ prisma: { job: { findMany: async () => [] } } }));
vi.mock("@/lib/world/db", () => ({
  worldEnabled: () => true,
  wdb: () => ({
    worldJob: {
      findUnique: async ({ where }: { where: { slug: keyof typeof world } }) => world[where.slug] ?? null,
      findMany: async () => [],
    },
  }),
}));

import { jobFit } from "./fit-data";

describe("jobFit for Worldwide roles", () => {
  it("answers yes/no for a remote role", async () => {
    expect(await jobFit("world", "remote", "en", "PT")).toMatchObject({ verdict: "no" });
  });
  it("gives no verdict for a hybrid or on-site role", async () => {
    expect(await jobFit("world", "onsite", "en", "PT")).toMatchObject({ verdict: null });
  });
});
