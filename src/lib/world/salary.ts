import { sentencesOf } from "./sentences";

/**
 * Pay stated in a posting (ticket SEO-23): "$120,000–$150,000 per year", "€45k–55k", "£30 per hour", "20 300 - 27 000 PLN per
 * month", "55.000€ y 82.000€ al año". Only amounts that read as pay count: a strong pay word in the sentence ("salary", "pay
 * range", "Gehalt", "salário"…), or a bare pay line ("$86,000 — $149,000 USD"). Budgets, deal sizes, funding, perks and
 * allowances are skipped. The period is the one the sentence states; without one, a yearly-sized amount is yearly and an
 * hourly-sized one hourly, anything in between is left out (never guessed). Wrong pay is worse than none, so every doubt
 * returns null.
 */
export type SalaryPeriod = "hour" | "month" | "year";
export type Salary = { min: number; max: number; currency: string; period: SalaryPeriod };

const CODES = "USD|EUR|GBP|CAD|AUD|NZD|CHF|SGD|HKD|INR|BRL|MXN|PLN|SEK|NOK|DKK|JPY|ZAR|AED|ILS|CZK|HUF|RON|COP|CLP|ARS|PHP";
const PRE = String.raw`(US\$|CA\$|C\$|AU\$|A\$|NZ\$|S\$|SG\$|HK\$|MX\$|R\$|\$|€|£|₹|(?:${CODES})\s?\$?)`;
const POST = String.raw`(€|£|zł|(?:${CODES}|euros?|Euro)\b)`;
const NUM = String.raw`(\d{1,3}(?:[,.   ]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
/** One amount: optional currency before, number, optional "k", optional currency after; never followed by M/B/million. */
const AMOUNT = String.raw`${PRE}?\s?${NUM}\s?([kK])?(?![\d.,]*\s?(?:M|B|bn|mm|million|billion|Mio|Mrd)\b)\s?${POST}?(?:\s?\/\s?(?:hr|hour|h|yr|year|mo|month)\b|hr\b)?`;
const JOIN = String.raw`\s*(?:-to-|-|–|—|~|to|and|a|à|au|bis|até|y|e)\s*`;
const RANGE = new RegExp(`${AMOUNT}${JOIN}${AMOUNT}`, "gi");
const SINGLE = new RegExp(AMOUNT, "gi");
const MALFORMED = /\d,\s\d{3}\b|(?:[$€£]|US\$|[A-Z]{3})\s?\d\s\d{2,3}[,.]\d{3}|(?<![\d,.])\b\d\s\d{2,3}[,.]\d{3}[.,]\d{2}\b/;
const WORD_JOIN = /\d\s*k?\s+(?:and|y|e|a|à|au|bis|até|to)\s+\d/i;
const BETWEEN = /\b(between|entre|zwischen|tra|from|de|von|da)\b/i;

/** Words that make a sentence about pay even when it also names a budget or revenue ("salary, plus commission on revenue"). */
const VERY_STRONG = /\b(salary|salaries|pay range|base pay|wage|wages|hourly rate|OTE|Gehalt|Grundgehalt|Jahresgehalt|salaire|salário|salario|sueldo|retribuzione|stipendio|RAL)\b/i;
const STRONG = /\b(salary|salaries|pay|paid|base|compensation|wage|wages|hourly rate|pay rate|rate of pay|OTE|on-target|earnings|remuneration|Gehalt|Grundgehalt|Jahresgehalt|Vergütung|Stundenlohn|salaire|rémunération|salário|remuneração|salario|sueldo|retribución|retribuzione|stipendio|RAL|pacchetto|lordi|brutto)\b/i;
const NOT_PAY = /\b(budget|deals?|deal sizes?|revenue|ARR|MRR|funding|raised|valuation|assets|AUM|portfolio|quota|saved|savings|worth|relocation bonus|sign-on|signing bonus|allowance|reimburs\w*|learning|L&D|workstation|home office setup|lunch|breakfast|meals?|insurance|discount|referral|contract value|ACV|TCV|GMV|loans?|spend|costs?|subsidi[sz]ed|VA\/VR|planos|stipend|development|courses|internet|commission of|bonus of|commission target|target commission)\b/i;
/** A single amount that is a ceiling or an example, not the pay ("can exceed €100,000", "up to £30,000"). */
const NOT_A_RANGE = /\b(up to|exceed\w*|dépasser|jusqu'à|bis zu|até|hasta|for example|par exemple|e\.g\.)\b/i;

const HOUR = /(\bhrs?\b|\bper hour\b|\ban hour\b|\bhourly\b|\/\s?(h|hr|hour)\b|\bp\/h\b|\bpor hora\b|\bà l'heure\b|\bde l'heure\b|\bpar heure\b|\bpro Stunde\b|\bStundenlohn\b|\ball'ora\b|\/hora\b)/i;
const MONTH = /(\bper month\b|\ba month\b|\bmonthly\b|\/\s?(month|mo|mês|mes|mois|Monat)\b|\bp\/m\b|\bp\.m\.|\bpor mes\b|\bal mes\b|\bpor mês\b|\bao mês\b|\bmensal\b|\bmensual\b|\bpar mois\b|\bmensuel\b|\bpro Monat\b|\bmonatlich\b|\bal mese\b|\bmensile\b|\bgross\/month\b)/i;
const YEAR = /(\bper year\b|\ba year\b|\bannual\b|\bannually\b|\bper annum\b|\bp\.a\.|\/\s?(year|yr|yearly|ano|año|an|Jahr)\b|\byearly\b|\bal año\b|\bpor año\b|\banual\b|\bao ano\b|\bpor ano\b|\bpar an\b|\bannuel(le)?\b|\bpro Jahr\b|\bjährlich\b|\bJahresgehalt\b|\ball'anno\b|\bannu[io]\b|\bannuale\b|\bRAL\b)/i;

/** Currencies where a monthly or yearly pay is a large number (₹1,200,000 a year); no period is ever guessed for them. */
const LARGE = new Set(["INR", "JPY", "HUF", "CLP", "COP", "ARS", "PHP", "CZK"]);

const DOLLAR_BY_COUNTRY: Record<string, string> = { CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", HK: "HKD" };
const EURO = ["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];
export const COUNTRY_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", CH: "CHF", SG: "SGD", HK: "HKD", IN: "INR", BR: "BRL", MX: "MXN", PL: "PLN", SE: "SEK",
  NO: "NOK", DK: "DKK", JP: "JPY", ZA: "ZAR", AE: "AED", IL: "ILS", CZ: "CZK", HU: "HUF", RO: "RON", CO: "COP", CL: "CLP", AR: "ARS", PH: "PHP",
  ...Object.fromEntries(EURO.map((c) => [c, "EUR"])),
};

/**
 * Countries a pay sentence can name ("USA base pay range", "In the United States, …", "The Canada base range", "UK: £…").
 * Full words only: "CA" in "(CA, WA, NY)" is California, not Canada.
 */
const NAMED_COUNTRY: [RegExp, string][] = [
  // "U.S." ends with a dot, so the end is a lookahead, not \b.
  [/\b(?:U\.S\.A?\.?|USA|US|United States(?: of America)?|American)(?![A-Za-z])/, "US"],
  [/\b(?:Canada|Canadian)\b/, "CA"],
  [/\b(?:UK|U\.K\.|United Kingdom|Britain|British)(?![A-Za-z])/, "GB"],
  [/\b(?:Australia|Australian)\b/, "AU"],
  [/\b(?:New Zealand)\b/, "NZ"],
  [/\b(?:Singapore)\b/, "SG"],
  [/\b(?:Hong Kong)\b/, "HK"],
  [/\b(?:Mexico|México)\b/, "MX"],
  [/\b(?:India)\b/, "IN"],
  [/\b(?:Ireland)\b/, "IE"],
  [/\b(?:Germany)\b/, "DE"],
  [/\b(?:Netherlands)\b/, "NL"],
  [/\b(?:Portugal|Lisbon)\b/, "PT"],
  [/\b(?:Spain|Madrid|Barcelona)\b/, "ES"],
  [/\b(?:France|Paris)\b/, "FR"],
  [/\b(?:Italy)\b/, "IT"],
  [/\b(?:Poland)\b/, "PL"],
  [/\b(?:Brazil|Brasil)\b/, "BR"],
  [/\b(?:Japan)\b/, "JP"],
  [/\b(?:Switzerland)\b/, "CH"],
];
export const namedCountries = (s: string) => new Set(NAMED_COUNTRY.filter(([re]) => re.test(s)).map(([, c]) => c));

function currencyOf(token: string | undefined, country: string): string | null {
  if (!token) return null;
  const t = token.trim().toUpperCase().replace(/^([A-Z]{3})\s?\$$/, "$1");
  if (t === "€" || t.startsWith("EURO")) return "EUR";
  if (t === "£") return "GBP";
  if (t === "₹") return "INR";
  if (t === "ZŁ") return "PLN";
  if (t === "R$") return "BRL";
  if (t === "US$") return "USD";
  if (t === "CA$" || t === "C$") return "CAD";
  if (t === "AU$" || t === "A$") return "AUD";
  if (t === "NZ$") return "NZD";
  if (t === "S$" || t === "SG$") return "SGD";
  if (t === "HK$") return "HKD";
  if (t === "MX$") return "MXN";
  if (t === "$") return DOLLAR_BY_COUNTRY[country] ?? "USD";
  return new RegExp(`^(${CODES})$`).test(t) ? t : null;
}

/** "120,000" → 120000, "40.34" → 40.34, "55.000" → 55000, "20 300" → 20300, "4.366,50" → 4366.5. */
export function parseAmount(raw: string): number {
  const t = raw.replace(/[\s\u00a0\u202f]/g, "");
  const last = Math.max(t.lastIndexOf(","), t.lastIndexOf("."));
  if (last < 0) return Number(t);
  const tail = t.slice(last + 1);
  // Three digits after the last separator group thousands; one or two are decimals.
  if (tail.length === 3) return Number(t.replace(/[.,]/g, ""));
  return Number(`${t.slice(0, last).replace(/[.,]/g, "")}.${tail}`);
}

type Found = Salary & { at: number };

function bounds(period: SalaryPeriod, currency: string) {
  const big = LARGE.has(currency) ? 300 : 1;
  if (period === "hour") return [3 * big, 1500 * big];
  if (period === "month") return [200 * big, 100_000 * big];
  return [3000 * big, 2_000_000 * big];
}

const at0 = (re: RegExp) => new RegExp(`^(?:${re.source})`, "i");
const HOUR_AFTER = at0(HOUR), MONTH_AFTER = at0(MONTH), YEAR_AFTER = at0(YEAR);
/** Noise between an amount and its period: ")", "USD", "gross", "bruts"… */
const AFTER_NOISE = /^[\s)(*+,]*(?:[A-Z]{3}\b)?[\s(]*/; // the currency code is upper case only ("per" is not a code)
// Longest words first: "bruts?" before "brutos" would strip only "brut" and leave "os al mes" (QA D4 F-5).
const AFTER_WORD = /^(?:gross|brutos|brutas|brutto|bruts?|brutas?|lordi|net|base)?\b\s*/i;
const BEFORE = /\b(annual|yearly|hourly|monthly|anual|mensal|mensual|annuel\w*|jährlich\w*|Jahres\w*|Monats\w*|Stunden\w*|horaire|mensuel\w*|annu[aoi]\w*|orari\w*|mensil\w*)\b/gi;

/**
 * The period of one amount: the words right after it ("$30 per hour", "€1,900 gross/month", "$114,000 USD Annually"), else
 * an adjective shortly before it ("estimated annual salary is between …", "the hourly rate is …"), else its size. Words
 * further away are not read ("£27,700, plus monthly commission" is a yearly salary).
 */
function periodOf(after: string, before: string, min: number, currency: string): SalaryPeriod | null {
  const a = after.replace(AFTER_NOISE, "").replace(AFTER_WORD, "");
  if (HOUR_AFTER.test(a)) return "hour";
  if (MONTH_AFTER.test(a)) return "month";
  if (YEAR_AFTER.test(a)) return "year";
  const words = [...before.matchAll(BEFORE)].map((m) => m[1].toLowerCase());
  const last = words[words.length - 1];
  if (last) {
    if (/^(hourly|stunden|horaire|orari)/.test(last)) return "hour";
    if (/^(monthly|mensal|mensual|monats|mensuel|mensil)/.test(last)) return "month";
    return "year";
  }
  if (LARGE.has(currency)) return null;
  if (min >= 20000) return "year";
  if (min < 300) return "hour";
  return null;
}

/** Pay in one sentence, or null. `country` (ISO-2) picks the dollar ($ in Canada is CAD) when no code is written. */
export function salaryInSentence(sentence: string, country = ""): Salary | null {
  const s = sentence.trim();
  if (s.length > 400) return null;
  // Broken digit grouping ("$ 116, 994- $ 167, 135", "US$1 38,345", "£42, 919.77", "1 46,900.00"): the numbers cannot be read
  // safely, so the sentence gives no pay at all rather than a wrong one (QA D4 F-1).
  if (MALFORMED.test(s)) return null;
  const named = namedCountries(s);
  const strong = STRONG.test(s);
  // A word join ("and", "y", "e") reads two amounts as a range only when the second one carries its own currency or the
  // sentence says "between": "$150,000 and 401k match" is one salary and a retirement plan (QA D4 F-4).
  const wordJoinOnly = (m: RegExpMatchArray) => !m[5] && !m[8] && WORD_JOIN.test(m[0]) && !BETWEEN.test(s.slice(Math.max(0, (m.index ?? 0) - 30), m.index));
  // A sentence with a range is judged on its ranges only (a range refused as implausible must not come back as its first amount).
  const hasRange = [...s.matchAll(RANGE)].some((m) => !wordJoinOnly(m));
  for (const [re, isRange] of [[RANGE, true], [SINGLE, false]] as const) {
    if (!isRange && hasRange) break;
    re.lastIndex = 0;
    for (const m of s.matchAll(re)) {
      const [pre1, n1, k1, post1, pre2, n2, k2, post2] = isRange ? m.slice(1, 9) : [m[1], m[2], m[3], m[4], undefined, undefined, undefined, undefined];
      // No currency written next to a pay range ("base pay range … is 262,000-348,000"): the role's country's currency.
      // A bare "$" belongs to the country the sentence names ("USA base pay range … $195,000" on a Canadian role is USD, not
      // CAD; QA final F-13). Two countries named with a bare "$" is ambiguous: no pay. No country named: the role's country.
      const bareDollar = [post2, post1, pre2, pre1].every((x) => !x || x.trim() === "$") && [post2, post1, pre2, pre1].some((x) => x?.trim() === "$");
      if (bareDollar && named.size > 1) continue;
      const dollarCountry = named.size === 1 ? [...named][0] : country;
      const cur = currencyOf(post2, dollarCountry) ?? currencyOf(post1, dollarCountry) ?? currencyOf(pre2, dollarCountry) ?? currencyOf(pre1, dollarCountry) ?? (isRange && VERY_STRONG.test(s) ? COUNTRY_CURRENCY[dollarCountry] : null);
      if (!cur) continue;
      // Budgets, deal sizes, perks: judged next to the amount, so "salary €50k, plus commission on revenue" stays pay.
      const start = m.index ?? 0;
      if (NOT_PAY.test(s.slice(Math.max(0, start - 40), start + m[0].length + 25))) continue;
      if (!isRange && NOT_A_RANGE.test(s)) continue;
      let lo = parseAmount(n1!) * (k1 || (isRange && k2 && !k1 && parseAmount(n1!) < 1000) ? 1000 : 1);
      let hi = isRange ? parseAmount(n2!) * (k2 ? 1000 : 1) : lo;
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo <= 0) continue;
      if (hi < lo) [lo, hi] = [hi, lo];
      if (isRange && wordJoinOnly(m)) continue;
      // A single amount needs a pay word; a range without one needs a short pay line ("$70 — $75 USD", "Level 2: $31.00 - $43.00").
      if (!strong && (!isRange || s.split(/\s+/).length > 8)) continue;
      if (hi / lo > 6) continue;
      const end = start + m[0].length;
      // A period written inside the amount ("$8,500/month", "$40hr") counts as the words right after it.
      const tail = /(\/\s?(?:hr|hour|h|yr|year|mo|month)|hr)$/i.exec(m[0])?.[0] ?? "";
      const period = periodOf(tail + s.slice(end, end + 30), s.slice(Math.max(0, start - 45), start), lo, cur);
      if (!period) continue;
      const [min, max] = bounds(period, cur);
      if (lo < min || hi > max) continue;
      return { min: Math.round(lo * 100) / 100, max: Math.round(hi * 100) / 100, currency: cur, period };
    }
  }
  return null;
}

/**
 * The posting's pay: the first pay sentence, preferring one in the currency of the role's country (postings that list a
 * range per country: "For Portugal based hires: €50,000 - €69,000. For Germany based hires: …").
 */
export function extractSalary(text: string | null | undefined, country = ""): Salary | null {
  if (!text) return null;
  const found: (Found & { named: Set<string> })[] = [];
  sentencesOf(text).forEach((s, at) => {
    const v = salaryInSentence(s, country);
    if (v) found.push({ ...v, at, named: namedCountries(s) });
  });
  if (!found.length) return null;
  const local = COUNTRY_CURRENCY[country];
  const forOther = (f: (typeof found)[number]) => f.named.size > 0 && !f.named.has(country);
  // The first range in the role's currency that names no other country (as before), else the one that names the role's
  // country, else one that names no other country, else the first (another country's range, kept in that country's currency;
  // it is never compared with this country's market, see pay-market.ts).
  // A role without a country (worldwide) keeps the first range.
  if (!country) return { min: found[0].min, max: found[0].max, currency: found[0].currency, period: found[0].period };
  const pick =
    found.find((f) => local && f.currency === local && !forOther(f)) ??
    found.find((f) => f.named.has(country)) ??
    found.find((f) => !forOther(f)) ??
    found[0];
  return { min: pick.min, max: pick.max, currency: pick.currency, period: pick.period };
}
