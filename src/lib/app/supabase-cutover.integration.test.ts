import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword, hashToken, newSecret } from "@/lib/academy/crypto";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";
import { migrateTables, verifyTables } from "../../../scripts/lib/supabase-rehearsal";

vi.mock("@/auth", () => ({ auth: vi.fn(async () => null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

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
  const offered = { email: `offered-${run}@example.test`, token: newSecret() };
  const grantEnd = new Date(Date.now() + 20 * 86_400_000);

  beforeAll(async () => {
    vi.stubEnv("APP_DB", "supabase");
    await prisma.appSetting.upsert({ where: { key: "app_admissions_open" }, create: { key: "app_admissions_open", value: "true" }, update: { value: "true" } });
    const now = new Date();
    await prisma.academyLearner.createMany({ data: [
      { id: verified.id, email: verified.email, name: "Verified", locale: "pt", src: "app", passwordHash: hashPassword(password), emailVerifiedAt: now, proGrantEndsAt: grantEnd },
      { id: unverified.id, email: unverified.email, name: "Unverified", locale: "en", src: "app", passwordHash: hashPassword(password) },
      { id: `d-${run}`, email: `deleted-${run}@deleted.invalid`, name: "", src: null, passwordHash: null, deletedAt: now },
    ] });
    await prisma.appInvitation.create({ data: {
      email: invited.email, locale: "pt", kind: "NEW", delivery: "SENT", attemptedAt: now, expiresAt: new Date(now.getTime() + 86_400_000),
    } });
    // APP-136/137: a running offered PRO and a pending invitation that still holds its offer cross the cutover.
    await prisma.proGrant.create({ data: {
      accountId: verified.id, origin: "ADMIN", reason: "Before cutover", grantedBy: "ops@example.test",
      startsAt: new Date(grantEnd.getTime() - 30 * 86_400_000), endsAt: grantEnd,
    } });
    await prisma.appInvitation.create({ data: {
      email: offered.email, locale: "pt", kind: "NEW", delivery: "SENT", attemptedAt: now, tokenHash: hashToken(offered.token),
      expiresAt: new Date(now.getTime() + 86_400_000), grantState: "OFFERED", grantDays: 30, grantReason: "Pilot guest",
      grantBy: "ops@example.test", grantUntil: new Date(now.getTime() + 86_400_000),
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
    expect((await sdb().academyLearner.findUniqueOrThrow({ where: { id: verified.id } })).proGrantEndsAt).toEqual(grantEnd);
    expect(await sdb().proGrant.findFirst({ where: { accountId: verified.id } })).toMatchObject({ origin: "ADMIN", endsAt: grantEnd });
    expect(await sdb().appInvitation.findUnique({ where: { email: offered.email } })).toMatchObject({ grantState: "OFFERED", grantReason: "Pilot guest" });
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

  it("accepts an invitation issued before the cutover: Supabase Auth user, offered PRO applied, seat kept", async () => {
    const { acceptAppInvitation } = await import("./invitations");
    const { occupiedSeats } = await import("./seats");
    const invite = await sdb().appInvitation.findUniqueOrThrow({ where: { email: offered.email } });
    expect((await occupiedSeats(sdb() as never, new Date(), false)).has(`invite:${invite.id}`)).toBe(true);
    expect(await acceptAppInvitation(offered.token, password, true)).toBe("accepted");
    const account = await sdb().academyLearner.findUniqueOrThrow({ where: { email: offered.email } });
    expect(account.authUserId).toBeTruthy();
    expect(await sdb().proGrant.findFirst({ where: { accountId: account.id } })).toMatchObject({ origin: "INVITE", invitationId: invite.id });
    expect((await sdb().appInvitation.findUniqueOrThrow({ where: { id: invite.id } })).grantState).toBe("APPLIED");
    const seats = await occupiedSeats(sdb() as never, new Date(), false);
    expect([seats.has(account.id), seats.has(`invite:${invite.id}`)]).toEqual([true, false]);
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    expect((await anon.auth.signInWithPassword({ email: offered.email, password })).error).toBeNull();
  });

  it("rolls back to MySQL keeping what was written on Supabase, erasures included, and is idempotent", async () => {
    const { rollbackTables } = await import("../../../scripts/lib/supabase-rollback");
    const { deleteAccountData } = await import("./account-data");
    await deleteAccountData(verified.id); // erased on Supabase after the cutover
    const offeredAccount = await sdb().academyLearner.findUniqueOrThrow({ where: { email: offered.email } });

    const dry: Record<string, unknown>[] = [];
    await rollbackTables((row) => dry.push(row as Record<string, unknown>));
    expect(await prisma.academyLearner.count({ where: { email: offered.email } })).toBe(0); // dry run writes nothing
    expect(dry).toEqual(expect.arrayContaining([expect.objectContaining({ table: "ProGrant", created: 1 })]));

    const done: Record<string, unknown>[] = [];
    await rollbackTables((row) => done.push(row as Record<string, unknown>), { dryRun: false });
    expect(await prisma.academyLearner.findUniqueOrThrow({ where: { email: offered.email } })).toMatchObject({ id: offeredAccount.id, passwordHash: null });
    expect(await prisma.proGrant.findFirst({ where: { accountId: offeredAccount.id } })).toMatchObject({ origin: "INVITE" });
    expect((await prisma.appInvitation.findUniqueOrThrow({ where: { email: offered.email } })).grantState).toBe("APPLIED");
    // The erasure reached MySQL: ticket and grant gone, account anonymised, hash cleared.
    expect(await prisma.supportTicket.count({ where: { accountId: verified.id } })).toBe(0);
    expect(await prisma.proGrant.count({ where: { accountId: verified.id } })).toBe(0);
    expect(await prisma.academyLearner.findUniqueOrThrow({ where: { id: verified.id } })).toMatchObject({ email: `deleted-${verified.id}@deleted.invalid`, passwordHash: null });
    // Signed in on Supabase: the MySQL hash goes, "forgot password" works again from MySQL.
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: unverified.id } })).passwordHash).toBeNull();
    expect(done).toEqual(expect.arrayContaining([expect.objectContaining({ step: "passwords" })]));

    const again: Record<string, unknown>[] = [];
    await rollbackTables((row) => again.push(row as Record<string, unknown>), { dryRun: false });
    for (const row of again.filter((r) => "table" in r)) expect([row.table, row.created ?? 0, row.updated ?? 0, row.deleted ?? 0]).toEqual([row.table, 0, 0, 0]);
  });
});
