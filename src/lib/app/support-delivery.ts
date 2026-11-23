import { appDb, usingAppPostgres } from "@/lib/app/db";
import { appLocale } from "@/lib/app/copy";
import { notify } from "@/lib/app/notifications";
import { accountSupportPath, sendSupportMail, supportReplyTitle } from "@/lib/app/support-mail";
import { rotateSupportLink } from "@/lib/app/support-external-keys";

const UNCERTAIN_AFTER_MS = 15 * 60 * 1000;

/** Claim once per reply. A failed send can be retried explicitly by an operator. */
export async function deliverSupportReply(eventId: string, retry = false) {
  const postgres = usingAppPostgres();
  const pending = await appDb().supportDelivery.findUnique({
    where: { eventId },
    select: { event: { select: { ticket: { select: { id: true, accountId: true, externalRequestId: true } } } } },
  });
  if (!pending) return;
  const ticket = pending.event.ticket;
  const claim = await appDb().$transaction(async (tx) => {
    const now = new Date();
    if (ticket.accountId) {
      // Same lock order as account erasure: account, then its dependent rows.
      if (postgres) await tx.$queryRaw`SELECT id FROM "AcademyLearner" WHERE id = ${ticket.accountId} FOR UPDATE`;
      else await tx.$queryRaw`SELECT id FROM AcademyLearner WHERE id = ${ticket.accountId} FOR UPDATE`;
    }
    const claimed = await tx.supportDelivery.updateMany({
      where: { eventId, emailState: retry ? "FAILED" : "PENDING" },
      data: { emailState: "SENDING", attempts: { increment: 1 }, attemptedAt: now },
    });
    if (!claimed.count) return;
    if (ticket.accountId) {
      const account = await tx.academyLearner.findFirst({
        where: { id: ticket.accountId, deletedAt: null }, select: { id: true, email: true, locale: true, emailVerifiedAt: true },
      });
      if (account) {
        const locale = appLocale(account.locale);
        const bell = await tx.supportDelivery.updateMany({ where: { eventId, bellAt: null }, data: { bellAt: now } });
        if (bell.count) await notify(account.id, "SUPPORT_REPLY", supportReplyTitle(locale), { href: accountSupportPath(locale, ticket.id) }, tx);
        if (account.emailVerifiedAt) return { to: account.email, locale, token: undefined };
      }
    } else if (ticket.externalRequestId) {
      const guest = await tx.supportExternalRequest.findFirst({
        where: { id: ticket.externalRequestId, ticketId: ticket.id, verifiedAt: { not: null } },
        select: { id: true, email: true, locale: true },
      });
      if (guest) {
        const token = await rotateSupportLink(tx, { id: guest.id, ticketId: ticket.id }, now);
        if (token) return { to: guest.email, locale: appLocale(guest.locale), token };
      }
    }
    await tx.supportDelivery.update({ where: { eventId }, data: { emailState: "SKIPPED" } });
  });
  if (!claim) return;
  if (ticket.accountId && !(await appDb().academyLearner.findFirst({
    where: { id: ticket.accountId, email: claim.to, deletedAt: null, emailVerifiedAt: { not: null } }, select: { id: true },
  }))) {
    await appDb().supportDelivery.updateMany({ where: { eventId, emailState: "SENDING" }, data: { emailState: "SKIPPED" } });
    return;
  }
  const result = await sendSupportMail(claim.to, claim.locale, { kind: "reply", ticketId: ticket.id, token: claim.token });
  await appDb().supportDelivery.updateMany({
    where: { eventId, emailState: { in: ["SENDING", "UNKNOWN"] } },
    data: { emailState: result.ok ? "SENT" : result.uncertain ? "UNKNOWN" : "FAILED", provider: result.provider.slice(0, 16),
      providerId: result.provider === "dev" ? null : result.id?.slice(0, 191) ?? null },
  });
}

export async function drainSupportReplies() {
  const now = new Date();
  // A lost acknowledgement may already have reached the mailbox. Keep it visible and avoid an automatic duplicate.
  await appDb().supportDelivery.updateMany({
    where: { emailState: "SENDING", attemptedAt: { lt: new Date(now.getTime() - UNCERTAIN_AFTER_MS) } },
    data: { emailState: "UNKNOWN" },
  });
  const pending = await appDb().supportDelivery.findMany({
    where: { emailState: "PENDING" }, orderBy: { createdAt: "asc" }, take: 20, select: { eventId: true },
  });
  let errors = 0;
  for (const { eventId } of pending) {
    try {
      await deliverSupportReply(eventId);
    } catch {
      errors++;
    }
  }
  return { processed: pending.length, errors };
}
