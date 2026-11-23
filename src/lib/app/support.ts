import { createHash } from "node:crypto";
import type { Prisma, SupportTicket } from "@prisma/client";
import { z } from "zod";
import { getLearner } from "@/lib/academy/session";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { prisma } from "@/lib/prisma";
import { accountTransaction } from "./account-transaction";
import { appDb, usingAppPostgres } from "./db";
import { supportIntakeGate } from "./settings";
import { canReopenSupportTicket, publicSupportTicketSelect, SUPPORT_CATEGORIES } from "./support-data";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,191}$/);
const uuid = z.string().uuid().transform((value) => value.toLowerCase());
const plainText = (max: number) => z.string().trim().min(1).max(max).refine((value) =>
  [...value].every((c) => c === "\n" || c === "\r" || c === "\t" || (c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127)),
);
const body = plainText(5000);
const subject = plainText(160).refine((value) => !/[\r\n\t]/.test(value));
const category = z.enum(SUPPORT_CATEGORIES);
const context = z.object({ kind: z.enum(["APPLICATION", "MARKET_MATCH", "CV_REQUEST"]), id });
const opening = z.object({
  requestKey: uuid,
  category,
  subject,
  body,
  context: context.optional(),
  previousTicketId: id.optional(),
});
export const externalSupportOpening = z.object({ requestKey: uuid, subject, body }).strict();
const reply = z.object({ requestKey: uuid, body });
const operatorRequest = z.object({ requestKey: uuid, expectedVersion: z.number().int().positive() });
const operatorAction = z.discriminatedUnion("action", [
  operatorRequest.extend({ action: z.literal("REPLY"), body, waitForCustomer: z.boolean() }),
  operatorRequest.extend({ action: z.literal("NOTE"), body }),
  operatorRequest.extend({ action: z.literal("ASSIGN"), assigneeId: id }),
  operatorRequest.extend({ action: z.literal("ESCALATE"), assigneeId: id, body }),
  operatorRequest.extend({ action: z.literal("SET_PRIORITY"), priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]) }),
  operatorRequest.extend({ action: z.literal("RESOLVE"), reason: z.enum(["SOLVED", "CUSTOMER_CONFIRMED", "DUPLICATE", "OUT_OF_SCOPE", "NO_RESPONSE"]) }),
  operatorRequest.extend({ action: z.literal("REOPEN"), reason: z.enum(["FOLLOW_UP", "NEW_INFORMATION", "CLOSED_IN_ERROR"]) }),
]);

type Owner = { kind: "ACCOUNT" | "EXTERNAL"; id: string };
type Writer = Owner | { kind: "OPERATOR"; id: string };
type Tx = Prisma.TransactionClient;

export class SupportError extends Error {
  constructor(public readonly code: "SIGNED_OUT" | "NOT_FOUND" | "CONFLICT" | "RESOLVED" | "INVALID_ASSIGNEE" | "INTAKE_PAUSED") {
    super(code);
  }
}

function ownerWhere(owner: Owner) {
  return owner.kind === "ACCOUNT" ? { accountId: owner.id } : { externalRequestId: owner.id, accountId: null };
}

async function currentOwner(): Promise<Owner> {
  const user = await getLearner();
  if (!user) throw new SupportError("SIGNED_OUT");
  return { kind: "ACCOUNT", id: user.id };
}

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const commandKey = (writer: Writer, key: string) => hash([writer.kind, writer.id, key]);

function assertSameRequest(storedHash: string, requestHash: string) {
  if (storedHash !== requestHash) throw new SupportError("CONFLICT");
}

async function checkContext(
  tx: Pick<Tx, "proApplication" | "weeklyMatch" | "aiCvRequest">,
  accountId: string,
  reference: z.infer<typeof context>,
) {
  const where = { id: reference.id, accountId };
  const select = { id: true };
  const row = reference.kind === "APPLICATION" ? await tx.proApplication.findFirst({ where, select })
    : reference.kind === "MARKET_MATCH" ? await tx.weeklyMatch.findFirst({ where, select })
    : await tx.aiCvRequest.findFirst({ where, select });
  if (!row) throw new SupportError("NOT_FOUND");
}

async function createTicket(tx: Tx, owner: Owner, input: z.infer<typeof opening>) {
  if (!(await supportIntakeGate(tx))) {
    throw new SupportError("INTAKE_PAUSED");
  }
  const now = new Date();
  if (input.context) await checkContext(tx, owner.id, input.context);
  if (input.previousTicketId) {
    const previous = await tx.supportTicket.findFirst({
      where: { ...ownerWhere(owner), id: input.previousTicketId, status: "RESOLVED" },
      select: { resolvedAt: true },
    });
    if (!previous?.resolvedAt) throw new SupportError("NOT_FOUND");
    if (canReopenSupportTicket(previous.resolvedAt, now)) throw new SupportError("CONFLICT");
  }
  return tx.supportTicket.create({
    select: { id: true },
    data: {
      ...ownerWhere(owner), requestKey: input.requestKey, category: input.category, subject: input.subject,
      contextKind: input.context?.kind, contextId: input.context?.id, previousTicketId: input.previousTicketId,
      createdAt: now, lastPublicAt: now, firstUnansweredAt: now,
      events: { create: {
        sequence: 1, kind: "OPEN", actorKind: owner.kind, requestKey: commandKey(owner, input.requestKey),
        requestHash: hash(input), toStatus: "NEW", createdAt: now,
        message: { create: { visibility: "PUBLIC", body: input.body } },
      } },
    },
  });
}

const openingReceipt = {
  id: true, events: { where: { sequence: 1 }, select: { requestHash: true } },
} satisfies Prisma.SupportTicketSelect;

export async function createAccountSupportTicket(raw: unknown) {
  const owner = await currentOwner();
  const input = opening.parse(raw);
  return accountTransaction(owner.id, async (tx) => {
    const existing = await tx.supportTicket.findUnique({
      where: { accountId_requestKey: { accountId: owner.id, requestKey: input.requestKey } },
      select: openingReceipt,
    });
    if (!existing) return createTicket(tx, owner, input);
    assertSameRequest(existing.events[0]?.requestHash ?? "", hash(input));
    return { id: existing.id };
  });
}

/** Caller owns the transaction that verifies and consumes the external credential. */
export function createExternalSupportTicketInTransaction(tx: Tx, verifiedRequestId: string, raw: unknown) {
  const owner: Owner = { kind: "EXTERNAL", id: uuid.parse(verifiedRequestId) };
  return createTicket(tx, owner, { ...externalSupportOpening.parse(raw), category: "ACCOUNT_ACCESS" });
}

/** Obtain this opaque request ID from the server-verified confirmation/session only. */
export async function createVerifiedExternalSupportTicket(verifiedRequestId: string, raw: unknown) {
  const owner: Owner = { kind: "EXTERNAL", id: uuid.parse(verifiedRequestId) };
  const input = { ...externalSupportOpening.parse(raw), category: "ACCOUNT_ACCESS" as const };
  const db = appDb();
  try {
    return await db.$transaction((tx) => createTicket(tx, owner, input));
  } catch (error) {
    const paused = error instanceof SupportError && error.code === "INTAKE_PAUSED";
    if (!paused && (error as { code?: string }).code !== "P2002") throw error;
    const existing = await db.supportTicket.findUnique({
      where: { externalRequestId: owner.id }, select: openingReceipt,
    });
    if (!existing) throw error;
    assertSameRequest(existing.events[0]?.requestHash ?? "", hash(input));
    return { id: existing.id };
  }
}

async function readPublicTicket(owner: Owner, ticketId: string) {
  const parsed = id.safeParse(ticketId);
  if (!parsed.success) throw new SupportError("NOT_FOUND");
  const ticket = await appDb().supportTicket.findFirst({
    where: { ...ownerWhere(owner), id: parsed.data },
    select: publicSupportTicketSelect,
  });
  if (!ticket) throw new SupportError("NOT_FOUND");
  return ticket;
}

export async function listAccountSupportTickets() {
  const owner = await currentOwner();
  return appDb().supportTicket.findMany({
    where: ownerWhere(owner),
    orderBy: [{ lastPublicAt: "desc" }, { id: "desc" }],
    select: { id: true, subject: true, status: true, lastPublicAt: true },
  });
}

export async function readAccountSupportContext(raw: unknown) {
  const owner = await currentOwner();
  const reference = context.safeParse(raw);
  if (!reference.success) throw new SupportError("NOT_FOUND");
  await checkContext(appDb(), owner.id, reference.data);
  return reference.data;
}

export async function readAccountSupportFollowUp(ticketId: string) {
  const owner = await currentOwner();
  const parsed = id.safeParse(ticketId);
  if (!parsed.success) throw new SupportError("NOT_FOUND");
  const previous = await appDb().supportTicket.findFirst({
    where: { ...ownerWhere(owner), id: parsed.data, status: "RESOLVED" },
    select: { id: true, subject: true, category: true, resolvedAt: true },
  });
  if (!previous?.resolvedAt || canReopenSupportTicket(previous.resolvedAt, new Date())) {
    throw new SupportError("NOT_FOUND");
  }
  return previous;
}

export async function readAccountSupportTicket(ticketId: string) {
  return readPublicTicket(await currentOwner(), ticketId);
}

/** The credential's verified request ID scopes the read even when a different ticket ID is submitted. */
export async function readVerifiedExternalSupportTicket(verifiedRequestId: string, ticketId: string) {
  return readPublicTicket({ kind: "EXTERNAL", id: uuid.parse(verifiedRequestId) }, ticketId);
}

function lockedTicket<T>(ticketId: string, owner: Owner | null, apply: (tx: Tx, ticket: SupportTicket) => Promise<T>) {
  const postgres = usingAppPostgres();
  const key = id.parse(ticketId);
  const isOperator = owner === null;
  const accountId = owner?.kind === "ACCOUNT" ? owner.id : null;
  const externalId = owner?.kind === "EXTERNAL" ? owner.id : null;
  return appDb().$transaction(async (tx) => {
    const lock = postgres
      ? await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "SupportTicket" WHERE id = ${key}
          AND (${isOperator} OR "accountId" = ${accountId} OR ("accountId" IS NULL AND "externalRequestId" = ${externalId}))
          FOR UPDATE
        `
      : await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM SupportTicket WHERE id = ${key}
          AND (${isOperator} OR accountId = ${accountId} OR (accountId IS NULL AND externalRequestId = ${externalId}))
          FOR UPDATE
        `;
    if (!lock.length) throw new SupportError("NOT_FOUND");
    const ticket = await tx.supportTicket.findFirst({ where: { id: key, ...(owner && ownerWhere(owner)) } });
    if (!ticket) throw new SupportError("NOT_FOUND");
    return apply(tx, ticket);
  });
}

async function previousCommand(tx: Tx, ticketId: string, requestKey: string, requestHash: string) {
  const event = await tx.supportEvent.findUnique({
    where: { ticketId_requestKey: { ticketId, requestKey } },
    select: { id: true, sequence: true, requestHash: true },
  });
  if (!event) return null;
  assertSameRequest(event.requestHash, requestHash);
  return { eventId: event.id, version: event.sequence };
}

type Event = Pick<Prisma.SupportEventCreateInput, "kind" | "reason" | "assigneeId" | "priority"> & {
  message?: { visibility: "PUBLIC" | "INTERNAL"; body: string };
};

async function appendEvent(
  tx: Tx, ticket: SupportTicket, writer: Writer, requestKey: string, requestHash: string, now: Date,
  event: Event, changes: Prisma.SupportTicketUpdateInput,
) {
  const { message, ...details } = event;
  const updated = await tx.supportTicket.update({
    where: { id: ticket.id }, data: { ...changes, version: { increment: 1 } },
    select: { version: true, status: true },
  });
  const entry = await tx.supportEvent.create({
    data: {
      ...details, ticketId: ticket.id, sequence: updated.version, actorKind: writer.kind,
      operatorId: writer.kind === "OPERATOR" ? writer.id : null,
      requestKey, requestHash, fromStatus: ticket.status, toStatus: updated.status, createdAt: now,
      message: message ? { create: message } : undefined,
    },
    select: { id: true },
  });
  return { eventId: entry.id, version: updated.version };
}

async function replyAsOwner(owner: Owner, ticketId: string, raw: unknown) {
  const input = reply.parse(raw);
  const requestKey = commandKey(owner, input.requestKey);
  const requestHash = hash(input);
  const receipt = await lockedTicket(ticketId, owner, async (tx, ticket) => {
    const previous = await previousCommand(tx, ticket.id, requestKey, requestHash);
    if (previous) return previous;
    const now = new Date();
    if (ticket.status === "RESOLVED" && !canReopenSupportTicket(ticket.resolvedAt, now)) throw new SupportError("RESOLVED");
    return appendEvent(tx, ticket, owner, requestKey, requestHash, now, {
      kind: ticket.status === "RESOLVED" ? "OWNER_REOPEN" : "OWNER_REPLY",
      message: { visibility: "PUBLIC", body: input.body },
    }, {
      status: ticket.assigneeId ? "IN_PROGRESS" : "NEW",
      firstUnansweredAt: ticket.firstUnansweredAt ?? now, lastPublicAt: now, resolvedAt: null,
    });
  });
  return { eventId: receipt.eventId };
}

export async function replyAccountSupportTicket(ticketId: string, raw: unknown) {
  return replyAsOwner(await currentOwner(), ticketId, raw);
}

/** APP-128 must resolve the request ID from the verified, ticket-scoped external session. */
export async function replyVerifiedExternalSupportTicket(verifiedRequestId: string, ticketId: string, raw: unknown) {
  return replyAsOwner({ kind: "EXTERNAL", id: uuid.parse(verifiedRequestId) }, ticketId, raw);
}

export async function readOperatorSupportTicket(ticketId: string, accountId?: string) {
  const access = await requireAppAdmin("support:operate");
  return lockedTicket(ticketId, null, async (tx, ticket) => {
    if (accountId && ticket.accountId !== accountId) throw new SupportError("NOT_FOUND");
    const events = await tx.supportEvent.findMany({
      where: { ticketId: ticket.id }, orderBy: { sequence: "asc" },
      select: {
        id: true, sequence: true, kind: true, actorKind: true, operatorId: true, assigneeId: true,
        fromStatus: true, toStatus: true, priority: true, reason: true, createdAt: true,
        message: { select: { visibility: true, body: true } },
      },
    });
    await recordAppAdminAudit(usingAppPostgres() ? prisma : tx, access, {
      targetId: ticket.id, targetType: "SUPPORT_TICKET", action: "VIEW", reason: "SUPPORT_CONVERSATION",
    });
    return {
      id: ticket.id, accountId: ticket.accountId, externalRequestId: ticket.externalRequestId, category: ticket.category, subject: ticket.subject,
      contextKind: ticket.contextKind, contextId: ticket.contextId, previousTicketId: ticket.previousTicketId,
      status: ticket.status, priority: ticket.priority, assigneeId: ticket.assigneeId, version: ticket.version,
      createdAt: ticket.createdAt, lastPublicAt: ticket.lastPublicAt, firstUnansweredAt: ticket.firstUnansweredAt,
      resolvedAt: ticket.resolvedAt, events,
    };
  });
}

function operatorChange(ticket: SupportTicket, command: z.infer<typeof operatorAction>, now: Date): [Event, Prisma.SupportTicketUpdateInput] {
  switch (command.action) {
    case "REPLY":
      return [{ kind: command.action, message: { body: command.body, visibility: "PUBLIC" } }, {
        status: command.waitForCustomer ? "WAITING_CUSTOMER" : "IN_PROGRESS", lastPublicAt: now, firstUnansweredAt: null,
      }];
    case "NOTE":
      return [{ kind: command.action, message: { body: command.body, visibility: "INTERNAL" } }, {}];
    case "ASSIGN":
      return [{ kind: command.action, assigneeId: command.assigneeId }, {
        assigneeId: command.assigneeId, status: ticket.status === "NEW" ? "IN_PROGRESS" : ticket.status,
      }];
    case "ESCALATE":
      return [{ kind: command.action, assigneeId: command.assigneeId, message: { body: command.body, visibility: "INTERNAL" } }, {
        assigneeId: command.assigneeId, status: "WAITING_TEAM",
      }];
    case "SET_PRIORITY":
      return [{ kind: command.action, priority: command.priority }, { priority: command.priority }];
    case "RESOLVE":
      return [{ kind: command.action, reason: command.reason }, { status: "RESOLVED", resolvedAt: now, firstUnansweredAt: null }];
    case "REOPEN":
      return [{ kind: command.action, reason: command.reason }, { status: "IN_PROGRESS", resolvedAt: null }];
  }
}

export async function updateOperatorSupportTicket(ticketId: string, raw: unknown) {
  const access = await requireAppAdmin("support:operate");
  const input = operatorAction.parse(raw);
  // Operators live in MySQL on every backend: check the assignee before the App transaction.
  const assigneeOk = input.action === "ASSIGN" || input.action === "ESCALATE"
    ? await prisma.user.findUnique({ where: { id: input.assigneeId }, select: { appAdminCapabilities: true } })
      .then((row) => Array.isArray(row?.appAdminCapabilities) && row.appAdminCapabilities.includes("support:operate"))
    : true;
  const writer: Writer = { kind: "OPERATOR", id: access.actor.id };
  const requestKey = commandKey(writer, input.requestKey);
  const { expectedVersion, ...command } = input;
  const requestHash = hash(command);
  const result = await lockedTicket(ticketId, null, async (tx, ticket) => {
    const previous = await previousCommand(tx, ticket.id, requestKey, requestHash);
    if (previous) return previous;
    if (expectedVersion !== ticket.version) throw new SupportError("CONFLICT");
    if (input.action === "REOPEN" && ticket.status !== "RESOLVED") throw new SupportError("CONFLICT");
    if (ticket.status === "RESOLVED" && input.action !== "REOPEN" && input.action !== "NOTE") throw new SupportError("RESOLVED");
    if (!assigneeOk) throw new SupportError("INVALID_ASSIGNEE");
    const now = new Date();
    const [event, patch] = operatorChange(ticket, input, now);
    const receipt = await appendEvent(tx, ticket, writer, requestKey, requestHash, now, event, patch);
    await recordAppAdminAudit(tx, access, {
      targetId: ticket.id, targetType: "SUPPORT_TICKET", action: "SUPPORT_CHANGE", reason: event.reason ?? event.kind,
    });
    if (input.action === "REPLY") {
      await tx.supportDelivery.create({ data: { eventId: receipt.eventId } });
    }
    return receipt;
  });
  await afterAuditedWrite();
  return result;
}
