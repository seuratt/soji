import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * "Apply through the App" funnel (switch apply_via_app), the App part, against a local database only (MySQL, or the local
 * Supabase with SOJI_TEST_APP_DB=supabase, as in production): accounts from the modal and the job they came for.
 * Run with: SOJI_APPS_MYSQL_TEST=1 [SOJI_TEST_APP_DB=supabase] npx vitest run src/lib/admin/apply-via-app-stats.integration.test.ts
 */
import { assertLocalTestBackends, prisma } from "@/test-support/dual-db";
import { applyAppAccounts } from "./apply-via-app-stats";
import { APPLY_APP_SIGNUP_SRC } from "@/lib/app/apply-app-entry";

const on = process.env.SOJI_APPS_MYSQL_TEST === "1";
const d = on ? describe : describe.skip;
const tag = randomUUID().slice(0, 8);
const ids: string[] = [];

const account = async (o: { src: string | null; job: string | null; createdAt: Date; deleted?: boolean }) => {
  const id = `applyapp-${tag}-${ids.length}`;
  ids.push(id);
  await prisma.academyLearner.create({
    data: { id, email: `${id}@example.test`, name: "Test", signupSrc: o.src, entryJobSlug: o.job, createdAt: o.createdAt, ...(o.deleted ? { deletedAt: new Date() } : {}) },
  });
  return id;
};
const app = (accountId: string, jobSlug: string, status: string) =>
  prisma.proApplication.create({ data: { accountId, jobSlug, title: "Role", status, source: "SITE" } });

d("apply-via-app funnel · App database", () => {
  beforeAll(() => assertLocalTestBackends());
  afterAll(async () => {
    await prisma.proApplication.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
  });

  it("counts accounts from the modal since the date, and the job they came for (saved, applied)", async () => {
    // The window starts in the future so other rows of the local database are not counted.
    const since = new Date("2031-01-01T00:00:00Z");
    const inWindow = new Date("2031-01-05T10:00:00Z");
    const a = await account({ src: APPLY_APP_SIGNUP_SRC, job: `tech:a-${tag}`, createdAt: inWindow });
    const b = await account({ src: APPLY_APP_SIGNUP_SRC, job: `world:b-${tag}`, createdAt: inWindow });
    await account({ src: APPLY_APP_SIGNUP_SRC, job: `tech:c-${tag}`, createdAt: inWindow });
    const other = await account({ src: "apply", job: `tech:a-${tag}`, createdAt: inWindow });
    await account({ src: APPLY_APP_SIGNUP_SRC, job: `tech:old-${tag}`, createdAt: new Date("2030-12-01T00:00:00Z") });
    await account({ src: APPLY_APP_SIGNUP_SRC, job: `tech:gone-${tag}`, createdAt: inWindow, deleted: true });
    await app(a, `tech:a-${tag}`, "SAVED");
    await app(b, `world:b-${tag}`, "APPLIED");
    await app(b, `tech:x-${tag}`, "APPLIED");
    await app(other, `tech:a-${tag}`, "APPLIED");

    expect(await applyAppAccounts(prisma as never, since)).toEqual({ accounts: 3, saved: 2, applied: 1 });
  });

  it("no accounts: zeros without reading applications", async () => {
    expect(await applyAppAccounts(prisma as never, new Date("2040-01-01T00:00:00Z"))).toEqual({ accounts: 0, saved: 0, applied: 0 });
  });
});
