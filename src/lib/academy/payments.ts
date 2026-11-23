import { appDb, stripeTransaction, usingAppPostgres } from "@/lib/app/db";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { getAcademySettings } from "./settings";
import { newVoucherCode } from "./crypto";
import { academyLocale, academyPath, fill } from "./locale";
import { sendAcademyMail } from "./mail";
import { revokeCertificates } from "./certificate";

export const VOUCHER_DAYS = 90;
export const ACADEMY_CONSENT_VERSION = "2026-11-academy-1";

const MAIL = {
  en: { subject: "Your SOJI Academy receipt and your free CV review", body: "Hi {name},\n\nThank you. All modules of SOJI Academy are now unlocked:\n{url}\n\nYour CV review code (valid {days} days, one use, only with this e-mail): {code}\nUse it on the result page of the CV Review.\n\nYou can ask for a refund within 14 days if you have not started the exam and have not used the CV review code. Reply to this e-mail." },
  pt: { subject: "O recibo da SOJI Academy e a tua análise de CV grátis", body: "Olá {name},\n\nObrigado. Todos os módulos da SOJI Academy estão desbloqueados:\n{url}\n\nO teu código de análise de CV (válido {days} dias, um só uso, só com este e-mail): {code}\nUsa-o na página de resultado do CV Review.\n\nPodes pedir reembolso nos 14 dias seguintes se não começaste o exame e não usaste o código. Responde a este e-mail." },
  es: { subject: "Tu recibo de SOJI Academy y tu revisión de CV gratis", body: "Hola {name},\n\nGracias. Todos los módulos de SOJI Academy están desbloqueados:\n{url}\n\nTu código de revisión de CV (válido {days} días, un solo uso, solo con este correo): {code}\nÚsalo en la página de resultado del CV Review.\n\nPuedes pedir el reembolso en 14 días si no has empezado el examen y no has usado el código. Responde a este correo." },
} as const;

/**
 * Called by the webhook AND on return from Stripe, so it is idempotent: only the call that flips `paidAt` from null does the rest.
 * Creates the CV voucher (level from `academy_voucher_level`) and sends the receipt. Never trusts the browser: the session comes from Stripe.
 */
export async function markAcademyPaid(session: Stripe.Checkout.Session): Promise<"paid" | "already" | "ignored"> {
  const learnerId = session.client_reference_id;
  if (!learnerId || session.metadata?.kind !== "academy" || session.payment_status !== "paid") return "ignored";
  const learner = await appDb().academyLearner.findUnique({ where: { id: learnerId } });
  if (!learner || learner.deletedAt) return "ignored";
  const flipped = await appDb().academyLearner.updateMany({
    where: { id: learner.id, paidAt: null },
    data: { paidAt: new Date(), stripeSessionId: session.id, amountCents: session.amount_total ?? null, refundedAt: null },
  });
  if (usingAppPostgres()) {
    if (!stripeTransaction()) await finishAcademyPaid(session);
    return flipped.count ? "paid" : "already";
  }
  if (flipped.count === 0) return "already";
  await deliverVoucher(learner);
  return "paid";
}

type LearnerForVoucher = { id: string; locale: string; name: string; email: string; paidAt: Date | null };

/** Replayed after a duplicate Stripe event if the separate MySQL voucher write failed. */
export async function finishAcademyPaid(session: Stripe.Checkout.Session) {
  if (!session.client_reference_id || session.payment_status !== "paid") return;
  const learner = await appDb().academyLearner.findUnique({ where: { id: session.client_reference_id } });
  if (!learner || learner.deletedAt || learner.refundedAt || !learner.paidAt || learner.stripeSessionId !== session.id) return;
  await deliverVoucher(learner, `stripe-${session.id}`);
}

async function deliverVoucher(learner: LearnerForVoucher, stableId?: string) {
  const settings = await getAcademySettings();
  const data = {
    learnerId: learner.id, code: newVoucherCode(), level: settings.voucherLevel,
    expiresAt: new Date((learner.paidAt?.getTime() ?? Date.now()) + VOUCHER_DAYS * 86_400_000),
  };
  const voucher = await prisma.cvVoucher.create({ data: stableId ? { id: stableId, ...data } : data }).catch(async (error: unknown) => {
    if (stableId && (error as { code?: string }).code === "P2002" &&
        await prisma.cvVoucher.findUnique({ where: { id: stableId }, select: { id: true } })) return null;
    throw error;
  });
  if (!voucher) return;
  const l = academyLocale(learner.locale);
  await sendAcademyMail({
    to: learner.email,
    subject: MAIL[l].subject,
    text: fill(MAIL[l].body, { name: learner.name.split(" ")[0] || learner.name, url: absoluteUrl(academyPath(l, "/academy/me")), code: voucher.code, days: VOUCHER_DAYS }),
  }).catch((e) => console.error("academy receipt mail failed", e instanceof Error ? e.message : e));
}

/** A full refund in Stripe: the learner loses paid access, the certificate is revoked and an unused voucher stops working. */
export async function markAcademyRefunded(learnerId: string) {
  const now = new Date();
  await appDb().academyLearner.updateMany({ where: { id: learnerId, refundedAt: null }, data: { refundedAt: now } });
  await revokeCertificates(learnerId, "refund");
  if (!stripeTransaction()) await finishAcademyRefunded(learnerId);
}

export async function finishAcademyRefunded(learnerId: string) {
  await prisma.cvVoucher.updateMany({ where: { learnerId, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
}
