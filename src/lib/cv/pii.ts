/**
 * APP-556 B2 (fix round 2) · ONE place that finds and REMOVES personal contact data from free text before anything leaves
 * the server: the AI kinds (CV text, job-prep note, profile fields, guided answers), the CV Review agent, interview practice
 * and the weekly digest (through src/lib/cv/redact.ts), and again in the VPS worker. Dependency-free: the worker imports it.
 *
 * Lead decision (round 2): redact, never reject. A normal CV is never refused because of PII, and the rules are conservative
 * so that ordinary CV text comes out byte-identical (corpus test in pii.test.ts):
 * - e-mail: standard addresses, common providers without a TLD ("joao@gmail"), spaced ("joao @ gmail . com") and spelled
 *   out ("joao at gmail dot com", "arroba … ponto");
 * - URL: only with a protocol, a www prefix, a path after the domain, or a personal-profile host (linkedin, github, behance,
 *   dribbble, instagram, facebook, x/twitter, tiktok, wa.me, t.me …). A bare company domain ("Booking.com", "Scale.ai",
 *   "Socket.io", "ASP.NET", "Node.js") is NOT a URL;
 * - profile handle: "platform: name" ("linkedin: joao-silva", "github: joaosilva", "Skype: joao.silva", "in/joao-silva"),
 *   or "@name" next to a platform word. "Worked @Google" is not a handle;
 * - phone: a "+" prefix with 8+ digits, "00" + country code, PT mobile/landline shapes (9[1236]x xxx xxx, 2xx xxx xxx) with
 *   optional spaces/dots/dashes, or a number right after an explicit phone word ("tel", "telemóvel", "phone", "whatsapp").
 *   Never date shapes (dd.mm.yyyy, mm.yyyy, yyyy-yyyy, year lists) and never grouped thousands ("120.000.000");
 * - address: a street keyword + number + postal code, or a PT postal code (\d{4}-\d{3}) next to a locality;
 * - ID: a CPF shape, or a number right after an ID word (NIF, DNI, NIE, CPF, passport, Aadhaar…);
 * - the account's own name, when given (full name, or first + last name).
 * Text is also checked in NFKC form (full-width "＠" and digits); only when that form reveals something is it used.
 */
export type PiiKind = "email" | "phone" | "link" | "profile" | "address" | "id" | "name";
export type Redaction = "remove" | "tag";

const TAG: Record<PiiKind, string> = { email: "[EMAIL]", phone: "[PHONE]", link: "[URL]", profile: "[PROFILE]", address: "[ADDRESS]", id: "[ID]", name: "[NAME]" };

const PROVIDERS = "gmail|googlemail|hotmail|outlook|yahoo|icloud|protonmail|proton|sapo|gmx|aol|zoho|yandex";
const TLDS = "com|net|org|io|ai|co|me|dev|app|pt|es|br|mx|ar|cl|uk|ie|de|fr|it|nl|be|ch|eu|info|biz|xyz|online|site|page|link|pro|tech|studio|design|ly|gl|gg|tv|in|us|ca|au";
const HOSTS = "(?:chat\\.|api\\.|web\\.)?whatsapp\\.com|linkedin\\.com|lnkd\\.in|github\\.com|github\\.io|gitlab\\.com|behance\\.net|dribbble\\.com|instagram\\.com|facebook\\.com|fb\\.com|twitter\\.com|x\\.com|tiktok\\.com|medium\\.com|youtube\\.com|youtu\\.be|wa\\.me|t\\.me|threads\\.net|linktr\\.ee|calendly\\.com";
const PLATFORMS = "linkedin|github|gitlab|behance|dribbble|instagram|insta|ig|facebook|fb|twitter|x|tiktok|telegram|skype|whatsapp|discord|youtube|threads|medium";
const PHONE_WORDS = "tel|telef|telefone|telemóvel|telemovel|tlm|tlf|teléfono|telefono|móvil|movil|móvel|movel|celular|cel|cell|mobile|phone|whatsapp|contact|contacto|contato|fone";
// R3-M2: ID labels in any case ("Passport", "nif"); "CC" and "PAN" only in capitals (they are ordinary words otherwise).
const ID_WORDS_ANYCASE = "nif|nie|dni|cpf|niss|nss|ssn|nº de contribuinte|n\\.º de contribuinte|passport|passaporte|pasaporte|cartão de cidadão|cartao de cidadao|cédula|cedula|aadhaar|rg";
const ID_WORDS_CAPS = "CC|PAN|BI";
const STREET_WORDS = "rua|avenida|av\\.|travessa|largo|praça|praca|estrada|alameda|calle|avda\\.|carrer|plaza|paseo|street|st\\.|road|rd\\.|avenue|ave\\.|lane|boulevard|blvd\\.";
// Street words, first letter in either case (the address rules run case-SENSITIVE so that \\p{Lu} means a capital).
const STREET = STREET_WORDS.split("|").map((w) => `[${w[0]!.toUpperCase()}${w[0]}]${w.slice(1)}`).join("|");
const POSTCODE = "\\d{4}-\\d{3}|\\b\\d{5}(?=\\s+\\p{Lu})|\\b[A-Z]{1,2}\\d[A-Z\\d]?\\s\\d[A-Z]{2}\\b";
const LOCALITY = "\\p{Lu}[\\p{L}'-]+(?:\\s+(?:de|da|do|dos|das|del|la|el)?\\s*\\p{Lu}[\\p{L}'-]+)*";

const digits = (s: string) => s.replace(/\D/g, "").length;
/** Grouped thousands ("120.000.000", "250 000 000") are amounts, not phones. */
const isAmount = (m: string) => /^\d{1,3}(?:[.\s]\d{3})*(?:[.\s]000){2}$/.test(m.trim());
/** Date shapes are never phones: "01.2019 - 03.2021", "12.03.2021", "2019-2021", "2019 2020 2021". */
const isDateLike = (m: string) => {
  const t = m.trim();
  const one = "(?:(?:\\d{1,2}[./-])?\\d{1,2}[./-](?:19|20)\\d{2}|(?:19|20)\\d{2}[./-]\\d{1,2}(?:[./-]\\d{1,2})?)";
  // dd.mm.yyyy, mm.yyyy, yyyy.mm, yyyy-mm-dd (alone or as a range), and lists of years.
  return new RegExp(`^${one}(?:\\s*[-–]\\s*${one})?$`).test(t) || /^(?:(?:19|20)\d{2}[\s,;/–-]*){2,}$/.test(t);
};
const numberPart = (m: string) => m.replace(/^[^\d(+]+/, "");
/** R3-B1 · what is right before / after a number decides whether it is an amount, a measure, a version or an ID. */
const CURRENCY_BEFORE = /(?:R\$|US\$|\$|€|£|¥|EUR|USD|BRL|GBP|MZN|AOA|CVE|MXN|ARS|COP|CLP|kz)\s*$/i;
const UNIT_AFTER = /^\s*(?:€|\$|£|%|‰|(?:EUR|USD|BRL|GBP|MZN|AOA|MXN|ARS|COP|CLP|euros?|d[oó]lares|dollars?|reais|kz|km|kms|kg|mg|g|t|ton|toneladas|tons?|m|m2|m²|m3|ml|l|litros?|liters?|kwh|mw|gb|tb|mb|users?|utilizadores|usuarios|usuários|people|pessoas|personas|clientes|customers|clients|items?|itens|units?|unidades|words?|palavras|palabras|tokens?|rows?|linhas|records?|registos|registros|downloads?|views?|visitas|calls?|chamadas|llamadas|tickets?|pedidos|orders?|encomendas)\b|\/(?:dl|l|h|m|mo|month|year|ano|año)\b)/i;
const ID_CONTEXT_BEFORE = /(?:ISBN(?:-1[03])?|ISSN|DOI|SIRET|SIREN|EAN(?:-?1[34])?|GTIN|UPC|IBAN|NIB|lot|lote|batch|serial|s\/n|order|pedido|encomenda|invoice|fatura|factura|ref\.?|referência|referencia|ticket|case|caso|processo|proceso|n\.?º|no\.|#)\s*[:#]?\s*$/i;
/** R3-B1 · the general phone rule: 9–15 digits with spaces, dots, dashes or brackets, minus the shapes that are not phones. */
/** R4-I1 · nouns that make a number a count, not a phone ("123 456 789 events", "2 500 000 clientes"). Curated: any other word does not. */
const COUNT_NOUNS = new RegExp(
  "^\\s+(?:" +
    "events?|eventos?|requests?|pedidos?|peticiones|solicitudes|orders?|encomendas?|users?|utilizadores|usuarios|usuários|clientes?|customers?|clients?|people|pessoas|personas|visitors?|visitantes|visits?|visitas|views?|visualizações|impressions?|impressões|impresiones|downloads?|descargas|transactions?|transações|transacciones|records?|registos|registros|rows?|linhas|filas|tickets?|calls?|chamadas|llamadas|messages?|mensagens|mensajes|emails?|e-mails?|units?|unidades|items?|itens|artículos|products?|produtos|productos|parcels?|encomendas|paquetes|packages?|deliveries|entregas|rides?|viagens|viajes|trips?|km|kms|quilómetros|kilómetros|kilometers?|kilometres?|miles|horas|hours?|minutos|minutes?|kg|toneladas|tons?|litros|liters?|litres?|words?|palavras|palabras|tokens?|images?|imagens|imágenes|samples?|amostras|muestras|answers?|respostas|respuestas|prompts?|tasks?|tarefas|tareas|labels?|etiquetas|annotations?|anotações|anotaciones|patients?|doentes|pacientes|students?|alunos|alumnos|euros?|dólares|dollars?|reais|libras|pounds?|points?|pontos|puntos|members?|membros|miembros|subscribers?|subscritores|suscriptores|followers?|seguidores|lines?|files?|ficheiros|archivos|documents?|documentos|pages?|páginas|accounts?|contas|cuentas|leads?|sales|vendas|ventas" +
    ")\\b",
  "iu",
);
/** R4-I1 · a contact verb right before the number makes it a phone, whatever follows ("Ring me on 07700 900123 anytime"). */
const CONTACT_BEFORE = /\b(?:contact(?:ar|a|e|o)?|ligar?|liga-me|ligue|telefon(?:ar|e|a)|llam(?:ar|a|e|ame)|call|ring|text|message|sms|whatsapp|reach|dial)\b(?:\s+\S+){0,3}\s*$/i;
/** R4-I1 · money words a few words before spaced/dotted thousands make them an amount ("Budget 2 000 000 - 3 500 000"). */
const MONEY_BEFORE = /\b(?:budget|orçamento|orcamento|presupuesto|worth|valor|value|valued|revenue|receita|ingresos|funding|financiamento|financiación|financiacion|raised|angariei|angariou|recaudé|investment|investimento|inversión|inversion|salary|salário|salario|turnover|faturação|facturación|portfolio|portefólio|carteira|cartera|capital|sales|vendas|ventas|cost|custo|coste|price|preço|precio|spend|gasto)\b[^\n]{0,24}$/i;
/** GTIN/EAN-13 and Luhn (SIRET) check digits: a number that passes is a product or company code, not a phone. */
function codeCheckDigit(d: string): boolean {
  if (d.length === 13 || d.length === 8 || d.length === 12) {
    const body = d.slice(0, -1).split("").reverse().map(Number);
    const sum = body.reduce((acc, x, i) => acc + x * (i % 2 === 0 ? 3 : 1), 0);
    if ((10 - (sum % 10)) % 10 === Number(d.at(-1))) return true;
  }
  if (d.length === 14 || d.length === 9) {
    const sum = d.split("").reverse().map(Number).reduce((acc, x, i) => acc + (i % 2 ? (x * 2 > 9 ? x * 2 - 9 : x * 2) : x), 0);
    if (sum % 10 === 0 && d.length === 14) return true;
  }
  return false;
}
const groupedThousands = (t: string) => /^\d{1,3}(?:[ .]\d{3}){1,}(?:[.,]\d{1,2})?$/.test(t.trim());
function generalPhoneOk(m: string, before: string, after: string): boolean {
  const n = digits(m);
  if (n < 9 || n > 15) return false;
  const t = m.trim().replace(/^\(|\)$/g, (x) => (m.trim().startsWith("(") && m.trim().includes(")") ? x : ""));
  if (isDateLike(t)) return false;
  // A contact verb right before: a phone, whatever comes after.
  if (CONTACT_BEFORE.test(before)) return true;
  if (isAmount(t)) return false;
  // A range of two amounts ("2 000 000 - 3 500 000") or grouped thousands after a money word.
  const parts = t.split(/\s*[-–]\s+|\s+[-–]\s*/);
  if (parts.length === 2 && parts.every((p) => groupedThousands(p) || isAmount(p))) return false;
  if (MONEY_BEFORE.test(before) && parts.every(groupedThousands)) return false;
  if (CURRENCY_BEFORE.test(before) || UNIT_AFTER.test(after) || ID_CONTEXT_BEFORE.test(before)) return false;
  // The known check-digit shape: one unbroken run of 13/14 digits (EAN-13, SIRET) whose check digit is right.
  if (/^\d{13,14}$/.test(t) && !/^0/.test(t) && codeCheckDigit(t)) return false;
  // A count of things: followed by a noun from the curated list ("123 456 789 events"); any other word does not exempt.
  if (COUNT_NOUNS.test(after) || /^\s*\/\s*(?:day|dia|día|month|mês|mes|year|ano|año|h|hour|hora)\b/i.test(after)) return false;
  if (/v(?:ersion|ersão|ersión)?\s*$/i.test(before)) return false; // v3.1.4
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(t) || /^\//.test(after)) return false; // IPv4, CIDR
  if (/^\d{4}[-–]\d{4}$/.test(t)) return false; // 2019-2024 written without spaces (8 digits anyway)
  return true;
}

type Rule = { kind: PiiKind; re: RegExp; ok?: (m: string, before: string, after: string) => boolean };
const RULES: Rule[] = [
  // URLs first, so an e-mail-looking part of a link is not split.
  { kind: "link", re: /\bhttps?:\/\/[^\s)>\]]+/giu },
  { kind: "link", re: /\bwww\.[^\s)>\]]+/giu },
  { kind: "link", re: new RegExp(`\\b(?:${HOSTS})\\b(?:\\/[^\\s)>\\]]*)?`, "giu") },
  // A domain followed by a real path ("joaosilva.dev/portfolio", "site.pt/cv"); the path starts lowercase or with a digit.
  { kind: "link", re: new RegExp(`\\b(?:[a-z0-9-]+\\.)+(?:${TLDS})\\/[a-z0-9_~-][^\\s)>\\]]*`, "gu") },
  // E-mails.
  { kind: "email", re: /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}/giu },
  { kind: "email", re: new RegExp(`[\\w.%+-]+\\s*@\\s*(?:${PROVIDERS})\\b(?:\\s*\\.\\s*\\p{L}{2,})?`, "giu") },
  { kind: "email", re: new RegExp(`[\\w.%+-]+\\s+@\\s+[\\w-]+\\s*\\.\\s*(?:${TLDS})\\b`, "giu") },
  { kind: "email", re: new RegExp(`\\b[\\w.+-]{2,}\\s*[([]?\\s*(?:at|arroba)\\s*[)\\]]?\\s*[\\w-]{2,}\\s*[([]?\\s*(?:dot|ponto|punto|point)\\s*[)\\]]?\\s*(?:${TLDS})\\b`, "giu") },
  { kind: "email", re: new RegExp(`\\b[\\w+-]+[._][\\w.+-]+\\s+(?:at|arroba)\\s+(?:${PROVIDERS})\\b`, "giu") },
  // Profile handles: "platform: name", "in/name", "@name" after a platform word.
  // "linkedin: joao-silva" (a lone identifier, so "GitHub: version control" stays), "instagram @ana".
  { kind: "profile", re: new RegExp(`\\b(?:${PLATFORMS})\\s*[:：]\\s*@?[\\w][\\w.-]+(?=\\s*(?:$|[,;|)\\n]))`, "giu") },
  { kind: "profile", re: new RegExp(`\\b(?:${PLATFORMS})\\s*[:：]?\\s*@[\\w][\\w.]+`, "giu") },
  { kind: "profile", re: /(?:^|(?<=[\s(,;/]))in\/[\w-]{3,}/giu },
  // R3-I3 · handles written in a sentence: "find me on LinkedIn as joao-silva-123", "my insta is joao.silva",
  // "o meu insta é joao.silva", "my handle is joaosilva on linkedin", "on LinkedIn joao.silva".
  { kind: "profile", re: new RegExp(`\\b(?:on|no|na|em|en|in|at)\\s+(?:${PLATFORMS})\\s+(?:as|como|com o nome|with)\\s+@?[\\w][\\w.-]{2,}`, "giu") },
  { kind: "profile", re: new RegExp(`\\b(?:my|o meu|a minha|meu|minha|mi|mis)\\s+(?:${PLATFORMS})(?:\\s+(?:handle|user|username|profile|perfil|usuario|usuário|utilizador|account|conta|cuenta))?\\s*(?:is|é|e|es|=|:)\\s*@?[\\w][\\w.-]{2,}`, "giu") },
  { kind: "profile", re: new RegExp(`\\b(?:handle|username|user name|user|utilizador|usuário|usuario|perfil|profile)\\s+(?:is|é|es|:)\\s+@?[\\w][\\w.-]{2,}(?=[^\\n]{0,40}\\b(?:${PLATFORMS})\\b)`, "giu") },
  { kind: "profile", re: new RegExp(`\\b(?:on|no|na|em|en)\\s+(?:${PLATFORMS})\\s*:?\\s+@?(?=[\\w.-]*[._\\d-])[a-z0-9][\\w.-]{2,}`, "giu"), ok: (m) => !/\s(?:[A-Z][a-z]+)$/.test(m) },
  // IDs: CPF shape, or a number after an ID word.
  { kind: "id", re: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g },
  { kind: "id", re: new RegExp(`\\b(?:${ID_WORDS_ANYCASE})\\b\\s*(?:n\\.?º|no\\.?|number|número|numero)?\\s*[:.]?\\s*[A-Za-z0-9][A-Za-z0-9.\\s-]{4,}[A-Za-z0-9]\\b`, "giu"), ok: (m) => digits(m) >= 6 },
  { kind: "id", re: new RegExp(`\\b(?:${ID_WORDS_CAPS})\\b\\s*(?:n\\.?º|no\\.?)?\\s*[:.]?\\s*[A-Z0-9][A-Z0-9.\\s-]{4,}[A-Z0-9]\\b`, "gu"), ok: (m) => digits(m) >= 6 },
  // DNI/NIE shape (as a0da58d caught it): 8 digits + letter, or X/Y/Z + 7 digits + letter.
  { kind: "id", re: /\b[XYZ]?\d{7,8}[-\s]?[A-HJ-NP-TV-Z]\b/g },
  // Phones.
  { kind: "phone", re: new RegExp(`\\b(?:${PHONE_WORDS})\\b\\.?\\s*[:.]?\\s*\\(?\\+?\\d[\\d\\s().-]{5,}\\d`, "giu"), ok: (m, _b, after) => digits(m) >= 7 && !isAmount(numberPart(m)) && !isDateLike(numberPart(m)) && !UNIT_AFTER.test(after) },
  { kind: "phone", re: /(?:\(\+\d{1,3}\)|(?<![\w+])\+\d{1,3})[\s.-]*\(?\d[\d\s().-]{5,}\d/g, ok: (m) => digits(m) >= 8 && !isAmount(m.replace(/^\+/, "")) && !isDateLike(m.replace(/^\+/, "")) },
  { kind: "phone", re: /(?<![\w.,])00\d{2,3}[\s.-]?\d(?:[\s.-]?\d){7,11}(?![\d])/g },
  // PT mobile 9[1236]x xxx xxx and landline 2xx xxx xxx, not inside a longer number, not an amount.
  { kind: "phone", re: /(?<![\d.,])(?:9[1236]\d|2\d{2})(?:[\s.-]?\d{3}){2}(?![\d]|[.,]\d)/g, ok: (m) => !isAmount(m) && !/^\d{3}\.\d{3}\.\d{3}$/.test(m) },
  { kind: "phone", re: /(?<![\d.,])9[1236]\d\.\d{3}\.\d{3}(?![\d]|[.,]\d)/g, ok: (m) => !isAmount(m) },
  // R3-B1 · any other phone: 9–15 digits with separators (BR "(11) 98765-4321", FR "06 12 34 56 78", ES "612 34 56 78",
  // US "(415) 555-0132", UK "07700 900123", "0612345678"), minus dates, year lists, amounts, measures, versions, IPs, IDs.
  { kind: "phone", re: /(?<![\w.,/:])\(?\d[\d\s().-]{7,22}\d(?![\w]|[.,]\d|\/\d)/g, ok: (m, before, after) => generalPhoneOk(m, before, after) },
  // Addresses: street keyword + number + postal code, or a PT postal code next to a locality.
  { kind: "address", re: new RegExp(`\\b(?:${STREET})\\s[^\\n]{0,60}?\\d{1,4}[A-Za-z]?\\b[^\\n]{0,25}?(?:${POSTCODE})(?:\\s+${LOCALITY})?`, "gu") },
  { kind: "address", re: new RegExp(`\\b\\d{4}-\\d{3}\\s+${LOCALITY}`, "gu") },
];

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const esc = (p: string) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Name patterns over FOLDED text (lower case, no accents): the full name, or first + last name. One-word names are skipped. */
function nameRegexes(names: (string | null | undefined)[]): RegExp[] {
  const out: RegExp[] = [];
  for (const n of names) {
    const parts = fold(n ?? "").replace(/[^\p{L}\d'-]+/gu, " ").trim().split(" ").filter((p) => p.length >= 2);
    if (parts.length < 2) continue;
    out.push(new RegExp(`(?<![\\p{L}\\d])${parts.map(esc).join("\\s+")}(?![\\p{L}\\d])`, "gu"));
    if (parts.length > 2) out.push(new RegExp(`(?<![\\p{L}\\d])${esc(parts[0]!)}\\s+${esc(parts[parts.length - 1]!)}(?![\\p{L}\\d])`, "gu"));
  }
  return out;
}

function apply(text: string, mode: Redaction, names: (string | null | undefined)[]): { text: string; kinds: PiiKind[] } {
  const kinds: PiiKind[] = [];
  // R3-M1 · an e-mail broken by a line wrap ("joao.silva@gm\nail.com") is joined first (only when the join is an e-mail).
  let out = text.replace(/([\w.%+-]+@[\w.-]*)[ \t]*\r?\n[ \t]*([\w.-]*\.[a-z]{2,})\b/giu, (m, a: string, b: string) => (/^[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}$/i.test(a + b) ? a + b : m));
  for (const r of RULES) {
    out = out.replace(new RegExp(r.re.source, r.re.flags), (m: string, ...rest: unknown[]) => {
      const at = rest.find((x) => typeof x === "number") as number;
      const whole = rest.find((x) => typeof x === "string" && (x as string).length >= m.length && (x as string).includes(m)) as string | undefined;
      if (r.ok && !r.ok(m, whole ? whole.slice(Math.max(0, at - 24), at) : "", whole ? whole.slice(at + m.length, at + m.length + 24) : "")) return m;
      kinds.push(r.kind);
      return mode === "tag" ? TAG[r.kind] : "";
    });
  }
  for (const re of nameRegexes(names)) {
    // Accent-insensitive: match on the folded text, cut by position in the original (same length for NFC text).
    const folded = fold(out);
    if (folded.length !== out.length) continue;
    let acc = "";
    let last = 0;
    for (const m of folded.matchAll(re)) {
      kinds.push("name");
      acc += out.slice(last, m.index) + (mode === "tag" ? TAG.name : "");
      last = m.index! + m[0].length;
    }
    if (last) out = acc + out.slice(last);
  }
  if (kinds.length && mode === "remove") out = out.replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:])/g, "$1").replace(/\(\s*\)|\[\s*\]/g, "").trim();
  return { text: out, kinds };
}

/** Removes (or tags) personal contact data. Ordinary text comes back unchanged, byte for byte. */
export function redactPIIWithKinds(text: string, opts: { names?: (string | null | undefined)[]; mode?: Redaction } = {}): { text: string; kinds: PiiKind[] } {
  if (!text) return { text, kinds: [] };
  const mode = opts.mode ?? "remove";
  const names = opts.names ?? [];
  const first = apply(text, mode, names);
  const nfkc = text.normalize("NFKC");
  if (nfkc === text) return first;
  // The NFKC form ("＠", full-width digits) can reveal more; use it only then.
  const second = apply(nfkc, mode, names);
  return second.kinds.length > first.kinds.length ? second : first;
}
export const redactPII = (text: string, opts: { names?: (string | null | undefined)[]; mode?: Redaction } = {}) => redactPIIWithKinds(text, opts).text;

/** The first kind of personal data found in `text`, or null (for tests and logs; callers redact, they never refuse). */
export function findPII(text: string, opts: { names?: (string | null | undefined)[] } = {}): PiiKind | null {
  return redactPIIWithKinds(text, { ...opts, mode: "tag" }).kinds[0] ?? null;
}

/** Every string inside a value (objects, arrays), for checking a whole payload field by field. */
export function stringsIn(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => stringsIn(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => stringsIn(x, out));
  return out;
}

export function findPIIIn(value: unknown, opts: { names?: (string | null | undefined)[] } = {}): PiiKind | null {
  for (const s of stringsIn(value)) {
    const k = findPII(s, opts);
    if (k) return k;
  }
  return null;
}

/** How many pieces of personal data `value` holds (what redactPIIIn would remove). */
export const countPIIIn = (value: unknown, opts: { names?: (string | null | undefined)[] } = {}) => stringsIn(value).reduce((n, s) => n + redactPIIWithKinds(s, { ...opts, mode: "tag" }).kinds.length, 0);

/** A copy of `value` with every string redacted (objects and arrays keep their shape). */
export function redactPIIIn<T>(value: T, opts: { names?: (string | null | undefined)[]; mode?: Redaction } = {}): T {
  if (typeof value === "string") return redactPII(value, opts) as T;
  if (Array.isArray(value)) return value.map((x) => redactPIIIn(x, opts)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactPIIIn(v, opts)])) as T;
  return value;
}
