import { prisma } from "@/lib/prisma";

export type AcademySettingKey =
  | "academy_enabled"
  | "academy_price_cents"
  | "academy_launch_price_cents"
  | "academy_launch_price_until"
  | "academy_voucher_level"
  | "academy_legal_approved";
const KEYS: AcademySettingKey[] = ["academy_enabled", "academy_price_cents", "academy_launch_price_cents", "academy_launch_price_until", "academy_voucher_level", "academy_legal_approved"];

export const DEFAULT_PRICE_CENTS = 3900;
export const DEFAULT_LAUNCH_PRICE_CENTS = 2900;

export type AcademySettings = {
  enabled: boolean;
  priceCents: number;
  launchPriceCents: number;
  /** End of the launch price. Null = no launch price. The price really goes up on this date. */
  launchUntil: Date | null;
  voucherLevel: 1 | 2;
  legalApproved: boolean;
};

const int = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 100 && n <= 100_000 ? n : d;
};

/** Pure: build the settings from raw AppSetting values. Everything defaults to off. */
export function parseAcademySettings(get: (k: AcademySettingKey) => string | undefined): AcademySettings {
  const until = get("academy_launch_price_until");
  const d = until ? new Date(until) : null;
  return {
    enabled: get("academy_enabled") === "true",
    priceCents: int(get("academy_price_cents"), DEFAULT_PRICE_CENTS),
    launchPriceCents: int(get("academy_launch_price_cents"), DEFAULT_LAUNCH_PRICE_CENTS),
    launchUntil: d && !Number.isNaN(d.getTime()) ? d : null,
    // Pedro 2026-11-25: the CV Rebuild + Market Match pack is withdrawn; new Academy vouchers are for the CV Rebuild.
    voucherLevel: 1,
    legalApproved: get("academy_legal_approved") === "true",
  };
}

export async function getAcademySettings(): Promise<AcademySettings> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: KEYS } } }).catch(() => []);
  return parseAcademySettings((k) => rows.find((r) => r.key === k)?.value);
}

export type AcademyPrice = { amountCents: number; launch: boolean; /** Normal price, for the struck-through display; only while the launch price is real. */ regularCents: number | null; until: Date | null };

/**
 * The price is decided here, on the server, never by the browser. The launch price applies only while `now < launchUntil`
 * and only if it is lower than the normal price (a "launch price" higher than the normal one would be a lie).
 */
export function academyPrice(s: AcademySettings, now: Date = new Date()): AcademyPrice {
  const launch = !!s.launchUntil && now.getTime() < s.launchUntil.getTime() && s.launchPriceCents < s.priceCents;
  return launch
    ? { amountCents: s.launchPriceCents, launch: true, regularCents: s.priceCents, until: s.launchUntil }
    : { amountCents: s.priceCents, launch: false, regularCents: null, until: null };
}
