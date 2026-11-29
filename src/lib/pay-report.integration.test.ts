import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { generatePayReport, getPayReport, listPayReports } from "./pay-report";

/** SEO-31 against an isolated MySQL: final editions are written once after the month closes; previews never replace them. */
describe.skipIf(process.env.SOJI_D5_REPORT_TEST !== "1")("Pay report (MySQL)", () => {
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/soji_d5_report_test") throw new Error("Use the isolated soji_d5_report_test database");
    await prisma.payReport.deleteMany();
  });
  afterAll(async () => {
    await prisma.payReport.deleteMany();
    vi.unstubAllEnvs();
  });

  it("refuses a final edition while the month is open", async () => {
    expect(await generatePayReport({ month: "2026-11", now: new Date("2026-11-30T23:00:00Z") })).toEqual({ status: "not-closed", month: "2026-11" });
    expect(await getPayReport("2026-11")).toBeNull();
  });

  it("a preview is stored as a preview and then replaced by the final edition", async () => {
    expect((await generatePayReport({ month: "2026-11", now: new Date("2026-11-29T12:00:00Z"), preview: true })).status).toBe("preview");
    expect((await getPayReport("2026-11"))?.preview).toBe(true);
    expect((await generatePayReport({ month: "2026-11", now: new Date("2026-12-01T01:00:00Z") })).status).toBe("created");
    const final = await getPayReport("2026-11");
    expect(final).toMatchObject({ preview: false, asOf: "2026-12-01T01:00:00.000Z" });
  });

  it("a final edition is never rewritten, by the cron or by a preview", async () => {
    expect((await generatePayReport({ month: "2026-11", now: new Date("2026-12-02T00:00:00Z") })).status).toBe("exists");
    // A preview is only for the current month, so it cannot touch a closed month's final edition at all.
    await expect(generatePayReport({ month: "2026-11", now: new Date("2026-12-02T00:00:00Z"), preview: true })).rejects.toThrow(/current month/);
    expect((await getPayReport("2026-11"))?.asOf).toBe("2026-12-01T01:00:00.000Z");
    expect((await listPayReports()).map((r) => r.month)).toContain("2026-11");
  });

  it("older months are refused, whatever the caller asks (F5-2)", async () => {
    expect(await generatePayReport({ month: "2019-01", now: new Date("2026-11-29T13:52:00Z") })).toEqual({ status: "too-late", month: "2019-01" });
    expect(await generatePayReport({ month: "2026-10", now: new Date("2026-11-29T13:52:00Z") })).toEqual({ status: "too-late", month: "2026-10" });
    expect(await generatePayReport({ month: "2026-12", now: new Date("2027-01-09T00:00:00Z") })).toEqual({ status: "too-late", month: "2026-12" });
    expect(await getPayReport("2019-01")).toBeNull();
    await expect(generatePayReport({ month: "2026-10", now: new Date("2026-11-29T13:52:00Z"), preview: true })).rejects.toThrow(/current month/);
  });

  it("two final runs at once write exactly one edition and never overwrite it (F5-8)", async () => {
    const now = new Date("2027-01-01T06:00:00Z");
    const runs = await Promise.all([generatePayReport({ month: "2026-12", now }), generatePayReport({ month: "2026-12", now: new Date(now.getTime() + 5) })]);
    expect(runs.map((r) => r.status).sort()).toEqual(["created", "exists"]);
    const first = await getPayReport("2026-12");
    expect((await generatePayReport({ month: "2026-12", now: new Date("2027-01-02T00:00:00Z") })).status).toBe("exists");
    expect((await getPayReport("2026-12"))?.asOf).toBe(first?.asOf);
  });

  it("previews are refused in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(generatePayReport({ month: "2026-12", preview: true })).rejects.toThrow(/local only/);
    vi.unstubAllEnvs();
  });
});
