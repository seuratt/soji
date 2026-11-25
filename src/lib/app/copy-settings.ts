import type { AppLocale } from "./copy";

/** Settings copy (APP-130). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  account: string;
  name: string;
  email: string;
  language: string;
  timezone: string;
  emails: string;
  emailsHint: string;
  reminders: string;
  weeklyMatch: string;
  newsletter: string;
  alertsNote: string;
  proOnly: string;
  contact: string;
  save: string;
  saved: string;
  data: string;
  export: string;
  exportHint: string;
  danger: string;
  deleteTitle: string;
  deleteBody: string;
  deleteConfirm: string;
  deleteButton: string;
  deleteErrors: { signed_out: string; mismatch: string; stripe: string };
  invalid: string;
  nameInvalid: string;
  cancel: string;
  deleted: string;
};

export const SETTINGS_COPY: Record<AppLocale, C> = {
  en: {
    title: "Settings",
    intro: "Your account, e-mails and data.",
    account: "Account",
    name: "Name",
    email: "E-mail",
    language: "Language",
    timezone: "Time zone",
    emails: "E-mails",
    emailsHint: "Billing and security e-mails are always sent.",
    reminders: "Reminders about applications without a reply",
    weeklyMatch: "Your 10 picks of the week by e-mail",
    newsletter: "SOJI weekly digest",
    alertsNote: "Job alerts are set on the Jobs page.",
    proOnly: "Available with SOJI Pro.",
    contact: "Questions? Write to info@sojistudio.com.",
    save: "Save",
    saved: "Settings saved",
    data: "Your data",
    export: "Download my data",
    exportHint: "One file with your profile, CV, applications, simulations and history.",
    danger: "Delete account",
    deleteTitle: "Delete my account",
    deleteBody: "This cancels any subscription now, deletes your profile, CVs, applications, finances and notifications, and cannot be undone. Certificates you earned stay valid without your name. Invoices are kept for the period the law requires. A new account does not get the 7 free days again.",
    deleteConfirm: "Type your e-mail to confirm",
    deleteButton: "Delete my account for good",
    deleteErrors: { signed_out: "Sign in again.", mismatch: "The e-mail does not match your account.", stripe: "We could not cancel your subscription. Nothing was deleted; try again or contact us." },
    invalid: "Check the fields and try again.",
    nameInvalid: "Write your name (2 to 120 characters).",
    cancel: "Cancel",
    deleted: "Your account was deleted.",
  },
  pt: {
    title: "Definições",
    intro: "A tua conta, os e-mails e os teus dados.",
    account: "Conta",
    name: "Nome",
    email: "E-mail",
    language: "Língua",
    timezone: "Fuso horário",
    emails: "E-mails",
    emailsHint: "Os e-mails de faturação e de segurança são sempre enviados.",
    reminders: "Lembretes de candidaturas sem resposta",
    weeklyMatch: "As tuas 10 vagas da semana por e-mail",
    newsletter: "Resumo semanal da SOJI",
    alertsNote: "Os alertas de vagas configuram-se na página Vagas.",
    proOnly: "Disponível com o SOJI Pro.",
    contact: "Dúvidas? Escreve para info@sojistudio.com.",
    save: "Guardar",
    saved: "Definições guardadas",
    data: "Os teus dados",
    export: "Descarregar os meus dados",
    exportHint: "Um ficheiro com o teu perfil, CV, candidaturas, simulações e histórico.",
    danger: "Apagar conta",
    deleteTitle: "Apagar a minha conta",
    deleteBody: "Isto cancela já qualquer subscrição, apaga o teu perfil, CVs, candidaturas, finanças e notificações, e não pode ser desfeito. Os certificados que obtiveste continuam válidos sem o teu nome. As faturas ficam guardadas pelo prazo que a lei exige. Uma conta nova não volta a ter os 7 dias grátis.",
    deleteConfirm: "Escreve o teu e-mail para confirmar",
    deleteButton: "Apagar a minha conta de vez",
    deleteErrors: { signed_out: "Entra outra vez.", mismatch: "O e-mail não corresponde à tua conta.", stripe: "Não conseguimos cancelar a subscrição. Nada foi apagado; tenta outra vez ou contacta-nos." },
    invalid: "Verifica os campos e tenta outra vez.",
    nameInvalid: "Escreve o teu nome (2 a 120 caracteres).",
    cancel: "Cancelar",
    deleted: "A tua conta foi apagada.",
  },
  es: {
    title: "Ajustes",
    intro: "Tu cuenta, los correos y tus datos.",
    account: "Cuenta",
    name: "Nombre",
    email: "Correo",
    language: "Idioma",
    timezone: "Zona horaria",
    emails: "Correos",
    emailsHint: "Los correos de facturación y seguridad se envían siempre.",
    reminders: "Recordatorios de candidaturas sin respuesta",
    weeklyMatch: "Tus 10 ofertas de la semana por correo",
    newsletter: "Resumen semanal de SOJI",
    alertsNote: "Las alertas de ofertas se configuran en la página Ofertas.",
    proOnly: "Disponible con SOJI Pro.",
    contact: "¿Dudas? Escribe a info@sojistudio.com.",
    save: "Guardar",
    saved: "Ajustes guardados",
    data: "Tus datos",
    export: "Descargar mis datos",
    exportHint: "Un archivo con tu perfil, CV, candidaturas, simulaciones e historial.",
    danger: "Eliminar cuenta",
    deleteTitle: "Eliminar mi cuenta",
    deleteBody: "Esto cancela ya cualquier suscripción, borra tu perfil, CVs, candidaturas, finanzas y notificaciones, y no se puede deshacer. Los certificados que obtuviste siguen siendo válidos sin tu nombre. Las facturas se conservan el plazo que exige la ley. Una cuenta nueva no vuelve a tener los 7 días gratis.",
    deleteConfirm: "Escribe tu correo para confirmar",
    deleteButton: "Eliminar mi cuenta definitivamente",
    deleteErrors: { signed_out: "Vuelve a entrar.", mismatch: "El correo no coincide con tu cuenta.", stripe: "No pudimos cancelar tu suscripción. No se borró nada; inténtalo de nuevo o contáctanos." },
    invalid: "Revisa los campos e inténtalo de nuevo.",
    nameInvalid: "Escribe tu nombre (de 2 a 120 caracteres).",
    cancel: "Cancelar",
    deleted: "Tu cuenta fue eliminada.",
  },
};
