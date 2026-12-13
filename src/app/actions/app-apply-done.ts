"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { asWorkTypes, type WorkType } from "@/lib/app/profile-wizard";
import { currencyFor, gmtLabel, openQuestions, type DoneQuestion } from "@/lib/app/apply-done";

export type ApplyDoneStart = {
  open: DoneQuestion[];
  country: string | null;
  currency: string;
  /** The kind of work already chosen (for the pay chips when "work" is not asked). */
  work: WorkType | null;
  /** "Detetámos: Portugal · GMT · Inglês C1": read from the CV/profile, null parts left out. */
  detected: { country: string | null; gmt: string | null; language: { code: string; level: string } | null };
  paid: boolean;
};

/**
 * "Candidatura registada" (Pedro 2026-12-13): what the 4-tap wizard still has to ask, and what the CV already told us.
 * The answers themselves go through saveWizardAnswers (every plan) and the count through wizardResult.
 */
export async function applyDoneStart(): Promise<ApplyDoneStart | null> {
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const p = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true, workCountries: true, visaNeed: true, workTypes: true, minPay: true, tzRange: true, languages: true, timezones: true } });
  // The first time zone the profile lists (from the CV or the editor), when it is an IANA name.
  const tz = Array.isArray(p?.timezones) ? (p!.timezones as unknown[]).find((z): z is string => typeof z === "string" && z.includes("/")) : undefined;
  const langs = Array.isArray(p?.languages) ? (p!.languages as { code?: unknown; level?: unknown }[]).filter((l) => typeof l.code === "string" && typeof l.level === "string") : [];
  // The strongest language other than the person's own is the one worth confirming.
  const rank = (lvl: string) => ["NATIVE", "C2", "C1", "B2", "B1", "A2", "A1"].indexOf(lvl.toUpperCase());
  const lang = langs.filter((l) => String(l.level).toUpperCase() !== "NATIVE").sort((a, b) => rank(String(a.level)) - rank(String(b.level)))[0];
  const works = asWorkTypes(p?.workTypes);
  return {
    open: openQuestions(p ?? null),
    country: p?.country ?? null,
    currency: currencyFor(p?.country),
    work: works[0] ?? null,
    detected: { country: p?.country ?? null, gmt: gmtLabel(tz), language: lang ? { code: String(lang.code), level: String(lang.level) } : null },
    paid: ent.paid,
  };
}
