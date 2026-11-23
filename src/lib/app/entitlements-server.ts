import { getLearner } from "@/lib/academy/session";
import { getEntitlement, type Feature, type Mode } from "./entitlements";
import type { Account } from "./account";

export class AppAccessError extends Error {
  constructor(public readonly reason: "signed_out" | "forbidden", public readonly feature?: Feature) {
    super(reason === "signed_out" ? "Not signed in" : `No access to ${feature}`);
  }
}

/** The signed-in account and what it may do, read fresh from the database on every call. */
export async function currentAccess() {
  const account = (await getLearner()) as Account | null;
  return { account, ent: getEntitlement(account, new Date()) };
}

/**
 * Guard for every server action and route handler that reads or writes app data (APP-017).
 * Throws AppAccessError; callers turn it into a 401/403 or a redirect.
 */
export async function requireFeature(feature: Feature, mode: Mode) {
  const { account, ent } = await currentAccess();
  if (!account) throw new AppAccessError("signed_out");
  if (!ent.can(feature, mode)) throw new AppAccessError("forbidden", feature);
  return { account, ent };
}
