export const invitationFeedback = {
  invalid: "Confirma o email, o nome e o idioma.",
  paused: "As novas adesões estão suspensas.",
  unavailable: "Este convite já não pode ser associado ao endereço indicado.",
  changed: "O convite mudou desde que abriste a ficha. Consulta o estado atualizado.",
  ineligible: "Esta conta não pode receber PRO oferecido: tem trial, subscrição, pagamento pendente ou outra oferta em curso.",
  full: "Não há lugares livres para oferecer PRO. O convite não foi criado.",
  offerInvalid: "Indica o motivo da oferta (3 a 200 caracteres).",
} as const;

export type InvitationAdminFeedback = keyof typeof invitationFeedback | "";
