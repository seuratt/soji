"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { reservedSlug, slugify, validSlug } from "@/lib/app/public-profile";

/** Public profile settings (spec 2026-11-18 §8): paid plans, switch on. Turning it off hides the page at once. */
export async function savePublicProfile(input: { on: boolean; slug: string; name: "FULL" | "INITIALS"; index: boolean }): Promise<{ ok: true; slug: string } | { ok: false; error: "off" | "forbidden" | "slug" | "taken" }> {
  if (!(await getAppSettings()).publicProfileEnabled) return { ok: false, error: "off" };
  const { account, ent } = await currentAccess();
  if (!account || !ent.paid) return { ok: false, error: "forbidden" };
  const slug = slugify(input.slug || account.name || "");
  if (!validSlug(slug) || reservedSlug(slug)) return { ok: false, error: "slug" };
  const other = await appDb().academyLearner.findUnique({ where: { publicSlug: slug }, select: { id: true } });
  if (other && other.id !== account.id) return { ok: false, error: "taken" };
  await appDb().academyLearner.update({ where: { id: account.id }, data: { publicOn: !!input.on, publicSlug: slug, publicName: input.name === "FULL" ? "FULL" : "INITIALS", publicIndex: !!input.on && !!input.index } });
  revalidatePath("/[locale]/app/settings", "page");
  return { ok: true, slug };
}
