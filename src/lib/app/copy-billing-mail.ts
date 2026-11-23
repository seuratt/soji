import type { AppLocale } from "./copy";

/** Billing e-mails and bell notices (APP-044). Plain, no pressure. Parity tested in copy.test.ts. */
type M = { subject: string; heading: string; body: string; button: string; notify: string };
export const BILLING_MAIL_COPY: Record<AppLocale, { paid: M; failed: M; canceled: M; ended: M }> = {
  en: {
    paid: { subject: "Welcome to SOJI Pro", heading: "SOJI Pro is active", body: "Thank you. Your subscription is active until {date} and renews automatically. You can change your card, see invoices or cancel at any time from the Plan page.", button: "Open SOJI", notify: "SOJI Pro is active" },
    failed: { subject: "Your SOJI Pro payment did not go through", heading: "We could not take the payment", body: "Your bank did not accept the payment for SOJI Pro. Stripe will try again over the next days. To keep access, update your card from the Plan page.", button: "Update my card", notify: "Payment failed: update your card" },
    canceled: { subject: "Your SOJI Pro subscription is cancelled", heading: "Subscription cancelled", body: "You keep SOJI Pro until {date}. After that your data stays, read-only, until you subscribe again.", button: "Open my plan", notify: "Subscription cancelled: Pro until {date}" },
    ended: { subject: "Your SOJI Pro has ended", heading: "SOJI Pro has ended", body: "Your applications, CVs and finance records are kept, read-only. Subscribe again whenever you want to edit them.", button: "See plan", notify: "SOJI Pro has ended" },
  },
  pt: {
    paid: { subject: "Bem-vindo ao SOJI Pro", heading: "O SOJI Pro está ativo", body: "Obrigado. A tua subscrição está ativa até {date} e renova-se sozinha. Podes mudar o cartão, ver faturas ou cancelar quando quiseres na página Plano.", button: "Abrir a SOJI", notify: "O SOJI Pro está ativo" },
    failed: { subject: "O pagamento do SOJI Pro não passou", heading: "Não conseguimos fazer o pagamento", body: "O teu banco não aceitou o pagamento do SOJI Pro. O Stripe volta a tentar nos próximos dias. Para manteres o acesso, atualiza o cartão na página Plano.", button: "Atualizar o cartão", notify: "Pagamento falhou: atualiza o cartão" },
    canceled: { subject: "A tua subscrição do SOJI Pro foi cancelada", heading: "Subscrição cancelada", body: "Manténs o SOJI Pro até {date}. Depois, os teus dados ficam guardados, só para leitura, até voltares a subscrever.", button: "Abrir o meu plano", notify: "Subscrição cancelada: Pro até {date}" },
    ended: { subject: "O teu SOJI Pro terminou", heading: "O SOJI Pro terminou", body: "As tuas candidaturas, CVs e registos de finanças ficam guardados, só para leitura. Volta a subscrever quando quiseres editá-los.", button: "Ver plano", notify: "O SOJI Pro terminou" },
  },
  es: {
    paid: { subject: "Bienvenido a SOJI Pro", heading: "SOJI Pro está activo", body: "Gracias. Tu suscripción está activa hasta el {date} y se renueva sola. Puedes cambiar la tarjeta, ver facturas o cancelar cuando quieras en la página Plan.", button: "Abrir SOJI", notify: "SOJI Pro está activo" },
    failed: { subject: "El pago de SOJI Pro no se completó", heading: "No pudimos cobrar el pago", body: "Tu banco no aceptó el pago de SOJI Pro. Stripe lo intentará de nuevo en los próximos días. Para mantener el acceso, actualiza la tarjeta en la página Plan.", button: "Actualizar la tarjeta", notify: "El pago falló: actualiza la tarjeta" },
    canceled: { subject: "Tu suscripción a SOJI Pro está cancelada", heading: "Suscripción cancelada", body: "Mantienes SOJI Pro hasta el {date}. Después, tus datos se conservan, solo en lectura, hasta que vuelvas a suscribirte.", button: "Abrir mi plan", notify: "Suscripción cancelada: Pro hasta el {date}" },
    ended: { subject: "Tu SOJI Pro ha terminado", heading: "SOJI Pro ha terminado", body: "Tus candidaturas, CVs y registros de finanzas se conservan, solo en lectura. Vuelve a suscribirte cuando quieras editarlos.", button: "Ver plan", notify: "SOJI Pro ha terminado" },
  },
};
