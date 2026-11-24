import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { notify } from "@/lib/app/notifications";
import { requireAppAdmin } from "./app-access";
import { afterAuditedWrite, recordAppAdminAudit } from "./app-audit";

/**
 * APP-145 · Support incidents. Support links tickets to an incident and keeps an internal history; publishing a public
 * message (pilot:admin) bumps the version and reaches only the affected, eligible people: accounts that own a linked ticket
 * and still exist. They see the incident text only, never other tickets. One notice per incident, account and version, so
 * resending the same version is a no-op for those already told. Closing keeps tickets, conversations and history.
 */
export const INCIDENT_STATES = { OPEN: "Em curso", MONITORING: "Em observação", RESOLVED: "Resolvido" } as const;
type State = keyof typeof INCIDENT_STATES;
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export async function createIncident(raw: unknown) {
  const access = await requireAppAdmin("support:operate");
  const parsed = z.object({ title: text(3, 160), description: optional(4000) }).safeParse(raw);
  if (!parsed.success) return { status: "invalid" } as const;
  const incident = await appDb().$transaction(async (tx) => {
    const row = await tx.supportIncident.create({ data: { ...parsed.data, ownerEmail: access.actor.email }, select: { id: true } });
    await tx.supportIncidentUpdate.create({ data: { incidentId: row.id, version: 0, status: "OPEN", note: "Incidente aberto", byEmail: access.actor.email } });
    return row;
  });
  return { status: "created", id: incident.id } as const;
}

/** Accepts a full ticket id or the SA-xxxxxxxx reference shown in the inbox. */
async function findTicket(ref: string) {
  const clean = ref.trim();
  const suffix = /^SA-([a-z0-9]{8})$/i.exec(clean)?.[1]?.toLowerCase();
  if (suffix) {
    const rows = await appDb().supportTicket.findMany({ where: { id: { endsWith: suffix } }, select: { id: true }, take: 2 });
    return rows.length === 1 ? rows[0]!.id : null;
  }
  return /^[a-z0-9]{10,191}$/i.test(clean) ? (await appDb().supportTicket.findUnique({ where: { id: clean }, select: { id: true } }))?.id ?? null : null;
}

export async function linkTicket(incidentId: string, ref: string) {
  const access = await requireAppAdmin("support:operate");
  const ticketId = await findTicket(ref);
  if (!ticketId) return "not_found" as const;
  const result = await appDb().$transaction(async (tx) => {
    const incident = await tx.supportIncident.findUnique({ where: { id: incidentId }, select: { status: true } });
    if (!incident || incident.status === "RESOLVED") return "closed" as const;
    const existing = await tx.supportIncidentTicket.findUnique({ where: { ticketId }, select: { incidentId: true } });
    if (existing) return existing.incidentId === incidentId ? "linked" as const : "other_incident" as const;
    await tx.supportIncidentTicket.create({ data: { ticketId, incidentId, linkedBy: access.actor.email } });
    await recordAppAdminAudit(tx, access, { targetId: ticketId, targetType: "SUPPORT_TICKET", action: "SUPPORT_CHANGE", reason: "INCIDENT_LINK" });
    return "linked" as const;
  });
  await afterAuditedWrite();
  return result;
}

export async function unlinkTicket(incidentId: string, ticketId: string) {
  const access = await requireAppAdmin("support:operate");
  const result = await appDb().$transaction(async (tx) => {
    const removed = await tx.supportIncidentTicket.deleteMany({ where: { incidentId, ticketId } });
    if (removed.count) await recordAppAdminAudit(tx, access, { targetId: ticketId, targetType: "SUPPORT_TICKET", action: "SUPPORT_CHANGE", reason: "INCIDENT_UNLINK" });
    return removed.count ? "unlinked" as const : "changed" as const;
  });
  await afterAuditedWrite();
  return result;
}

/** Accounts that own a linked ticket and still exist. External requests have no account and get no in-app notice. */
async function affectedAccounts(incidentId: string) {
  const links = await appDb().supportIncidentTicket.findMany({ where: { incidentId }, select: { ticket: { select: { accountId: true } } } });
  const ids = [...new Set(links.map((l) => l.ticket.accountId).filter((id): id is string => !!id))];
  if (!ids.length) return [];
  return appDb().academyLearner.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, locale: true } });
}

/** Sends the current public version to affected people who have not had it. Each failure is counted, not fatal. */
async function deliverNotices(incident: { id: string; version: number; title: string; publicPt: string | null; publicEn: string | null; publicEs: string | null }) {
  if (!incident.version) return { notified: 0, failed: 0 };
  let notified = 0, failed = 0;
  for (const account of await affectedAccounts(incident.id)) {
    const done = await appDb().supportIncidentNotice.findUnique({ where: { incidentId_accountId_version: { incidentId: incident.id, accountId: account.id, version: incident.version } } });
    if (done) continue;
    const l = appLocale(account.locale);
    const message = (l === "pt" ? incident.publicPt : l === "es" ? incident.publicEs : incident.publicEn) ?? incident.publicEn ?? incident.publicPt;
    if (!message) continue;
    try {
      await appDb().$transaction(async (tx) => {
        // The notice row is the deduplication key; a parallel resend loses the unique race and sends nothing.
        await tx.supportIncidentNotice.create({ data: { incidentId: incident.id, accountId: account.id, version: incident.version } });
        await notify(account.id, "SYSTEM", message, { href: appPath(l, "/help") }, tx);
      });
      notified++;
    } catch {
      failed++;
    }
  }
  return { notified, failed };
}

const publishInput = z.object({
  status: z.enum(["OPEN", "MONITORING", "RESOLVED"]),
  note: optional(500),
  publicPt: optional(300), publicEn: optional(300), publicEs: optional(300),
  publish: z.boolean(),
});

/**
 * One update: status change and internal note (support), optionally a new public message for the affected people
 * (pilot:admin). RESOLVED closes the incident and hides the banner; ticket states and conversations stay as they are.
 */
export async function updateIncident(incidentId: string, raw: unknown) {
  const parsed = publishInput.safeParse(raw);
  if (!parsed.success) return { status: "invalid" } as const;
  const input = parsed.data;
  const access = await requireAppAdmin(...(input.publish ? ["pilot:admin"] as const : ["support:operate"] as const));
  if (input.publish && !input.publicPt && !input.publicEn && !input.publicEs) return { status: "invalid" } as const;
  const incident = await appDb().$transaction(async (tx) => {
    const current = await tx.supportIncident.findUnique({ where: { id: incidentId } });
    if (!current || current.status === "RESOLVED") return null;
    const version = input.publish ? current.version + 1 : current.version;
    const saved = await tx.supportIncident.update({
      where: { id: incidentId },
      data: {
        status: input.status, version, resolvedAt: input.status === "RESOLVED" ? new Date() : null,
        ...(input.publish ? { publicPt: input.publicPt, publicEn: input.publicEn, publicEs: input.publicEs } : {}),
      },
    });
    await tx.supportIncidentUpdate.create({ data: { incidentId, version, status: input.status, note: input.note, published: input.publish, byEmail: access.actor.email } });
    await recordAppAdminAudit(tx, access, { targetId: incidentId, targetType: "INCIDENT", action: "SUPPORT_CHANGE", reason: input.publish ? "INCIDENT_PUBLISH" : `INCIDENT_${input.status}` });
    return saved;
  });
  await afterAuditedWrite();
  if (!incident) return { status: "closed" } as const;
  const sent = input.publish ? await deliverNotices(incident) : { notified: 0, failed: 0 };
  if (input.publish) await appDb().supportIncidentUpdate.updateMany({ where: { incidentId, version: incident.version, published: true }, data: { notified: sent.notified } });
  return { status: "saved", ...sent } as const;
}

/** Resend the current version to whoever has not had it (for example tickets linked after publishing). */
export async function resendIncident(incidentId: string) {
  await requireAppAdmin("pilot:admin");
  const incident = await appDb().supportIncident.findUnique({ where: { id: incidentId } });
  if (!incident || incident.status === "RESOLVED") return { status: "closed" } as const;
  return { status: "saved", ...(await deliverNotices(incident)) } as const;
}

export async function listIncidents() {
  await requireAppAdmin("support:operate");
  return appDb().supportIncident.findMany({ orderBy: [{ status: "asc" }, { startedAt: "desc" }], take: 50, include: { _count: { select: { tickets: true } } } });
}

export async function readIncident(id: string) {
  const access = await requireAppAdmin("support:operate");
  const incident = await appDb().supportIncident.findUnique({
    where: { id },
    include: {
      tickets: { orderBy: { linkedAt: "asc" }, select: { ticketId: true, linkedAt: true, linkedBy: true, ticket: { select: { subject: true, status: true, accountId: true } } } },
      updates: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
    },
  });
  if (!incident) return null;
  await recordAppAdminAudit(prisma, access, { targetId: id, targetType: "INCIDENT", action: "VIEW", reason: "INCIDENT_FILE" });
  const notices = await appDb().supportIncidentNotice.count({ where: { incidentId: id, version: incident.version } });
  return { ...incident, affected: (await affectedAccounts(id)).length, noticesForVersion: notices, canPublish: access.actor.capabilities.has("pilot:admin") };
}

/** App side: the public message of an open incident that touches one of this person's tickets, in their language. */
export async function incidentBannerFor(account: { id: string; locale: string }) {
  const incident = await appDb().supportIncident.findFirst({
    where: { status: { not: "RESOLVED" }, version: { gt: 0 }, tickets: { some: { ticket: { accountId: account.id } } } },
    orderBy: { updatedAt: "desc" }, select: { id: true, version: true, publicPt: true, publicEn: true, publicEs: true },
  });
  if (!incident) return null;
  const l = appLocale(account.locale);
  const message = (l === "pt" ? incident.publicPt : l === "es" ? incident.publicEs : incident.publicEn) ?? incident.publicEn ?? incident.publicPt;
  return message ? { key: `incident-${incident.id}-${incident.version}`, message } : null;
}

export type IncidentState = State;
