import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { editSubscriber } from "@/app/admin/subscriber-actions";
import { prisma } from "@/lib/prisma";
import { getEntitlement } from "@/lib/app/entitlements";
import { accountsHref, parseAccountsParams } from "./app-accounts-config";
import { inboxAccountHref, parseAccountsReturn, subscriberFromInboxHref } from "./account-support-navigation";
import { readSubscriberFile } from "./subscriber-file";
import { readSupportInbox } from "./support-inbox";
import { parseInboxParams } from "./support-inbox-config";

type Identity = { id: string; email: string };
let operator: Identity | null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

it("carries supported inbox and accounts filters through local URLs", () => {
  const filters = parseInboxParams({ view: "all", category: "CV", q: "Rita & João", account: "owner", page: "2" });
  const accounts = accountsHref(parseAccountsParams({ q: "Rita & João", size: "50", page: "3" }));
  const detail = new URL(subscriberFromInboxHref("owner", filters, "ticket", accounts), "https://example.test");
  const origin = Object.fromEntries(detail.searchParams);
  expect(detail.pathname).toBe("/admin/app/owner");
  expect(origin).toMatchObject({ from: "support", ticket: "ticket", page: "2" });
  expect(inboxAccountHref(parseInboxParams(origin), origin.ticket, parseAccountsReturn(origin.accountsReturn)))
    .toBe(inboxAccountHref(filters, "ticket", accounts));
  expect(parseAccountsReturn("https://example.test/admin/app?tab=accounts")).toBeUndefined();
  expect(parseAccountsReturn("//example.test/admin/app?tab=accounts")).toBeUndefined();
  expect(parseAccountsReturn("/admin/app?tab=support")).toBeUndefined();
  expect(parseAccountsReturn("/admin/app?tab=accounts&redirect=https://example.test")).toBe(accountsHref());
});

describe.skipIf(process.env.SOJI_APP134_MYSQL_TEST !== "1")("APP-134 subscriber file in isolated MySQL", () => {
  const operators: Record<string, Identity> = {};
  const ids: string[] = [];
  const refs: string[] = [];
  const prefix = `app134-${randomUUID().slice(0, 8)}`;
  const ref = `sub-${prefix}-private`;
  let local = false;
  let owner: string;
  let other: string;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_app134_integration" ||
        url.searchParams.has("socket") || process.env.APP_DB !== "mysql") throw new Error("Use only the isolated APP-134 MySQL test database");
    local = true;

    for (const [role, grants] of Object.entries({
      support: ["support:operate"], manager: ["accounts:manage"], billing: ["billing:read"],
      pilot: ["pilot:admin", "support:operate"], pilotManager: ["pilot:admin", "accounts:manage"], none: [],
    })) {
      operators[role] = await prisma.user.create({
        data: { email: `${prefix}-${role}@example.test`, appAdminCapabilities: grants, password: "synthetic" },
        select: { id: true, email: true },
      });
    }
    const now = Date.now();
    owner = (await prisma.academyLearner.create({ data: {
      name: "Conta de teste", email: `${prefix}@example.test`, plan: "TRIAL",
      trialUsedAt: new Date(now - 86400_000 * 8), trialEndsAt: new Date(now - 1), stripeSubId: ref,
    } })).id;
    ids.push(owner);
    other = (await prisma.academyLearner.create({ data: { name: "Outra conta", email: `${prefix}-other@example.test` } })).id;
    ids.push(other);
    const deleted = await prisma.academyLearner.create({
      data: { name: "Conta desativada", email: `${prefix}-deleted@example.test`, deletedAt: new Date() },
    });
    ids.push(deleted.id);
    for (let index = 0; index < 8; index++) {
      const ticket = await prisma.supportTicket.create({ data: {
        accountId: index === 7 ? other : owner, requestKey: randomUUID(), category: "CV",
        subject: index === 7 ? "Assunto de outra conta" : `Pedido da conta ${index}`,
        lastPublicAt: new Date(now + index), status: index === 0 ? "RESOLVED" : "NEW",
        events: { create: {
          sequence: 1, kind: "NOTE", actorKind: "OPERATOR", operatorId: operators.support.id,
          requestKey: randomUUID(), requestHash: "synthetic", toStatus: "NEW",
          message: { create: { visibility: "INTERNAL", body: "Conteúdo interno de teste" } },
        } },
      } });
      refs.push(ticket.id);
    }
    await prisma.proProfile.create({ data: { accountId: owner, headline: "Perfil interno de teste", paymentMethods: ["Dados financeiros pessoais"] } });
    await prisma.proCvFile.create({ data: {
      accountId: owner, fileName: "cv-privado-app134.txt", fileType: "text/plain", fileSize: 1, fileData: new Uint8Array([65]),
    } });
    await prisma.subEvent.create({ data: { accountId: owner, type: "PAID", amountCents: 2900, stripeRef: ref } });
    await prisma.adminAccessLog.createMany({ data: [
      { accountId: refs[0], targetType: "SUPPORT_TICKET", action: "SUPPORT_CHANGE", reason: "NOTE" },
      { accountId: refs[7], targetType: "SUPPORT_TICKET", action: "SUPPORT_CHANGE", reason: "NOTE" },
      { accountId: owner, targetType: "ACCOUNT", action: "CREDIT", reason: "SUBSCRIPTION_CREDIT", field: "12 months" },
    ].map(({ accountId, targetType, action, reason, field }) => ({
      accountId, targetType, action, reason, field, adminId: operators.support.id, adminEmail: operators.support.email,
    })) });
  });

  afterAll(async () => {
    if (!local) return;
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: Object.values(operators).map(actor => actor.id) } } });
    await prisma.proProfile.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proCvFile.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.subEvent.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: Object.values(operators).map(actor => actor.id) } } });
    await prisma.$disconnect();
  });

  it("limits support summaries by ownership and produces matching access audit entries", async () => {
    operator = operators.support;
    const file = await readSubscriberFile(owner, refs[6]);
    expect(file).toMatchObject({
      accessSummary: { plan: "FREE", label: "Só de leitura" }, conversationCount: 6, sourceTicketId: refs[6],
      canEdit: false, audit: [], profile: null, events: [],
    });
    expect(file.accessSummary.plan).toBe(getEntitlement(await prisma.academyLearner.findUniqueOrThrow({ where: { id: owner } }), new Date()).plan);
    expect(file.conversations.map(ticket => ticket.id)).toEqual(refs.slice(1, 7).reverse());
    expect(JSON.stringify(file)).not.toMatch(/Conteúdo interno|Perfil interno|cv-privado|Dados financeiros|sub-app134/);
    expect((await readSubscriberFile(owner, refs[7])).sourceTicketId).toBeUndefined();

    const inbox = await readSupportInbox({ account: owner, view: "all", ticket: refs[6] });
    expect(inbox.total).toBe(7);
    expect(inbox.rows.some(row => row.id === refs[7])).toBe(false);
    expect(inbox.ticket?.events[0].message?.body).toBe("Conteúdo interno de teste");
    expect((await readSupportInbox({ account: owner, view: "all", ticket: refs[7] })).ticket).toBeNull();
    expect(await prisma.adminAccessLog.findFirst({ where: {
      accountId: owner, targetType: "ACCOUNT", action: "VIEW", reason: "SUBSCRIBER_FILE", capability: "support:operate",
    } })).toMatchObject({ adminId: operator.id, outcome: "APPLIED" });
  });

  it("keeps the account edit and records it without granting access to ticket contents", async () => {
    operator = operators.manager;
    const data = new FormData();
    data.set("id", owner);
    data.set("name", "Conta de teste corrigida");
    data.set("headline", "Perfil corrigido");
    const file = await readSubscriberFile(owner, refs[6]);
    expect(file).toMatchObject({ canEdit: true, conversationCount: 6, conversations: [], audit: [], events: [] });
    expect(file.sourceTicketId).toBeUndefined();
    expect(JSON.stringify(file)).not.toMatch(/Pedido da conta|Conteúdo interno|cv-privado|Dados financeiros|sub-app134/);
    await expect(readSupportInbox({ ticket: refs[6] })).rejects.toThrow("404");
    await editSubscriber(data);
    expect(await readSubscriberFile(owner)).toMatchObject({
      account: { name: "Conta de teste corrigida" }, profile: { headline: "Perfil corrigido" },
    });
    expect(await prisma.adminAccessLog.count({ where: { accountId: owner, action: "EDIT", adminId: operator.id } })).toBe(2);
  });

  it("scopes billing and combines the audit for the account and its own tickets", async () => {
    operator = operators.billing;
    expect(await readSubscriberFile(owner)).toMatchObject({
      canReadBilling: true, conversations: [], conversationCount: null, profile: null, audit: [],
      subscription: { reference: ref }, events: [{ stripeRef: ref, amountCents: 2900 }],
    });
    operator = operators.pilot;
    const file = await readSubscriberFile(owner);
    expect(file.audit).toEqual(expect.arrayContaining([
      expect.objectContaining({ accountId: owner, targetType: "ACCOUNT", reason: "SUBSCRIBER_FILE" }),
      expect.objectContaining({ accountId: refs[0], targetType: "SUPPORT_TICKET", reason: "NOTE" }),
      expect.objectContaining({ accountId: refs[6], targetType: "SUPPORT_TICKET", reason: "SUPPORT_CONVERSATION" }),
      expect.objectContaining({ accountId: owner, targetType: "ACCOUNT", action: "CREDIT", field: null }),
    ]));
    expect(file.audit.some(row => row.accountId === refs[7])).toBe(false);
    expect(file.audit.map(row => row.at.getTime())).toEqual(file.audit.map(row => row.at.getTime()).sort((a, b) => b - a));
    operator = operators.pilotManager;
    expect((await readSubscriberFile(owner)).conversations).toEqual([]);
  });

  it("blocks access without a grant, missing accounts and the display of unaudited views", async () => {
    operator = null;
    await expect(readSubscriberFile(owner)).rejects.toThrow("NEXT_REDIRECT");
    operator = operators.none;
    await expect(readSubscriberFile(owner)).rejects.toThrow("404");
    operator = operators.manager;
    await expect(readSubscriberFile("app134-missing")).rejects.toThrow("404");
    await expect(readSubscriberFile(ids[2])).rejects.toThrow("404");
    const auditInsert = vi.spyOn(prisma.adminAccessLog, "create").mockRejectedValueOnce(new Error("Audit unavailable"));
    try {
      await expect(readSubscriberFile(owner)).rejects.toThrow("Audit unavailable");
    } finally {
      auditInsert.mockRestore();
    }
  });
});
