/**
 * Guard for country codes the stored rows got wrong until the backfill runs (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 §6
 * P0.8). The stored `country` of these codes is mostly a US state, a German Land, a Swiss canton or an Indian state read as a
 * country (VA → Vatican City, NC → New Caledonia, BW → Botswana, AZ → Azerbaijan…).
 *
 * Conditional, not a blanket ban (QA B 2026-12-05): these are real places with real roles, so
 *  - in lists, menus, FAQ, sitemaps and hubs a code is shown while its count is plausible for the country (cap below) and
 *    hidden above it, where the count is mostly misread rows;
 *  - per role, the reading of the location text decides (job-geo.ts; the country hub drops rows whose text says another country).
 *
 * Configurable without a code change (environment, read at start-up):
 *  - WORLD_GEO_GUARD=off            lifts the whole guard;
 *  - WORLD_GEO_CAPS="AZ:2000,NC:0"  sets or overrides a cap per code (0 = always hidden; "-" = never hidden: "AZ:-").
 * After the backfill, raise or drop the caps of the repaired codes.
 */
const DEFAULT_SUSPICIOUS_CAP: Readonly<Record<string, number>> = {
  // Codes that are also common US-state / Land / canton / Indian-state abbreviations, with a generous cap of real roles.
  // One value per code: where a code is also in SMALL_COUNTRY_CAP this value is the one used (QA B round 2: NC said 500
  // here while the small-country cap of 200 won; now both say what applies).
  VA: 20, VU: 100, CW: 500, NC: 200, AZ: 1500, KY: 200, MS: 50, MO: 2000, MP: 200, BW: 800, SN: 800, SL: 300, ST: 50, SH: 50,
  TG: 300, MH: 100, YT: 200, CG: 500,
};

/** Codes the guard watches by default (also the stored codes the role page re-reads first). */
export const SUSPICIOUS_COUNTRIES: ReadonlySet<string> = new Set(Object.keys(DEFAULT_SUSPICIOUS_CAP));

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

/** Caps from WORLD_GEO_CAPS ("AZ:2000,NC:0,MO:-"): number = cap, "-" = never hidden. */
const warned = new Set<string>();
export function capOverrides(raw = process.env.WORLD_GEO_CAPS, warn: (msg: string) => void = (m) => console.warn(m)): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const item of (raw ?? "").split(",")) {
    if (!item.trim()) continue;
    const [code, v] = item.split(":").map((x) => x?.trim());
    const ok = !!code && /^[A-Za-z]{2}$/.test(code) && v !== undefined && (v === "-" || /^\d+$/.test(v));
    if (!ok) {
      // Told once per entry: a typo must not silently leave a country hidden or shown.
      if (!warned.has(item)) {
        warned.add(item);
        warn(`[geo guard] WORLD_GEO_CAPS entry ignored: "${item.trim()}" (expected CODE:number or CODE:-)`);
      }
      continue;
    }
    out[code.toUpperCase()] = v === "-" ? null : Number(v);
  }
  return out;
}

/** The cap for a code (null = none). */
export function guardCap(code: string, { visa = false, caps }: { visa?: boolean; caps?: string } = {}): number | null {
  const c = code.toUpperCase();
  const over = capOverrides(caps);
  if (c in over) return over[c];
  const small = SMALL_COUNTRY_CAP[c];
  const suspicious = DEFAULT_SUSPICIOUS_CAP[c];
  if (visa && (small !== undefined || suspicious !== undefined)) return Math.min(VISA_SMALL_CAP, suspicious ?? VISA_SMALL_CAP);
  if (suspicious !== undefined) return suspicious;
  return small ?? null;
}

/**
 * True when a country must stay out of public lists and hubs. With a count: hidden above the code's cap. Without one (a page
 * that does not know the count yet): only a code capped at 0 is hidden.
 */
export function hiddenCountry(code: string, n?: number, { visa = false, env, caps }: { visa?: boolean; env?: string; caps?: string } = {}): boolean {
  if (!geoGuardOn(env)) return false;
  const cap = guardCap(code, { visa, caps });
  if (cap === null) return false;
  if (n === undefined) return cap === 0;
  return n > cap;
}

/** A {code, n} list without the hidden countries. */
export function visibleCountries<T extends { code: string; n: number }>(list: T[], opts: { visa?: boolean; env?: string; caps?: string } = {}): T[] {
  return list.filter((x) => !hiddenCountry(x.code, x.n, opts));
}
