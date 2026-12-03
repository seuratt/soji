import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/test-support/dual-db";
import { monthKey } from "./entitlements";
import { releaseCvCheck, reserveCvCheck } from "./cv-check-quota";

/**
 * APP-529 QA I2 · the free CV check quota is taken atomically, against the local MySQL (never a remote database).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/cv-check-quota.integration.test.ts
 */
const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-529 CV check quota in local MySQL", () => {
  const id = `app529-${randomUUID().slice(0, 12)}`;
  const now = new Date();

  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    await prisma.academyLearner.create({ data: { id, email: `${id}@example.test`, name: "APP-529 test" } });
  });
  afterAll(async () => {
    await prisma.academyLearner.deleteMany({ where: { id } });
  });

  it("five parallel checks on a new month: exactly three get a slot", async () => {
    await prisma.academyLearner.update({ where: { id }, data: { cvChecksMonth: "2000-01", cvChecksUsed: 3 } });
    const r = await Promise.all(Array.from({ length: 5 }, () => reserveCvCheck(id, now)));
    expect(r.filter((x) => x.ok)).toHaveLength(3);
    const row = await prisma.academyLearner.findUniqueOrThrow({ where: { id } });
    expect(row.cvChecksMonth).toBe(monthKey(now));
    expect(row.cvChecksUsed).toBe(3);
  });

  it("two parallel checks with 2 of 3 used: one passes, the count stops at 3", async () => {
    await prisma.academyLearner.update({ where: { id }, data: { cvChecksMonth: monthKey(now), cvChecksUsed: 2 } });
    const r = await Promise.all([reserveCvCheck(id, now), reserveCvCheck(id, now)]);
    expect(r.filter((x) => x.ok)).toHaveLength(1);
    expect(r.find((x) => x.ok)).toMatchObject({ used: 3 });
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id } })).cvChecksUsed).toBe(3);
  });

  it("a check that did not run gives its slot back, never below zero", async () => {
    await prisma.academyLearner.update({ where: { id }, data: { cvChecksMonth: monthKey(now), cvChecksUsed: 3 } });
    await releaseCvCheck(id, now);
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id } })).cvChecksUsed).toBe(2);
    await prisma.academyLearner.update({ where: { id }, data: { cvChecksUsed: 0 } });
    await releaseCvCheck(id, now);
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id } })).cvChecksUsed).toBe(0);
  });
});
