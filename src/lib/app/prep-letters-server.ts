import "server-only";
import { prepLettersOn } from "./prep-letters";
import { getAppSettings } from "./settings";

export async function prepLettersFor(account: { email?: string | null } | null): Promise<boolean> {
  return prepLettersOn(await getAppSettings(), account);
}

/** Public pages (/pro, its markdown): the Part 2 wording only with the switch fully on (never for a preview list). */
export async function prepLettersSite(): Promise<boolean> {
  return prepLettersOn(await getAppSettings(), null);
}
