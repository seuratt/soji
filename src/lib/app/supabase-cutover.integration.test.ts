import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/academy/crypto";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";
import { migrateTables, verifyTables } from "../../../scripts/lib/supabase-rehearsal";

/**
 * Cutover rehearsal, option B (passwords imported). MySQL soji_migration_source → a freshly reset local Supabase.
 * scripts/test-integration.sh resets the stack, creates the source database and sets SOJI_LOCAL_REHEARSAL_TEST=1.
 */
describe.skipIf(process.env.SOJI_LOCAL_REHEARSAL_TEST !== "1")("cutover rehearsal with imported passwords", () => {
  const run = randomUUID().slice(0, 8);
  const password = `Legacy-${run}-password`;
  const verified = { id: `v-${run}`, email: `verified-${run}@example.test` };
  const unverified = { id: `u-${run}`, email: `unverified-${run}@example.test` };
  const invited = { email: `invited-${run}@example.test` };
  const rows: object[] = [];

  beforeAll(async () => {
    vi.stubEnv("APP_DB", "supabase");
    const now = new Date();
    await prisma.academyLearner.createMany({ data: [
      { id: verified.id, email: verified.email, name: "Verified", locale: "pt", src: "app", passwordHash: hashPassword(password), emailVerifiedAt: now },
      { id: unverified.id, email: unverified.email, name: "Unverified", locale: "en", src: "app", passwordHash: hashPassword(password) },
      { id: `d-${run}`, email: `deleted-${run}@deleted.invalid`, name: "", src: null, passwordHash: null, deletedAt: now },
    ] });
    await prisma.appInvitation.create({ data: {
      email: invited.email, locale: "pt", kind: "NEW", delivery: "SENT", attemptedAt: now, expiresAt: new Date(now.getTime() + 86_400_000),
    } });
    await prisma.supportTicket.create({ data: {
      accountId: verified.id, requestKey: randomUUID(), category: "OTHER", subject: "Before cutover",
      events: { create: { sequence: 1, kind: "OPEN", actorKind: "ACCOUNT", requestKey: randomUUID(), requestHash: "h", toStatus: "NEW",
        message: { create: { visibility: "PUBLIC", body: "Copied across" } } } },
    } });
    await migrateTables((row) => rows.push(row));
  });

  it("copies accounts, tickets and invitations with an exact legacy hash and no differences", async () => {
    expect(await verifyTables(() => {})).toBe(0);
    expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({ table: "AcademyLearner", legacyCredentials: 2 })]));
    const source = await prisma.academyLearner.findUniqueOrThrow({ where: { id: verified.id } });
    expect((await sdb().legacyCredential.findUniqueOrThrow({ where: { accountId: verified.id } })).passwordHash).toBe(source.passwordHash);
    expect(await sdb().legacyCredential.count({ where: { accountId: `d-${run}` } })).toBe(0);
    expect(await sdb().appInvitation.count({ where: { email: invited.email } })).toBe(1);
    expect((await sdb().supportMessage.findFirst({ where: { event: { ticket: { accountId: verified.id } } } }))?.body).toBe("Copied across");
  });

  it("is idempotent when the copy runs again", async () => {
    await migrateTables(() => {});
    expect(await verifyTables(() => {})).toBe(0);
  });

  it("keeps the old password working at the first Supabase login, then drops the legacy hash", async () => {
    const { adoptLegacyPassword } = await import("./supabase-auth");
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    expect((await anon.auth.signInWithPassword({ email: verified.email, password })).error).not.toBeNull();

    expect(await adoptLegacyPassword(verified.email, "wrong-password-123")).toBe(false);
    expect(await sdb().legacyCredential.count({ where: { accountId: verified.id } })).toBe(1);
    expect(await adoptLegacyPassword(`nobody-${run}@example.test`, password)).toBe(false);

    expect(await adoptLegacyPassword(verified.email, password)).toBe(true);
    const signIn = await anon.auth.signInWithPassword({ email: verified.email, password });
    expect(signIn.error).toBeNull();
    const account = await sdb().academyLearner.findUniqueOrThrow({ where: { id: verified.id } });
    expect(signIn.data.user?.id).toBe(account.authUserId);
    expect(await sdb().legacyCredential.count({ where: { accountId: verified.id } })).toBe(0);
    expect(await adoptLegacyPassword(verified.email, password)).toBe(false);
    // The verifier treats an adopted credential as complete, not as missing.
    expect(await verifyTables(() => {})).toBe(0);
  });

  it("does not confirm an address that was never verified", async () => {
    const { adoptLegacyPassword } = await import("./supabase-auth");
    expect(await adoptLegacyPassword(unverified.email, password)).toBe(true);
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const signIn = await anon.auth.signInWithPassword({ email: unverified.email, password });
    expect(signIn.error?.code).toBe("email_not_confirmed");
  });
});
