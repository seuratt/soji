export const invitationFeedback = {
  invalid: "Confirma o email, o nome e o idioma.",
  paused: "As novas adesões estão suspensas.",
  unavailable: "Este convite já não pode ser associado ao endereço indicado.",
  changed: "O convite mudou desde que abriste a ficha. Consulta o estado atualizado.",
} as const;

export type InvitationAdminFeedback = keyof typeof invitationFeedback | "";
