import { prisma } from "@/lib/prisma";

export type CvSettingKey = "cv_review_enabled" | "cv_daily_cap" | "cv_rebuild_preview" | "cv_paid_enabled" | "cv_rebuild_daily_cap" | "cv_pricing" | "cv_legal_approved" | "cv_market_enabled" | "cv_campaign_active" | "cv_flow_v2_admin" | "cv_flow_v2_public" | "cv_scout_enabled";
const KEYS: CvSettingKey[] = ["cv_review_enabled", "cv_daily_cap", "cv_rebuild_preview", "cv_paid_enabled", "cv_rebuild_daily_cap", "cv_pricing", "cv_legal_approved", "cv_market_enabled", "cv_campaign_active", "cv_flow_v2_admin", "cv_flow_v2_public", "cv_scout_enabled"];

/** Runtime switches (AppSetting, no deploy needed). The product ships switched off. */
export async function getCvSettings() {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: KEYS } } }).catch(() => []);
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const cap = Number(get("cv_daily_cap"));
  const rebuildCap = Number(get("cv_rebuild_daily_cap"));
  return {
    enabled: get("cv_review_enabled") === "true",
    rebuildPreview: get("cv_rebuild_preview") === "true",
    /** Payments: also needs STRIPE_SECRET_KEY. Off by default. */
    paidEnabled: get("cv_paid_enabled") === "true",
    /** Market Match (level 2) on sale for everyone. Off: only a signed-in admin can buy it. */
    marketEnabled: get("cv_market_enabled") === "true",
    /** Campaign SOJICV (60% with the code): off by default; nothing about it is shown or accepted while off. */
    campaignActive: get("cv_campaign_active") === "true",
    /** Guided flow (upload first, then a step-by-step wizard): visible to a signed-in admin, or to everyone. Both off: the current flow. */
    flowV2Admin: get("cv_flow_v2_admin") === "true",
    flowV2Public: get("cv_flow_v2_public") === "true",
    /** Market Match: a separate routine (the scout) looks for more roles when our sources give fewer than three. Off: a request with few roles goes out with those few. */
    scoutEnabled: get("cv_scout_enabled") === "true",
    dailyCap: Number.isFinite(cap) && cap > 0 ? cap : 200,
    /** Real daily capacity of the paid product (manual review). 0 = no limit and no scarcity message. */
    rebuildDailyCap: Number.isFinite(rebuildCap) && rebuildCap > 0 ? Math.floor(rebuildCap) : 0,
    pricingRaw: get("cv_pricing") ?? null,
    /** The owner confirmed the privacy, refund and terms texts (AI processing included) before taking payments. */
    legalApproved: get("cv_legal_approved") === "true",
  };
}

export async function setCvSetting(key: CvSettingKey, value: string) {
  await prisma.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

/** Settings audit trail: who changed what, from what to what. Stored as CvEvent rows on a fixed id (no extra table). */
export const SETTINGS_AUDIT_ID = "__settings__";
export async function auditSetting(key: string, from: string | undefined, to: string, who: string | null | undefined) {
  if ((from ?? "") === to) return;
  await prisma.cvEvent
    .create({ data: { cvId: SETTINGS_AUDIT_ID, to: "SETTING", note: `${key}: ${(from ?? "—").slice(0, 60)} → ${to.slice(0, 60)} · ${(who ?? "admin").slice(0, 60)}` } })
    .catch(() => {});
}

/**
 * What must be true before payments can be switched on. Each item is shown as a checklist in the admin.
 * The legal approval is not a prerequisite: until it is ticked, only a signed-in admin sees the buy buttons (see getPaidOffer).
 */
export function paymentPrerequisites() {
  return [
    { key: "STRIPE_SECRET_KEY", ok: !!process.env.STRIPE_SECRET_KEY },
    { key: "STRIPE_WEBHOOK_SECRET", ok: !!process.env.STRIPE_WEBHOOK_SECRET },
    { key: "CV_AGENT_API_KEY", ok: (process.env.CV_AGENT_API_KEY ?? "").length >= 24 },
    { key: "CV_NOTIFY_EMAIL", ok: !!process.env.CV_NOTIFY_EMAIL },
  ];
}
