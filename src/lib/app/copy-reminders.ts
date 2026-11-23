import type { AppLocale } from "./copy";

/** 7-day reminder copy (APP-074): neutral, no pressure, no promise. Parity tested in copy.test.ts. */
export const REMINDER_COPY: Record<AppLocale, { title: string; body: string; mailBody: string; button: string }> = {
  en: {
    title: "No reply yet: {job}",
    body: "7 days since you applied. Follow up, or mark it as “no reply”.",
    mailBody: "It has been 7 days since you applied to {job} and the status has not changed.\n\nYou can send a short follow-up message, mark it as “no reply”, or ask for another reminder in 7 days.",
    button: "Open my applications",
  },
  pt: {
    title: "Ainda sem resposta: {job}",
    body: "Passaram 7 dias desde a candidatura. Envia um seguimento ou marca como “sem resposta”.",
    mailBody: "Passaram 7 dias desde que te candidataste a {job} e o estado não mudou.\n\nPodes enviar uma mensagem curta de seguimento, marcar como “sem resposta” ou pedir outro lembrete daqui a 7 dias.",
    button: "Abrir as minhas candidaturas",
  },
  es: {
    title: "Aún sin respuesta: {job}",
    body: "Han pasado 7 días desde la candidatura. Haz un seguimiento o márcala como “sin respuesta”.",
    mailBody: "Han pasado 7 días desde que te presentaste a {job} y el estado no ha cambiado.\n\nPuedes enviar un mensaje breve de seguimiento, marcarla como “sin respuesta” o pedir otro recordatorio en 7 días.",
    button: "Abrir mis candidaturas",
  },
};
