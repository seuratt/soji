import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CURATED_TOOLS, KNOWN_TOOLS, TECH_SHAPE, escoSiblings, escoSkillPhrases, escoVocabulary, FUNCTION_WORDS, foldText, NEUTRAL_WORDS, normalizeFacts, stem, wordsIn } from "./create-facts";

/**
 * APP-556 round 4 (Lead: validate FACTS, not words). The checks look only for facts: organisations (employers, schools,
 * certifiers) and tools/skills. A generic word is never a fact, so "I'm", "CET", "English", "Portugal", the person's own
 * first name, "Tratamento" or "Gestión" are never flagged. A fact is allowed when it is in the source (CV, confirmed facts,
 * the job ad — or, for CREATE, the answers).
 * - organisations: a name from the known list (data/orgs/known-orgs.json: our job DB's companies, top N, plus a curated
 *   list of big tech/consulting names), or anything shaped like one (capitalised words ending in Inc/Ltd/SA/Lda/GmbH/
 *   University/Universidade/Bank…). Every position in the sentence counts, the first word too;
 * - tools/skills: tool-shaped tokens (SQL, Node.js, C++), the tools dictionary, and ESCO skill labels; an ESCO skill is
 *   allowed when any of its PT/EN/ES labels is in the source, or when all its words are (light stemming).
 */
const CURATED_ORGS =
  "Google|Alphabet|Microsoft|Amazon|Amazon Web Services|Facebook|Apple|Netflix|IBM|Oracle|SAP|Salesforce|Adobe|Intel|Nvidia|AMD|Tesla|Uber|Airbnb|Spotify|Twitter|LinkedIn|OpenAI|Anthropic|DeepMind|Scale AI|Outlier|Appen|TELUS International|TELUS Digital|Toloka|Remotasks|DataAnnotation|Alignerr|Invisible Technologies|Upwork|Fiverr|Toptal|Deloitte|PwC|PricewaterhouseCoopers|EY|Ernst & Young|KPMG|Accenture|McKinsey|BCG|Boston Consulting Group|Capgemini|Cognizant|Infosys|TCS|Tata Consultancy Services|Wipro|HCL|Atos|Sopra Steria|Indra|NTT Data|Siemens|Bosch|Philips|Unilever|Nestlé|Nestle|Procter & Gamble|P&G|Coca-Cola|PepsiCo|L'Oréal|Santander|BBVA|CaixaBank|Millennium BCP|Caixa Geral de Depósitos|Novo Banco|Banco BPI|EDP|Galp|MEO|Vodafone|Altice|Sonae|Jerónimo Martins|Pingo Doce|Inditex|Zara|Telefónica|Iberdrola|Repsol|Mercadona|El Corte Inglés|Petrobras|Itaú|Bradesco|Nubank|Mercado Livre|Mercado Libre|Magazine Luiza|Ambev|Teleperformance|Concentrix|Sitel|Webhelp|Majorel|Transcom|Randstad|Adecco|Manpower|Booking.com|Expedia|Glovo|Uber Eats|Cabify|Rappi|iFood|Shopify|Stripe|PayPal|Revolut|Farfetch|Talkdesk|OutSystems|Feedzai|Critical Software|Unbabel";
const ORG_SUFFIX = "Inc|Inc\\.|Ltd|Ltd\\.|LLC|PLC|plc|SA|S\\.A\\.|Lda|Lda\\.|SL|S\\.L\\.|GmbH|AG|BV|NV|SAS|SARL|SpA|Srl|Corp|Corp\\.|Corporation|Company|Co\\.|Group|Grupo|Holding|Holdings|Bank|Banco|University|Universidade|Universidad|Università|Université|College|Institute|Instituto|Polytechnic|Politécnico|School|Escola|Escuela|Academy|Academia|Foundation|Fundação|Fundación|Labs|Lab|Technologies|Technology|Solutions|Consulting|Consultores|Partners|Studios|Studio|Systems|Software|Digital|Media|Hospital|Clinic|Clínica";
const ORG_SHAPE = new RegExp(`(?:\\p{Lu}[\\p{L}\\d&'.-]*\\s+){1,4}(?:${ORG_SUFFIX})(?![\\p{L}])|(?:${"University|Universidade|Universidad|Instituto|Institute|Escola|Escuela|Banco|Bank|Hospital|Fundação|Fundación|Grupo"})\\s+(?:(?:of|de|da|do|dos|das|del|la|el)\\s+)?\\p{Lu}[\\p{L}'-]+(?:\\s+(?:(?:of|de|da|do|dos|das|del|la|el)\\s+)?\\p{Lu}[\\p{L}'-]+){0,3}`, "gu");

let orgs: { multi: string[]; single: Map<string, string>; curated: Set<string> } | null = null;
function knownOrgs() {
  if (orgs) return orgs;
  let fromDb: string[] = [];
  try {
    fromDb = (JSON.parse(readFileSync(join(process.cwd(), "data", "orgs", "known-orgs.json"), "utf8")) as { names: string[] }).names;
  } catch {
    fromDb = [];
  }
  const multi: string[] = [];
  const single = new Map<string, string>();
  const curated = new Set(CURATED_ORGS.split("|").map((n) => foldText(n).trim()));
  for (const name of [...CURATED_ORGS.split("|"), ...fromDb]) {
    const f = foldText(name).trim();
    if (!f || f.length < 2) continue;
    if (f.includes(" ")) multi.push(f);
    else single.set(f, name);
  }
  orgs = { multi, single, curated };
  return orgs;
}
/** Ordinary words (ESCO vocabulary + function/neutral lists): a one-word organisation that is also one of these counts only when written with a capital inside a sentence. */
const ordinary = (f: string) => escoVocabulary().has(f) || FUNCTION_WORDS.has(f) || NEUTRAL_WORDS.has(f);

/** Organisations named in `text` (as written). */
/** NFKC etc., and a sentence glued to the next ("notes.I write") split, so it never looks like "Node.js". */
const prep = (text: string) => normalizeFacts(text).replace(/(\p{Ll})\.(\p{Lu})/gu, "$1. $2");
export function orgMentions(text: string): string[] {
  const t = prep(text);
  const out = new Set<string>();
  const ft = foldText(t);
  const { multi, single, curated } = knownOrgs();
  for (const m of multi) if (ft.includes(` ${m} `)) out.add(m);
  for (const m of t.matchAll(ORG_SHAPE)) out.add(m[0].trim());
  // One-word names: every position counts (the first word of a sentence too). One that is also an ordinary word
  // ("Toast", "Cursor", "Render") counts only with a capital inside a sentence.
  for (const sentence of t.split(/(?<=[.!?;:\n])\s+/)) {
    const words = sentence.match(/[\p{L}\d][\p{L}\d&'.+-]*/gu) ?? [];
    words.forEach((raw, i) => {
      const w = raw.replace(/[.'-]+$/, "");
      const f = foldText(w).trim();
      if (!single.has(f)) return;
      // The curated big names (Google, Microsoft…) always count; a name from the job DB that is also an ordinary word only
      // with a capital inside a sentence.
      if (!curated.has(f) && ordinary(f) && (i === 0 || !/^\p{Lu}/u.test(w))) return;
      if (!/^[\p{Lu}\d]/u.test(w) && (ordinary(f) || f.length <= 3)) return;
      out.add(w);
    });
  }
  return [...out];
}

/** Tools and skills named in `text`: tool-shaped tokens, the tools dictionary, ESCO skill labels (folded). */
export function toolMentions(text: string): { token: string[]; phrase: string[] } {
  const t = prep(text);
  const token = [...t.matchAll(new RegExp(TECH_SHAPE.source, "gu")), ...t.matchAll(new RegExp(KNOWN_TOOLS.source, "gi"))]
    .map((m) => m[0])
    .filter((x) => !/^(?:I|A|CV|OK|AI|IA|EU|UK|US|USA|EMEA|LATAM|APAC|CET|CEST|GMT|UTC|WET|WEST|EST|EDT|PST|PDT|BRT|ART|EUR|USD|GBP|BRL|MXN|ARS|COP|CLP|PT|EN|ES|FR|DE|IT|HR|PhD|MBA|BSc|MSc|BA|MA|CEO|CTO|CFO|COO|CMO|VP|PM|Q[1-4]|H[12]|N\/A)$/.test(x));
  const phrase = wordsIn(foldText(t), [...CURATED_TOOLS, ...escoSkillPhrases()]);
  return { token, phrase };
}

/** True when the folded `phrase` is supported by the folded source text. */
function phraseSupported(phrase: string, fsrc: string, srcStems: Set<string>): boolean {
  if (fsrc.includes(` ${phrase} `)) return true;
  if (escoSiblings(phrase).some((s) => fsrc.includes(` ${s} `))) return true;
  // Every content word present (light stemming): "customer service" ↔ "served customers".
  const words = phrase.split(" ").filter((w) => w.length >= 3 && !FUNCTION_WORDS.has(w));
  return words.length > 0 && words.every((w) => srcStems.has(stem(w)) || fsrc.includes(` ${w} `));
}

const sourceIndex = (source: string, allow: string[]) => {
  const fsrc = foldText(normalizeFacts([source, ...allow].join("\n")));
  return { fsrc, stems: new Set(fsrc.trim().split(" ").filter((w) => w.length >= 3).map(stem)) };
};
/** Organisations in `text` the source does not name (a legal suffix like "Inc"/"Lda" may be left out in the source). */
export function unsupportedOrgs(text: string, source: string, allow: string[] = []): string[] {
  const { fsrc } = sourceIndex(source, allow);
  return orgMentions(text).filter((o) => {
    const f = foldText(o).trim();
    const core = f.replace(/\s+(?:inc|ltd|llc|plc|sa|s a|lda|sl|gmbh|ag|bv|corp|corporation|company|co|group|holding|holdings)$/u, "");
    return !fsrc.includes(` ${f} `) && !fsrc.includes(` ${core} `);
  });
}
/** Tools and skills in `text` the source does not support (an ESCO skill in another of its languages counts). */
export function unsupportedTools(text: string, source: string, allow: string[] = []): string[] {
  const { fsrc, stems } = sourceIndex(source, allow);
  const { token, phrase } = toolMentions(text);
  return [...token.filter((tk) => {
    const f = foldText(tk).trim();
    return !!f && !fsrc.includes(` ${f} `);
  }), ...phrase.filter((p) => !phraseSupported(p, fsrc, stems))];
}
/** Organisations, tools and skills of `text` that the source does not support. `allow`: names that are always fine. */
export function unsupportedFacts(text: string, source: string, allow: string[] = []): string[] {
  return [...new Set([...unsupportedOrgs(text, source, allow), ...unsupportedTools(text, source, allow)])];
}
