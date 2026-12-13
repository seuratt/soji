import { PRO_WAVES } from "./waves";

/**
 * Black Friday founder offer (Pedro, 2026-11-26). Whoever saves a founder seat until Monday 30/11/2026 23:59:59
 * Lisbon time keeps €19/month while subscribed and gets 1 extra free month on top of the 7-day launch trial.
 * From 1/12 00:00 Lisbon, new seats start at the second group (€24/month, then the normal price), without the month.
 * Seats already saved keep their terms. Everything follows the server clock: no deploy is needed at the deadline.
 *
 * Lisbon is on WET (UTC+0) from late October to late March, so the deadline is 2026-12-01T00:00:00Z
 * (black-friday.test.ts checks this against the Europe/Lisbon time zone).
 */
export const BF_END = new Date("2026-12-01T00:00:00Z");

/** The offer is on (founder group 1 still open to new seats). */
export const bfOn = (now: Date = new Date()) => now.getTime() < BF_END.getTime();

/**
 * D1 (Pedro, 01/12, APP-555): every sign-up saved until the deadline is honoured in group 1, even past its 50 seats.
 * Decided by the first consent date (consentAt), which signing up again never moves (F1).
 */
export const honoursGroup1 = (consentAt: Date) => bfOn(consentAt);

/** After the deadline group 1 is closed to newcomers: the public counter shows it as closed, with the saved seats honoured. */
export const group1Closed = (now: Date = new Date()) => !bfOn(now);

/**
 * Position a newly confirmed seat takes, from the seats already given and when the person signed up (consentAt).
 * Signed up before the deadline: the next seat, so group 1 while it has room (even if they confirm the e-mail after
 * midnight). Signed up after it: never group 1, so at least the first seat of group 2.
 */
export function nextPosition(given: number, signedUpAt: Date): number {
  const next = Math.max(0, given) + 1;
  return bfOn(signedUpAt) ? next : Math.max(next, PRO_WAVES[0].size + 1);
}

/** Seats to count when showing the open group: after the deadline group 1 is closed to newcomers. */
export const shownGiven = (given: number, now: Date = new Date()) => (bfOn(now) ? given : Math.max(given, PRO_WAVES[0].size));

/**
 * The extra free month for billing at launch: a group-1 seat saved (signed up) before the deadline.
 * Derived from the reservation row (wave + consentAt), so no extra column is needed.
 */
export const bfBonusMonth = (row: { wave: number | null; consentAt: Date; forfeitedAt?: Date | null }, allFounders = false) =>
  allFounders
    ? // Onda B (Pedro 2026-12-13): both founder groups pay the new 19 € and keep the extra free month.
      (row.wave === 1 || row.wave === 2) && !row.forfeitedAt
    : row.wave === 1 && !row.forfeitedAt && row.consentAt.getTime() < BF_END.getTime();

const COPY = {
  en: {
    kicker: "Black Friday",
    title: "{price}/month for as long as you stay, plus 1 month free",
    body: "Save your founder seat by Monday 30 November, 23:59 Lisbon time. You keep {price}/month while you stay subscribed and get 1 extra free month on top of the 7-day launch trial. From 1 December, new seats are {after}/month, without the extra month. Seats already saved keep their terms.",
    cta: "Save my seat",
  },
  pt: {
    kicker: "Black Friday",
    title: "{price}/mês enquanto te mantiveres subscrito, mais 1 mês grátis",
    body: "Guarda o teu lugar de fundador até segunda, 30 de novembro, às 23:59 (hora de Lisboa). Ficas com {price}/mês enquanto te mantiveres subscrito e ganhas 1 mês grátis, além dos 7 dias de teste do lançamento. A partir de 1 de dezembro, os novos lugares passam a {after}/mês, sem o mês extra. Quem já guardou o lugar mantém as condições.",
    cta: "Guardar o meu lugar",
  },
  es: {
    kicker: "Black Friday",
    title: "{price}/mes mientras sigas suscrito, más 1 mes gratis",
    body: "Reserva tu plaza de fundador hasta el lunes 30 de noviembre a las 23:59 (hora de Lisboa). Te quedas con {price}/mes mientras sigas suscrito y ganas 1 mes gratis, además de los 7 días de prueba del lanzamiento. Desde el 1 de diciembre, las plazas nuevas pasan a {after}/mes, sin el mes extra. Quien ya reservó su plaza mantiene las condiciones.",
    cta: "Reservar mi plaza",
  },
};

/** Banner copy, only in the languages the offer was written for (EN/PT/ES); null elsewhere. */
export const bfCopy = (locale: string) => COPY[locale as keyof typeof COPY] ?? null;
