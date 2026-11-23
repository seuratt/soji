import { createHmac, timingSafeEqual } from "node:crypto";

/** Expiring download link for the Pay Index PDF: "<expiry-ms>.<signature>". No personal data inside. */
const TTL_MS = 30 * 86_400_000;

function secret() {
  const s = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? process.env.CRON_SECRET;
  if (!s) throw new Error("No signing secret configured");
  return s;
}

const sign = (exp: string) => createHmac("sha256", secret()).update(`pay-index-pdf:${exp}`).digest("base64url");

export function makePdfToken(now = Date.now()) {
  const exp = String(now + TTL_MS);
  return `${exp}.${sign(exp)}`;
}

export function verifyPdfToken(token: string, now = Date.now()) {
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d{10,16}$/.test(exp) || Number(exp) < now) return false;
  const good = Buffer.from(sign(exp));
  const given = Buffer.from(sig);
  return good.length === given.length && timingSafeEqual(good, given);
}
