import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { runMigrations } from "@/lib/migrate";
import { appSignup } from "@/app/actions/app-auth";
import { startTrial, joinWaitlist } from "@/app/actions/app-billing";
import { setIntakeSwitch } from "@/app/admin/app-actions";
import { applySupportCommand, retrySupportReplyEmail } from "@/app/admin/support-actions";
import type { MailMessage } from "@/lib/mail/transactional";
import { deleteAccountData } from "@/lib/app/account-data";
import { readSupportInbox } from "@/lib/admin/support-inbox";
import { createAccountSupportTicket, createVerifiedExternalSupportTicket, readAccountSupportTicket, replyAccountSupportTicket, replyVerifiedExternalSupportTicket, updateOperatorSupportTicket } from "./support";
import { deliverSupportReply, drainSupportReplies } from "./support-delivery";
import {
  confirmExternalSupport, getExternalSupportLink, pruneExternalSupport, readExternalSupportSession,
  requestExternalSupportAccess, resendExternalSupport, startExternalSupport,
} from "./support-external";
import { secretDigest } from "./support-external-keys";
import { APP_ADMISSIONS_KEY, SUPPORT_PILOT_INTAKE_KEY } from "./settings";
import { supportReference } from "./support-mail";

type Identity = { id: string; email: string };
let learner: Identity | null;
let operator: Identity;
const sent: MailMessage[] = [];
let mailFails = false;

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn(async () => ({ user: operator })) }));
vi.mock("@/lib/academy/session", () => ({ getLearner: vi.fn(async () => learner) }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (message: MailMessage) => {
    sent.push(message);
    return mailFails ? { ok: false, provider: "dev" } : { ok: true, provider: "dev", id: "local" };
  }),
}));

const accountOpening = { category: "ACCOUNT_ACCESS", subject: "Private support subject", body: "Private opening body" };
const command = (version: number, action: "REPLY" | "NOTE", body: string) => ({
  requestKey: randomUUID(), expectedVersion: version, action, body, ...(action === "REPLY" ? { waitForCustomer: true } : {}),
});
const externalOpening = (email: string) => ({
  requestKey: randomUUID(), email, subject: "External private subject", body: "External private draft",
});

function tokenAt(index = -1) {
  return sent.at(index)?.text.match(/\/confirmar\/([a-zA-Z0-9_-]{43})/)?.[1];
}

describe.skipIf(process.env.SOJI_SUPPORT127_128_MYSQL_TEST !== "1")("APP-127/128 isolated MySQL", () => {
  let local = false;
  const ids: string[] = [];
  const run = randomUUID();
  const source = "qa-" + run;

  async function account(name: string, locale = "pt") {
    const row = await prisma.academyLearner.create({
      data: { name, locale, email: `${name}-${run}@example.test`, emailVerifiedAt: new Date(), newsletterOptIn: false, emailPrefs: { reminders: false, weeklyMatch: false } },
      select: { id: true, email: true },
    });
    ids.push(row.id);
    learner = row;
    return row;
  }

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_support127_128_qa" ||
        url.searchParams.has("socket") || process.env.APP_DB !== "mysql") throw new Error("Use only the isolated MySQL support QA database");
    local = true;
    const migration = await runMigrations();
    expect(migration.ok, migration.error).toBe(true);
    expect([...migration.applied, ...migration.skipped]).toEqual(expect.arrayContaining(["SupportDelivery", "SupportExternalRequest", "SupportRateBucket"]));
    const second = await runMigrations();
    expect(second.ok, second.error).toBe(true);
    expect(second.skipped).toEqual(expect.arrayContaining(["SupportDelivery", "SupportExternalRequest", "SupportRateBucket"]));
    operator = await prisma.user.create({
      data: { email: `agent-${run}@example.test`, password: "fixture", appAdminCapabilities: ["support:operate"] },
      select: { id: true, email: true },
    });
  });

  afterAll(async () => {
    if (!local) return;
    await prisma.supportTicket.deleteMany({ where: { OR: [{ accountId: { in: ids } }, { externalRequestId: { in: (await prisma.supportExternalRequest.findMany({
      where: { email: { contains: run } }, select: { id: true },
    })).map(({ id }) => id) } }] } });
    await prisma.supportExternalRequest.deleteMany({ where: { email: { contains: run } } });
    await prisma.appNotification.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    if (operator) {
      await prisma.adminAccessLog.deleteMany({ where: { adminId: operator.id } });
      await prisma.user.delete({ where: { id: operator.id } });
    }
    await prisma.$disconnect();
  });

  it("replays one notification and one email; exercises a failure, concurrent retry, and internal notes", async () => {
    const owner = await account("notification");
    const ticket = await createAccountSupportTicket({ ...accountOpening, requestKey: randomUUID() });
    await applySupportCommand(ticket.id, command(1, "NOTE", "Private staff note"));
    expect(sent).toHaveLength(0);
    expect(await prisma.appNotification.count({ where: { accountId: owner.id } })).toBe(0);

    mailFails = true;
    const reply = command(2, "REPLY", "Public reply text that should stay in the ticket");
    expect(await applySupportCommand(ticket.id, reply)).toMatchObject({ ok: true });
    const event = await prisma.supportEvent.findFirstOrThrow({ where: { ticketId: ticket.id, kind: "REPLY" } });
    expect(await prisma.supportDelivery.findUnique({ where: { eventId: event.id } })).toMatchObject({ emailState: "FAILED", attempts: 1 });
    expect((await readSupportInbox({ ticket: ticket.id })).deliveries).toEqual([expect.objectContaining({ emailState: "FAILED" })]);
    expect((await readAccountSupportTicket(ticket.id)).events.map((item) => item.message?.body)).toEqual([accountOpening.body, reply.body]);
    expect(await applySupportCommand(ticket.id, reply)).toMatchObject({ ok: true });
    expect(sent).toHaveLength(1);

    mailFails = false;
    await Promise.all([retrySupportReplyEmail(ticket.id, event.id), retrySupportReplyEmail(ticket.id, event.id)]);
    expect(sent).toHaveLength(2);
    const notices = await prisma.appNotification.findMany({ where: { accountId: owner.id } });
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ kind: "SUPPORT_REPLY", title: "Nova resposta da equipa SOJI", href: `/pt/app/help/${ticket.id}`, body: null });
    expect(await prisma.supportDelivery.findUnique({ where: { eventId: event.id } })).toMatchObject({ emailState: "SENT", attempts: 2 });
    expect(sent[1]).toMatchObject({ to: owner.email, locale: "pt", metadataOnly: true });
    expect(sent[1].text).toContain(notices[0].href);
    expect(sent[1].html).toContain(supportReference(ticket.id));
    expect(sent[1].html).not.toMatch(/Private support subject|Public reply text|Private staff note/);
  });

  it("skips deleted recipients and removes pending delivery with account erasure", async () => {
    const owner = await account("deleted", "en");
    const ticket = await createAccountSupportTicket({ ...accountOpening, requestKey: randomUUID() });
    const reply = await updateOperatorSupportTicket(ticket.id, command(1, "REPLY", "A reply"));
    const before = sent.length;
    await prisma.academyLearner.update({ where: { id: owner.id }, data: { deletedAt: new Date() } });
    await deliverSupportReply(reply.eventId);
    expect(await prisma.supportDelivery.findUnique({ where: { eventId: reply.eventId } })).toMatchObject({ emailState: "SKIPPED" });
    expect(await prisma.appNotification.count({ where: { accountId: owner.id } })).toBe(0);
    expect(sent).toHaveLength(before);
    await prisma.academyLearner.update({ where: { id: owner.id }, data: { deletedAt: null } });
    await deleteAccountData(owner.id);
    expect(await prisma.supportDelivery.count({ where: { eventId: reply.eventId } })).toBe(0);
  });

  it("keeps uncertain acknowledgements visible without issuing another email", async () => {
    await account("uncertain");
    const ticket = await createAccountSupportTicket({ ...accountOpening, requestKey: randomUUID() });
    const reply = await updateOperatorSupportTicket(ticket.id, command(1, "REPLY", "A reply"));
    await prisma.supportDelivery.update({ where: { eventId: reply.eventId }, data: { emailState: "SENDING", attemptedAt: new Date(Date.now() - 16 * 60_000) } });
    const before = sent.length;
    await drainSupportReplies();
    expect(await prisma.supportDelivery.findUnique({ where: { eventId: reply.eventId } })).toMatchObject({ emailState: "UNKNOWN" });
    expect(await retrySupportReplyEmail(ticket.id, reply.eventId)).toBe(false);
    expect(sent).toHaveLength(before);
  });

  it("makes email confirmation generic and one-time, keeps the inbox clean, and scopes the guest session", async () => {
    const owner = await account("guest-known");
    const known = externalOpening(owner.email);
    const unknown = externalOpening(`guest-unknown-${run}@example.test`);
    const start = sent.length;
    expect(await startExternalSupport(known, "es", source)).toBe("WAITING");
    expect(await startExternalSupport(unknown, "en", source)).toBe("WAITING");
    expect(await startExternalSupport(known, "es", source)).toBe("WAITING");
    expect(sent).toHaveLength(start + 2);
    expect(sent[start].locale).toBe("es");
    expect(sent[start].html).not.toContain(known.body);
    const key = tokenAt(start)!;
    const otherKey = tokenAt(start + 1)!;
    expect(await getExternalSupportLink(key)).toMatchObject({ id: known.requestKey, verifiedAt: null });
    expect(await prisma.supportTicket.count({ where: { externalRequestId: { in: [known.requestKey, unknown.requestKey] } } })).toBe(0);
    expect((await prisma.supportExternalRequest.findUnique({ where: { id: known.requestKey } }))?.linkHash).toBe(secretDigest(key));

    const confirmations = await Promise.all([confirmExternalSupport(key), confirmExternalSupport(key)]);
    expect(confirmations.filter(Boolean)).toHaveLength(1);
    const own = confirmations.find((value) => value !== null)!;
    const other = (await confirmExternalSupport(otherKey))!;
    expect(own).toMatchObject({ locale: "es" });
    expect(await getExternalSupportLink(key)).toBeNull();
    expect(await readExternalSupportSession(own.session, own.ticketId)).toEqual({ id: known.requestKey });
    expect(await readExternalSupportSession(own.session, other.ticketId)).toBeNull();
    expect((await readSupportInbox({ ticket: own.ticketId })).external).toMatchObject({ email: owner.email, verifiedAt: expect.any(Date) });
    expect(await prisma.supportTicket.findUnique({ where: { id: own.ticketId } })).toMatchObject({ accountId: null, externalRequestId: known.requestKey });
    expect(await prisma.supportExternalRequest.findUnique({ where: { id: known.requestKey } })).toMatchObject({ subject: null, body: null });

    await prisma.supportExternalRequest.update({ where: { id: known.requestKey }, data: { sessionExpiresAt: new Date(0) } });
    expect(await readExternalSupportSession(own.session, own.ticketId)).toBeNull();
    expect(await applySupportCommand(own.ticketId, command(1, "REPLY", "Response to guest"))).toMatchObject({ ok: true });
    const access = tokenAt()!;
    expect(sent.at(-1)?.text).toContain(supportReference(own.ticketId));
    expect(sent.at(-1)?.html).not.toMatch(/Response to guest|tienes una cuenta/);
    expect((await confirmExternalSupport(access))?.ticketId).toBe(own.ticketId);
    expect(await confirmExternalSupport(access)).toBeNull();
    await prisma.supportExternalRequest.update({ where: { id: known.requestKey }, data: { lastLinkAt: new Date(0) } });
    expect(await requestExternalSupportAccess({ email: owner.email, reference: supportReference(own.ticketId) }, source)).toBe("WAITING");
    expect((await confirmExternalSupport(tokenAt()))?.ticketId).toBe(own.ticketId);
    expect(await requestExternalSupportAccess({ email: unknown.email, reference: supportReference(own.ticketId) }, source)).toBe("WAITING");
  });

  it("replaces old links, respects limits and expiry, and purges a failed draft after 24 hours", async () => {
    const input = externalOpening(`guest-retry-${run}@example.test`);
    await startExternalSupport(input, "pt", source);
    const old = tokenAt()!;
    expect(await resendExternalSupport(input.requestKey, source)).toBe("LIMIT");
    await prisma.supportExternalRequest.update({ where: { id: input.requestKey }, data: { lastLinkAt: new Date(0) } });
    expect(await resendExternalSupport(input.requestKey, source)).toBe("WAITING");
    const newer = tokenAt()!;
    expect(newer).not.toBe(old);
    expect(await confirmExternalSupport(old)).toBeNull();
    await prisma.supportExternalRequest.update({ where: { id: input.requestKey }, data: { linkExpiresAt: new Date(0) } });
    expect(await confirmExternalSupport(newer)).toBeNull();

    const failed = externalOpening(`guest-failure-${run}@example.test`);
    mailFails = true;
    try {
      expect(await startExternalSupport(failed, "pt", source)).toBe("UNAVAILABLE");
      expect(await prisma.supportTicket.count({ where: { externalRequestId: failed.requestKey } })).toBe(0);
    } finally {
      mailFails = false;
    }
    await prisma.supportExternalRequest.update({ where: { id: failed.requestKey }, data: { createdAt: new Date(Date.now() - 25 * 3600_000) } });
    expect((await pruneExternalSupport()).drafts).toBeGreaterThanOrEqual(1);
    expect(await prisma.supportExternalRequest.count({ where: { id: failed.requestKey } })).toBe(0);

    const rateEmail = `guest-rate-${run}@example.test`;
    for (let i = 0; i < 4; i++) expect(await startExternalSupport(externalOpening(rateEmail), "pt", source)).toBe("WAITING");
    expect(await startExternalSupport(externalOpening(rateEmail), "pt", "other-network")).toBe("LIMIT");
  });
  it("pauses App and external intake while preserving reads, replies, recovery and existing receipts", async () => {
    const owner = await account("pause-owner");
    const request = { ...accountOpening, requestKey: randomUUID() };
    const ticket = await createAccountSupportTicket(request);
    const guest = externalOpening(`pause-guest-${run}@example.test`);
    expect(await startExternalSupport(guest, "pt", source)).toBe("WAITING");
    const existing = (await confirmExternalSupport(tokenAt()))!;
    const draft = externalOpening(`pause-draft-${run}@example.test`);
    expect(await startExternalSupport(draft, "pt", source)).toBe("WAITING");
    const pendingLink = tokenAt()!;

    const priorOperator = operator;
    await expect(setIntakeSwitch("support", "pause")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    const pilot = await prisma.user.create({
      data: { email: `pilot-${run}@example.test`, password: "fixture", appAdminCapabilities: ["pilot:admin"] },
    });
    try {
      operator = pilot;
      await setIntakeSwitch("support", "pause");
      expect(await prisma.adminAccessLog.count({ where: { adminId: pilot.id, reason: "SUPPORT_INTAKE_PAUSED" } })).toBe(1);
      operator = priorOperator;
      await prisma.appSetting.create({ data: { key: "app_enabled", value: "true" } });
      learner = await prisma.academyLearner.findUniqueOrThrow({ where: { id: owner.id } });
      // Pausing support leaves App admissions alone.
      expect(await appSignup({}, new FormData())).not.toMatchObject({ error: "pilot_intake_paused" });
      expect(await startTrial()).not.toEqual({ ok: false, error: "pilot_intake_paused" });
      expect(await createAccountSupportTicket(request)).toEqual(ticket);
      expect(await createVerifiedExternalSupportTicket(guest.requestKey, {
        requestKey: guest.requestKey, subject: guest.subject, body: guest.body,
      })).toEqual({ id: existing.ticketId });
      await expect(createAccountSupportTicket({ ...request, requestKey: randomUUID() })).rejects.toMatchObject({ code: "INTAKE_PAUSED" });
      const newGuest = externalOpening(`pause-new-${run}@example.test`);
      expect(await startExternalSupport(newGuest, "pt", source)).toBe("INTAKE_PAUSED");
      expect(await resendExternalSupport(draft.requestKey, source)).toBe("INTAKE_PAUSED");
      await expect(confirmExternalSupport(pendingLink)).rejects.toMatchObject({ code: "INTAKE_PAUSED" });
      expect(await prisma.supportExternalRequest.count({ where: { id: newGuest.requestKey } })).toBe(0);
      expect(await getExternalSupportLink(pendingLink)).toMatchObject({ verifiedAt: null });
      expect(await readAccountSupportTicket(ticket.id)).toMatchObject({ id: ticket.id });
      await replyAccountSupportTicket(ticket.id, { requestKey: randomUUID(), body: "Existing account follow-up" });
      await replyVerifiedExternalSupportTicket(guest.requestKey, existing.ticketId, { requestKey: randomUUID(), body: "Existing guest follow-up" });
      expect(await applySupportCommand(existing.ticketId, command(2, "REPLY", "Guest reply during pause"))).toMatchObject({ ok: true });
      expect(await confirmExternalSupport(tokenAt())).toMatchObject({ ticketId: existing.ticketId });
      expect(await prisma.appNotification.count({ where: { accountId: owner.id, kind: "SUPPORT_REPLY" } })).toBe(0);

      operator = pilot;
      await setIntakeSwitch("support", "open");
      await setIntakeSwitch("admissions", "pause");
      expect(await prisma.adminAccessLog.count({ where: { adminId: pilot.id, reason: "APP_ADMISSIONS_PAUSED" } })).toBe(1);
      operator = priorOperator;
      await prisma.academyLearner.update({ where: { id: owner.id }, data: { trialUsedAt: null, plan: "FREE" } });
      expect(await appSignup({}, new FormData())).toMatchObject({ error: "pilot_intake_paused" });
      expect(await startTrial()).toEqual({ ok: false, error: "pilot_intake_paused" });
      expect(await joinWaitlist()).toEqual({ ok: false });
      // Pausing admissions leaves support open.
      await expect(createAccountSupportTicket({ ...request, requestKey: randomUUID() })).resolves.toMatchObject({ id: expect.any(String) });
      operator = pilot;
      await setIntakeSwitch("admissions", "open");
      expect(await confirmExternalSupport(pendingLink)).toMatchObject({ ticketId: expect.any(String) });
      await expect(createAccountSupportTicket({ ...request, requestKey: randomUUID() })).resolves.toMatchObject({ id: expect.any(String) });
    } finally {
      operator = priorOperator;
      await prisma.appSetting.deleteMany({ where: { key: { in: [SUPPORT_PILOT_INTAKE_KEY, APP_ADMISSIONS_KEY, "app_enabled"] } } });
      await prisma.adminAccessLog.deleteMany({ where: { adminId: pilot.id } });
      await prisma.user.delete({ where: { id: pilot.id } });
    }
  });

});
