import type { AppLocale } from "./copy";

/**
 * Plano v2 (APP-531). One sentence per state, from `billingView()` (billing-v2.ts). Honest by rule R8: no promise of a
 * charge, a renewal or an e-mail that the current setup does not make. While `app_billing_enabled` is off, the page says
 * plainly that billing is not active and there is nothing to pay.
 * Placeholders: {days}, {date}, {amount}, {price}.
 */
type Copy = {
  title: string;
  sub: string;
  help: string;
  planLabel: string;
  chips: { free: string; trial: string; active: string; pastDue: string; canceled: string; granted: string; readOnly: string; waitlist: string };
  offer: { title: string; sentence: string; cta: string; note: string; price: string };
  full: { title: string; sentence: string; cta: string; joinedTitle: string; joined: string };
  free: { title: string; sentence: string; usedTrial: string; closed: string };
  trial: { title: string; sentence: string; sentenceLast: string; after: string; ai: string };
  granted: { title: string; sentence: string };
  readOnly: { title: string; sentence: string; grantTitle: string };
  active: { title: string; renews: string; renewsNoAmount: string; period: string; noEnd: string };
  pastDue: { title: string; sentence: string; sentenceNoManage: string };
  noManage: string;
  giftNote: string;
  canceled: { title: string; sentence: string };
  manage: string;
  billingOff: string;
  pay: { title: string; month: string; year: string; yearNote: string; secure: string; cta: string };
  invoice: { title: string; kinds: Record<"PAID" | "ZERO" | "RECOVERED" | "FAILED" | "RETRY" | "ONE_OFF" | "OPEN", string> };
  extras: { title: string; soon: string; you: string; balance: string };
  founder: { title: string };
  /** APP-555 r3: invite days added to the next renewal ({days}, {date}). */
  inviteDays: { title: string; body: string };
  started: string;
  /** Quiet confirmation when the free week starts by itself on the first Pro action ({date}). */
  startedAuto: string;
  waitlisted: string;
};

const en: Copy = {
  title: "Plan",
  sub: "What you have now and what happens next.",
  help: "Help",
  planLabel: "Your plan",
  chips: { free: "Free", trial: "7 days free", active: "SOJI Pro", pastDue: "Payment due", canceled: "Ends soon", granted: "Offered", readOnly: "Read-only", waitlist: "Waiting list" },
  offer: { title: "Try SOJI Pro free for 7 days", sentence: "No card. It ends by itself after 7 days, with no charge.", cta: "Start 7 days free", note: "After the 7 days your data stays, read-only, until you subscribe.", price: "Then {price}" },
  full: { title: "All trial places are taken", sentence: "We keep the group small while we check every job. Join the waiting list: places open in sign-up order.", cta: "Join the waiting list", joinedTitle: "You are on the waiting list", joined: "Places open in sign-up order." },
  free: { title: "Free plan", sentence: "Recent jobs, your applications and the free CV check.", usedTrial: "You have already used your 7 free days.", closed: "New trials are paused for now." },
  trial: { title: "Your 7 free days", sentence: "{days} days left · ends on {date}.", sentenceLast: "Last day · ends on {date}.", after: "When it ends, your data stays, read-only, until you subscribe. Nothing is charged.", ai: "In the trial, only the first job can receive a validated CV and message." },
  granted: { title: "SOJI Pro offered until {date}", sentence: "The SOJI team gave you this access. No charge and nothing renews." },
  readOnly: { title: "Your 7 free days have ended", sentence: "Your applications, CVs and money records are kept, read-only. Subscribe to edit them again.", grantTitle: "Your offered SOJI Pro has ended" },
  active: { title: "SOJI Pro is active", renews: "Renews on {date} · {amount}", renewsNoAmount: "Renews on {date}", period: "Current period until {date}.", noEnd: "Plan active." },
  pastDue: { title: "Payment due", sentence: "The last payment did not go through. Update your card to keep SOJI Pro.", sentenceNoManage: "The last payment did not go through. Talk to us through Help to keep SOJI Pro." },
  noManage: "Billing is not active here yet. To change your plan, talk to us through Help.",
  giftNote: "You also have SOJI Pro offered until {date}.",
  canceled: { title: "Subscription cancelled", sentence: "You keep SOJI Pro until {date}. Nothing more is charged." },
  manage: "Manage payment and invoices",
  billingOff: "Billing is not active yet. There is nothing to pay for now.",
  pay: { title: "Subscribe", month: "Monthly", year: "Yearly", yearNote: "2 months free", secure: "Secure payment with Stripe. You keep Pro until the end of the period you paid for.", cta: "Subscribe" },
  invoice: { title: "Last invoice", kinds: { PAID: "Paid", ZERO: "No charge", RECOVERED: "Paid after a retry", FAILED: "Failed", RETRY: "Failed again", ONE_OFF: "One-off", OPEN: "Open" } },
  extras: { title: "Pro+ and packs", soon: "Soon", you: "You are on Pro+", balance: "Your credits" },
  founder: { title: "Founder seat" },
  inviteDays: { title: "Invite days (+{days})", body: "Your invites added {days} free days: your next renewal is on {date}." },
  started: "Your 7 free days have started.",
  startedAuto: "Your 7 free days started. Ends {date}.",
  waitlisted: "You are on the waiting list.",
};

const pt: Copy = {
  title: "Plano",
  sub: "O que tens agora e o que acontece a seguir.",
  help: "Ajuda",
  planLabel: "O teu plano",
  chips: { free: "Grátis", trial: "7 dias grátis", active: "SOJI Pro", pastDue: "Pagamento em falta", canceled: "Termina em breve", granted: "Oferecido", readOnly: "Só leitura", waitlist: "Lista de espera" },
  offer: { title: "Experimenta o SOJI Pro 7 dias grátis", sentence: "Sem cartão. Acaba sozinho ao fim de 7 dias, sem pagamento.", cta: "Começar 7 dias grátis", note: "Ao fim dos 7 dias os teus dados ficam guardados, só para leitura, até subscreveres.", price: "Depois {price}" },
  full: { title: "Os lugares do teste estão esgotados", sentence: "Mantemos o grupo pequeno enquanto verificamos cada vaga. Entra na lista de espera: os lugares abrem por ordem de inscrição.", cta: "Entrar na lista de espera", joinedTitle: "Estás na lista de espera", joined: "Ficaste na lista. Os lugares abrem por ordem de inscrição." },
  free: { title: "Plano Grátis", sentence: "Vagas recentes, as tuas candidaturas e o CV check grátis.", usedTrial: "Já usaste os teus 7 dias grátis.", closed: "Os novos testes estão suspensos de momento." },
  trial: { title: "Os teus 7 dias grátis", sentence: "Faltam {days} dias · termina a {date}.", sentenceLast: "Último dia · termina a {date}.", after: "Quando terminar, os teus dados ficam guardados, só para leitura, até subscreveres. Nada é cobrado.", ai: "No teste, só a primeira vaga pode receber CV e mensagem validados." },
  granted: { title: "SOJI Pro oferecido até {date}", sentence: "A equipa SOJI ofereceu-te este acesso. Sem cobrança e sem renovação." },
  readOnly: { title: "Os teus 7 dias grátis terminaram", sentence: "As tuas candidaturas, CVs e registos de dinheiro ficam guardados, só para leitura. Subscreve para voltar a editá-los.", grantTitle: "O SOJI Pro oferecido terminou" },
  active: { title: "O SOJI Pro está ativo", renews: "Renova a {date} · {amount}", renewsNoAmount: "Renova a {date}", period: "Período atual até {date}.", noEnd: "Plano ativo." },
  pastDue: { title: "Pagamento em falta", sentence: "O último pagamento não passou. Atualiza o cartão para manteres o SOJI Pro.", sentenceNoManage: "O último pagamento não passou. Fala connosco pela Ajuda para manteres o SOJI Pro." },
  noManage: "A faturação ainda não está ativa aqui. Para mudares o plano, fala connosco pela Ajuda.",
  giftNote: "Tens também o SOJI Pro oferecido até {date}.",
  canceled: { title: "Subscrição cancelada", sentence: "Manténs o SOJI Pro até {date}. Não é cobrado mais nada." },
  manage: "Gerir pagamento e faturas",
  billingOff: "A faturação ainda não está ativa. Por agora não há nada para pagar.",
  pay: { title: "Subscrever", month: "Mensal", year: "Anual", yearNote: "2 meses grátis", secure: "Pagamento seguro com o Stripe. Manténs o Pro até ao fim do período pago.", cta: "Subscrever" },
  invoice: { title: "Última fatura", kinds: { PAID: "Paga", ZERO: "Sem cobrança", RECOVERED: "Paga depois de nova tentativa", FAILED: "Falhou", RETRY: "Voltou a falhar", ONE_OFF: "Avulsa", OPEN: "Em aberto" } },
  extras: { title: "Pro+ e pacotes", soon: "Em breve", you: "Estás no Pro+", balance: "Os teus créditos" },
  founder: { title: "Lugar de fundador" },
  inviteDays: { title: "Dias de convite (+{days})", body: "Os teus convites somaram {days} dias grátis: a próxima renovação é a {date}." },
  started: "Os teus 7 dias grátis começaram.",
  startedAuto: "Os teus 7 dias grátis começaram. Terminam a {date}.",
  waitlisted: "Estás na lista de espera.",
};

const es: Copy = {
  title: "Plan",
  sub: "Lo que tienes ahora y lo que pasa después.",
  help: "Ayuda",
  planLabel: "Tu plan",
  chips: { free: "Gratis", trial: "7 días gratis", active: "SOJI Pro", pastDue: "Pago pendiente", canceled: "Termina pronto", granted: "Regalado", readOnly: "Solo lectura", waitlist: "Lista de espera" },
  offer: { title: "Prueba SOJI Pro gratis 7 días", sentence: "Sin tarjeta. Termina solo a los 7 días, sin pago.", cta: "Empezar 7 días gratis", note: "Después de los 7 días tus datos se conservan, solo en lectura, hasta que te suscribas.", price: "Después {price}" },
  full: { title: "Las plazas de la prueba están agotadas", sentence: "Mantenemos el grupo pequeño mientras verificamos cada oferta. Únete a la lista de espera: las plazas se abren por orden de inscripción.", cta: "Unirme a la lista de espera", joinedTitle: "Estás en la lista de espera", joined: "Estás en la lista. Las plazas se abren por orden de inscripción." },
  free: { title: "Plan Gratis", sentence: "Ofertas recientes, tus candidaturas y el CV check gratis.", usedTrial: "Ya usaste tus 7 días gratis.", closed: "Las nuevas pruebas están suspendidas por ahora." },
  trial: { title: "Tus 7 días gratis", sentence: "Quedan {days} días · termina el {date}.", sentenceLast: "Último día · termina el {date}.", after: "Cuando termine, tus datos se conservan, solo en lectura, hasta que te suscribas. No se cobra nada.", ai: "En la prueba, solo la primera oferta puede recibir un CV y un mensaje validados." },
  granted: { title: "SOJI Pro regalado hasta el {date}", sentence: "El equipo de SOJI te dio este acceso. Sin cobro y sin renovación." },
  readOnly: { title: "Tus 7 días gratis han terminado", sentence: "Tus candidaturas, CVs y registros de dinero se conservan, solo en lectura. Suscríbete para volver a editarlos.", grantTitle: "Tu SOJI Pro regalado ha terminado" },
  active: { title: "SOJI Pro está activo", renews: "Se renueva el {date} · {amount}", renewsNoAmount: "Se renueva el {date}", period: "Periodo actual hasta el {date}.", noEnd: "Plan activo." },
  pastDue: { title: "Pago pendiente", sentence: "El último pago no se completó. Actualiza la tarjeta para mantener SOJI Pro.", sentenceNoManage: "El último pago no se completó. Habla con nosotros desde Ayuda para mantener SOJI Pro." },
  noManage: "La facturación aún no está activa aquí. Para cambiar tu plan, habla con nosotros desde Ayuda.",
  giftNote: "También tienes SOJI Pro regalado hasta el {date}.",
  canceled: { title: "Suscripción cancelada", sentence: "Mantienes SOJI Pro hasta el {date}. No se cobra nada más." },
  manage: "Gestionar pago y facturas",
  billingOff: "La facturación aún no está activa. Por ahora no hay nada que pagar.",
  pay: { title: "Suscribirse", month: "Mensual", year: "Anual", yearNote: "2 meses gratis", secure: "Pago seguro con Stripe. Mantienes Pro hasta el final del periodo pagado.", cta: "Suscribirse" },
  invoice: { title: "Última factura", kinds: { PAID: "Pagada", ZERO: "Sin cobro", RECOVERED: "Pagada tras un reintento", FAILED: "Falló", RETRY: "Volvió a fallar", ONE_OFF: "Puntual", OPEN: "Abierta" } },
  extras: { title: "Pro+ y paquetes", soon: "Pronto", you: "Estás en Pro+", balance: "Tus créditos" },
  founder: { title: "Plaza de fundador" },
  inviteDays: { title: "Días de invitación (+{days})", body: "Tus invitaciones sumaron {days} días gratis: la próxima renovación es el {date}." },
  started: "Tus 7 días gratis han empezado.",
  startedAuto: "Tus 7 días gratis han empezado. Terminan el {date}.",
  waitlisted: "Estás en la lista de espera.",
};

export const BILLING_V2_COPY: Record<AppLocale, Copy> = { en, pt, es };
export type BillingV2Copy = Copy;
