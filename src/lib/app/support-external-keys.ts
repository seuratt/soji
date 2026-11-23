import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";

export const SUPPORT_LINK_MS = 30 * 60 * 1000;
export const SUPPORT_DRAFT_MS = 24 * 60 * 60 * 1000;
export const SUPPORT_LINK_COOLDOWN_MS = 60 * 1000;
export const SUPPORT_SESSION_COOKIE = "soji_support";
export const SUPPORT_DRAFT_COOKIE = "soji_support_draft";
export const secretToken = () => randomBytes(32).toString("base64url");
export const secretDigest = (token: string) => createHash("sha256").update(token).digest("hex");
export const validSecret = (token: unknown): token is string => typeof token === "string" && /^[a-zA-Z0-9_-]{43}$/.test(token);

export async function rotateSupportLink(
  db: Pick<Prisma.TransactionClient, "supportExternalRequest">,
  where: Prisma.SupportExternalRequestWhereInput & { id: string },
  now: Date,
) {
  const token = secretToken();
  const result = await db.supportExternalRequest.updateMany({
    where,
    data: { linkHash: secretDigest(token), linkExpiresAt: new Date(now.getTime() + SUPPORT_LINK_MS), lastLinkAt: now },
  });
  return result.count ? token : null;
}
