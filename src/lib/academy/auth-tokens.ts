import { hashToken, newSecret } from "@/lib/academy/crypto";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { academyLocale, academyPath, fill } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { sendAcademyMail } from "@/lib/academy/mail";

/**
 * One-time e-mail tokens and the Academy verification e-mail. Kept out of "use server" files on purpose: an exported
 * function there is callable from any browser, and these take an account id and an address from the caller.
 */
const VERIFY_MS = 24 * 3_600_000;
const RESET_MS = 3_600_000;

export async function issueAuthToken(learnerId: string, purpose: "verify_email" | "reset_password") {
  const secret = newSecret();
  await prisma.academyAuthToken.updateMany({ where: { learnerId, purpose, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.academyAuthToken.create({ data: { learnerId, purpose, tokenHash: hashToken(secret), expiresAt: new Date(Date.now() + (purpose === "verify_email" ? VERIFY_MS : RESET_MS)) } });
  return secret;
}

export async function sendAcademyVerification(learner: { id: string; email: string; name: string; locale: string }) {
  const l = academyLocale(learner.locale);
  const c = AUTH_COPY[l].mail;
  const url = absoluteUrl(academyPath(l, `/academy/verify-email/${await issueAuthToken(learner.id, "verify_email")}`));
  await sendAcademyMail({ to: learner.email, subject: c.verifySubject, text: fill(c.verifyBody, { name: learner.name.split(" ")[0] || learner.name, url }) });
}
