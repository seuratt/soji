import { prisma } from "@/lib/prisma";
import { getCvSettings } from "./settings";
import { effectivePrice, parsePricing, type EffectivePrice } from "./pricing";
import { stripeConfigured, stripeTestMode } from "./stripe";

const DAY = 86_400_000;
/** Social proof is shown only above this many real deliveries (spec 17.3 L8). */
export const PROOF_MIN_DELIVERED = 25;
/** Scarcity text is shown only when this few places are left and a real daily limit exists (L1). */
export const SCARCITY_SHOW_AT = 5;

export const startOfUtcDay = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

export type PaidOffer = {
  /** Campaign SOJICV is on: prices are shown with the struck base price and the condition. */
  campaign: boolean;
  /** Payments are really available: switch on, Stripe key present (and, with a test key, only for a signed-in admin). */
  live: boolean;
  /** Market Match can be bought: payments live and either the switch is on or the viewer is a signed-in admin. */
  marketLive: boolean;
  /** Stripe test mode: only the admin sees the buy buttons; nothing real is charged. */
  testMode: boolean;
  /** CV Rebuild (level 1). */
  price: EffectivePrice;
  /** CV Rebuild + Market Match (level 2). */
  price2: EffectivePrice;
  /** Places left today; null when there is no real daily limit. */
  left: number | null;
  soldOut: boolean;
  /** Delivered rebuilds, only when above the threshold. */
  delivered: number | null;
};

/** Everything the offer shows that is a fact about the business is computed here; a component cannot invent it. */
export async function getPaidOffer(tier: string, now = new Date()): Promise<PaidOffer> {
  const s = await getCvSettings();
  const pricing = parsePricing(s.pricingRaw);
  const testMode = stripeTestMode();
  // The buy buttons are shown only to a signed-in admin with a test key, and with a live key until the legal texts are approved.
  const ownerOnly = testMode || !s.legalApproved;
  const admin = await isAdminViewer();
  // Pedro 2026-12-14: with the public CV Studio on, CV Rebuild is not sold any more (everything leads to the App).
  const studio = (await import("@/lib/app/settings")).getAppSettings().then((x) => x.cvStudioPublic, () => false);
  const live = s.paidEnabled && stripeConfigured() && (!ownerOnly || admin) && !(await studio);
  let left: number | null = null;
  if (s.rebuildDailyCap > 0) {
    const used = await prisma.cvReview.count({ where: { paidAt: { gte: startOfUtcDay(now) }, refundedAt: null } });
    left = Math.max(0, s.rebuildDailyCap - used);
  }
  const deliveredCount = live ? await prisma.cvReview.count({ where: { status: "DELIVERED_PAID" } }) : 0;
  return {
    campaign: s.campaignActive,
    live,
    // Pedro 2026-11-25: the CV Rebuild + Market Match pack is withdrawn (SOJI Pro is promoted instead); level 2 is never sold.
    marketLive: false,
    testMode,
    price: effectivePrice(tier, pricing, 1),
    price2: effectivePrice(tier, pricing, 2),
    left,
    soldOut: left === 0,
    delivered: deliveredCount >= PROOF_MIN_DELIVERED ? deliveredCount : null,
  };
}

export const regenDeadline = (deliveredAt: Date) => new Date(deliveredAt.getTime() + 14 * DAY);

export async function isAdminViewer() {
  try {
    const { auth } = await import("@/auth");
    return !!(await auth());
  } catch {
    return false;
  }
}

/** The guided flow is shown to everyone when it is public, to a signed-in admin while it is being tested, and to nobody otherwise. */
export async function flowV2For(settings: { flowV2Admin: boolean; flowV2Public: boolean }) {
  if (settings.flowV2Public) return true;
  return settings.flowV2Admin && (await isAdminViewer());
}
