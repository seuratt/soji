/**
 * APP-535 · celebrations (PLANO_REDESIGN_UX_UI.md §4.6, §8 F7). Rare moments get a short confetti burst + a toast;
 * each one is shown once, remembered in `AcademyLearner.uiTips.celebrated` (APP-536):
 * - `offer:<applicationId>` — an application reaches Oferta (once per application, not per period);
 * - `goal:<YYYY-MM>` — the month's goal is reached for the first time that month (account time zone);
 * - `first-application` — the account's first application ever;
 * - `week:<YYYY-MM-DD>` — the weekly applications goal (gamification) met, keyed by the week's Monday (motion spec M15);
 * - `first-payment` — the account's first paid earning registered (motion spec M15, Pedro 05/12).
 * How each one plays (`CELEBRATION_STYLE`, Pedro 05/12): offer and month goal full confetti, first application a small
 * burst, weekly goal a badge + toast without confetti, first payment full confetti.
 * Pure helpers only (keys, validation, messages); the server action decides whether the moment is real.
 */
import type { AppLocale } from "./copy";

export const CELEBRATION_KINDS = ["offer", "goal", "first-application", "week-goal", "first-payment"] as const;
export type CelebrationKind = (typeof CELEBRATION_KINDS)[number];

export const isCelebrationKind = (v: unknown): v is CelebrationKind => typeof v === "string" && (CELEBRATION_KINDS as readonly string[]).includes(v);

/** Application ids are cuids (letters and digits); anything else is refused. */
const APP_ID = /^[a-z0-9]{8,40}$/i;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** How a celebration plays: confetti size, or a badge with no confetti at all. */
export type CelebrationStyle = "confetti" | "small" | "badge";
export const CELEBRATION_STYLE: Record<CelebrationKind, CelebrationStyle> = { offer: "confetti", goal: "confetti", "first-application": "small", "week-goal": "badge", "first-payment": "confetti" };
/** Pieces of the small burst (first application). */
export const CONFETTI_SMALL_PIECES = 14;

/**
 * The stored key of one celebration, or null when the reference is not valid for the kind.
 * offer → the application id; goal → the account month "YYYY-MM"; week-goal → the week's Monday "YYYY-MM-DD";
 * first-application and first-payment → no reference (once per account).
 */
export function celebrationKey(kind: CelebrationKind, ref?: string | null): string | null {
  switch (kind) {
    case "offer":
      return ref && APP_ID.test(ref) ? `offer:${ref}` : null;
    case "goal":
      return ref && MONTH.test(ref) ? `goal:${ref}` : null;
    case "first-application":
      return "first-application";
    case "week-goal":
      return ref && DAY.test(ref) ? `week:${ref}` : null;
    case "first-payment":
      return "first-payment";
  }
}

/** Whether this key was already celebrated (so the caller shows only its normal toast). */
export const alreadyCelebrated = (celebrated: readonly string[], key: string) => celebrated.includes(key);

/** What the server sends back to build the message (never free text from the client). */
export type CelebrationFacts = { kind: CelebrationKind; name: string | null; company: string | null; month: string | null };

type OfferCopy = { withName: string; noName: string };
const COPY: Record<AppLocale, { offer: OfferCopy; offerNoCompany: OfferCopy; goal: string; first: string; week: string; firstPayment: string; anon: string }> = {
  pt: {
    offer: { withName: "Oferta da {company}! Parabéns, {name}.", noName: "Oferta da {company}! Parabéns." },
    offerNoCompany: { withName: "Uma oferta! Parabéns, {name}.", noName: "Uma oferta! Parabéns." },
    goal: "Meta de {month} atingida!",
    first: "Primeira candidatura registada. Bom começo.",
    week: "Objetivo da semana cumprido. Bom trabalho.",
    firstPayment: "Primeiro pagamento registado. Parabéns!",
    anon: "Parabéns!",
  },
  en: {
    offer: { withName: "An offer from {company}! Congratulations, {name}.", noName: "An offer from {company}! Congratulations." },
    offerNoCompany: { withName: "An offer! Congratulations, {name}.", noName: "An offer! Congratulations." },
    goal: "{month} goal reached!",
    first: "First application logged. Good start.",
    week: "Weekly goal reached. Nice work.",
    firstPayment: "First payment logged. Congratulations!",
    anon: "Congratulations!",
  },
  es: {
    offer: { withName: "¡Oferta de {company}! Enhorabuena, {name}.", noName: "¡Oferta de {company}! Enhorabuena." },
    offerNoCompany: { withName: "¡Una oferta! Enhorabuena, {name}.", noName: "¡Una oferta! Enhorabuena." },
    goal: "¡Meta de {month} alcanzada!",
    first: "Primera candidatura registrada. Buen comienzo.",
    week: "Objetivo semanal cumplido. Buen trabajo.",
    firstPayment: "Primer pago registrado. ¡Enhorabuena!",
    anon: "¡Enhorabuena!",
  },
};

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

function monthName(month: string, locale: AppLocale): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const tag = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-GB";
  const name = new Intl.DateTimeFormat(tag, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  // "{month} goal" in English reads as "November goal"; pt/es keep lower case inside the sentence.
  return locale === "en" ? name.charAt(0).toUpperCase() + name.slice(1) : name;
}

/** The toast message of a celebration, from server facts. First name only; no name → a plain "Parabéns". */
export function celebrationMessage(f: CelebrationFacts, locale: AppLocale): string {
  const c = COPY[locale] ?? COPY.pt;
  const first = (f.name ?? "").trim().split(/\s+/)[0] ?? "";
  switch (f.kind) {
    case "offer": {
      const t = f.company ? c.offer : c.offerNoCompany;
      return fill(first ? t.withName : t.noName, { company: f.company ?? "", name: first });
    }
    case "goal":
      return f.month ? fill(c.goal, { month: monthName(f.month, locale) }) : c.anon;
    case "first-application":
      return c.first;
    case "week-goal":
      return c.week;
    case "first-payment":
      return c.firstPayment;
  }
}

/** Confetti: 36 pieces, colours from the v2 tokens (brand, brand-2, success, warn, neutral). */
export const CONFETTI_PIECES = 36;
export const CONFETTI_TONES = ["brand", "brand-2", "success", "warn", "neutral"] as const;
/** The overlay leaves the DOM after the animation (1.1 s, `--v2-dur-celebrate`) plus a small margin. */
export const CONFETTI_REMOVE_MS = 1300;

/** Deterministic layout of the pieces (no Math.random on render: stable on server and client, testable). */
export function confettiPieces(seed = 1): { x: number; delay: number; rot: number; drift: number; tone: (typeof CONFETTI_TONES)[number] }[] {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    // xorshift32
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10_000) / 10_000;
  };
  return Array.from({ length: CONFETTI_PIECES }, (_, i) => ({
    x: Math.round(rnd() * 100),
    delay: Math.round(rnd() * 180),
    rot: Math.round(rnd() * 720 - 360),
    drift: Math.round(rnd() * 120 - 60),
    tone: CONFETTI_TONES[i % CONFETTI_TONES.length]!,
  }));
}
