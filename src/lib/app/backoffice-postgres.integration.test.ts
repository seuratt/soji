import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MailMessage } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";

/**
 * APP-123..135 on the PostgreSQL backend (local Supabase stack + local MySQL bridge).
 * Run: supabase start; source scripts/local-supabase-env.sh; SOJI_LOCAL_POSTGRES_TEST=1 APP_DB=supabase vitest run <this file>
 */
type Identity = { id: string; email: string };
let operator: Identity | null = null;
let learner: Identity | null = null;
const sent: MailMessage[] = [];

vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("@/lib/academy/session", () => ({ getLearner: vi.fn(async () => learner), revokeAllSessions: vi.fn(), endSession: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (message: MailMessage) => {
    sent.push(message);
    return { ok: true, provider: "dev", id: "local" };
  }),
}));

const mod = async () => ({
  support: await import("./support"),
  external: await import("./support-external"),
  invites: await import("./invitations"),
  accountData: await import("./account-data"),
  inbox: await import("@/lib/admin/support-inbox"),
  supportActions: await import("@/app/admin/support-actions"),
  subscriber: await import("@/app/admin/subscriber-actions"),
  appActions: await import("@/app/admin/app-actions"),
  file: await import("@/lib/admin/subscriber-file"),
  audit: await import("@/lib/admin/app-audit"),
});

describe.skipIf(process.env.SOJI_LOCAL_POSTGRES_TEST !== "1")("backoffice on the PostgreSQL backend", () => {
  const run = randomUUID().slice(0, 8);
  const email = (name: string) => `${name}-${run}@example.test`;
  const operators: Identity[] = [];
  let m: Awaited<ReturnType<typeof mod>>;

  beforeAll(async () => {
    const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (pg.hostname !== "127.0.0.1" || pg.port !== "55479" || !["127.0.0.1", "localhost"].includes(my.hostname)) {
      throw new Error("Use the local Supabase stack and a local MySQL only");
    }
    vi.stubEnv("APP_DB", "supabase");
    m = await mod();
    for (const [name, grants] of [["agent", ["support:operate", "accounts:manage", "billing:write", "pilot:admin"]]] as const) {
      operators.push(await prisma.user.create({
        data: { email: email(name), password: "fixture", appAdminCapabilities: [...grants] }, select: { id: true, email: true },
      }));
    }
  });

  beforeEach(() => { operator = operators[0]; sent.length = 0; });

  afterAll(async () => {
    await sdb().academyLearner.deleteMany({ where: { email: { contains: run } } });
    await sdb().supportExternalRequest.deleteMany({ where: { email: { contains: run } } });
    await sdb().adminAuditOutbox.deleteMany({});
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: operators.map((o) => o.id) } } });
    await prisma.user.deleteMany({ where: { id: { in: operators.map((o) => o.id) } } });
    vi.unstubAllEnvs();
  });

  it("runs a ticket end to end and copies every operator audit receipt to MySQL exactly once", async () => {
    const owner = await sdb().academyLearner.create({ data: { email: email("owner"), name: "Owner", emailVerifiedAt: new Date() }, select: { id: true, email: true } });
    learner = owner;
    const ticket = await m.support.createAccountSupportTicket({ requestKey: randomUUID(), category: "TECHNICAL", subject: "PG subject", body: "Hello from PG" });
    expect(await sdb().supportTicket.findUnique({ where: { id: ticket.id } })).toMatchObject({ accountId: owner.id, status: "NEW" });

    const note = await m.supportActions.applySupportCommand(ticket.id, { requestKey: randomUUID(), expectedVersion: 1, action: "NOTE", body: "Private PG note" });
    expect(note).toEqual({ ok: true, version: 2 });
    const assign = await m.supportActions.applySupportCommand(ticket.id, { requestKey: randomUUID(), expectedVersion: 2, action: "ASSIGN", assigneeId: operators[0].id });
    expect(assign).toEqual({ ok: true, version: 3 });
    const reply = await m.supportActions.applySupportCommand(ticket.id, { requestKey: randomUUID(), expectedVersion: 3, action: "REPLY", body: "PG reply", waitForCustomer: true });
    expect(reply).toEqual({ ok: true, version: 4 });

    expect(await sdb().adminAuditOutbox.count({ where: { accountId: ticket.id } })).toBe(0);
    const audit = await prisma.adminAccessLog.findMany({ where: { accountId: ticket.id, action: "SUPPORT_CHANGE" } });
    expect(audit.map((row) => row.reason).sort()).toEqual(["ASSIGN", "NOTE", "REPLY"]);
    expect(await m.audit.flushAdminAuditOutbox()).toEqual({ copied: 0 });

    const delivery = await sdb().supportDelivery.findFirst({ where: { event: { ticketId: ticket.id } } });
    expect(delivery).toMatchObject({ emailState: "SENT" });
    expect(await sdb().appNotification.count({ where: { accountId: owner.id, kind: "SUPPORT_REPLY" } })).toBe(1);
    expect(sent.at(-1)?.text).not.toContain("PG reply");

    const publicView = await m.support.readAccountSupportTicket(ticket.id);
    expect(publicView.events.map((e) => e.message?.body)).toEqual(["Hello from PG", "PG reply"]);
    const inbox = await m.inbox.readSupportInbox({ view: "all", ticket: ticket.id });
    expect(inbox).toMatchObject({ writable: true, ticket: { id: ticket.id } });
  });

  it("keeps an audit receipt with its write when the MySQL copy fails, and copies it later", async () => {
    const owner = await sdb().academyLearner.create({ data: { email: email("edit"), name: "Before" }, select: { id: true } });
    // A real MySQL refusal of the copy, not a mock.
    await prisma.$executeRawUnsafe(`ALTER TABLE AdminAccessLog ADD CONSTRAINT pg_copy_down CHECK (accountId <> '${owner.id}')`);
    const form = new FormData();
    form.set("id", owner.id);
    form.set("name", "After");
    try {
      await m.subscriber.editSubscriber(form);
    } finally {
      await prisma.$executeRawUnsafe("ALTER TABLE AdminAccessLog DROP CHECK pg_copy_down");
    }
    expect(await sdb().academyLearner.findUnique({ where: { id: owner.id }, select: { name: true } })).toEqual({ name: "After" });
    expect(await sdb().adminAuditOutbox.count({ where: { accountId: owner.id } })).toBe(1);
    expect(await prisma.adminAccessLog.count({ where: { accountId: owner.id, action: "EDIT" } })).toBe(0);
    await m.audit.flushAdminAuditOutbox();
    await m.audit.flushAdminAuditOutbox();
    expect(await prisma.adminAccessLog.count({ where: { accountId: owner.id, action: "EDIT" } })).toBe(1);
    expect(await sdb().adminAuditOutbox.count({ where: { accountId: owner.id } })).toBe(0);
  });

  it("rolls back the App write together with its receipt", async () => {
    const owner = await sdb().academyLearner.create({ data: { email: email("rollback"), name: "Keep" }, select: { id: true } });
    await sdb().$executeRawUnsafe(`ALTER TABLE "AdminAuditOutbox" ADD CONSTRAINT pg_reject_audit CHECK ("accountId" <> '${owner.id}')`);
    try {
      const form = new FormData();
      form.set("id", owner.id);
      form.set("name", "Lost");
      await expect(m.subscriber.editSubscriber(form)).rejects.toThrow();
      expect(await sdb().academyLearner.findUnique({ where: { id: owner.id }, select: { name: true } })).toEqual({ name: "Keep" });
    } finally {
      await sdb().$executeRawUnsafe(`ALTER TABLE "AdminAuditOutbox" DROP CONSTRAINT pg_reject_audit`);
    }
  });

  it("confirms an external request once and keeps it on PostgreSQL", async () => {
    const input = { requestKey: randomUUID(), email: email("guest"), subject: "Lost access", body: "PG external body" };
    expect(await m.external.startExternalSupport(input, "pt", `origin-${run}`)).toBe("WAITING");
    const token = sent.at(-1)?.text.match(/\/confirmar\/([a-zA-Z0-9_-]{43})/)?.[1];
    expect(token).toBeTruthy();
    const [a, b] = await Promise.all([m.external.confirmExternalSupport(token!), m.external.confirmExternalSupport(token!)]);
    const confirmed = a ?? b;
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await sdb().supportTicket.findUnique({ where: { id: confirmed!.ticketId } })).toMatchObject({ accountId: null, externalRequestId: input.requestKey });
    expect(await m.external.readExternalSupportSession(confirmed!.session, confirmed!.ticketId)).toEqual({ id: input.requestKey });
  });

  it("invites a new person into Supabase Auth, who then signs in with the chosen password", async () => {
    const address = email("invitee");
    expect(await m.invites.issueAppInvitation({ email: address.toUpperCase(), name: "Invitee", locale: "pt" })).toMatchObject({ status: "created" });
    const token = sent.at(-1)?.text.match(/\/app\/invite#([a-f0-9]{64})/)?.[1];
    expect(token).toBeTruthy();
    expect(await m.invites.checkAppInvitation(token!)).toBe("setup");
    const password = `Local-${randomUUID()}`;
    const results = await Promise.all([
      m.invites.acceptAppInvitation(token!, password, true), m.invites.acceptAppInvitation(token!, password, true),
    ]);
    expect(results.filter((r) => r === "accepted")).toHaveLength(1);
    const account = await sdb().academyLearner.findUniqueOrThrow({ where: { email: address } });
    expect(account).toMatchObject({ src: "app", emailVerifiedAt: expect.any(Date), authUserId: expect.any(String) });
    const { data: users } = await (await import("@/lib/supabase/admin")).supabaseAdmin().auth.admin.listUsers({ perPage: 200 });
    expect(users.users.filter((u) => u.email === address)).toHaveLength(1);

    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const { data, error } = await anon.auth.signInWithPassword({ email: address, password });
    expect(error).toBeNull();
    expect(data.user?.id).toBe(account.authUserId);
    const invite = await sdb().appInvitation.findUniqueOrThrow({ where: { email: address } });
    expect(await prisma.adminAccessLog.count({ where: { accountId: invite.id, reason: "INVITE_ACCEPTED" } })).toBe(1);
  });

  it("erases an account with its tickets and invitation and scrubs both audit stores", async () => {
    const address = email("erase");
    const owner = await sdb().academyLearner.create({ data: { email: address, name: "Erase", emailVerifiedAt: new Date() }, select: { id: true, email: true } });
    learner = owner;
    const ticket = await m.support.createAccountSupportTicket({ requestKey: randomUUID(), category: "OTHER", subject: "Erase me", body: "x" });
    await m.supportActions.applySupportCommand(ticket.id, { requestKey: randomUUID(), expectedVersion: 1, action: "NOTE", body: "n" });
    await m.invites.issueAppInvitation({ email: address, name: "", locale: "pt" });
    const invite = await sdb().appInvitation.findUniqueOrThrow({ where: { email: address } });
    expect(await prisma.adminAccessLog.count({ where: { accountId: { in: [ticket.id, invite.id] } } })).toBeGreaterThan(0);

    await m.accountData.deleteAccountData(owner.id);
    expect(await sdb().supportTicket.count({ where: { id: ticket.id } })).toBe(0);
    expect(await sdb().appInvitation.count({ where: { id: invite.id } })).toBe(0);
    expect(await prisma.adminAccessLog.count({ where: { accountId: { in: [ticket.id, invite.id] } } })).toBe(0);
    expect(await prisma.adminAccessLog.count({ where: { accountId: { in: ["erased-support-ticket", "erased-app-invite"] }, adminId: operators[0].id } })).toBeGreaterThan(0);
  });

  it("applies the two pilot switches independently on PostgreSQL", async () => {
    const owner = await sdb().academyLearner.create({ data: { email: email("switch"), name: "S", emailVerifiedAt: new Date() }, select: { id: true, email: true } });
    learner = owner;
    try {
      await m.appActions.setIntakeSwitch("admissions", "pause");
      expect(await m.invites.issueAppInvitation({ email: email("blocked"), name: "", locale: "pt" })).toEqual({ status: "paused" });
      await expect(m.support.createAccountSupportTicket({ requestKey: randomUUID(), category: "OTHER", subject: "Still open", body: "x" }))
        .resolves.toMatchObject({ id: expect.any(String) });
      await m.appActions.setIntakeSwitch("admissions", "open");
      await m.appActions.setIntakeSwitch("support", "pause");
      await expect(m.support.createAccountSupportTicket({ requestKey: randomUUID(), category: "OTHER", subject: "Paused", body: "x" }))
        .rejects.toMatchObject({ code: "INTAKE_PAUSED" });
    } finally {
      await m.appActions.setIntakeSwitch("support", "open");
      await m.appActions.setIntakeSwitch("admissions", "open");
    }
  });

  it("shows the account file with invitation and combined audit from both stores", async () => {
    const address = email("file");
    const owner = await sdb().academyLearner.create({ data: { email: address, name: "File" }, select: { id: true } });
    await m.invites.issueAppInvitation({ email: address, name: "", locale: "pt" });
    const file = await m.file.readSubscriberFile(owner.id);
    expect(file).toMatchObject({ canEdit: true, invitation: { state: "SENT" } });
    expect(file.audit.map((row) => row.reason)).toEqual(expect.arrayContaining(["SUBSCRIBER_FILE", "INVITE_ISSUED"]));
  });
});
