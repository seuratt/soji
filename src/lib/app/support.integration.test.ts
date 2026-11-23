import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { runMigrations } from "@/lib/migrate";
import { deleteAccountData, exportAccount } from "./account-data";
import { deleteAccount as deleteAcademyAccount } from "@/app/actions/academy-auth";
import {
  createAccountSupportTicket, createVerifiedExternalSupportTicket, listAccountSupportTickets,
  readAccountSupportContext, readAccountSupportFollowUp, readAccountSupportTicket,
  readOperatorSupportTicket, readVerifiedExternalSupportTicket, replyAccountSupportTicket,
  replyVerifiedExternalSupportTicket, updateOperatorSupportTicket,
} from "./support";

let learner: { id: string; email: string; locale: string } | null = null;
let operator: { id: string; email: string } | null = null;
vi.mock("@/lib/academy/session", () => ({
  getLearner: vi.fn(async () => learner), revokeAllSessions: vi.fn(), endSession: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));

const opening = () => ({ requestKey: randomUUID(), subject: "Issue title", category: "TECHNICAL", body: "My first message." });
const message = (body: string) => ({ requestKey: randomUUID(), body });
const command = (expectedVersion: number, action: string, fields = {}) => ({
  requestKey: randomUUID(), expectedVersion, action, ...fields,
});
const since = new Date("2026-11-23T12:00:00Z");
const week = 7 * 24 * 60 * 60 * 1000;

describe.skipIf(process.env.SOJI_APP124_MYSQL_TEST !== "1")("APP-124 isolated MySQL", () => {
  let local = false;
  const accounts: NonNullable<typeof learner>[] = [];
  const operators: NonNullable<typeof operator>[] = [];
  const externalIds: string[] = [];

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_app124_test" ||
        url.searchParams.has("socket") || process.env.APP_DB !== "mysql") {
      throw new Error("Use only the isolated local soji_app124_test database in MySQL mode");
    }
    local = true;
    const migration = await runMigrations();
    expect(migration.ok, migration.error).toBe(true);
    for (const [name, plan] of [["one", "FREE"], ["two", "ACTIVE"], ["erase-app", "FREE"], ["erase-academy", "FREE"]]) {
      accounts.push(await prisma.academyLearner.create({
        data: { name, email: `app124-${name}@example.test`, plan }, select: { id: true, email: true, locale: true },
      }));
    }
    for (const [name, grants] of [["agent", ["support:operate"]], ["handoff", ["support:operate"]], ["accounts", ["accounts:manage"]]] as const) {
      operators.push(await prisma.user.create({
        data: { email: `app124-${name}@example.test`, password: "fixture", appAdminCapabilities: [...grants] },
        select: { id: true, email: true },
      }));
    }
  });

  beforeEach(() => { learner = accounts[0]; operator = operators[0]; });

  afterAll(async () => {
    vi.useRealTimers();
    if (!local) return;
    const accountIds = accounts.map((account) => account.id);
    const operatorIds = operators.map((actor) => actor.id);
    await prisma.supportTicket.deleteMany({ where: { OR: [{ accountId: { in: accountIds } }, { externalRequestId: { in: externalIds } }] } });
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: operatorIds } } });
    await prisma.proApplication.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.user.deleteMany({ where: { id: { in: operatorIds } } });
    await prisma.$disconnect();
  });

  it("has additive, idempotent startup migrations", async () => {
    const repeat = await runMigrations();
    expect(repeat.ok, repeat.error).toBe(true);
    expect(repeat.skipped).toEqual(expect.arrayContaining(["SupportTicket", "SupportEvent", "SupportMessage"]));
  });

  it("deduplicates simultaneous openings and replies and rejects reused keys with different content", async () => {
    const input = opening();
    const [first, duplicate] = await Promise.all([createAccountSupportTicket(input), createAccountSupportTicket(input)]);
    expect(first).toEqual(duplicate);
    await expect(createAccountSupportTicket({ ...input, body: "Different." })).rejects.toMatchObject({ code: "CONFLICT" });
    const sent = message("Follow-up.");
    const [a, b] = await Promise.all([replyAccountSupportTicket(first.id, sent), replyAccountSupportTicket(first.id, sent)]);
    expect(a).toEqual(b);
    await expect(replyAccountSupportTicket(first.id, { ...sent, body: "Changed." })).rejects.toMatchObject({ code: "CONFLICT" });
    const ticket = await readOperatorSupportTicket(first.id);
    expect(ticket.events.map((event) => event.sequence)).toEqual([1, 2]);
    expect(ticket.firstUnansweredAt).toEqual(ticket.createdAt);
    expect(await prisma.supportTicket.count({ where: { accountId: accounts[0].id, requestKey: input.requestKey } })).toBe(1);
  });

  it("isolates owners and scoped external requests and checks origin of context", async () => {
    const app = await prisma.proApplication.create({
      data: { accountId: accounts[0].id, title: "Owned context", status: "SAVED", source: "MANUAL" },
    });
    const input = { ...opening(), context: { kind: "APPLICATION", id: app.id } };
    const first = await createAccountSupportTicket(input);
    expect((await readAccountSupportTicket(first.id)).contextId).toBe(app.id);
    learner = accounts[1];
    await expect(createAccountSupportTicket(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const second = await createAccountSupportTicket(opening());
    await expect(readAccountSupportTicket(first.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(replyAccountSupportTicket(first.id, message("Wrong account."))).rejects.toMatchObject({ code: "NOT_FOUND" });
    learner = null;
    await expect(createAccountSupportTicket(opening())).rejects.toMatchObject({ code: "SIGNED_OUT" });
    operator = null;
    await expect(readOperatorSupportTicket(second.id)).rejects.toThrow("NEXT_REDIRECT");
    operator = operators[2];
    await expect(readOperatorSupportTicket(second.id)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(updateOperatorSupportTicket(second.id, command(1, "NOTE", { body: "Forbidden" }))).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");

    const verifiedRequestId = randomUUID();
    externalIds.push(verifiedRequestId);
    const guestData = { requestKey: randomUUID(), subject: "I lost access", body: "Can you help?" };
    const [guest, sameGuest] = await Promise.all([
      createVerifiedExternalSupportTicket(verifiedRequestId, guestData),
      createVerifiedExternalSupportTicket(verifiedRequestId, guestData),
    ]);
    expect(guest).toEqual(sameGuest);
    expect(await readVerifiedExternalSupportTicket(verifiedRequestId, guest.id)).toMatchObject({ category: "ACCOUNT_ACCESS" });
    await expect(readVerifiedExternalSupportTicket(randomUUID(), guest.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readVerifiedExternalSupportTicket(verifiedRequestId, first.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(replyVerifiedExternalSupportTicket(randomUUID(), guest.id, message("Wrong credential."))).rejects.toMatchObject({ code: "NOT_FOUND" });
    await replyVerifiedExternalSupportTicket(verifiedRequestId, guest.id, message("I can wait."));
    learner = accounts[0];
    await expect(readAccountSupportTicket(guest.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await prisma.supportTicket.findUnique({ where: { id: guest.id } })).toMatchObject({ accountId: null });
  });

  it("lists customer summaries by public activity and validates previews against the same owner", async () => {
    const app = await prisma.proApplication.create({
      data: { accountId: accounts[0].id, title: "Help context", status: "SAVED", source: "MANUAL" },
    });
    const context = { kind: "APPLICATION", id: app.id };
    const old = await createAccountSupportTicket({ ...opening(), subject: "Resolved last week" });
    const recent = await createAccountSupportTicket({ ...opening(), subject: "More recent" });
    await prisma.supportTicket.update({ where: { id: old.id }, data: {
      status: "RESOLVED", resolvedAt: new Date(Date.now() - week - 1000), lastPublicAt: since,
    } });
    await prisma.supportTicket.update({ where: { id: recent.id }, data: { lastPublicAt: new Date(since.getTime() + 1000) } });
    const rows = (await listAccountSupportTickets()).filter(({ id }) => id === old.id || id === recent.id);
    expect(rows.map(({ id }) => id)).toEqual([recent.id, old.id]);
    expect(Object.keys(rows[0]).sort()).toEqual(["id", "lastPublicAt", "status", "subject"]);
    await expect(readAccountSupportContext(context)).resolves.toEqual(context);
    await expect(readAccountSupportContext({ kind: "APPLICATION", id: "https://example.test/" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readAccountSupportFollowUp(old.id)).resolves.toMatchObject({ subject: "Resolved last week" });
    await expect(readAccountSupportFollowUp(recent.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    learner = accounts[1];
    expect((await listAccountSupportTickets()).map(({ id }) => id)).not.toContain(recent.id);
    await expect(readAccountSupportContext(context)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readAccountSupportFollowUp(old.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    learner = null;
    await expect(listAccountSupportTickets()).rejects.toMatchObject({ code: "SIGNED_OUT" });
  });

  it("validates text and applies operator transitions without leaking internal notes", async () => {
    await expect(createAccountSupportTicket({ ...opening(), body: "\u0000" })).rejects.toThrow();
    await expect(createAccountSupportTicket({ ...opening(), subject: "two\nlines" })).rejects.toThrow();
    const ticket = await createAccountSupportTicket(opening());
    await expect(updateOperatorSupportTicket(ticket.id, command(1, "ASSIGN", { assigneeId: operators[2].id }))).rejects.toMatchObject({ code: "INVALID_ASSIGNEE" });
    await updateOperatorSupportTicket(ticket.id, command(1, "ASSIGN", { assigneeId: operators[0].id }));
    await updateOperatorSupportTicket(ticket.id, command(2, "SET_PRIORITY", { priority: "HIGH" }));
    await updateOperatorSupportTicket(ticket.id, command(3, "NOTE", { body: "Private note." }));
    await updateOperatorSupportTicket(ticket.id, command(4, "ESCALATE", { assigneeId: operators[1].id, body: "Private handoff." }));
    const escalated = await readOperatorSupportTicket(ticket.id);
    expect(escalated).toMatchObject({ status: "WAITING_TEAM", assigneeId: operators[1].id, priority: "HIGH" });
    expect(escalated.firstUnansweredAt).toEqual(escalated.createdAt);
    expect(escalated.events.filter((event) => event.message?.visibility === "INTERNAL")).toHaveLength(2);
    operator = operators[1];
    await updateOperatorSupportTicket(ticket.id, command(5, "REPLY", { body: "Please confirm.", waitForCustomer: true }));
    expect(await readOperatorSupportTicket(ticket.id)).toMatchObject({ status: "WAITING_CUSTOMER", firstUnansweredAt: null });
    const publicTicket = await readAccountSupportTicket(ticket.id);
    expect(publicTicket.events.map((event) => event.message?.body)).toEqual(["My first message.", "Please confirm."]);
    expect(JSON.stringify(publicTicket)).not.toMatch(/Private|operatorId|requestHash|sequence/);
    await replyAccountSupportTicket(ticket.id, message("Confirmed."));
    expect(await readOperatorSupportTicket(ticket.id)).toMatchObject({
      status: "IN_PROGRESS", assigneeId: operators[1].id, priority: "HIGH", firstUnansweredAt: expect.any(Date),
    });
  });

  it("detects concurrent edits, replays original receipts and rolls back an unsuccessful audit", async () => {
    const ticket = await createAccountSupportTicket(opening());
    const commands = [command(1, "SET_PRIORITY", { priority: "HIGH" }), command(1, "NOTE", { body: "Audit test." })];
    const outcome = await Promise.allSettled(commands.map((change) => updateOperatorSupportTicket(ticket.id, change)));
    expect(outcome.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const failed = outcome.find((result) => result.status === "rejected");
    expect(failed).toMatchObject({ reason: { code: "CONFLICT" } });
    const index = outcome.findIndex((result) => result.status === "fulfilled");
    const winner = outcome[index];
    if (winner.status !== "fulfilled") throw new Error("The operation never committed");
    expect(await updateOperatorSupportTicket(ticket.id, commands[index])).toEqual(winner.value);
    expect(await prisma.adminAccessLog.count({ where: { accountId: ticket.id, targetType: "SUPPORT_TICKET", action: "SUPPORT_CHANGE" } })).toBe(1);
    expect(ticket.id).toMatch(/^[a-z0-9]+$/);
    await prisma.$executeRawUnsafe(`ALTER TABLE AdminAccessLog ADD CONSTRAINT app124_reject_audit CHECK (reason <> 'REPLY' OR accountId <> '${ticket.id}')`);
    try {
      await expect(updateOperatorSupportTicket(ticket.id, command(2, "REPLY", { body: "Will roll back", waitForCustomer: true }))).rejects.toThrow("app124_reject_audit");
      expect(await prisma.supportTicket.findUnique({ where: { id: ticket.id } })).toMatchObject({ version: 2 });
      expect(await prisma.supportEvent.count({ where: { ticketId: ticket.id } })).toBe(2);
      expect(await prisma.supportMessage.count({ where: { body: "Will roll back" } })).toBe(0);
    } finally {
      await prisma.$executeRawUnsafe("ALTER TABLE AdminAccessLog DROP CHECK app124_reject_audit");
    }
  });

  it("reopens just before seven days and permits a linked new ticket at the exact expiry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(since);
      const ticket = await createAccountSupportTicket(opening());
      await updateOperatorSupportTicket(ticket.id, command(1, "RESOLVE", { reason: "SOLVED" }));
      vi.setSystemTime(new Date(+since + week - 1));
      await expect(createAccountSupportTicket({ ...opening(), previousTicketId: ticket.id })).rejects.toMatchObject({ code: "CONFLICT" });
      await replyAccountSupportTicket(ticket.id, message("Still happening."));
      expect(await readAccountSupportTicket(ticket.id)).toMatchObject({ status: "NEW", resolvedAt: null });
      await updateOperatorSupportTicket(ticket.id, command(3, "RESOLVE", { reason: "NO_RESPONSE" }));
      vi.setSystemTime(new Date(+since + week * 2 - 1));
      await expect(replyAccountSupportTicket(ticket.id, message("Too late."))).rejects.toMatchObject({ code: "RESOLVED" });
      learner = accounts[1];
      await expect(createAccountSupportTicket({ ...opening(), previousTicketId: ticket.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
      learner = accounts[0];
      const followUp = await createAccountSupportTicket({ ...opening(), previousTicketId: ticket.id });
      expect(await readAccountSupportTicket(followUp.id)).toMatchObject({ previousTicketId: ticket.id });
      await updateOperatorSupportTicket(ticket.id, command(4, "REOPEN", { reason: "FOLLOW_UP" }));
      expect((await readOperatorSupportTicket(ticket.id)).events.map((event) => event.kind)).toEqual(["OPEN", "RESOLVE", "OWNER_REOPEN", "RESOLVE", "REOPEN"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("exports public text and erases all support data through App and Academy while unlinking audit", async () => {
    for (const [owner, academy] of [[accounts[2], false], [accounts[3], true]] as const) {
      learner = owner;
      const ticket = await createAccountSupportTicket({ ...opening(), body: "Export me." });
      await updateOperatorSupportTicket(ticket.id, command(1, "NOTE", { body: "Exclude private note." }));
      await updateOperatorSupportTicket(ticket.id, command(2, "REPLY", { body: "Export this reply.", waitForCustomer: false }));
      const bundle = await exportAccount(owner.id);
      expect(bundle.supportTickets).toHaveLength(1);
      expect(bundle.supportTickets[0].events.map((event) => event.message?.body)).toEqual(["Export me.", "Export this reply."]);
      expect(JSON.stringify(bundle.supportTickets)).not.toMatch(/Exclude|operatorId|requestHash|requestKey/);
      const events = await prisma.supportEvent.findMany({ where: { ticketId: ticket.id }, select: { id: true } });
      if (academy) await expect(deleteAcademyAccount()).rejects.toThrow("NEXT_REDIRECT");
      else await deleteAccountData(owner.id);
      expect(await prisma.supportTicket.findUnique({ where: { id: ticket.id } })).toBeNull();
      expect(await prisma.supportEvent.count({ where: { ticketId: ticket.id } })).toBe(0);
      expect(await prisma.supportMessage.count({ where: { eventId: { in: events.map((event) => event.id) } } })).toBe(0);
      expect(await prisma.adminAccessLog.count({ where: { accountId: ticket.id } })).toBe(0);
      expect(await prisma.adminAccessLog.count({ where: { accountId: "erased-support-ticket", targetType: "SUPPORT_TICKET" } })).toBeGreaterThanOrEqual(2);
      expect((await exportAccount(owner.id)).supportTickets).toEqual([]);
    }
    expect(await prisma.supportTicket.count({ where: { accountId: accounts[0].id } })).toBeGreaterThan(0);
    expect(await prisma.supportTicket.count({ where: { externalRequestId: { in: externalIds } } })).toBe(1);
  });
});
