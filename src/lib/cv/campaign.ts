/**
 * Campaign SOJICV: 60% off the first purchase of CV Rebuild or CV Rebuild + Market Match, only with the code applied at checkout.
 * One function quotes it for every surface and for the Stripe session, in whole cents, so the price shown is the price charged.
 * The upgrade between the two products is not part of it. The switch is `cv_campaign_active` (AppSetting): off, nothing about it is shown or accepted.
 */
export const CAMPAIGN = { id: "SOJICV_60", code: "SOJICV", percent: 60 } as const;

export const normalizeCode = (s: unknown) => String(s ?? "").trim().toUpperCase().slice(0, 40);

export type CampaignQuote = {
  campaign: typeof CAMPAIGN.id;
  code: typeof CAMPAIGN.code;
  percent: number;
  baseCents: number;
  discountCents: number;
  finalCents: number;
  active: boolean;
  /** The typed code matches the campaign and the campaign is on: the discount applies. */
  applied: boolean;
  /** The person typed something that is not the campaign's code. */
  invalid: boolean;
};

/** `code` is what the person typed (null/empty: no code). The discount exists only when it matches and the campaign is active. */
export function quoteCampaign(baseCents: number, active: boolean, code?: string | null): CampaignQuote {
  const typed = normalizeCode(code);
  const matches = typed === CAMPAIGN.code;
  const discountCents = Math.round((baseCents * CAMPAIGN.percent) / 100);
  const applied = active && matches;
  return {
    campaign: CAMPAIGN.id,
    code: CAMPAIGN.code,
    percent: CAMPAIGN.percent,
    baseCents,
    discountCents: applied ? discountCents : 0,
    finalCents: applied ? baseCents - discountCents : baseCents,
    active,
    applied,
    invalid: typed.length > 0 && !matches,
  };
}

/** What the price would be with the code: for display next to the base price, never a charge by itself. */
export const promoCents = (baseCents: number) => baseCents - Math.round((baseCents * CAMPAIGN.percent) / 100);
