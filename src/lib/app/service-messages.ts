import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional, type MailResult } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { accountTransaction } from "./account-transaction";
import { BILLING_MAIL_COPY } from "./copy-billing-mail";
import { appLocale, appPath } from "./copy";
import { appDb, usingAppPostgres } from "./db";
import { sdb } from "@/lib/supabase-db";
import { getAppStripe } from "./stripe-app";
import { APP_AUTH_COPY } from "./copy-auth";

/**
 * APP-141 · Controlled service messages about an account or an invoice. Only the existing circuits: payment instructions
 * point to the Plan page (card update / Stripe portal), email confirmation reuses the App verification. Eligibility is
 * checked when the operator opens the preview, again under the account lock, and once more right before the provider call.
 * One message per kind and reference in RESEND_WINDOW_MS, unless the previous attempt failed.
 */
export const RESEND_WINDOW_MS = 24 * 3_600_000;
export const SERVICE_KINDS = {
  PAYMENT_INSTRUCTIONS: { template: "billing_failed_v1", label: "Instruções de pagamento" },
  VERIFY_EMAIL: { template: "verify_email_v1", label: "Confirmação de email" },
} as const;
export type ServiceKind = keyof typeof SERVICE_KINDS;
export type ServiceRefusal = "unavailable" | "settled" | "no_invoice" | "verified" | "duplicate" | "invalid";

const input = z.object({
  accountId: z.string().min(1).max(191),
  kind: z.enum(["PAYMENT_INSTRUCTIONS", "VERIFY_EMAIL"]),
  reason: z.string().trim().min(3).max(200),
  ticket: z.string().trim().max(191).optional().transform((v) => v || null),
});
const capabilities = (kind: ServiceKind) => kind === "PAYMENT_INSTRUCTIONS" ? ["billing:write"] as const : ["support:operate", "accounts:manage"] as const;
const OVERDUE = ["FAILED", "RETRY", "OPEN"];

type Target = { id: string; email: string; name: string; locale: string; deletedAt: Date | null; emailVerifiedAt: Date | null };
async function eligibility(db: Pick<Prisma.TransactionClient, "academyLearner" | "billingState">, accountId: string, kind: ServiceKind) {
  const account = await db.academyLearner.findUnique({
    where: { id: accountId }, select: { id: true, email: true, name: true, locale: true, deletedAt: true, emailVerifiedAt: true },
  }) as Target | null;
  if (!account || account.deletedAt) return { refusal: "unavailable" as const };
  if (kind === "VERIFY_EMAIL") return account.emailVerifiedAt ? { refusal: "verified" as const, account } : { account, reference: null };
  const billing = await db.billingState.findUnique({ where: { accountId } });
  if (!billing?.invoiceId || !billing.invoiceKind || !OVERDUE.includes(billing.invoiceKind)) return { refusal: "no_invoice" as const, account };
  if (billing.invoiceStatus === "paid" || !["past_due", "unpaid"].includes(billing.status ?? "")) return { refusal: "settled" as const, account };
  return { account, reference: billing.invoiceId };
}

/** Stripe is asked directly when it is reachable: a settled or void invoice never gets a payment reminder. */
async function invoiceStillOpen(invoiceId: string) {
  const stripe = getAppStripe();
  if (!stripe) return true; // projection only (the webhook keeps it current); the dialog says so
  const invoice = await stripe.invoices.retrieve(invoiceId);
  return invoice.status === "open" || invoice.status === "uncollectible";
}

function template(kind: ServiceKind, account: Target) {
  const l = appLocale(account.locale);
  if (kind === "PAYMENT_INSTRUCTIONS") {
    const m = BILLING_MAIL_COPY[l].failed;
    return { locale: l, subject: m.subject, heading: m.heading, body: m.body, button: m.button, href: absoluteUrl(appPath(l, "/billing")) };
  }
  const c = APP_AUTH_COPY[l].mail;
  return { locale: l, subject: c.verifySubject, heading: c.verifyHeading, body: c.verifyBody, button: c.verifyButton, href: null };
}

/** What the confirmation dialog shows: recipient, language, template, reference and whether it may be sent now. */
export async function previewServiceMessage(accountId: string, kind: ServiceKind) {
  const result = await eligibility(appDb(), accountId, kind);
  if (!result.account) return { kind, refusal: result.refusal };
  const t = template(kind, result.account);
  return {
    kind, refusal: "refusal" in result ? result.refusal : null, recipient: result.account.email, locale: t.locale,
    subject: t.subject, template: SERVICE_KINDS[kind].template, reference: "reference" in result ? result.reference : null,
    checksStripe: kind === "PAYMENT_INSTRUCTIONS" && !!getAppStripe(),
  };
}

export async function sendServiceMessage(raw: unknown): Promise<{ status: "sent" | "failed" | "unknown" | "canceled" } | { status: ServiceRefusal }> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { status: "invalid" };
  const { accountId, kind, reason, ticket } = parsed.data;
  const access = await requireAppAdmin(...capabilities(kind));
  const queued = await accountTransaction(accountId, async (tx) => {
    const result = await eligibility(tx, accountId, kind);
    if ("refusal" in result) return { refusal: result.refusal };
    const recent = await tx.serviceMessage.findFirst({
      where: { accountId, kind, reference: result.reference, createdAt: { gt: new Date(Date.now() - RESEND_WINDOW_MS) }, state: { notIn: ["FAILED", "CANCELED"] } },
      select: { id: true },
    });
    if (recent) return { refusal: "duplicate" as const };
    const t = template(kind, result.account);
    const row = await tx.serviceMessage.create({
      data: { accountId, kind, reference: result.reference, ticketRef: ticket, reason, locale: t.locale, template: SERVICE_KINDS[kind].template, state: "QUEUED", operatorEmail: access.actor.email },
      select: { id: true },
    });
    await recordAppAdminAudit(tx, access, { targetId: accountId, action: "SERVICE_MESSAGE", reason: kind, field: SERVICE_KINDS[kind].template });
    return { id: row.id, account: result.account, reference: result.reference };
  });
  await afterAuditedWrite();
  if ("refusal" in queued) return { status: queued.refusal! };

  // Payment may have arrived after the row was queued: ask Stripe once more and cancel instead of sending.
  if (kind === "PAYMENT_INSTRUCTIONS" && queued.reference && !(await invoiceStillOpen(queued.reference).catch(() => true))) {
    await appDb().serviceMessage.update({ where: { id: queued.id }, data: { state: "CANCELED", error: "invoice settled before sending" } });
    return { status: "canceled" };
  }
  let sent: MailResult;
  try {
    sent = await deliver(kind, queued.account);
  } catch (error) {
    sent = { ok: false, provider: "none", error: error instanceof Error ? error.message : String(error), uncertain: true } as MailResult;
  }
  const state = sent.ok ? "ACCEPTED" : sent.uncertain ? "UNKNOWN" : "FAILED";
  await appDb().serviceMessage.update({
    where: { id: queued.id },
    data: { state, provider: String(sent.provider).slice(0, 16), providerId: ("id" in sent && sent.id ? String(sent.id) : null), error: sent.ok ? null : (sent.error ?? "provider error").slice(0, 160), sentAt: new Date() },
  });
  return { status: state === "ACCEPTED" ? "sent" : state === "UNKNOWN" ? "unknown" : "failed" };
}

async function deliver(kind: ServiceKind, account: Target): Promise<MailResult> {
  if (kind === "VERIFY_EMAIL") {
    if (usingAppPostgres()) {
      // Supabase Auth owns the confirmation there; App tokens live in MySQL and cannot point at a Supabase account.
      const row = await sdb().academyLearner.findUnique({ where: { id: account.id }, select: { authUserId: true } });
      if (!row?.authUserId) return { ok: false, provider: "supabase", error: "no Supabase identity yet (first login pending)" };
      const { supabaseAdmin } = await import("@/lib/supabase/admin");
      const { authCallbackUrl } = await import("./supabase-auth");
      const { error } = await supabaseAdmin().auth.resend({ type: "signup", email: account.email, options: { emailRedirectTo: authCallbackUrl("signup", appLocale(account.locale), "app") } });
      return error ? { ok: false, provider: "supabase", error: error.message } : { ok: true, provider: "supabase" };
    }
    const { sendAppVerification } = await import("@/app/actions/app-auth");
    return sendAppVerification(account);
  }
  const t = template(kind, account);
  const { html, text } = renderAppEmail({ locale: t.locale, heading: t.heading, body: t.body, button: { label: t.button, href: t.href! } });
  return sendTransactional({ to: account.email, subject: t.subject, html, text, tag: "service_payment_instructions", locale: t.locale });
}

/** History for the account file: manual messages here, automatic billing e-mails from the mail log (MySQL). */
export async function serviceHistory(accountId: string, email: string) {
  const [manual, automatic] = await Promise.all([
    appDb().serviceMessage.findMany({ where: { accountId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 10 }),
    prisma.emailLog.findMany({
      where: { to: email, kind: { in: ["app_billing_failed", "app_billing_paid", "app_billing_canceled", "app_billing_ended", "app_verify_email"] } },
      orderBy: { createdAt: "desc" }, take: 10, select: { id: true, kind: true, status: true, createdAt: true },
    }),
  ]);
  return { manual, automatic };
}
