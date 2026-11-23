import { createHmac, randomBytes } from "node:crypto";

/** 24 random bytes as hex: the public, unguessable handle for a result page. */
export const newCvToken = () => randomBytes(24).toString("hex");

function secret() {
  const s = process.env.CV_IP_HASH_SECRET ?? process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? process.env.CRON_SECRET;
  if (!s) throw new Error("No signing secret configured");
  return s;
}

/** Per-day HMAC of the sender address: enough to rate-limit, useless for tracking (and purged with the record). */
export function ipHash(ip: string, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  return createHmac("sha256", `${secret()}:cv-ip`).update(`${day}:${ip}`).digest("hex");
}
