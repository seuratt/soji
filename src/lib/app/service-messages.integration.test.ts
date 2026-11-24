import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MailMessage, MailResult } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";

/** APP-141 · service messages on both backends (scripts/test-integration.sh runs it twice). No real e-mail is sent. */
type Identity = { id: string; email: string };
let operator: Identity | null = null;
const sent: MailMessage[] = [];
let next: MailResult = { ok: true, provider: "dev", id: "local" };
let invoiceStatus = "open";
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (m: MailMessage) => { sent.push(m); return next; }),
}));
vi.mock("./stripe-app", async (original) => ({
  ...(await original<typeof import("./stripe-app")>()),
  getAppStripe: () => ({ invoices: { retrieve: vi.fn(async () => ({ status: invoiceStatus })) } }),
}));

const postgres = process.env.APP_DB === "supabase";

describe.skipIf(process.env.SOJI_APP141_TEST !== "1")(`APP-141 service messages (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  let m: { db: typeof import("./db"); svc: typeof import("./service-messages") };
  let billing: Identity, support: Identity;
  const db = () => m.db.appDb();
  const account = async (name: string, extra: Record<string, unknown> = {}) => db().academyLearner.create({
    data: { email: `app141-${name}-${run}@example.test`, name, emailVerifiedAt: new Date(), src: "app", locale: "pt", ...extra }, select: { id: true, email: true },
  });
  const overdue = (accountId: string, invoiceId = `in_${run}_${accountId.slice(-5)}`) => db().billingState.create({
    data: { accountId, subscriptionId: `sub_${run}_${accountId.slice(-5)}`, status: "past_due", cadence: "MONTHLY", invoiceId, invoiceKind: "FAILED", invoiceStatus: "open" },
  });
  const send = (accountId: string, kind = "PAYMENT_INSTRUCTIONS", reason = "Pedido SA-1 sobre pagamento") => m.svc.sendServiceMessage({ accountId, kind, reason, ticket: "SA-1" });

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app141_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app141_test database in MySQL mode");
    }
    m = { db: await import("./db"), svc: await import("./service-messages") };
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
    billing = await prisma.user.create({ data: { email: `billing-${run}@example.test`, password: "x", appAdminCapabilities: ["billing:write", "billing:read"] }, select: { id: true, email: true } });
    support = await prisma.user.create({ data: { email: `support-${run}@example.test`, password: "x", appAdminCapabilities: ["support:operate"] }, select: { id: true, email: true } });
  });

  beforeEach(() => { operator = billing; sent.length = 0; next = { ok: true, provider: "dev", id: "local" }; invoiceStatus = "open"; });

  afterAll(async () => {
    if (!m) return;
    const ids = (await db().academyLearner.findMany({ where: { email: { contains: run } }, select: { id: true } })).map((a) => a.id);
    await db().serviceMessage.deleteMany({ where: { accountId: { in: ids } } });
    await db().billingState.deleteMany({ where: { accountId: { in: ids } } });
    await db().academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: [billing?.id, support?.id].filter(Boolean) as string[] } } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    vi.unstubAllEnvs();
  });

  it("previews recipient, language, template and invoice, sends once and refuses a repeat within 24 h", async () => {
    const a = await account("pay");
    await overdue(a.id);
    const preview = await m.svc.previewServiceMessage(a.id, "PAYMENT_INSTRUCTIONS");
    expect(preview).toMatchObject({ refusal: null, recipient: a.email, locale: "pt", template: "billing_failed_v1", reference: `in_${run}_${a.id.slice(-5)}`, checksStripe: true });
    const [first, second] = await Promise.all([send(a.id), send(a.id)]);
    expect([first.status, second.status].sort()).toEqual(["duplicate", "sent"]);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: a.email, tag: "service_payment_instructions", locale: "pt" });
    expect(sent[0].html).toContain("/pt/app/billing");
    const [row] = await db().serviceMessage.findMany({ where: { accountId: a.id } });
    expect(row).toMatchObject({ state: "ACCEPTED", provider: "dev", operatorEmail: billing.email, ticketRef: "SA-1", template: "billing_failed_v1" });
    expect((await send(a.id)).status).toBe("duplicate");
    await m.db.appDb(); // keep the client warm for the audit check
    const { afterAuditedWrite } = await import("@/lib/admin/app-audit");
    await afterAuditedWrite();
    expect(await prisma.adminAccessLog.count({ where: { accountId: a.id, action: "SERVICE_MESSAGE", reason: "PAYMENT_INSTRUCTIONS" } })).toBe(1);
  });

  it("does not remind a settled invoice: refused before, cancelled when payment lands during the send", async () => {
    const settled = await account("settled");
    await db().billingState.create({ data: { accountId: settled.id, subscriptionId: "s", status: "active", invoiceId: "in_paid", invoiceKind: "RECOVERED", invoiceStatus: "paid" } });
    expect((await send(settled.id)).status).toBe("no_invoice");
    const race = await account("race");
    await overdue(race.id);
    invoiceStatus = "paid"; // Stripe already has the payment, the webhook has not arrived yet
    expect((await send(race.id)).status).toBe("canceled");
    expect(sent).toHaveLength(0);
    expect((await db().serviceMessage.findFirst({ where: { accountId: race.id } }))?.state).toBe("CANCELED");
  });

  it("records provider failures and allows a new attempt after one", async () => {
    const a = await account("fail");
    await overdue(a.id);
    next = { ok: false, provider: "smtp", error: "rate limited" };
    expect((await send(a.id)).status).toBe("failed");
    next = { ok: false, provider: "smtp", error: "timeout", uncertain: true };
    expect((await send(a.id)).status).toBe("unknown");
    expect((await send(a.id)).status).toBe("duplicate"); // an unconfirmed attempt blocks repeats
    const states = (await db().serviceMessage.findMany({ where: { accountId: a.id }, orderBy: { createdAt: "asc" } })).map((r) => [r.state, r.error]);
    expect(states).toEqual([["FAILED", "rate limited"], ["UNKNOWN", "timeout"]]);
  });

  it("keeps billing messages to billing operators and confirmation e-mails to support", async () => {
    const a = await account("caps", { emailVerifiedAt: null });
    await overdue(a.id);
    operator = support;
    await expect(send(a.id)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect((await m.svc.previewServiceMessage(a.id, "VERIFY_EMAIL")).refusal).toBeNull();
    const verify = await send(a.id, "VERIFY_EMAIL", "Pessoa não recebeu o email");
    // MySQL: App verification e-mail. PostgreSQL: Supabase Auth owns it; without a Supabase identity the attempt fails cleanly.
    if (postgres) expect(verify.status).toBe("failed");
    else { expect(verify.status).toBe("sent"); expect(sent.at(-1)?.tag).toBe("verify_email"); }
    const verified = await account("verified");
    expect((await send(verified.id, "VERIFY_EMAIL")).status).toBe("verified");
    expect((await m.svc.sendServiceMessage({ accountId: a.id, kind: "VERIFY_EMAIL", reason: "x" })).status).toBe("invalid");
  });

  it.runIf(postgres)("on Supabase, resends the confirmation through Supabase Auth for a linked identity", async () => {
    operator = support;
    const { supabaseAdmin } = await import("@/lib/supabase/admin");
    const email = `app141-auth-${run}@example.test`;
    const { data } = await supabaseAdmin().auth.admin.createUser({ email, password: `Pw-${run}-long-enough`, email_confirm: false });
    try {
      const a = await db().academyLearner.create({ data: { email, name: "Auth", src: "app", locale: "en", authUserId: data.user!.id } as never, select: { id: true } });
      expect((await send(a.id, "VERIFY_EMAIL", "Resend the confirmation")).status).toBe("sent");
      expect((await db().serviceMessage.findFirst({ where: { accountId: a.id } }))).toMatchObject({ state: "ACCEPTED", provider: "supabase" });
    } finally {
      await supabaseAdmin().auth.admin.deleteUser(data.user!.id).catch(() => {});
    }
  });
});
