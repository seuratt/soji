"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";

/** Tax vault profiles (spec 2026-11-18 §4): up to 3 per account, exactly one active once there is any. */
const MAX_TAX_PROFILES = 3;
const lineSchema = z.object({ name: z.string().trim().min(1).max(40), percent: z.number().min(0).max(100) });
const profileSchema = z.object({ name: z.string().trim().min(1).max(60), country: z.string().regex(/^[A-Z]{2}$/).nullable(), lines: z.array(lineSchema).min(1).max(8) });
type R = { ok: boolean };

async function account() {
  try {
    return (await requireFeature("finance", "edit")).account;
  } catch (e) {
    if (e instanceof AppAccessError) return null;
    throw e;
  }
}
const done = (): R => {
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
};

export async function saveTaxProfile(id: string | null, input: z.input<typeof profileSchema>): Promise<R> {
  const a = await account();
  if (!a) return { ok: false };
  const p = profileSchema.safeParse(input);
  if (!p.success) return { ok: false };
  const data = { name: p.data.name, country: p.data.country, lines: p.data.lines };
  if (id) {
    const r = await appDb().taxProfile.updateMany({ where: { id, accountId: a.id }, data });
    return r.count ? done() : { ok: false };
  }
  const count = await appDb().taxProfile.count({ where: { accountId: a.id } });
  if (count >= MAX_TAX_PROFILES) return { ok: false };
  await appDb().taxProfile.create({ data: { accountId: a.id, ...data, active: count === 0 } });
  return done();
}

export async function activateTaxProfile(id: string): Promise<R> {
  const a = await account();
  if (!a) return { ok: false };
  if (!(await appDb().taxProfile.findFirst({ where: { id, accountId: a.id }, select: { id: true } }))) return { ok: false };
  await appDb().$transaction([appDb().taxProfile.updateMany({ where: { accountId: a.id }, data: { active: false } }), appDb().taxProfile.update({ where: { id }, data: { active: true } })]);
  return done();
}

export async function deleteTaxProfile(id: string): Promise<R> {
  const a = await account();
  if (!a) return { ok: false };
  const row = await appDb().taxProfile.findFirst({ where: { id, accountId: a.id } });
  if (!row) return { ok: false };
  await appDb().taxProfile.delete({ where: { id } });
  // Keep one active when others remain.
  if (row.active) {
    const next = await appDb().taxProfile.findFirst({ where: { accountId: a.id }, orderBy: { createdAt: "asc" } });
    if (next) await appDb().taxProfile.update({ where: { id: next.id }, data: { active: true } });
  }
  return done();
}

const restoreSchema = profileSchema.extend({ id: z.string().min(1).max(40), active: z.boolean(), createdAt: z.string().datetime() });

/**
 * Undo of `deleteTaxProfile` (APP-532 B, v2 Cofre): recreates the same set — same id, lines, creation date (so the order
 * stays) and active state. Refused when the id exists again or the account already has 3 sets.
 */
export async function restoreTaxProfile(input: z.input<typeof restoreSchema>): Promise<R> {
  const a = await account();
  if (!a) return { ok: false };
  const p = restoreSchema.safeParse(input);
  if (!p.success) return { ok: false };
  if (await appDb().taxProfile.findUnique({ where: { id: p.data.id }, select: { id: true } })) return { ok: false };
  const count = await appDb().taxProfile.count({ where: { accountId: a.id } });
  if (count >= MAX_TAX_PROFILES) return { ok: false };
  const active = p.data.active || count === 0;
  await appDb().$transaction([
    ...(active ? [appDb().taxProfile.updateMany({ where: { accountId: a.id }, data: { active: false } })] : []),
    appDb().taxProfile.create({ data: { id: p.data.id, accountId: a.id, name: p.data.name, country: p.data.country, lines: p.data.lines, active, createdAt: new Date(p.data.createdAt) } }),
  ]);
  return done();
}
