import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time check of the x-cron-secret header (audit S10.1). Hashing first makes both sides the same length. */
export function cronSecretOk(given: string | null, secret: string | undefined): boolean {
  if (!secret || !given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}
