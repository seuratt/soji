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
  return { AppAccessError, currentAccess: async () => ({ account: user.id ? { id: user.id, locale: "pt", name: "QA", email: `${user.id}@example.test` } : null, ent: { can: () => true } }), requireFeature: async () => ({ account: { id: user.id, locale: "pt", name: "QA", email: `${user.id}@example.test` } }) };
});

import { ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { checkCvDraft, deleteVersion, importCvDraft, updateVersion } from "./app-cv";
import { ensureCvFromProfile } from "@/lib/app/base-cv";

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

  it("CV Studio: a valid document repairs a stored one that no longer matches the schema (was refused while facts were locked)", async () => {
    const broken = await prisma.cvVersion.create({ data: { accountId: account, label: "Broken", source: "BASE", locale: "en", doc: { experience: "not a list" } } });
    const good = { headline: "QA", summary: "", experience: [], education: [], skills: ["SQL"], languages: [], certifications: [], links: [] };
    expect(await updateVersion(broken.id, { doc: good as never })).toMatchObject({ ok: true });
    expect((await prisma.cvVersion.findUnique({ where: { id: broken.id } }))?.doc).toEqual(good);
    // an invalid document is still refused
    expect(await updateVersion(broken.id, { doc: { experience: "x" } as never })).toEqual({ ok: false, error: "invalid" });
  });

  it("CV Studio (Pedro 14/12): saves changed facts and the CV's own contact block", async () => {
    const cv = await prisma.cvVersion.create({ data: { accountId: account, label: "Facts", source: "BASE", locale: "en", doc } });
    const changed = { ...doc, name: undefined, experience: [{ company: "New Co", title: "Lead", start: "2020-01", end: "Present", bullets: ["Shipped it"] }], education: [{ institution: "School", degree: "BA" }] };
    expect(await updateVersion(cv.id, { doc: changed as never, contact: { name: "QA P.", phone: "+351 900 000 000", email: "not-an-email" } })).toMatchObject({ ok: true });
    const row = await prisma.cvVersion.findUnique({ where: { id: cv.id } });
    expect((row?.doc as { experience: { company: string }[] }).experience[0]!.company).toBe("New Co");
    // cleaned like the CV Review: a bad e-mail is dropped, the rest kept
    expect(row?.contact).toEqual({ name: "QA P.", phone: "+351 900 000 000" });
  });

  it("CV Studio check: scores the unsaved draft, stores nothing, refuses another account's CV", async () => {
    const cv = await prisma.cvVersion.create({ data: { accountId: account, label: "Draft", source: "BASE", locale: "en", doc } });
    const draft = { headline: "Data annotator", summary: "Remote annotator.", experience: [{ company: "A", title: "Annotator", start: "2021-01", end: "Present", bullets: ["Labelled 20,000 images", "Reviewed 500 tasks a week", "Trained 4 new annotators"] }], education: [], skills: ["Python"], languages: [], certifications: [], links: [] };
    const r = await checkCvDraft(cv.id, { doc: draft as never, contact: { name: "QA" } });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(typeof r.score).toBe("number");
      expect(r.findings.every((f) => typeof f.section === "string")).toBe(true);
    }
    expect((await prisma.cvVersion.findUnique({ where: { id: cv.id } }))?.doc).toEqual(doc);
    const theirs = await prisma.cvVersion.create({ data: { accountId: other, label: "Not mine", source: "BASE", locale: "en", doc } });
    expect(await checkCvDraft(theirs.id, { doc: draft as never, contact: {} })).toEqual({ ok: false, error: "not_found" });
  });

  it("models + colours (14/12): saves template and accent, refuses unknown ones, duplicate keeps them", async () => {
    const cv = await prisma.cvVersion.create({ data: { accountId: account, label: "Look", source: "BASE", locale: "en", doc } });
    expect(await updateVersion(cv.id, { template: "sidebar", accent: "teal" })).toMatchObject({ ok: true });
    expect(await updateVersion(cv.id, { accent: "pink" })).toEqual({ ok: false, error: "invalid" });
    expect(await updateVersion(cv.id, { template: "fancy" })).toEqual({ ok: false, error: "invalid" });
    const row = await prisma.cvVersion.findUnique({ where: { id: cv.id } });
    expect([row?.template, row?.accent]).toEqual(["sidebar", "teal"]);
    expect(await updateVersion(cv.id, { accent: null })).toMatchObject({ ok: true });
    expect((await prisma.cvVersion.findUnique({ where: { id: cv.id } }))?.accent).toBeNull();
  });

  it("public CV Studio: a draft from the browser comes in as a new version with its model, colour and contact", async () => {
    const draft = { headline: "Writer", summary: "Remote writer.", experience: [{ company: "Co", title: "Writer", start: "2021-01", end: "Present", bullets: ["Wrote 120 articles"] }], education: [], skills: ["Writing"], languages: [], certifications: [], links: [] };
    const r = await importCvDraft({ label: "From editor", doc: draft as never, template: "banner", accent: "plum", contact: { name: "QA", email: "bad" }, sectionOrder: ["experience", "summary"] });
    expect(r).toMatchObject({ ok: true, id: expect.any(String) });
    const row = await prisma.cvVersion.findUnique({ where: { id: (r as { id: string }).id } });
    expect([row?.accountId, row?.label, row?.source, row?.template, row?.accent]).toEqual([account, "From editor", "MANUAL", "banner", "plum"]);
    expect(row?.contact).toEqual({ name: "QA" });
    expect((row?.sectionOrder as string[]).slice(0, 2)).toEqual(["experience", "summary"]);
    expect(await importCvDraft({ doc: { headline: 3 } as never })).toEqual({ ok: false, error: "invalid" });
    expect(await importCvDraft({ doc: draft as never, accent: "pink" })).toEqual({ ok: false, error: "invalid" });
  });

  it("CV Studio: a CV that only lives in the profile becomes one 'CV base' version, once", async () => {
    const solo = `app530-solo-${randomUUID().slice(0, 8)}`;
    await ensureTestAccounts(solo);
    try {
      const a = { id: solo, name: "Solo", email: `${solo}@example.test`, locale: "pt" };
      expect(await ensureCvFromProfile(a)).toBeNull(); // no role in the profile yet
      await prisma.proExperience.create({ data: { accountId: solo, company: "Acme", title: "Designer", startDate: "2022-01", bullets: ["Did things"] } as never });
      const id = await ensureCvFromProfile(a);
      expect(id).toEqual(expect.any(String));
      expect(await ensureCvFromProfile(a)).toBeNull(); // already has one
      const rows = await prisma.cvVersion.findMany({ where: { accountId: solo } });
      expect(rows.map((r) => [r.source, r.label])).toEqual([["BASE", "CV base · EN"]]);
    } finally {
      await prisma.cvVersion.deleteMany({ where: { accountId: solo } });
      await prisma.proExperience.deleteMany({ where: { accountId: solo } });
    }
  });
});
