import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Encryption at rest for free-text the person writes in the finance module (risk R7, APP-220). AES-256-GCM, random 12-byte IV,
 * stored as "v1:<iv>:<tag>:<data>" (base64url). Key: APP_DATA_KEY (any long secret; hashed to 32 bytes).
 * Without a key in production, `seal` returns null so nothing is stored in clear text; outside production a fixed dev key is used.
 */
function key(env: NodeJS.ProcessEnv = process.env): Buffer | null {
  const raw = env.APP_DATA_KEY;
  if (raw && raw.length >= 16) return createHash("sha256").update(raw).digest();
  if (env.NODE_ENV !== "production") return createHash("sha256").update("soji-dev-only-key").digest();
  return null;
}

const b64 = (b: Buffer) => b.toString("base64url");

export function seal(text: string | null | undefined, env?: NodeJS.ProcessEnv): string | null {
  const t = (text ?? "").trim();
  const k = key(env);
  if (!t || !k) return null;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([c.update(t, "utf8"), c.final()]);
  return `v1:${b64(iv)}:${b64(c.getAuthTag())}:${b64(data)}`;
}

/** Returns null for empty input, a wrong key or tampered data (never throws). */
export function open(sealed: string | null | undefined, env?: NodeJS.ProcessEnv): string | null {
  if (!sealed) return null;
  const k = key(env);
  const [v, iv, tag, data] = sealed.split(":");
  if (!k || v !== "v1" || !iv || !tag || !data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const CV_VERSION = 1;
const CV_HEADER = 29; // version byte, 12-byte nonce, 16-byte authentication tag

function cvKey(): Buffer {
  const raw = process.env.APP_DATA_KEY;
  if (!raw || raw.length < 32) throw new Error("A local APP_DATA_KEY is required for CV storage");
  // Separate the CV encryption key from the finance text encryption key.
  return createHash("sha256").update("soji/cv-files/v1\0").update(raw).digest();
}

export function sealCv(bytes: Uint8Array, path: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cvKey(), iv);
  cipher.setAAD(Buffer.from(path));
  const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([Buffer.from([CV_VERSION]), iv, cipher.getAuthTag(), body]);
}

export function openCv(box: Buffer, path: string): Buffer {
  if (box.length <= CV_HEADER || box[0] !== CV_VERSION) throw new Error("Invalid CV envelope");
  const cipher = createDecipheriv("aes-256-gcm", cvKey(), box.subarray(1, 13));
  cipher.setAAD(Buffer.from(path));
  cipher.setAuthTag(box.subarray(13, CV_HEADER));
  return Buffer.concat([cipher.update(box.subarray(CV_HEADER)), cipher.final()]);
}
