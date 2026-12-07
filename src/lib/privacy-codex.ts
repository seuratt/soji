/**
 * Codex provider (Pedro, 2026-12-08) · the privacy notice names OpenAI only while the admin switch "ai_codex_consent" is on.
 * Off: exactly the production text (privacyBody, privacyUpdated). On: the "Who processes data for us" paragraph
 * (privacyBody[PROCESSORS_INDEX]) becomes privacyProcessorsCodex, which adds OpenAI for the SOJI App's AI features, and the
 * date becomes privacyUpdatedCodex. The page re-reads the switch every 5 minutes (revalidate).
 */
export const PROCESSORS_INDEX = 13;
export type LegalTexts = { privacyBody: string[]; privacyUpdated: string; privacyProcessorsCodex: string; privacyUpdatedCodex: string };

export function privacyText(legal: LegalTexts, codexOn: boolean): { body: string[]; updated: string } {
  if (!codexOn) return { body: legal.privacyBody, updated: legal.privacyUpdated };
  return { body: legal.privacyBody.map((p, i) => (i === PROCESSORS_INDEX ? legal.privacyProcessorsCodex : p)), updated: legal.privacyUpdatedCodex };
}
