"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentAccess } from "@/lib/app/entitlements-server";

/** Saved calculator simulations (APP-093). Everyone signed in; free plan keeps at most 5, paid plans 50. */
const FREE_SIM_LIMIT = 5;
const PAID_SIM_LIMIT = 50;

const input = z.record(z.string(), z.unknown()).refine((o) => JSON.stringify(o).length <= 8000, "too big");

export async function saveSimulation(kind: "TARGET" | "COMPARE" | "FX", label: string, data: unknown): Promise<{ ok: boolean; error?: "signed_out" | "limit" | "invalid" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!["TARGET", "COMPARE", "FX"].includes(kind)) return { ok: false, error: "invalid" };
  const parsed = input.safeParse(data);
  const name = label.trim().slice(0, 80);
  if (!parsed.success || !name) return { ok: false, error: "invalid" };
  const count = await appDb().calcSim.count({ where: { accountId: account.id } });
  if (count >= (ent.paid ? PAID_SIM_LIMIT : FREE_SIM_LIMIT)) return { ok: false, error: "limit" };
  await appDb().calcSim.create({ data: { accountId: account.id, kind, label: name, input: parsed.data as object } });
  revalidatePath("/[locale]/app/calculator", "page");
  return { ok: true };
}

export async function deleteSimulation(id: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false };
  await appDb().calcSim.deleteMany({ where: { id, accountId: account.id } });
  revalidatePath("/[locale]/app/calculator", "page");
  return { ok: true };
}
