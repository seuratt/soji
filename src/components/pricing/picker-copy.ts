/**
 * Copy of the OpenBot-style plan picker (Pedro 2026-12-13): period switch, plan rows, summary panel, terms checkbox.
 * Shared by /pro (7 site languages) and the App's Faturação screen (en/pt/es). Prices, old prices and plan units come
 * from `onda-b-copy.ts`; this file only holds the picker's own words. European Portuguese.
 *
 * Allowances (Pedro): Grátis 3 AI credits, 15 jobs + 10 applications a week; Pass 10 AI credits; Pro {credits} AI credits a
 * month (2026-12-15: monthly 40, 3 months 50, yearly 60 — `PRO_CREDITS`, filled in per period by `plan-model.ts`), every job
 * and applications without limit.
 */
export type PickerCopy = {
  /** Accessible name of the period switch. */
  period: string;
  periods: { month: string; quarter: string; year: string; pass: string };
  /** Accessible name of the plan rows. */
  plans: string;
  free: { name: string; unit: string; note: string };
  /** Name of the paid row in each period ("SOJI Pro" or the pass). */
  proName: string;
  passName: string;
  summary: string;
  discount: string;
  total: string;
  included: string;
  /** `pro` lines may hold "{credits}": the period's monthly AI credits (40/50/60), filled in by the model. */
  includes: { free: string[]; pro: string[]; pass: string[] };
  /** "Aceito os {terms} e a {privacy}" — the two links are filled in by the caller. */
  accept: string;
  termsLink: string;
  privacyLink: string;
  /** Shown under a disabled button until the box is ticked. */
  acceptFirst: string;
  cta: string;
  ctaFree: string;
  /** App: the free plan is the one the person already has. */
  current: string;
  currentNote: string;
  /** App: payments switched off. */
  unavailable: string;
  oneOff: string;
};

const en: PickerCopy = {
  period: "Billing period",
  periods: { month: "Monthly", quarter: "Quarterly", year: "Yearly", pass: "7-day pass" },
  plans: "Plans",
  free: { name: "Free", unit: "forever", note: "No card needed" },
  proName: "SOJI Pro",
  passName: "7-day pass",
  summary: "Summary",
  discount: "Discount",
  total: "Total",
  included: "What's included",
  includes: {
    free: ["15 jobs a week in the App", "10 applications a week", "3 AI credits"],
    pro: ["Every job, no weekly limit", "Applications without limit", "{credits} AI credits a month"],
    pass: ["Every job for 7 days", "Applications without limit", "10 AI credits"],
  },
  accept: "I accept the {terms} and the {privacy}",
  termsLink: "Terms",
  privacyLink: "Privacy policy",
  acceptFirst: "Tick the box above to continue.",
  cta: "Continue to payment",
  ctaFree: "Create a free account",
  current: "Your plan",
  currentNote: "You are already on the free plan.",
  unavailable: "Payments are not open yet.",
  oneOff: "One payment · no renewal",
};

const pt: PickerCopy = {
  period: "Período de pagamento",
  periods: { month: "Mensal", quarter: "Trimestral", year: "Anual", pass: "Passe 7 dias" },
  plans: "Planos",
  free: { name: "Grátis", unit: "para sempre", note: "Sem cartão" },
  proName: "SOJI Pro",
  passName: "Passe 7 dias",
  summary: "Resumo",
  discount: "Desconto",
  total: "Total",
  included: "O que inclui",
  includes: {
    free: ["15 vagas por semana na App", "10 candidaturas por semana", "3 créditos IA"],
    pro: ["Todas as vagas, sem limite semanal", "Candidaturas sem limite", "{credits} créditos IA por mês"],
    pass: ["Todas as vagas durante 7 dias", "Candidaturas sem limite", "10 créditos IA"],
  },
  accept: "Aceito os {terms} e a {privacy}",
  termsLink: "Termos",
  privacyLink: "Política de privacidade",
  acceptFirst: "Marca a caixa acima para continuar.",
  cta: "Continuar para pagamento",
  ctaFree: "Criar conta grátis",
  current: "O teu plano",
  currentNote: "Já estás no plano grátis.",
  unavailable: "Os pagamentos ainda não estão abertos.",
  oneOff: "Pagamento único · sem renovação",
};

const es: PickerCopy = {
  period: "Periodo de pago",
  periods: { month: "Mensual", quarter: "Trimestral", year: "Anual", pass: "Pase 7 días" },
  plans: "Planes",
  free: { name: "Gratis", unit: "para siempre", note: "Sin tarjeta" },
  proName: "SOJI Pro",
  passName: "Pase 7 días",
  summary: "Resumen",
  discount: "Descuento",
  total: "Total",
  included: "Qué incluye",
  includes: {
    free: ["15 vacantes por semana en la App", "10 postulaciones por semana", "3 créditos IA"],
    pro: ["Todas las vacantes, sin límite semanal", "Postulaciones sin límite", "{credits} créditos IA al mes"],
    pass: ["Todas las vacantes durante 7 días", "Postulaciones sin límite", "10 créditos IA"],
  },
  accept: "Acepto los {terms} y la {privacy}",
  termsLink: "Términos",
  privacyLink: "Política de privacidad",
  acceptFirst: "Marca la casilla de arriba para continuar.",
  cta: "Continuar al pago",
  ctaFree: "Crear cuenta gratis",
  current: "Tu plan",
  currentNote: "Ya estás en el plan gratis.",
  unavailable: "Los pagos aún no están abiertos.",
  oneOff: "Pago único · sin renovación",
};

const fr: PickerCopy = {
  ...en,
  period: "Période de paiement",
  periods: { month: "Mensuel", quarter: "Trimestriel", year: "Annuel", pass: "Pass 7 jours" },
  plans: "Offres",
  free: { name: "Gratuit", unit: "pour toujours", note: "Sans carte" },
  passName: "Pass 7 jours",
  summary: "Récapitulatif",
  discount: "Remise",
  total: "Total",
  included: "Ce qui est inclus",
  includes: {
    free: ["15 offres par semaine dans l'App", "10 candidatures par semaine", "3 crédits IA"],
    pro: ["Toutes les offres, sans limite hebdomadaire", "Candidatures illimitées", "{credits} crédits IA par mois"],
    pass: ["Toutes les offres pendant 7 jours", "Candidatures illimitées", "10 crédits IA"],
  },
  accept: "J'accepte les {terms} et la {privacy}",
  termsLink: "Conditions",
  privacyLink: "Politique de confidentialité",
  acceptFirst: "Cochez la case ci-dessus pour continuer.",
  cta: "Continuer vers le paiement",
  ctaFree: "Créer un compte gratuit",
  oneOff: "Paiement unique · sans renouvellement",
};

const de: PickerCopy = {
  ...en,
  period: "Abrechnungszeitraum",
  periods: { month: "Monatlich", quarter: "Vierteljährlich", year: "Jährlich", pass: "7-Tage-Pass" },
  plans: "Tarife",
  free: { name: "Kostenlos", unit: "für immer", note: "Ohne Karte" },
  passName: "7-Tage-Pass",
  summary: "Übersicht",
  discount: "Rabatt",
  total: "Gesamt",
  included: "Enthalten",
  includes: {
    free: ["15 Jobs pro Woche in der App", "10 Bewerbungen pro Woche", "3 KI-Credits"],
    pro: ["Alle Jobs, kein Wochenlimit", "Unbegrenzte Bewerbungen", "{credits} KI-Credits pro Monat"],
    pass: ["Alle Jobs für 7 Tage", "Unbegrenzte Bewerbungen", "10 KI-Credits"],
  },
  accept: "Ich akzeptiere die {terms} und die {privacy}",
  termsLink: "Nutzungsbedingungen",
  privacyLink: "Datenschutzerklärung",
  acceptFirst: "Setze oben das Häkchen, um fortzufahren.",
  cta: "Weiter zur Zahlung",
  ctaFree: "Kostenloses Konto erstellen",
  oneOff: "Einmalzahlung · keine Verlängerung",
};

const it: PickerCopy = {
  ...en,
  period: "Periodo di pagamento",
  periods: { month: "Mensile", quarter: "Trimestrale", year: "Annuale", pass: "Pass 7 giorni" },
  plans: "Piani",
  free: { name: "Gratis", unit: "per sempre", note: "Senza carta" },
  passName: "Pass 7 giorni",
  summary: "Riepilogo",
  discount: "Sconto",
  total: "Totale",
  included: "Cosa include",
  includes: {
    free: ["15 offerte a settimana nell'App", "10 candidature a settimana", "3 crediti IA"],
    pro: ["Tutte le offerte, senza limite settimanale", "Candidature illimitate", "{credits} crediti IA al mese"],
    pass: ["Tutte le offerte per 7 giorni", "Candidature illimitate", "10 crediti IA"],
  },
  accept: "Accetto i {terms} e l'{privacy}",
  termsLink: "Termini",
  privacyLink: "Informativa sulla privacy",
  acceptFirst: "Spunta la casella qui sopra per continuare.",
  cta: "Continua al pagamento",
  ctaFree: "Crea un account gratis",
  oneOff: "Pagamento unico · nessun rinnovo",
};

const COPY: Record<string, PickerCopy> = { en, pt, es, fr, de, it };

/** Picker copy for a site or App locale (Hindi and unknown locales fall back to English). */
export const pickerCopy = (locale: string | null | undefined): PickerCopy => COPY[locale ?? "en"] ?? en;

/** Site paths of the legal pages for a locale ("as-needed" prefix: English has none). */
export function legalHrefs(locale: string | null | undefined): { terms: string; privacy: string } {
  const l = locale && locale !== "en" ? `/${locale}` : "";
  return { terms: `${l}/terms`, privacy: `${l}/privacy` };
}
