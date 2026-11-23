export const invitationKinds = { NEW: "Conta nova", APP: "Conta App existente", ACADEMY: "Conta Academy existente" } as const;
export const invitationStates = {
  PENDING: "Envio em curso", SENT: "Convite enviado", FAILED: "Falha no envio",
  UNKNOWN: "Envio por confirmar", EXPIRED: "Expirado", ACCEPTED: "Aceite",
} as const;

export const INVITATION_VALID_MS = 7 * 86_400_000;
const DELIVERY_WAIT_MS = 2 * 60_000;

export type InvitationState = keyof typeof invitationStates;
export function invitationState(invite: { acceptedAt: Date | null; delivery: string; expiresAt: Date; attemptedAt: Date }, now = new Date()): InvitationState {
  if (invite.acceptedAt) return "ACCEPTED";
  if (invite.expiresAt <= now) return "EXPIRED";
  if (invite.delivery === "PENDING") return now.getTime() - invite.attemptedAt.getTime() >= DELIVERY_WAIT_MS ? "UNKNOWN" : "PENDING";
  return invite.delivery === "SENT" || invite.delivery === "FAILED" ? invite.delivery : "UNKNOWN";
}
