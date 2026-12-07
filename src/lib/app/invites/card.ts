import { readUiTips } from "@/lib/app/ui-tips";

/** Hoje's invite card: closed for good once the person closes it (kept in AcademyLearner.uiTips.seen). */
export const INVITE_CARD_KEY = "card:invites";

/**
 * Pure: whether Hoje shows the invite card. Only while invites are live (switch and billing on: before that there is no
 * link to share), and not closed by this account.
 */
export function inviteCardVisible(mode: "off" | "launch" | "live", uiTips: unknown): boolean {
  return mode === "live" && !readUiTips(uiTips).seen.includes(INVITE_CARD_KEY);
}
