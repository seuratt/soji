import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const capabilities = [
  "support:operate",
  "accounts:manage",
  "billing:read",
  "billing:write",
  "campaigns:manage",
  "pilot:admin",
] as const;

export type AppAdminCapability = (typeof capabilities)[number];
type Identity = { id?: string; email?: string | null };

export type AppAdminActor = {
  id: string;
  email: string;
  capabilities: ReadonlySet<AppAdminCapability>;
};

/** Only the Auth.js admin session supplies identity. Grants are read live and provisioned explicitly in MySQL. */
export async function getAppAdminActor(user: Identity | null | undefined): Promise<AppAdminActor | null> {
  if (!user?.id || !user.email) return null;
  const operator = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, appAdminCapabilities: true },
  });
  if (!operator || operator.email !== user.email) return null;
  const grants = operator.appAdminCapabilities;
  const enabled = Array.isArray(grants) ? capabilities.filter((capability) => grants.includes(capability)) : [];
  return { id: operator.id, email: operator.email, capabilities: new Set(enabled) };
}

export function grantedAppCapability(actor: AppAdminActor | null, required: readonly AppAdminCapability[]) {
  return required.find((capability) => actor?.capabilities.has(capability));
}

export async function requireAppAdmin(...required: AppAdminCapability[]) {
  const session = await auth();
  if (!session) redirect("/admin/login");
  const actor = await getAppAdminActor(session.user);
  const capability = grantedAppCapability(actor, required);
  if (!actor || !capability) notFound();
  return { actor, capability };
}
