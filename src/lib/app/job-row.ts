import { describeLocation } from "@/lib/location";

/**
 * Facts of the App v2 job row (APP-515, PLANO_REDESIGN_UX_UI.md §6 Vagas).
 * - `jobWhere`: work mode and region, "Remoto · Mundo", "Remoto · Reino Unido", "Remoto · Estados Unidos, Canadá".
 *   Uses the same location parser as eligibility and the public site (`describeLocation`), short form ("A, B +3").
 *   A worldwide note in the ad ("Worldwide (no mainframe access needed)") is left for the panel.
 *   On-site and hybrid roles store a place, shown as it is.
 * - `isFreshJob`: the "Nova" chip, published less than 72 h ago.
 */
export const FRESH_HOURS = 72;

export type WhereCopy = { remote: string; world: string };

export function jobWhere(job: { location?: string | null; remote?: boolean | null }, locale: string, c: WhereCopy): string {
  const remote = job.remote !== false;
  const info = describeLocation(job.location ?? "", remote, locale);
  if (!remote) return info.shortLabel || c.remote;
  if (info.worldwide) return `${c.remote} · ${c.world}`;
  // Same short form as describeLocation ("A, B +3"), without repeated names (some ATS list a country twice).
  const names = [...new Set(info.label.split(", ").map((s) => s.trim()).filter(Boolean))];
  const short = names.length > 3 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", ");
  return `${c.remote} · ${short || c.world}`;
}

export function isFreshJob(createdAt: string | Date, now: Date): boolean {
  const age = now.getTime() - new Date(createdAt).getTime();
  return age >= 0 && age < FRESH_HOURS * 3_600_000;
}
