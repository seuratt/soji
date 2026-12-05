import { describe, expect, it, vi } from "vitest";

// The domain/source rule decides without touching the world database (load review 2026-12-05).
const queryRaw = vi.hoisted(() => vi.fn(async () => [{ country: "FR" }, { country: "FR" }, { country: "FR" }, { country: "FR" }, { country: "FR" }]));
vi.mock("./db", () => ({ wdb: () => ({ $queryRawUnsafe: queryRaw }), worldEnabled: () => true }));

describe("worldEmployerCountry", () => {
  it("never queries when the source or domain decides; queries a board once", async () => {
    const { worldEmployerCountry } = await import("./queries");
    expect(await worldEmployerCountry({ source: "usajobs", board: "usajobs", url: "https://usajobs.gov/1", applyUrl: null })).toBe("US");
    expect(await worldEmployerCountry({ source: "greenhouse", board: "acme", url: "https://karriere.acme.de/1", applyUrl: null })).toBe("DE");
    expect(queryRaw).not.toHaveBeenCalled();
    const job = { source: "greenhouse", board: "acme", url: "https://boards.greenhouse.io/acme/jobs/1", applyUrl: null };
    expect(await worldEmployerCountry(job)).toBe("FR");
    expect(await worldEmployerCountry(job)).toBe("FR");
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });
});
