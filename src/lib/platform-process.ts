/**
 * How each platform pays and screens people (Q-D2-2, Pedro 2026-11-29): payment method(s), pay cadence and interview type.
 * Every value comes from the platform's OWN public pages (help centre, docs, FAQ) with the URL and the day we read it.
 * A field without an official source stays undefined and the pages leave it out; never fill one from a review site, a forum
 * or memory. Pedro reviews this table before deploy. Re-check each source when its date is older than 90 days.
 *
 * Keys are PLATFORMS ids (lib/platforms.ts).
 */
export type PayMethod = "stripe" | "wise" | "paypal" | "airtm" | "ach" | "payoneer" | "bank" | "swift" | "giftcard";
export type PayCadence = "weekly" | "semi-monthly" | "monthly" | "on-request";
/**
 * "ai-interview": a recorded interview with an AI interviewer. "assessment": tests/assessment tasks, no interview stated.
 * "project-evaluations": the source only says some projects may require evaluations (no interview stated).
 */
export type InterviewKind = "ai-interview" | "assessment" | "project-evaluations";

/** A value with its official source. `checked`: ISO date (YYYY-MM-DD) the source was read. */
export type Sourced<T> = { value: T; source: string; checked: string };

export type PlatformProcess = {
  payMethods?: Sourced<PayMethod[]>;
  cadence?: Sourced<PayCadence>;
  interview?: Sourced<InterviewKind>;
};

const CHECKED = "2026-11-29";

export const PLATFORM_PROCESS: Record<string, PlatformProcess> = {
  mercor: {
    // "Payouts are released by end of day PST every Wednesday"; Stripe Connect, or Wise where Stripe does not pay out.
    payMethods: { value: ["stripe", "wise"], source: "https://talent.docs.mercor.com/how-to/accept-stripe-payments", checked: CHECKED },
    cadence: { value: "weekly", source: "https://talent.docs.mercor.com/how-to/accept-stripe-payments", checked: CHECKED },
    // "Mercor employs an AI interviewer to pose role-specific questions"; about 20 minutes, video/audio recorded.
    interview: { value: "ai-interview", source: "https://talent.docs.mercor.com/support/ai-interview", checked: CHECKED },
  },
  micro1: {
    // "semi-monthly payroll cycle": work of the 1st–15th paid around the 20th, the rest around the 5th. The page names no
    // payout method, so payMethods stays empty.
    cadence: { value: "semi-monthly", source: "https://library.micro1.ai/working/payroll-policy", checked: CHECKED },
    // "A conversational interview with our AI recruiter, Zara."
    interview: { value: "ai-interview", source: "https://www.micro1.ai/ai-interview-guide", checked: CHECKED },
  },
  "handshake-ai": {
    // "Handshake AI uses Stripe to verify your identity and ensure that payments are processed accurately and securely."
    payMethods: { value: ["stripe"], source: "https://ai-support.joinhandshake.com/articles/36935929970711", checked: CHECKED },
    // "Handshake typically sends payouts ... by Wednesday afternoon", covering Monday–Sunday of the previous week.
    cadence: { value: "weekly", source: "https://ai-support.joinhandshake.com/articles/32263614087575", checked: CHECKED },
    // "Some projects may require additional evaluations, training exercises, or portfolio reviews before selection"; no interview stated.
    interview: { value: "project-evaluations", source: "https://ai-support.joinhandshake.com/articles/32244169079703", checked: CHECKED },
  },
  alignerr: {
    // "Our billing cycle runs from Monday to Sunday ... Payments are made by the following Friday", "such as Stripe/PayPal".
    payMethods: { value: ["stripe", "paypal"], source: "https://intercom.help/alignerr/en/articles/11315904-when-do-i-get-paid", checked: CHECKED },
    cadence: { value: "weekly", source: "https://intercom.help/alignerr/en/articles/11315904-when-do-i-get-paid", checked: CHECKED },
    // "conducted in a form of a dialogue with our AI assistant Zara", webcam needed.
    interview: { value: "ai-interview", source: "https://intercom.help/alignerr/en/articles/10288644-alignerr-interview-faqs", checked: CHECKED },
  },
  outlier: {
    // "we process payments weekly via PayPal, AirTM, or ACH bank transfer", on Tuesdays.
    payMethods: { value: ["paypal", "airtm", "ach"], source: "https://outlier.ai/faq", checked: CHECKED },
    cadence: { value: "weekly", source: "https://outlier.ai/faq", checked: CHECKED },
    // Onboarding includes "complete assessment tasks" and skill screenings; the FAQ mentions no interview.
    interview: { value: "assessment", source: "https://outlier.ai/faq", checked: CHECKED },
  },
  dataannotation: {
    // "We send payments via PayPal." "Deposits will be delivered within a few days after you request them."
    payMethods: { value: ["paypal"], source: "https://www.dataannotation.tech/faq", checked: CHECKED },
    cadence: { value: "on-request", source: "https://www.dataannotation.tech/faq", checked: CHECKED },
    // Starter Assessment ("about an hour", once); the site says "No recruiters. No interviews."
    interview: { value: "assessment", source: "https://www.dataannotation.tech/faq", checked: CHECKED },
  },
  prolific: {
    // "At present, payments can only be transferred through PayPal"; cash-outs are processed "whenever you make a request".
    payMethods: { value: ["paypal"], source: "https://participant-help.prolific.com/en/articles/445067-cashing-out-with-paypal-faq-and-troubleshootin", checked: CHECKED },
    cadence: { value: "on-request", source: "https://participant-help.prolific.com/en/articles/445067-cashing-out-with-paypal-faq-and-troubleshootin", checked: CHECKED },
  },
  appen: {
    // Payouts through Dots: PayPal, local bank transfer, Airtm, SWIFT, Payoneer, gift card (not every option in every country).
    payMethods: { value: ["paypal", "bank", "airtm", "swift", "payoneer", "giftcard"], source: "https://appenexperts.com/faq/payments/flexible-payout-options-with-dots/", checked: CHECKED },
    // "Payment processing begins on the 14th of each month" for the previous month's hours.
    cadence: { value: "monthly", source: "https://appenexperts.com/faq/payments/general-payments-faq/", checked: CHECKED },
  },
  // Toloka: its tasker help pages now redirect elsewhere (checked 2026-11-29); nothing official to cite yet.
};

export function processFor(platformId: string | null | undefined): PlatformProcess {
  return (platformId && PLATFORM_PROCESS[platformId]) || {};
}

/** Number of sourced fields: a platform page with none of them and no open roles has nothing to show. */
export const sourcedCount = (p: PlatformProcess) => [p.payMethods, p.cadence, p.interview].filter(Boolean).length;

/** Brand names of payout methods (not translated); ACH/bank/SWIFT get a localised label from messages. */
export const METHOD_BRAND: Partial<Record<PayMethod, string>> = { stripe: "Stripe", wise: "Wise", paypal: "PayPal", airtm: "Airtm", payoneer: "Payoneer" };

/** Host of a source URL, to show "help.example.com" next to the fact. */
export function sourceHost(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** A translator bound to the `platformProcess` namespace. */
export type ProcessT = (key: string, values?: Record<string, string | number>) => string;

export type ProcessRow = { key: "payMethods" | "cadence" | "interview"; label: string; value: string; source: string; host: string; checked: string };

function methodLabel(m: PayMethod, t: ProcessT) {
  if (m === "ach") return t("methodAch");
  if (m === "bank") return t("methodBank");
  if (m === "swift") return t("methodSwift");
  if (m === "giftcard") return t("methodGiftCard");
  return METHOD_BRAND[m] ?? m;
}

/**
 * The sourced facts of a platform as display rows (label, value, source host, date checked), in the page language.
 * `date` formats the ISO day; `list` joins payout methods ("Stripe or Wise").
 */
export function processRows(p: PlatformProcess, t: ProcessT, date: (iso: string) => string, list: (items: string[]) => string): ProcessRow[] {
  const rows: ProcessRow[] = [];
  const add = (key: ProcessRow["key"], label: string, value: string, s: Sourced<unknown>) =>
    rows.push({ key, label, value, source: s.source, host: sourceHost(s.source), checked: date(s.checked) });
  if (p.payMethods) add("payMethods", t("payLabel"), list(p.payMethods.value.map((m) => methodLabel(m, t))), p.payMethods);
  if (p.cadence) add("cadence", t("cadenceLabel"), t(`cadence.${p.cadence.value}`), p.cadence);
  if (p.interview) add("interview", t("interviewLabel"), t(`interview.${p.interview.value}`), p.interview);
  return rows;
}

/** One sentence for "How do I apply?" about the platform's screening, or null without a sourced interview type. */
export function interviewSentence(p: PlatformProcess, platform: string, t: ProcessT) {
  if (!p.interview) return null;
  const key = { "ai-interview": "applyAi", assessment: "applyAssessment", "project-evaluations": "applyProject" }[p.interview.value];
  return t(key, { platform });
}

/** The latest day any of these sourced facts was checked (the "Reviewed" date of a platform or comparison page), or null. */
export function lastChecked(processes: PlatformProcess[]): Date | null {
  const days = processes.flatMap((p) => [p.payMethods?.checked, p.cadence?.checked, p.interview?.checked]).filter((d): d is string => !!d).sort();
  return days.length ? new Date(`${days[days.length - 1]}T12:00:00Z`) : null;
}
