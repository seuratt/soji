/**
 * Country codes hidden from menus, FAQ, visa hubs, country hubs and sitemaps until the stored rows are repaired
 * (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 §6 P0.8). The stored `country` of these codes is mostly a US state, a German
 * Land, a Swiss canton or an Indian state read as a country (VA → Vatican City, NC → New Caledonia, BW → Botswana…), so a
 * link to them would publish the error. Remove a code from the list once the backfill (scripts/world-backfill-geo.ts) has
 * run and the snapshot shows a plausible count; WORLD_GEO_GUARD=off lifts the whole guard.
 */
export const SUSPICIOUS_COUNTRIES: ReadonlySet<string> = new Set(
  "VA VU CW NC AZ KY MS MO MP BW SN SL ST SH TG MH YT CG".split(" "),
);

/**
 * Small countries and territories: a count above the cap is a parsing or feed error (the ~30 microstates with 25–35 visa
 * roles each come from one source posting a copy per country, audit §5.5), so they stay hidden above it.
 */
export const SMALL_COUNTRY_CAP: Readonly<Record<string, number>> = Object.fromEntries(
  "AD LI MC SM GI FO GL AI AG DM GD KN LC VC BB BS BZ BM KY TC VG VI AS GU PW FM MH KI TV WS NR TO VU SB FJ PG NU CK WF PF NC TF IO SH PN FK GS AQ BV HM UM AX SJ BQ SX MF BL PM YT RE GP MQ GF KM SC MV BT TL ST CV GQ GW DJ ER LS SZ"
    .split(" ")
    .map((c) => [c, 200]),
);
/** Visa hubs: these are never plausible above a handful of roles (the copy-per-country source). */
const VISA_SMALL_CAP = 20;

export const geoGuardOn = (env = process.env.WORLD_GEO_GUARD) => (env ?? "").toLowerCase() !== "off";

/** True when a country (with its count, when known) must stay out of public lists and hubs. */
export function hiddenCountry(code: string, n?: number, { visa = false, env }: { visa?: boolean; env?: string } = {}): boolean {
  if (!geoGuardOn(env)) return false;
  const c = code.toUpperCase();
  if (SUSPICIOUS_COUNTRIES.has(c)) return true;
  const cap = SMALL_COUNTRY_CAP[c];
  if (cap !== undefined && n !== undefined) return n > (visa ? VISA_SMALL_CAP : cap);
  return false;
}

/** A {code, n} list without the hidden countries. */
export function visibleCountries<T extends { code: string; n: number }>(list: T[], opts: { visa?: boolean; env?: string } = {}): T[] {
  return list.filter((x) => !hiddenCountry(x.code, x.n, opts));
}
