import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { countLandingConversion, summarizeLandingConversions } from "./landing-conversion";

const jar = (value?: string) => ({ get: (name: string) => (name === "sj_land" && value !== undefined ? { value } : undefined) });

/** SEO-01 against an isolated MySQL: the daily aggregate increments once per conversion and only with a valid cookie. */
describe.skipIf(process.env.SOJI_LANDING_TEST !== "1")("Landing conversions (MySQL)", () => {
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/soji_landing_test") throw new Error("Use the isolated soji_landing_test database");
    await prisma.landingConversion.deleteMany();
    await prisma.pageHit.deleteMany();
  });
  afterAll(async () => {
    await prisma.landingConversion.deleteMany();
    await prisma.pageHit.deleteMany();
  });

  it("a Worldwide apply after landing on a hub from search adds to hub/organic/apply_world", async () => {
    const now = new Date();
    expect(await countLandingConversion(jar("hub.organic"), "apply_world", now)).toBe(true);
    expect(await countLandingConversion(jar("hub.organic"), "apply_world", now)).toBe(true);
    expect(await countLandingConversion(jar("job-ai.other"), "apply_ai", now)).toBe(true);
    const rows = await prisma.landingConversion.findMany({ orderBy: { event: "asc" } });
    expect(rows.map((r) => [r.landingType, r.source, r.event, r.count])).toEqual([
      ["job-ai", "other", "apply_ai", 1],
      ["hub", "organic", "apply_world", 2],
    ]);
  });

  it("no cookie or a forged cookie counts nothing", async () => {
    expect(await countLandingConversion(jar(), "apply_tech")).toBe(false);
    expect(await countLandingConversion(jar("hub.organic'; DROP TABLE x"), "apply_tech")).toBe(false);
    expect(await prisma.landingConversion.count({ where: { event: "apply_tech" } })).toBe(0);
  });

  it("the admin summary joins conversions with page views of the same type", async () => {
    const day = new Date(new Date().toISOString().slice(0, 10));
    await prisma.pageHit.create({ data: { day, path: "/jobs/category/legal", locale: "pt", source: "organic", country: "BR", count: 40 } });
    const rows = await summarizeLandingConversions(7);
    const hub = rows.find((r) => r.landingType === "hub");
    expect(hub).toMatchObject({ visits: 40, total: 2, events: { apply_world: 2 } });
  });
});
