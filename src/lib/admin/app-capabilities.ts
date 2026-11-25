/** Every App backoffice capability. Kept free of server-only imports so the startup migration can read it. */
export const APP_ADMIN_CAPABILITIES = [
  "support:operate",
  "accounts:manage",
  "billing:read",
  "billing:write",
  "campaigns:manage",
  "pilot:admin",
] as const;

export type AppAdminCapability = (typeof APP_ADMIN_CAPABILITIES)[number];

/**
 * Emails listed in APP_ADMIN_BOOTSTRAP_EMAILS (comma separated; ADMIN_EMAIL when unset) receive every capability once, on server start,
 * but only while their grant column is still NULL (never provisioned). A later explicit revoke, even to [], is kept.
 */
export function bootstrapAdminEmails(env: NodeJS.ProcessEnv = process.env) {
  // Without the list, the site owner (ADMIN_EMAIL, the account prisma/seed.ts creates) is the first operator.
  const list = env.APP_ADMIN_BOOTSTRAP_EMAILS?.trim() || env.ADMIN_EMAIL || "";
  return [...new Set(list.split(",").map((e) => e.trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+$/.test(e)))];
}
