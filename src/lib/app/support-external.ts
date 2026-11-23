import { createHmac } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isSupportPilotIntakeOpen, lockSupportPilotIntake } from "@/lib/app/settings";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { appLocale, type AppLocale } from "@/lib/app/copy";
import { createExternalSupportTicketInTransaction, externalSupportOpening } from "@/lib/app/support";
import { sendSupportMail } from "@/lib/app/support-mail";
import {
  rotateSupportLink, secretToken, secretDigest, validSecret, SUPPORT_DRAFT_MS, SUPPORT_LINK_MS, SUPPORT_LINK_COOLDOWN_MS,
} from "@/lib/app/support-external-keys";

const safeEmail = z.string().trim().toLowerCase().max(191).email();
const requestId = z.string().uuid().transform((value) => value.toLowerCase());
const opening = externalSupportOpening.extend({ email: safeEmail });
const access = z.object({ email: safeEmail, reference: z.string().trim().regex(/^(?:SA-)?[a-z0-9]{8}$/i) });
const HOUR = 60 * 60 * 1000;

export type ExternalRequestResult = "WAITING" | "INVALID" | "LIMIT" | "UNAVAILABLE" | "INTAKE_PAUSED";

async function withinSupportRate(email: string, origin: string, now: Date) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Support rate-limit secret missing");
  const window = Math.floor(now.getTime() / HOUR);
  const expiresAt = new Date((window + 1) * HOUR);
  const limits = [
    { dimension: "email", value: email, limit: 4 },
    { dimension: "origin", value: origin, limit: 20 },
    { dimension: "total", value: "", limit: 200 },
  ].map(({ dimension, value, limit }) => ({
    key: createHmac("sha256", secret).update(JSON.stringify(["support", window, dimension, value])).digest("hex"), limit,
  })).sort((a, b) => a.key.localeCompare(b.key));
  return prisma.$transaction(async (tx) => {
    let allowed = true;
    for (const { key, limit } of limits) {
      await tx.$executeRaw`
        INSERT INTO SupportRateBucket (\`key\`, hits, expiresAt) VALUES (${key}, 1, ${expiresAt})
        ON DUPLICATE KEY UPDATE hits = LEAST(hits + 1, 10000)
      `;
      const row = await tx.supportRateBucket.findUniqueOrThrow({ where: { key }, select: { hits: true } });
      if (row.hits > limit) allowed = false;
    }
    return allowed;
  });
}

export async function startExternalSupport(raw: unknown, locale: AppLocale, origin: string): Promise<ExternalRequestResult> {
  if (usingAppPostgres()) return "UNAVAILABLE";
  if (!(await isSupportPilotIntakeOpen())) return "INTAKE_PAUSED";
  const parsed = opening.safeParse(raw);
  if (!parsed.success) return "INVALID";
  const { requestKey, email, subject, body } = parsed.data;
  const existing = await prisma.supportExternalRequest.findUnique({ where: { id: requestKey }, select: { id: true } });
  if (existing) return "WAITING";
  const now = new Date();
  if (!(await withinSupportRate(email, origin, now))) return "LIMIT";
  const token = secretToken();
  const inserted = await prisma.$transaction(async (tx) => {
    if (!(await lockSupportPilotIntake(tx))) return null;
    return tx.supportExternalRequest.createMany({
      data: { id: requestKey, email, locale, subject, body, createdAt: now,
        linkHash: secretDigest(token), lastLinkAt: now, linkExpiresAt: new Date(now.getTime() + SUPPORT_LINK_MS) },
      skipDuplicates: true,
    });
  });
  if (!inserted) return "INTAKE_PAUSED";
  if (!inserted.count) return "WAITING";
  const result = await sendSupportMail(email, locale, { kind: "confirm", token });
  return result.ok ? "WAITING" : "UNAVAILABLE";
}

export async function resendExternalSupport(raw: unknown, origin: string): Promise<ExternalRequestResult> {
  if (usingAppPostgres()) return "UNAVAILABLE";
  if (!(await isSupportPilotIntakeOpen())) return "INTAKE_PAUSED";
  const parsed = requestId.safeParse(raw);
  if (!parsed.success) return "WAITING";
  const now = new Date();
  const draft = await prisma.supportExternalRequest.findFirst({
    where: { id: parsed.data, verifiedAt: null, createdAt: { gt: new Date(now.getTime() - SUPPORT_DRAFT_MS) } },
    select: { id: true, email: true, locale: true, lastLinkAt: true },
  });
  if (!draft) return "WAITING";
  if (draft.lastLinkAt && now.getTime() - draft.lastLinkAt.getTime() < SUPPORT_LINK_COOLDOWN_MS) return "LIMIT";
  if (!(await withinSupportRate(draft.email, origin, now))) return "LIMIT";
  const token = await prisma.$transaction(async (tx) => {
    if (!(await lockSupportPilotIntake(tx))) return undefined;
    return rotateSupportLink(tx, {
      id: draft.id, verifiedAt: null, lastLinkAt: { lte: new Date(now.getTime() - SUPPORT_LINK_COOLDOWN_MS) },
      createdAt: { gt: new Date(now.getTime() - SUPPORT_DRAFT_MS) },
    }, now);
  });
  if (token === undefined) return "INTAKE_PAUSED";
  if (!token) return "WAITING";
  const result = await sendSupportMail(draft.email, appLocale(draft.locale), { kind: "confirm", token });
  return result.ok ? "WAITING" : "UNAVAILABLE";
}

export async function requestExternalSupportAccess(raw: unknown, origin: string): Promise<ExternalRequestResult> {
  if (usingAppPostgres()) return "UNAVAILABLE";
  const parsed = access.safeParse(raw);
  if (!parsed.success) return "INVALID";
  const { email, reference } = parsed.data;
  const now = new Date();
  if (!(await withinSupportRate(email, origin, now))) return "LIMIT";
  const rows = await prisma.supportExternalRequest.findMany({
    where: { email, verifiedAt: { not: null }, ticketId: { endsWith: reference.slice(-8).toLowerCase() } },
    take: 2, select: { id: true, locale: true, ticketId: true },
  });
  const [owner] = rows;
  if (rows.length !== 1 || !owner.ticketId) return "WAITING";
  const ticket = await appDb().supportTicket.findUnique({
    where: { id: owner.ticketId, externalRequestId: owner.id, accountId: null }, select: { id: true },
  });
  if (!ticket) return "WAITING";
  const token = await rotateSupportLink(prisma, {
    id: owner.id, verifiedAt: { not: null }, lastLinkAt: { lte: new Date(now.getTime() - SUPPORT_LINK_COOLDOWN_MS) },
  }, now);
  if (token) await sendSupportMail(email, appLocale(owner.locale), { kind: "access", token });
  return "WAITING";
}

export async function getExternalSupportLink(token: unknown) {
  if (!validSecret(token) || usingAppPostgres()) return null;
  const now = new Date();
  return prisma.supportExternalRequest.findFirst({
    where: {
      linkHash: secretDigest(token), linkExpiresAt: { gt: now },
      OR: [{ verifiedAt: { not: null } }, { createdAt: { gt: new Date(now.getTime() - SUPPORT_DRAFT_MS) } }],
    },
    select: { id: true, verifiedAt: true },
  });
}

export async function confirmExternalSupport(token: unknown) {
  if (!validSecret(token) || usingAppPostgres()) return null;
  const now = new Date();
  const linkHash = secretDigest(token);
  const session = secretToken();
  return prisma.$transaction(async (tx) => {
    const request = await tx.supportExternalRequest.findUnique({ where: { linkHash } });
    if (!request || !request.linkExpiresAt || request.linkExpiresAt <= now) return null;
    if (!request.verifiedAt && now.getTime() - request.createdAt.getTime() >= SUPPORT_DRAFT_MS) return null;
    const consumed = await tx.supportExternalRequest.updateMany({
      where: { id: request.id, linkHash, linkExpiresAt: { gt: now } },
      data: { linkHash: null, linkExpiresAt: null,
        sessionHash: secretDigest(session), sessionExpiresAt: new Date(now.getTime() + SUPPORT_LINK_MS) },
    });
    if (!consumed.count) return null;
    if (request.verifiedAt && request.ticketId) {
      const ticket = await tx.supportTicket.findUnique({
        where: { id: request.ticketId, externalRequestId: request.id, accountId: null }, select: { id: true },
      });
      return ticket ? { session, locale: appLocale(request.locale), ticketId: ticket.id } : null;
    }
    const ticket = await createExternalSupportTicketInTransaction(tx, request.id, {
      requestKey: request.id, subject: request.subject, body: request.body,
    });
    await tx.supportExternalRequest.update({
      where: { id: request.id },
      data: { ticketId: ticket.id, verifiedAt: now, subject: null, body: null },
    });
    return { session, locale: appLocale(request.locale), ticketId: ticket.id };
  });
}

export async function readExternalSupportSession(token: unknown, ticketId: string) {
  if (!validSecret(token) || usingAppPostgres()) return null;
  return prisma.supportExternalRequest.findFirst({
    where: { ticketId, sessionHash: secretDigest(token), sessionExpiresAt: { gt: new Date() }, verifiedAt: { not: null } },
    select: { id: true },
  });
}

export async function pruneExternalSupport() {
  const now = new Date();
  const [drafts, rateBuckets] = await Promise.all([
    prisma.supportExternalRequest.deleteMany({ where: { verifiedAt: null, createdAt: { lte: new Date(now.getTime() - SUPPORT_DRAFT_MS) } } }),
    prisma.supportRateBucket.deleteMany({ where: { expiresAt: { lte: now } } }),
  ]);
  return { drafts: drafts.count, rateBuckets: rateBuckets.count };
}
