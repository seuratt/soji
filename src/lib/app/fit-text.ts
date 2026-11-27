import type { EligibilityReason } from "@/lib/jobs/job-eligibility";
import { regionName } from "./job-row";

/**
 * APP-546 B · The reasons from `jobEligibility` as sentences, computed on the server (Node and browser ICU disagree on
 * country names): "Escritório em Alemanha, onde não indicaste que podes trabalhar". Blocking reasons first.
 */
export type ReasonCopy = Record<EligibilityReason["code"], string>;

const NAMES_MAX = 3;

function names(codes: string[] | undefined, locale: string, world: string): string {
  const list = (codes ?? []).map((c) => (c === "worldwide" ? world : (regionName(c.toUpperCase(), locale) ?? c)));
  const head = list.slice(0, NAMES_MAX).join(", ");
  return list.length > NAMES_MAX ? `${head} +${list.length - NAMES_MAX}` : head;
}

export function fitReasonTexts(reasons: EligibilityReason[] | undefined | null, locale: string, c: ReasonCopy, world = "Mundo"): string[] {
  if (!reasons?.length) return [];
  return [...reasons]
    .sort((a, b) => Number(b.blocking) - Number(a.blocking))
    .map((r) =>
      c[r.code]
        .replace("{countries}", names(r.countries, locale, world))
        .replace("{cities}", (r.cities ?? []).slice(0, NAMES_MAX).join(", "))
        .replace("{zones}", (r.zones ?? []).join(", "))
        .replace("{hours}", String(r.hours ?? "")),
    );
}
