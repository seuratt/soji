import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CURATED_TOOLS, KNOWN_TOOLS, LANGUAGE_WORDS, TECH_SHAPE, escoLoaded, escoSiblings, escoSkillPhrases, escoVocabulary, FUNCTION_WORDS, foldText, NEUTRAL_WORDS, normalizeFacts, stem, wordsIn } from "./create-facts";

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
/**
 * Ordinary words: the ESCO vocabulary (PT/EN/ES), the function/neutral lists and a small list of frequent words. R5-M3 ·
 * when the ESCO file is missing, every word counts as ordinary (fail closed: nothing lowercase becomes an organisation).
 */
const COMMON = new Set(
  ("i|i'm|i've|i'd|i'll|im|ive|me|my|we|our|you|your|he|she|they|it|hello|hi|dear|hey|thanks|thank|regards|best|kind|sincerely|yours|cheers|please|team|hiring|manager|recruiter|recruitment|" +
    "olá|ola|caro|cara|prezado|prezada|prezados|bom|boa|dia|tarde|noite|obrigado|obrigada|cumprimentos|atenciosamente|equipa|recrutamento|eu|sou|hola|estimado|estimada|buenos|buenas|gracias|saludos|atentamente|equipo|yo|soy|" +
    "remote|remoto|remota|online|hybrid|híbrido|full|part|time|freelance|junior|senior").split("|").map((w) => foldText(w).trim()),
);
const MONTHS_DAYS = new Set(
  ("january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|" +
    "janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|segunda|terça|quarta|quinta|sexta|sábado|domingo|" +
    "enero|febrero|marzo|mayo|junio|julio|septiembre|octubre|noviembre|diciembre|lunes|martes|miércoles|jueves|viernes")
    .split("|").map((w) => foldText(w).trim()),
);
const TIMEZONES = new Set("cet|cest|gmt|utc|wet|west|eet|est|edt|cst|cdt|mst|mdt|pst|pdt|brt|art|ist|jst|aest|emea|latam|apac|eu|uk|us|usa|eur|usd|gbp|brl|mxn|ars|cop|clp|aud|cad|chf".split("|"));
/** Big cities and regions in PT/EN/ES spellings (a city in the CV may be written in another language in the message). */
const PLACES = new Set(
  ("lisboa|lisbon|lisbonne|porto|oporto|braga|coimbra|faro|aveiro|setubal|funchal|algarve|alentejo|madeira|açores|azores|minho|" +
    "madrid|barcelona|valencia|valência|sevilla|sevilha|seville|bilbao|malaga|málaga|zaragoza|saragoça|granada|alicante|murcia|vigo|coruña|corunha|andalucia|andaluzia|andalusia|catalunya|cataluña|catalunha|catalonia|galicia|galiza|euskadi|canarias|canárias|baleares|" +
    "são paulo|sao paulo|rio de janeiro|brasília|brasilia|belo horizonte|salvador|curitiba|porto alegre|recife|fortaleza|manaus|florianópolis|" +
    "luanda|maputo|praia|bissau|díli|mexico|cdmx|bogotá|bogota|medellín|lima|santiago|buenos aires|montevideo|caracas|quito|" +
    "london|londres|paris|berlin|berlim|berlín|munich|munique|múnich|rome|roma|milan|milão|milán|brussels|bruxelas|bruselas|amsterdam|amesterdão|ámsterdam|dublin|dublim|zurich|zurique|geneva|genebra|ginebra|vienna|viena|prague|praga|warsaw|varsóvia|varsovia|stockholm|estocolmo|copenhagen|copenhaga|copenhague|oslo|helsinki|athens|atenas|istanbul|istambul|estambul|" +
    "new york|nova iorque|nueva york|san francisco|los angeles|chicago|boston|seattle|austin|miami|toronto|montreal|vancouver|sydney|melbourne|singapore|singapura|singapur|tokyo|tóquio|tokio|dubai|delhi|bangalore|mumbai")
    .split("|").map((w) => foldText(w).trim()),
);
let countries: Set<string> | null = null;
/** Country names in the 6 languages (Intl), folded. */
function countryNames(): Set<string> {
  if (countries) return countries;
  countries = new Set();
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const loc of ["en", "pt", "es", "fr", "de", "it"]) {
    let dn: Intl.DisplayNames;
    try {
      dn = new Intl.DisplayNames([loc], { type: "region" });
    } catch {
      continue;
    }
    for (const a of A) for (const b of A) {
      const code = a + b;
      try {
        const n = dn.of(code);
        if (n && n !== code) for (const part of [n, ...n.split(/[,()]/)]) if (part.trim()) countries.add(foldText(part).trim());
      } catch {
        /* not a region */
      }
    }
  }
  return countries;
}
/** Words that are never an organisation by themselves: languages, countries, places, months, days, time zones, currencies. */
export function isPlaceOrCommon(f: string): boolean {
  return COMMON.has(f) || MONTHS_DAYS.has(f) || TIMEZONES.has(f) || PLACES.has(f) || countryNames().has(f) || LANGUAGE_WORDS.includes(f);
}
const ordinary = (f: string) => !escoLoaded() || escoVocabulary().has(f) || FUNCTION_WORDS.has(f) || NEUTRAL_WORDS.has(f) || isPlaceOrCommon(f);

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
function phraseSupported(phrase: string, idx: SourceIndex): boolean {
  if (idx.fsrc.includes(` ${phrase} `)) return true;
  if (escoSiblings(phrase).some((x) => idx.fsrc.includes(` ${x} `))) return true;
  // Every content word present (light stemming, or a shared beginning: "poda" ↔ "podo", "customer service" ↔ "served customers").
  const words = phrase.split(" ").filter((w) => w.length >= 3 && !FUNCTION_WORDS.has(w));
  return words.length > 0 && words.every((w) => wordSupported(w, idx));
}

type SourceIndex = { fsrc: string; stems: Set<string>; prefixes: Set<string> };
const sourceIndex = (source: string, allow: string[]): SourceIndex => {
  const fsrc = foldText(normalizeFacts([source, ...allow].join("\n")));
  const words = fsrc.trim().split(" ").filter((w) => w.length >= 3);
  return { fsrc, stems: new Set(words.map(stem)), prefixes: new Set(words.flatMap((w) => [3, 4, 5].map((k) => w.slice(0, k)))) };
};
/** R5-M1 · a word is in the source by its stem, or by a shared beginning (verb ↔ noun: podo/poda, trato/tratamento). */
function wordSupported(w: string, idx: SourceIndex): boolean {
  if (idx.fsrc.includes(` ${w} `) || idx.stems.has(stem(w))) return true;
  const k = Math.max(3, Math.min(5, w.length - 1));
  return idx.prefixes.has(w.slice(0, k));
}

/** R5-B1 · words that open a sentence or a phrase and are never part of a name ("At Example Labs", "No Hospital de …"). */
const LEAD_WORDS = new Set(
  "at|in|on|before|after|since|today|yesterday|now|then|during|from|with|for|by|while|when|as|also|and|but|so|previously|currently|recently|no|na|nos|nas|em|en|el|la|los|las|o|a|os|as|do|da|dos|das|del|al|durante|desde|antes|depois|hoje|ahora|agora|para|com|con|ate|hasta|tambem|tambien|y|e|ou|pero|mas|actualmente|atualmente".split("|"),
);
const LEGAL = /\s+(?:inc|ltd|llc|plc|sa|s a|lda|sl|gmbh|ag|bv|corp|corporation|company|co|group|holding|holdings)$/u;
/** Trims the leading words of an organisation match that are common words (R5-B1). */
function trimLead(span: string): string {
  const words = span.trim().split(/\s+/);
  while (words.length > 1) {
    const f = foldText(words[0]!).trim();
    if (LEAD_WORDS.has(f) || (ordinary(f) && !/^(?:university|universidade|universidad|instituto|institute|escola|escuela|banco|bank|hospital|fundacao|fundacion|grupo)$/.test(f))) words.shift();
    else break;
  }
  return words.join(" ");
}
/** Supported when the whole name, the name without a legal suffix, or any trailing part of it is in the source. */
function orgSupported(o: string, idx: SourceIndex): boolean {
  const words = foldText(o).trim().split(" ");
  for (let i = 0; i < words.length; i++) {
    // Whole name, or a trailing part of at least 2 words ("Example Labs" in "Before Example Labs").
    if (i > 0 && words.length - i < 2) break;
    const tail = words.slice(i).join(" ");
    if (idx.fsrc.includes(` ${tail} `) || idx.fsrc.includes(` ${tail.replace(LEGAL, "")} `)) return true;
  }
  return false;
}
/** Organisations in `text` the source does not name. */
export function unsupportedOrgs(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  return orgMentions(text).map(trimLead).filter((o) => !isPlaceOrCommon(foldText(o).trim()) && !orgSupported(o, idx));
}
/** Tools and skills in `text` the source does not support (an ESCO skill in another of its languages counts). */
export function unsupportedTools(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  const { token, phrase } = toolMentions(text);
  return [...token.filter((tk) => {
    const f = foldText(tk).trim();
    return !!f && !idx.fsrc.includes(` ${f} `);
  }), ...phrase.filter((p) => !phraseSupported(p, idx))];
}

/**
 * R5-I1 (1) · context rule: a capitalised name right after an employment phrase or a short preposition ("worked at",
 * "joined", "trabalhei na", "estive no", "trabajé en", "at/for/with/na/no/em/en/para/con") must be in the source, unless
 * every word of it is common (languages, countries, places, months, days, time zones, ordinary words) or a known tool.
 */
const NAME_TOKEN = "(?:\\p{Lu}|\\d)[\\p{L}\\d&'-]*(?:\\.[\\p{L}\\d]+)*";
const CONTEXT = new RegExp(`(?:^|[^\\p{L}])(?:worked|work|working|employed|hired|joined|join|interned|consulted|freelanced|trabalhei|trabalho|trabalhava|estive|estou|colaborei|colaboro|estagiei|trabajé|trabaje|trabajo|trabajaba|estuve|colaboré|colabore)?\\s*(?:at|for|with|by|na|no|nos|nas|em|para|com|en|con|joined|previously at|colaborei com|colaboré con|para la|para el|para a|para o)\\s+(${NAME_TOKEN}(?:\\s+(?:&\\s*)?(?:${NAME_TOKEN}|&|Co\\.?)){0,3})`, "gu");
const isTool = (f: string) => wordsIn(` ${f} `, CURATED_TOOLS).length > 0 || new RegExp(KNOWN_TOOLS.source, "i").test(f);
function allCommon(span: string): boolean {
  return foldText(span).trim().split(" ").every((w) => !w || ordinary(w) || isTool(w) || /^\d+$/.test(w)) || /^[A-Z0-9]{2,5}$/.test(span.trim());
}
export function contextOrgMentions(text: string): string[] {
  const out = new Set<string>();
  for (const sentence of prep(text).split(/(?<=[.!?;:])\s+|\n+/)) {
    for (const m of sentence.matchAll(CONTEXT)) {
      const span = m[1]!.replace(/[.,;:'-]+$/, "").trim();
      if (span && !allCommon(span)) out.add(span);
    }
  }
  return [...out];
}
/**
 * R5-I1 (2) · second net: a capitalised word inside a sentence that is not common (ESCO vocabulary, frequent words,
 * languages, countries, places, months, days, time zones), not an acronym, not a tool, counts as an organisation candidate.
 */
export function capitalCandidates(text: string): string[] {
  const out = new Set<string>();
  for (const sentence of prep(text).split(/(?<=[.!?;:\n])\s+|\n+/)) {
    const words = sentence.match(/[\p{L}\d][\p{L}\d&'’.+-]*/gu) ?? [];
    words.forEach((raw, i) => {
      if (i === 0) return;
      const w = raw.replace(/[.'’-]+$/, "");
      if (!/^\p{Lu}\p{Ll}/u.test(w) || /['’\d]/.test(w)) return;
      const f = foldText(w).trim();
      if (!f || ordinary(f) || isTool(f)) return;
      out.add(w);
    });
  }
  return [...out];
}
/**
 * R5-I3 · generic skills: a 2–3-word phrase whose head is a skill noun ("data pipelines", "stakeholder management", "unit
 * tests", "análise de dados") is a fact: at least one of its other words must be in the source.
 */
const SKILL_HEAD_EN = "management|analysis|analytics|pipeline|pipelines|testing|tests|engineering|development|design|onboarding|modelling|modeling|automation|reporting|forecasting|auditing|optimization|optimisation|strategy|operations";
const SKILL_HEAD_PT_ES = "gestao|analise|analises|analisis|desenvolvimento|desarrollo|testes|pruebas|automacao|automatizacion|concecao|otimizacao|optimizacion|estrategia|operacoes|operaciones";
const DETERMINERS = new Set("the|a|an|my|our|their|your|his|her|its|o|a|os|as|um|uma|el|la|los|las|un|una|de|da|do|dos|das|del|and|e|y|of|for|in|with|of the|this|that".split("|"));
export function skillPhraseMentions(text: string): { phrase: string; modifiers: string[] }[] {
  const f = foldText(prep(text));
  const out: { phrase: string; modifiers: string[] }[] = [];
  const content = (w: string | undefined) => !!w && w.length >= 3 && !DETERMINERS.has(w) && !FUNCTION_WORDS.has(w) && !NEUTRAL_WORDS.has(w);
  // EN: "<modifier> <head>", where an -ing head followed by another word is a verb ("testing spreadsheets"), not a skill.
  for (const m of f.matchAll(new RegExp(` ([a-z][a-z0-9+#-]*) (${SKILL_HEAD_EN})(?= ([a-z0-9]+)|\\s*$| )`, "g"))) {
    const [, mod, head, next] = m;
    if (/ing$/.test(head!) && next && !DETERMINERS.has(next) && !FUNCTION_WORDS.has(next)) continue;
    if (content(mod)) out.push({ phrase: `${mod} ${head}`, modifiers: [mod!] });
  }
  // PT/ES: "<head> (de) <modifier>": "gestão de stakeholders", "análisis de churn".
  for (const m of f.matchAll(new RegExp(` (${SKILL_HEAD_PT_ES}) (?:(?:de|da|do|dos|das|del|de la|de los|de las) )?([a-z][a-z0-9+#-]*)`, "g"))) {
    if (content(m[2])) out.push({ phrase: `${m[1]} ${m[2]}`, modifiers: [m[2]!] });
  }
  return out;
}

/** Messages, letters, CREATE: organisations by list/shape, by context, and capitalised candidates the source lacks. */
export function strictUnsupportedOrgs(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  const out = new Set(unsupportedOrgs(text, source, allow));
  for (const c of contextOrgMentions(text)) if (!orgSupported(c, idx)) out.add(c);
  for (const c of capitalCandidates(text)) {
    const f = foldText(c).trim();
    if (!idx.fsrc.includes(` ${f} `) && !wordSupported(f, idx)) out.add(c);
  }
  return [...out];
}
/** Messages, letters, CREATE: tools/skills, plus generic skill phrases ("data pipelines") whose other words the source lacks. */
export function strictUnsupportedSkills(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  const out = new Set(unsupportedTools(text, source, allow));
  for (const sp of skillPhraseMentions(text)) if (!idx.fsrc.includes(` ${sp.phrase} `) && !sp.modifiers.some((w) => wordSupported(w, idx))) out.add(sp.phrase);
  return [...out];
}
/**
 * Organisations, tools and skills of `text` that the source does not support. `allow`: names that are always fine.
 * `strict` (messages, letters, CREATE text): also the context rule, the capitalised-word net and generic skill phrases.
 */
export function unsupportedFacts(text: string, source: string, allow: string[] = [], opts: { strict?: boolean } = {}): string[] {
  if (opts.strict) return [...new Set([...strictUnsupportedOrgs(text, source, allow), ...strictUnsupportedSkills(text, source, allow)])];
  return [...new Set([...unsupportedOrgs(text, source, allow), ...unsupportedTools(text, source, allow)])];
}
