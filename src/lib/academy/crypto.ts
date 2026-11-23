import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

export const MIN_PASSWORD = 10;
const MAX_PASSWORD = 200;

/** Password rules: long enough, not absurdly long (scrypt cost), and not just one repeated character. */
export function passwordProblem(pw: string): "too_short" | "too_long" | "too_weak" | null {
  if (pw.length < MIN_PASSWORD) return "too_short";
  if (pw.length > MAX_PASSWORD) return "too_long";
  if (new Set(pw).size < 4) return "too_weak";
  return null;
}

/** scrypt with a random salt. Stored as "salt:hash" (hex). The password itself is never stored or logged. */
export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(pw.normalize("NFKC"), salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(pw: string, stored: string | null | undefined): boolean {
  // Always do the work, so a missing account takes as long as a wrong password.
  const [saltHex, hashHex] = (stored ?? "00:00").split(":");
  const salt = Buffer.from(saltHex ?? "", "hex");
  const expected = Buffer.from(hashHex ?? "", "hex");
  const actual = scryptSync(pw.normalize("NFKC"), salt.length ? salt : Buffer.alloc(16), expected.length || 64);
  return !!stored && expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** A random secret for a cookie or an e-mail link (the browser/e-mail gets this; the database gets `hashToken`). */
export const newSecret = () => randomBytes(32).toString("hex");
export const hashToken = (secret: string) => createHash("sha256").update(secret).digest("hex");

/** 12 characters, no look-alikes (0/O, 1/I/L). Random, never derived from an id. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newCertificateCode(len = 12): string {
  let out = "";
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return out;
}
export const isCertificateCode = (s: string) => /^[A-HJKMNP-Z2-9]{12}$/.test(s);

/** A voucher code: easy to type, e.g. "ACAD-7KQ2-M9XP". */
export function newVoucherCode(): string {
  const part = () => newCertificateCode(4);
  return `ACAD-${part()}-${part()}`;
}
