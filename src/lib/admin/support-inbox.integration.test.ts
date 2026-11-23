import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { createAccountSupportTicket, readAccountSupportTicket } from "@/lib/app/support";
import { applySupportCommand } from "@/app/admin/support-actions";
import { readSupportInbox } from "./support-inbox";
import { inboxHref, parseInboxParams } from "./support-inbox-config";

type Identity = { id: string; email: string };
let operator: Identity | null;
let learner: Identity;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("@/lib/academy/session", () => ({ getLearner: vi.fn(async () => learner) }));

describe.skipIf(process.env.SOJI_APP125_MYSQL_TEST !== "1")("APP-125 inbox in isolated MySQL", () => {
  const users: Identity[] = [];
  const owners: Identity[] = [];
  let local = false;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_app125_test" ||
        url.searchParams.has("socket") || process.env.APP_DB !== "mysql") {
      throw new Error("Use only the isolated local soji_app125_test database in MySQL mode");
    }
    local = true;
    for (const [name, grants] of [["Op125", ["support:operate"]], ["Other125", ["support:operate"]], ["Account125", ["accounts:manage"]]] as const) {
      users.push(await prisma.user.create({
        data: { name, email: `${name}@example.test`, password: "synthetic", appAdminCapabilities: [...grants] },
        select: { id: true, email: true },
      }));
    }
    for (const locale of ["pt", "es"]) {
      owners.push(await prisma.academyLearner.create({
        data: { name: `Titular ${locale}`, locale, email: `inbox125-${locale}@example.test`, plan: "FREE" },
        select: { id: true, email: true },
      }));
    }
  });

  beforeEach(() => { operator = users[0]; learner = owners[0]; });

  afterAll(async () => {
    if (!local) return;
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: users.map(({ id }) => id) } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: owners.map(({ id }) => id) } } });
    await prisma.user.deleteMany({ where: { id: { in: users.map(({ id }) => id) } } });
    await prisma.$disconnect();
  });

  const open = (subject: string, category = "ACCOUNT_ACCESS") =>
    createAccountSupportTicket({ requestKey: randomUUID(), subject, category, body: "Mensagem do titular" });

  it("filters and orders the queue in the database and preserves the view in the URL", async () => {
    const first = await open("Email de origem");
    const second = await open("Email de confirmação");
    learner = owners[1];
    const other = await open("Email de suporte", "TECHNICAL");
    await prisma.supportTicket.update({ where: { id: first.id }, data: { firstUnansweredAt: new Date("2026-11-21T10:00:00Z") } });
    await prisma.supportTicket.update({ where: { id: second.id }, data: { firstUnansweredAt: new Date("2026-11-22T10:00:00Z") } });
    const assignment = await applySupportCommand(second.id, { action: "ASSIGN", expectedVersion: 1, requestKey: randomUUID(), assigneeId: users[1].id });
    expect(assignment.ok).toBe(true);
    expect((await readSupportInbox({ q: "EMAIL", locale: "pt" })).rows.map((x) => x.id)).toEqual([first.id, second.id]);
    expect((await readSupportInbox({ q: `SA-${other.id.slice(-8)}`, locale: "es", category: "TECHNICAL" })).rows.map((x) => x.id)).toEqual([other.id]);
    expect((await readSupportInbox({ status: "IN_PROGRESS", category: "ACCOUNT_ACCESS", assignee: users[1].id })).rows.map((x) => x.id)).toEqual([second.id]);
    expect((await readSupportInbox({ view: "unassigned", locale: "pt", q: "origem" })).rows.map((x) => x.id)).toEqual([first.id]);
    expect((await readSupportInbox({ q: "%" })).total).toBe(0);
    const selected = await readSupportInbox({ q: "confirmação", locale: "pt", ticket: second.id });
    expect(selected.ticket?.id).toBe(second.id);
    expect(selected.account).toMatchObject({ locale: "pt", billing: "Sem subscrição", access: "Gratuito" });
    expect(selected.assignable.map(({ id }) => id).sort()).toEqual([users[0].id, users[1].id].sort());
    expect(inboxHref(selected.filters)).toContain("locale=pt");
    expect(inboxHref(selected.filters)).not.toContain("ticket=");
    expect(parseInboxParams({ view: "__proto__", page: "NaN" })).toMatchObject({ view: "needs", page: 1 });
  });

  it("maps stale writes to a recoverable conflict and keeps notes out of the customer's conversation", async () => {
    const ticket = await open("Conversa 125");
    const note = { action: "NOTE", expectedVersion: 1, body: "Nota confidencial 125", requestKey: randomUUID() };
    expect(await applySupportCommand(ticket.id, note)).toEqual({ ok: true, version: 2 });
    expect(await applySupportCommand(ticket.id, note)).toEqual({ ok: true, version: 2 });
    const reply = { action: "REPLY", expectedVersion: 1, body: "Resposta 125", requestKey: randomUUID(), waitForCustomer: true };
    expect(await applySupportCommand(ticket.id, reply)).toEqual({ ok: false, code: "CONFLICT" });
    expect(await applySupportCommand(ticket.id, { ...reply, expectedVersion: 2 })).toEqual({ ok: true, version: 3 });
    expect((await readSupportInbox({ view: "customer", ticket: ticket.id })).ticket?.events.map(({ message }) => message?.body))
      .toEqual(["Mensagem do titular", "Nota confidencial 125", "Resposta 125"]);
    expect((await readAccountSupportTicket(ticket.id)).events.map(({ message }) => message?.body)).toEqual(["Mensagem do titular", "Resposta 125"]);
    expect((await readSupportInbox({ q: "Um assunto inexistente", ticket: "does-not-exist" }))).toMatchObject({ rows: [], requested: true, ticket: null });
  });

  it("guards search, direct selection and writes independently from the dashboard permission", async () => {
    const ticket = await open("Acesso protegido 125");
    operator = null;
    await expect(readSupportInbox({ ticket: ticket.id })).rejects.toThrow("NEXT_REDIRECT");
    operator = users[2];
    await expect(readSupportInbox({ q: ticket.id, ticket: ticket.id })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(applySupportCommand(ticket.id, { action: "NOTE", expectedVersion: 1, requestKey: randomUUID(), body: "Sem acesso" }))
      .rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(await prisma.supportEvent.count({ where: { ticketId: ticket.id } })).toBe(1);
  });
});
