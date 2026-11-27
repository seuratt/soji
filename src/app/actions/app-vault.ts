"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { signUndo, verifyUndo } from "@/lib/app/undo-token";
import { taxTotalError } from "@/lib/app/vault-rules";

/** Tax vault profiles (spec 2026-11-18 §4): up to 3 per account, exactly one active once there is any. */
const MAX_TAX_PROFILES = 3;
const lineSchema = z.object({ name: z.string().trim().min(1).max(40), percent: z.number().min(0).max(100) });
/** APP-532 B QA I1: a set of percentages adds up to 100 % at most (a refined total, checked here and in both editors). */
const totalOk = (lines: { percent: number }[]) => !taxTotalError(lines);
const profileSchema = z
  .object({ name: z.string().trim().min(1).max(60), country: z.string().regex(/^[A-Z]{2}$/).nullable(), lines: z.array(lineSchema).min(1).max(8) })
  .refine((p) => totalOk(p.lines), { path: ["total"], message: "total" });
/** `fields`: the paths the server refused (APP-532 B QA I2), e.g. ["name"], ["lines", 1, "percent"], ["total"]. */
type R = { ok: boolean; fields?: (string | number)[][]; token?: string; inactive?: boolean };
const refused = (e: z.ZodError): R => ({ ok: false, fields: e.issues.map((i) => i.path as (string | number)[]) });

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
  if (!p.success) return refused(p.error);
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
  let autoId: string | null = null;
  if (row.active) {
    const next = await appDb().taxProfile.findFirst({ where: { accountId: a.id }, orderBy: { createdAt: "asc" } });
    if (next) {
      await appDb().taxProfile.update({ where: { id: next.id }, data: { active: true } });
      autoId = next.id;
    }
  }
  // APP-532 B QA M1: the undo carries the deleted set in a signed, single-purpose token (like the other v2 undos), plus which
  // set this delete made active, so the undo can tell an automatic choice from one the person made meanwhile.
  const token = signUndo("tax-profile-restore", a.id, { id: row.id, name: row.name, country: row.country, lines: row.lines, active: row.active, createdAt: row.createdAt.toISOString(), autoId });
  return { ...done(), token };
}

const restoreSchema = z.object({ id: z.string().min(1).max(40), name: z.string().trim().min(1).max(60), country: z.string().regex(/^[A-Z]{2}$/).nullable(), lines: z.array(lineSchema).min(1).max(8), active: z.boolean(), createdAt: z.string().datetime(), autoId: z.string().nullable() });

/**
 * Undo of `deleteTaxProfile` (APP-532 B, v2 Cofre). Trusts only the signed token from the delete (same account, same kind,
 * 15 minutes). Recreates the same set (id, lines, creation date). It comes back active only when it was active and no other
 * set has become the active one meanwhile; otherwise inactive (`inactive: true`, the toast says so). Refused when the id
 * exists again or the account already has 3 sets.
 */
export async function restoreTaxProfile(token: string): Promise<R> {
  const a = await account();
  if (!a) return { ok: false };
  const p = restoreSchema.safeParse(verifyUndo(token, "tax-profile-restore", a.id));
  if (!p.success) return { ok: false };
  if (await appDb().taxProfile.findUnique({ where: { id: p.data.id }, select: { id: true } })) return { ok: false };
  const others = await appDb().taxProfile.findMany({ where: { accountId: a.id }, select: { id: true, active: true } });
  if (others.length >= MAX_TAX_PROFILES) return { ok: false };
  const current = others.find((o) => o.active)?.id ?? null;
  // Active again only if it was, and the active set now is still the one this delete chose automatically (or none).
  const takeActive = others.length === 0 || (p.data.active && (current == null || current === p.data.autoId));
  await appDb().$transaction([
    ...(takeActive ? [appDb().taxProfile.updateMany({ where: { accountId: a.id }, data: { active: false } })] : []),
    appDb().taxProfile.create({ data: { id: p.data.id, accountId: a.id, name: p.data.name, country: p.data.country, lines: p.data.lines, active: takeActive, createdAt: new Date(p.data.createdAt) } }),
  ]);
  return { ...done(), inactive: p.data.active && !takeActive };
}
