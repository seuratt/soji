/**
 * Suspicious-offer checker (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §1). Pure rules, no AI, no network:
 * it runs in the browser, so the pasted text never leaves the person's device. It lists warning signs; it never says an
 * offer is safe. Patterns cover EN/PT/ES/FR/DE/IT wording; brand look-alikes use the platforms' official domains.
 *
 * Sources for the signs: FTC "Job Scams" (consumer.ftc.gov/articles/job-scams) and FBI IC3 PSA 240604 on work-from-home
 * "task" scams (ic3.gov/PSA/2024/PSA240604).
 */

export type SignalId =
  | "pay_fee"
  | "fake_check"
  | "crypto"
  | "gift_cards"
  | "deposit_unlock"
  | "task_scam"
  | "chat_app"
  | "sensitive_data"
  | "lookalike"
  | "free_email"
  | "unsolicited"
  | "too_good"
  | "urgency"
  | "short_link";

export type Severity = "high" | "medium" | "low";
export type Signal = { id: SignalId; severity: Severity; match: string; source: "ftc" | "ic3" | "soji" };
export type ScamResult = { level: "none" | "low" | "high"; signals: Signal[] };

const SEVERITY: Record<SignalId, Severity> = {
  pay_fee: "high",
  fake_check: "high",
  crypto: "high",
  gift_cards: "high",
  deposit_unlock: "high",
  sensitive_data: "high",
  lookalike: "high",
  task_scam: "medium",
  chat_app: "medium",
  free_email: "medium",
  unsolicited: "medium",
  too_good: "medium",
  urgency: "low",
  short_link: "low",
};

const SOURCE: Record<SignalId, Signal["source"]> = {
  pay_fee: "ftc",
  fake_check: "ftc",
  crypto: "ic3",
  gift_cards: "ftc",
  deposit_unlock: "ic3",
  sensitive_data: "ftc",
  lookalike: "soji",
  task_scam: "ic3",
  chat_app: "ic3",
  free_email: "soji",
  unsolicited: "ic3",
  too_good: "ftc",
  urgency: "soji",
  short_link: "soji",
};

/** Official domains of platforms people search for (checked 2026-11-18). A link that uses the name on another domain is a look-alike. */
export const OFFICIAL_DOMAINS: Record<string, string[]> = {
  mercor: ["mercor.com", "mercor.io"],
  micro1: ["micro1.ai"],
  outlier: ["outlier.ai"],
  scale: ["scale.com"],
  remotasks: ["remotasks.com"],
  dataannotation: ["dataannotation.tech"],
  appen: ["appen.com"],
  telus: ["telusdigital.com", "telusinternational.com", "telus.com"],
  welocalize: ["welocalize.com"],
  alignerr: ["alignerr.com"],
  prolific: ["prolific.com", "prolific.co"],
  toloka: ["toloka.ai"],
  turing: ["turing.com"],
};

const RULES: [Exclude<SignalId, "lookalike" | "too_good">, RegExp][] = [
  [
    "pay_fee",
    /\b(registration|application|training|onboarding|activation|processing|placement)\s+fee\b|\bstarter\s+kit\b|\bpay\s+(?:for|a)\s+(?:the\s+)?(?:training|equipment|software|certificat\w*|course|kit)\b|\btaxa\s+de\s+(?:inscri[çc][ãa]o|registo|registro|forma[çc][ãa]o|ativa[çc][ãa]o)\b|\bpagar\s+(?:a\s+|o\s+)?(?:forma[çc][ãa]o|curso|kit|equipamento)\b|\bkit\s+inicial\b|\bcuota\s+de\s+(?:inscripci[óo]n|registro|activaci[óo]n)\b|\bpagar\s+(?:la\s+|el\s+)?(?:capacitaci[óo]n|curso|kit|equipo)\b|\bfrais\s+d['’]inscription\b|\b(?:anmelde|bearbeitungs|schulungs)geb[üu]hr\b|\bquota\s+di\s+iscrizione\b/i,
  ],
  [
    "fake_check",
    /\b(?:send|mail|deposit|cash)\s+(?:you\s+)?(?:a\s+)?(?:check|cheque)\b|\b(?:check|cheque)\s+(?:to|for)\s+(?:buy|purchase)\b|\bbuy\s+(?:your\s+own\s+)?(?:equipment|laptop|supplies)\b.{0,60}\breimburs|\bcheque\b.{0,60}\b(?:equipamento|equipo|matériel)\b|\b(?:depositar|deposite)\s+(?:o\s+|el\s+)?cheque\b/i,
  ],
  ["crypto", /\b(?:crypto(?:currency)?|bitcoin|btc|usdt|tether|trc-?20|erc-?20|binance|criptomoeda|criptomoneda|carteira\s+cripto|cryptomonnaie|krypto)\b/i],
  ["gift_cards", /\bgift\s*cards?\b|\b(?:cart[ãa]o|cart[õo]es)\s+(?:presente|oferta)\b|\btarjetas?\s+(?:de\s+)?regalo\b|\bcartes?\s+cadeaux?\b|\bgeschenkkarte|\b(?:itunes|google\s*play|steam)\s+cards?\b/i],
  [
    "deposit_unlock",
    /\b(?:deposit|recharge|top[- ]?up)\b.{0,60}\b(?:unlock|withdraw\w*|commission|tasks?|earnings)\b|\b(?:unlock|withdraw\w*)\b.{0,60}\b(?:deposit|recharge|top[- ]?up)\b|\bnegative\s+balance\b|\bsaldo\s+negativo\b|\b(?:depositar|dep[óo]sito|recarga|recarregar)\b.{0,60}\b(?:desbloquear|levantar|retirar|sacar|comiss[ãa]o|comisi[óo]n)\b/i,
  ],
  [
    "task_scam",
    /\boptimi[sz](?:e|ing|ation)\s+(?:tasks?|orders?|products?|apps?|data)\b|\b(?:like|rate|review|boost)\s+(?:youtube\s+)?(?:videos?|posts?|products?|hotels?|restaurants?|apps?)\s+(?:and|to|for)\s+(?:earn|get\s+paid|commission)|\bcurtir\s+v[íi]deos\b|\bavaliar\s+(?:produtos|hot[ée]is|restaurantes)\b.{0,40}\bcomiss|\bdar\s+like\b|\bcalificar\s+productos\b.{0,40}\bcomisi|\boptimiza(?:r|ci[óo]n)\s+de\s+(?:pedidos|productos|datos)\b|\botimiza[çc][ãa]o\s+de\s+(?:pedidos|produtos|dados)\b/i,
  ],
  ["chat_app", /\b(?:telegram|whats\s?app|signal\s+app|wechat|viber)\b|\bt\.me\/|\bwa\.me\//i],
  [
    "sensitive_data",
    /\b(?:social\s+security(?:\s+number)?|ssn)\b|\bbank\s+(?:login|password|credentials)\b|\b(?:your\s+)?(?:password|passcode|pin\s+code|cvv)\b|\bone[- ]time\s+(?:code|password)\b|\b(?:otp|2fa)\s+code\b|\b(?:verification|security)\s+code\b.{0,40}\b(?:send|share|give)\b|\b(?:senha|contrase[ñn]a|mot\s+de\s+passe|passwort)\b|\bc[óo]digo\s+de\s+verifica[çc][ãa]o\b|\bc[óo]digo\s+de\s+verificaci[óo]n\b|\bfront\s+and\s+back\s+of\s+(?:your\s+)?(?:id|card|passport)\b/i,
  ],
  ["free_email", /\b[\w.+-]+@(?:gmail|googlemail|outlook|hotmail|live|yahoo|proton(?:mail)?|icloud|aol|gmx|mail)\.[a-z.]{2,6}\b/i],
  [
    "unsolicited",
    /\b(?:we|i)\s+(?:found|saw|came\s+across|reviewed)\s+your\s+(?:cv|resume|r[ée]sum[ée]|profile)\b|\byou\s+(?:have\s+been|were|are|got)\s+(?:selected|shortlisted|chosen|hired)\b|\bvoc[êe]\s+foi\s+(?:selecionad[oa]|escolhid[oa]|contratad[oa])\b|\bfoste\s+(?:selecionad[oa]|escolhid[oa])\b|\b(?:encontr(?:ei|amos)|vimos)\s+o\s+(?:teu|seu)\s+(?:cv|curr[íi]culo|perfil)\b|\bhas\s+sido\s+(?:seleccionad[oa]|elegid[oa])\b|\bvous\s+avez\s+[ée]t[ée]\s+s[ée]lectionn[ée]/i,
  ],
  ["urgency", /\b(?:today\s+only|act\s+now|limited\s+(?:spots|slots|places|positions)|within\s+24\s+hours|respond\s+immediately|s[óo]\s+hoje|vagas\s+limitadas|responde\s+j[áa]|hoy\s+mismo|plazas\s+limitadas|urgente|dringend|places\s+limit[ée]es)\b/i],
  ["short_link", /\b(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|ow\.ly|tiny\.cc)\/\S+/i],
];

const MONEY = /(?:\$|usd|us\$|€|eur|£|r\$)\s?(\d{2,5})(?:[.,]\d{1,2})?\s*(?:\/|per|a|por|par|pro|al|ao)\s*(day|dia|día|jour|tag|giorno|hour|hora|heure|stunde|ora|h)\b|(\d{2,5})(?:[.,]\d{1,2})?\s?(?:\$|usd|€|eur|£)\s*(?:\/|per|a|por|par|pro|al|ao)\s*(day|dia|día|jour|tag|giorno|hour|hora|heure|stunde|ora|h)\b/i;
const NO_EXPERIENCE = /\b(?:no\s+experience|without\s+experience|sem\s+experi[êe]ncia|sin\s+experiencia|sans\s+exp[ée]rience|keine\s+erfahrung|senza\s+esperienza)\b/i;

/** Pay that is high for the stated effort: a daily figure ≥ 300, or an hourly figure ≥ 50 next to "no experience". */
function tooGood(text: string): string | null {
  const m = text.match(MONEY);
  if (!m) return null;
  const amount = Number(m[1] ?? m[3]);
  const unit = (m[2] ?? m[4] ?? "").toLowerCase();
  const daily = /^(day|dia|día|jour|tag|giorno)$/.test(unit);
  if (daily && amount >= 300) return m[0];
  if (!daily && amount >= 50 && NO_EXPERIENCE.test(text)) return m[0];
  return null;
}

const DOMAIN = /\b((?:[a-z0-9-]+\.)+[a-z]{2,24})\b/gi;

function lookalike(text: string): string | null {
  for (const m of text.matchAll(DOMAIN)) {
    const host = m[1]!.toLowerCase().replace(/^www\./, "");
    if (/@/.test(text.slice(Math.max(0, m.index! - 1), m.index!))) continue; // the part after @ is handled by free_email
    for (const [brand, official] of Object.entries(OFFICIAL_DOMAINS)) {
      if (!host.includes(brand)) continue;
      if (official.some((d) => host === d || host.endsWith(`.${d}`))) continue;
      // "scale" and "turing" are common words: only a dotted brand label counts (scale-ai.com, turing-jobs.net).
      if ((brand === "scale" || brand === "turing") && !new RegExp(`(^|[.-])${brand}([.-]|$)`).test(host.replace(/\.[a-z]+$/, ""))) continue;
      return host;
    }
  }
  return null;
}

const excerpt = (text: string, m: RegExpMatchArray) => {
  const i = m.index ?? 0;
  const s = text.slice(Math.max(0, i - 30), Math.min(text.length, i + m[0].length + 30)).replace(/\s+/g, " ").trim();
  return s.length > 120 ? `${s.slice(0, 117)}…` : s;
};

const ORDER: Severity[] = ["high", "medium", "low"];

export function checkOffer(raw: string): ScamResult {
  const text = raw.slice(0, 20_000);
  const signals: Signal[] = [];
  const add = (id: SignalId, match: string) => signals.push({ id, severity: SEVERITY[id], match, source: SOURCE[id] });
  for (const [id, re] of RULES) {
    const m = text.match(re);
    if (m) add(id, excerpt(text, m));
  }
  const tg = tooGood(text);
  if (tg) add("too_good", tg);
  const la = lookalike(text);
  if (la) add("lookalike", la);
  signals.sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
  const level = signals.some((s) => s.severity === "high") || signals.filter((s) => s.severity === "medium").length >= 2 ? "high" : signals.length ? "low" : "none";
  return { level, signals };
}

export const SCAM_SOURCES = { ftc: "https://consumer.ftc.gov/articles/job-scams", ic3: "https://www.ic3.gov/PSA/2024/PSA240604" } as const;
