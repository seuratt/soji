import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { wdb } from "./db";
import { gz } from "./store";

/**
 * SEO-21/22/23 against two isolated MySQL databases (soji_d4_main_test + soji_d4_world_test, created with `prisma db push`):
 * the idempotent ALTER steps on a WorldJob table that predates them, the backfill (own text and mirrored TechJob text), and the
 * visa / salary / office-day filters and hub queries.
 */
describe.skipIf(process.env.SOJI_D4_WORLD_TEST !== "1")("Worldwide signals (MySQL)", () => {
  beforeAll(async () => {
    const main = new URL(process.env.DATABASE_URL ?? "");
    const world = new URL(process.env.WORLD_DATABASE_URL ?? "");
    if (main.hostname !== "127.0.0.1" || main.pathname !== "/soji_d4_main_test") throw new Error("Use the isolated soji_d4_main_test database");
    if (world.hostname !== "127.0.0.1" || world.pathname !== "/soji_d4_world_test") throw new Error("Use the isolated soji_d4_world_test database");
    vi.stubEnv("APP_DB", "mysql");
    await wdb().worldJob.deleteMany();
    await prisma.techJob.deleteMany();
  });
  afterAll(async () => { await wdb().worldJob.deleteMany(); await prisma.techJob.deleteMany(); vi.unstubAllEnvs(); });

  it("adds the new columns and index once to a table that predates them", async () => {
    const db = wdb();
    await db.$executeRawUnsafe("DROP INDEX `WorldJob_closedAt_visa_country_idx` ON `WorldJob`");
    await db.$executeRawUnsafe("DROP INDEX `WorldJob_signalsV_idx` ON `WorldJob`");
    for (const c of ["visa", "salaryMin", "salaryMax", "salaryCurrency", "salaryPeriod", "officeDays", "signalsV", "officeDaysMin"]) await db.$executeRawUnsafe(`ALTER TABLE \`WorldJob\` DROP COLUMN \`${c}\``);
    const { runWorldMigrations } = await import("./migrate");
    const first = await runWorldMigrations();
    expect(first.applied).toEqual(["world.WorldJob.visa", "world.WorldJob.salaryMin", "world.WorldJob.salaryMax", "world.WorldJob.salaryCurrency", "world.WorldJob.salaryPeriod", "world.WorldJob.officeDays", "world.WorldJob.signalsV", "world.WorldJob.officeDaysMin", "world.WorldJob_closedAt_visa_country_idx", "world.WorldJob_signalsV_idx"]);
    expect((await runWorldMigrations()).applied).toEqual([]);
  });

  it("backfills old rows, reads mirrored roles' text from TechJob, and filters on the results", async () => {
    const now = new Date("2026-11-28T10:00:00Z");
    const base = { source: "greenhouse", board: "greenhouse:acme", company: "Acme", url: "https://x", location: "London, UK", countries: ["GB"], country: "GB", regions: ",EU,", area: "engineering", lastSeenAt: now, postedAt: now };
    const own = (id: string, workMode: string, text: string) =>
      wdb().worldJob.create({ data: { ...base, externalId: `gh:acme:${id}`, slug: `role-${id}`, title: `Role ${id}`, workMode, descZ: gz(text), words: 300, dedupKey: id } });
    await own("1", "hybrid", "About us.\n\nVisa sponsorship is available.\n\nThe salary range for this role is £70,000 - £90,000.\n\nThis is a hybrid role, 3 days a week in our London office.");
    await own("2", "hybrid", "We sponsor visas.\n\nPlease note that visa sponsorship is not available for this role.\n\nHybrid: 2 days in office.");
    await own("3", "onsite", "Visa sponsorship available\n\n5 days a week in the office.");
    await own("4", "onsite", "Great team. Relocation assistance may be available.");
    await own("6", "onsite", "This is a hybrid role, 2-3 days a week in our London office.");
    await prisma.techJob.create({ data: { externalId: "gh:acme:5", source: "greenhouse", board: "acme", slug: "remote-role-5", company: "Acme", title: "Remote role", url: "https://x", location: "Remote - UK", countries: ["GB"], description: "• Visa sponsorship available\n\nPay: $40 per hour", words: 200, tags: [], lastSeenAt: now } });
    await wdb().worldJob.create({ data: { ...base, externalId: "gh:acme:5", slug: "r-remote-role-5", title: "Remote role", workMode: "remote", descZ: null, techSlug: "remote-role-5", words: 200, dedupKey: "5" } });

    const { backfillWorldSignals, backfillWorldSignalsFor, SIGNALS_VERSION } = await import("./signals");
    let done = false;
    let changed = 0;
    while (!done) { const r = await backfillWorldSignals(2); changed += r.changed; done = r.done; }
    // Role 4 says nothing, so its row is not rewritten.
    expect(changed).toBe(5);
    const byId = Object.fromEntries((await wdb().worldJob.findMany()).map((j) => [j.externalId.split(":")[2], j]));
    expect(byId["1"]).toMatchObject({ visa: "yes", salaryMin: 70000, salaryMax: 90000, salaryCurrency: "GBP", salaryPeriod: "year", officeDays: 3, officeDaysMin: 3 });
    // Labelled on-site but the posting says hybrid: both ends of the range are kept, the work mode is not changed.
    expect(byId["6"]).toMatchObject({ workMode: "onsite", officeDays: 3, officeDaysMin: 2 });
    expect(byId["2"]).toMatchObject({ visa: "no", officeDays: 2, salaryMin: null });
    // An on-site role with 5 office days and no "hybrid" in its text keeps none.
    expect(byId["3"]).toMatchObject({ visa: "yes", officeDays: null });
    expect(byId["4"]).toMatchObject({ visa: null, salaryMin: null, officeDays: null });
    expect(byId["5"]).toMatchObject({ visa: "yes", salaryMin: 40, salaryPeriod: "hour", salaryCurrency: "USD" });
    // Every row carries the version now (role 4 too), so a second run reads nothing.
    expect(Object.values(byId).every((j) => j.signalsV === SIGNALS_VERSION)).toBe(true);
    expect(await backfillWorldSignalsFor(5_000)).toEqual({ read: 0, changed: 0, done: true });

    const { listWorldJobs, worldVisaCountries, worldVisaHub } = await import("./queries");
    expect((await listWorldJobs({ q: "", visa: "yes" }, 1)).total).toBe(3);
    expect((await listWorldJobs({ q: "", salary: true }, 1)).total).toBe(2);
    expect((await listWorldJobs({ q: "", days: "1-2" }, 1)).jobs.map((j) => j.slug)).toEqual(["role-2"]);
    // The filter reads the upper end: "2-3 days" is in "3", not in "1-2".
    expect((await listWorldJobs({ q: "", days: "3" }, 1)).total).toBe(2);
    expect((await listWorldJobs({ q: "", days: "4+" }, 1)).total).toBe(0);
    expect(await worldVisaCountries()).toEqual([{ code: "GB", n: 3 }]);
    const hub = await worldVisaHub("GB");
    expect(hub.total).toBe(3);
    expect(hub.areas).toEqual([{ area: "engineering", n: 3 }]);
    expect(hub.updatedAt?.toISOString()).toBe(now.toISOString());
  });
});
