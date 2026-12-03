import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-530 · deleting a CV version against the local MySQL (never a remote database): the applications that used it keep
 * existing with no CV (current behaviour, stated in the AlertDialog), versions made from it lose their parent, and
 * another account's version is never touched.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-cv.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return { AppAccessError, currentAccess: async () => ({ account: null }), requireFeature: async () => ({ account: { id: user.id, locale: "pt", name: "QA", email: `${user.id}@example.test` } }) };
});

import { ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { deleteVersion, updateVersion } from "./app-cv";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const doc = { name: "QA", headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [] };

describe.skipIf(!run)("APP-530 delete CV version in local MySQL", () => {
  const account = `app530-${randomUUID().slice(0, 12)}`;
  const other = `app530-other-${randomUUID().slice(0, 8)}`;
  // Supabase has foreign keys from App rows to the account (MySQL does not): the throwaway ids need a row there.
  beforeAll(() => ensureTestAccounts(account, other));

  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = account;
  });
  afterAll(async () => {
    await prisma.proApplication.deleteMany({ where: { accountId: { in: [account, other] } } });
    await prisma.cvVersion.deleteMany({ where: { accountId: { in: [account, other] } } });
  });

  it("leaves the linked applications without a CV and unlinks child versions", async () => {
    const cv = await prisma.cvVersion.create({ data: { accountId: account, label: "QA CV", source: "BASE", locale: "en", doc } });
    const child = await prisma.cvVersion.create({ data: { accountId: account, label: "QA CV · IA", source: "AI_REVIEW", locale: "en", doc, parentId: cv.id } });
    const apps = await Promise.all(
      [1, 2].map((i) => prisma.proApplication.create({ data: { accountId: account, title: `QA role ${i}`, status: "APPLIED", source: "MANUAL", cvVersionId: cv.id } })),
    );

    expect(await deleteVersion(cv.id)).toEqual({ ok: true, id: undefined });

    expect(await prisma.cvVersion.findUnique({ where: { id: cv.id } })).toBeNull();
    const after = await prisma.proApplication.findMany({ where: { id: { in: apps.map((a) => a.id) } } });
    expect(after).toHaveLength(2);
    expect(after.every((a) => a.cvVersionId === null)).toBe(true);
    expect((await prisma.cvVersion.findUnique({ where: { id: child.id } }))?.parentId).toBeNull();
  });

  it("never deletes another account's version", async () => {
    const theirs = await prisma.cvVersion.create({ data: { accountId: other, label: "Not mine", source: "BASE", locale: "en", doc } });
    expect(await deleteVersion(theirs.id)).toEqual({ ok: false, error: "not_found" });
    expect(await prisma.cvVersion.findUnique({ where: { id: theirs.id } })).not.toBeNull();
  });

  it("refuses to save over a stored document that no longer matches the schema (APP-532 D QA M2)", async () => {
    const broken = await prisma.cvVersion.create({ data: { accountId: account, label: "Broken", source: "BASE", locale: "en", doc: { experience: "not a list" } } });
    const good = { headline: "QA", summary: "", experience: [], education: [], skills: ["SQL"], languages: [], certifications: [], links: [] };
    expect(await updateVersion(broken.id, { doc: good as never })).toEqual({ ok: false, error: "damaged" });
    expect((await prisma.cvVersion.findUnique({ where: { id: broken.id } }))?.doc).toEqual({ experience: "not a list" });
  });

  it("still refuses changed facts on a valid stored document", async () => {
    const cv = await prisma.cvVersion.create({ data: { accountId: account, label: "Facts", source: "BASE", locale: "en", doc } });
    const changed = { ...doc, education: [{ institution: "Invented", degree: "PhD" }] };
    expect(await updateVersion(cv.id, { doc: changed as never })).toEqual({ ok: false, error: "invalid" });
  });
});
