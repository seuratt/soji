import { describe, expect, it, vi } from "vitest";

// The retry lives inside the client extension; this checks the pool default and that the module builds a client.
describe("prisma setup", () => {
  it("adds a small connection limit when DATABASE_URL has none", async () => {
    vi.resetModules();
    process.env.DATABASE_URL = "mysql://u:p@localhost:3306/db";
    const spy = vi.fn();
    vi.doMock("@prisma/client", () => ({ PrismaClient: class { constructor(o: unknown) { spy(o); } $extends() { return this; } } }));
    (globalThis as { prisma?: unknown }).prisma = undefined;
    await import("./prisma");
    expect(spy.mock.calls[0][0]).toEqual({ datasourceUrl: "mysql://u:p@localhost:3306/db?connection_limit=5&pool_timeout=20" });
    vi.doUnmock("@prisma/client");
  });
  it("keeps an explicit connection_limit", async () => {
    vi.resetModules();
    process.env.DATABASE_URL = "mysql://u:p@localhost:3306/db?connection_limit=12";
    const spy = vi.fn();
    vi.doMock("@prisma/client", () => ({ PrismaClient: class { constructor(o: unknown) { spy(o); } $extends() { return this; } } }));
    (globalThis as { prisma?: unknown }).prisma = undefined;
    await import("./prisma");
    expect(spy.mock.calls[0][0]).toEqual({ datasourceUrl: "mysql://u:p@localhost:3306/db?connection_limit=12" });
    vi.doUnmock("@prisma/client");
  });
});
