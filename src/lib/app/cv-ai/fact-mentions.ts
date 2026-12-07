import { readFileSync } from "node:fs";
import { languagesIn } from "./claims";
import { join } from "node:path";
import { CURATED_TOOLS, KNOWN_TOOLS, LANGUAGE_WORDS, TECH_SHAPE, escoLoaded, escoSiblings, escoWordCount, escoSkillPhrases, escoVocabulary, FUNCTION_WORDS, foldText, NEUTRAL_WORDS, normalizeFacts, stem, wordsIn } from "./create-facts";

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
  "Google|Alphabet|Microsoft|Amazon|Amazon Web Services|Facebook|Apple|Netflix|IBM|Oracle|SAP|Salesforce|Adobe|Intel|Nvidia|AMD|Tesla|Uber|Airbnb|Spotify|Twitter|OpenAI|Anthropic|DeepMind|Scale AI|Outlier|Appen|TELUS International|TELUS Digital|Toloka|Remotasks|DataAnnotation|Alignerr|Invisible Technologies|Upwork|Fiverr|Toptal|Deloitte|PwC|PricewaterhouseCoopers|EY|Ernst & Young|KPMG|Accenture|McKinsey|BCG|Boston Consulting Group|Capgemini|Cognizant|Infosys|TCS|Tata Consultancy Services|Wipro|HCL|Atos|Sopra Steria|Indra|NTT Data|Siemens|Bosch|Philips|Unilever|Nestlé|Nestle|Procter & Gamble|P&G|Coca-Cola|PepsiCo|L'Oréal|Santander|BBVA|CaixaBank|Millennium BCP|Caixa Geral de Depósitos|Novo Banco|Banco BPI|EDP|Galp|MEO|Vodafone|Altice|Sonae|Jerónimo Martins|Pingo Doce|Inditex|Zara|Telefónica|Iberdrola|Repsol|Mercadona|El Corte Inglés|Petrobras|Itaú|Bradesco|Nubank|Mercado Livre|Mercado Libre|Magazine Luiza|Ambev|Teleperformance|Concentrix|Sitel|Webhelp|Majorel|Transcom|Randstad|Adecco|Manpower|Booking.com|Expedia|Glovo|Uber Eats|Cabify|Rappi|iFood|Shopify|Stripe|PayPal|Revolut|Farfetch|Talkdesk|OutSystems|Feedzai|Critical Software|Unbabel|Worten|Sonae|Decathlon|Ikea|IKEA|Sephora|Fnac|Leroy Merlin|Primark|Lidl|Aldi|Lusíadas|Lusiadas|CUF|Quirónsalud|Quironsalud|Médis|Medis|Sanitas|Securitas|Prosegur|Konecta|Mapfre|Vinted|Wallapop|Klarna|Celfocus|Altran|Kuehne+Nagel|Kuehne Nagel|DHL|FedEx|UPS|CTT|Correos|Ageas|Generali|Allianz|AXA|Zurich Insurance|Tranquilidade|Fidelidade|Natura &Co|Natura|Acme|Glovo|Wolt|Deliveroo|Just Eat|Cabify|Lyft|Carrefour|Auchan|Intermarché|Dia|Eroski|Lojas Americanas|Casas Bahia|Renner|Riachuelo|Grupo Boticário|O Boticário|Atento|Bolt|Webhelp|Konecta|Teleperformance";
/**
 * One-word brand names that ESCO also has as ordinary words ("fnac", "sanitas", "atento", "bolt"): never "common" for the
 * organisation checks. Atento and Bolt also mean "attentive" and "bolt", so they count only in an employment context or
 * with a capital inside a sentence (not as an always-on curated name).
 */
const BRAND_WORDS = new Set("fnac|sanitas|atento|bolt|worten|sonae|decathlon|securitas|medis|konecta|lusiadas|cuf|ageas|mapfre|vinted|celfocus|altran|lidl|aldi|primark|glovo|wolt|natura|fidelidade|tranquilidade|correos|dia|renner".split("|"));
const SOFT_CURATED = new Set(["atento", "bolt", "dia", "natura", "fidelidade", "tranquilidade", "correos", "acme"]);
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
  const curated = new Set(CURATED_ORGS.split("|").map((n) => foldText(n).trim()).filter((n) => !SOFT_CURATED.has(n)));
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
    "remote|remoto|remota|online|hybrid|híbrido|full|part|time|freelance|junior|senior|" +
    // R6-I2 · frequent terms written with a capital
    "erasmus|christmas|natal|navidad|easter|pascoa|pascua|covid|covid-19|ielts|toefl|cambridge|dele|celpe-bras|er|icu|uci|uti|vip|nhs|sns|ss|ok|ceo|hr|rh|it|ti|faq|kpi|kpis|sla|qa|ux|ui|seo|crm|erp|pdf|cv|curriculum|linkedin|whatsapp|zoom|teams|ordem|ordem dos enfermeiros|ordem dos medicos|colegio|catholic|catolico|catolica|protestant|muslim|jewish|" +
    // R6-I2 · nationalities / demonyms (EN/PT/ES, frequent)
    "portuguese|portugues|portuguesa|portugueses|portuguesas|brazilian|brasileiro|brasileira|brasileno|brasilena|spanish|espanhol|espanhola|espanol|espanola|angolan|angolano|angolana|mozambican|mocambicano|mocambicana|mozambiqueno|cape verdean|cabo-verdiano|cabo-verdiana|caboverdiano|guinean|guineense|santomean|sao-tomense|timorese|" +
    "english|ingles|inglesa|british|britanico|britanica|irish|irlandes|irlandesa|scottish|escoces|american|americano|americana|norte-americano|estadounidense|canadian|canadiano|canadiense|mexican|mexicano|mexicana|colombian|colombiano|colombiana|argentinian|argentine|argentino|argentina|chilean|chileno|chilena|peruvian|peruano|peruana|venezuelan|venezuelano|venezolano|venezolana|uruguayan|uruguaio|uruguayo|cuban|cubano|cubana|dominican|dominicano|" +
    "french|frances|francesa|german|alemao|alema|aleman|alemana|italian|italiano|italiana|dutch|holandes|holandesa|neerlandes|belgian|belga|swiss|suico|suica|suizo|suiza|austrian|austriaco|austriaca|polish|polaco|polaca|romanian|romeno|romena|rumano|rumana|ukrainian|ucraniano|ucraniana|russian|russo|russa|ruso|rusa|greek|grego|grega|griego|griega|swedish|sueco|sueca|danish|dinamarques|danes|norwegian|noruegues|noruego|finnish|finlandes|" +
    "european|europeu|europeia|europeo|europea|african|africano|africana|asian|asiatico|asiatica|latin|latino|latina|latin american|latino-americano|latinoamericano|hispanic|hispano|lusophone|lusofono|lusofona|indian|indiano|indiana|indio|chinese|chines|chinesa|chino|china|japanese|japones|japonesa|korean|coreano|coreana|filipino|filipina|turkish|turco|turca|moroccan|marroquino|marroqui|egyptian|egipcio|nigerian|nigeriano|south african|sul-africano|sudafricano|australian|australiano|australiana|catalan|catala|catalao|galician|galego|galega|gallego|gallega|basque|basco|vasco|vasca|andalusian|andaluz|andaluza|madrileno|lisboeta|portuense|carioca|paulista|paulistano|mineiro|gaucho|nordestino|alentejano|algarvio|madeirense|acoriano").split("|").map((w) => foldText(w).trim()),
);
const MONTHS_DAYS = new Set(
  ("january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|" +
    "janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|segunda|terça|quarta|quinta|sexta|sábado|domingo|" +
    "enero|febrero|marzo|mayo|junio|julio|septiembre|octubre|noviembre|diciembre|lunes|martes|miércoles|jueves|viernes")
    .split("|").map((w) => foldText(w).trim()),
);
const TIMEZONES = new Set("cet|cest|gmt|utc|wet|west|eet|est|edt|cst|cdt|mst|mdt|pst|pdt|brt|art|ist|jst|aest|emea|latam|apac|eu|uk|us|usa|eur|usd|gbp|brl|mxn|ars|cop|clp|aud|cad|chf".split("|"));
/** Big cities and regions in PT/EN/ES spellings (a city in the CV may be written in another language in the message). */
let placesFile: Set<string> | null = null;
/** R6-I2 · data/places/places.json (curated PT/ES/BR/world towns + the local job DB's locations). */
function placesData(): Set<string> {
  if (placesFile) return placesFile;
  placesFile = new Set();
  try {
    for (const n of (JSON.parse(readFileSync(join(process.cwd(), "data", "places", "places.json"), "utf8")) as { names: string[] }).names) {
      const f = foldText(n).trim();
      if (f) placesFile.add(f);
    }
  } catch (e) {
    console.error("[ai] data/places/places.json not loaded: only the built-in place list is used.", e instanceof Error ? e.message : e);
  }
  return placesFile;
}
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
  // R11 · plural weekdays/months too ("on Mondays", "los lunes" is already a word, "Sundays").
  return COMMON.has(f) || MONTHS_DAYS.has(f) || (f.endsWith("s") && MONTHS_DAYS.has(f.slice(0, -1))) || TIMEZONES.has(f) || PLACES.has(f) || placesData().has(f) || countryNames().has(f) || LANGUAGE_WORDS.includes(f);
}
/** A known organisation name (curated or from the job DB), folded. */
function isKnownOrg(f: string): boolean {
  const { multi, single } = knownOrgs();
  return single.has(f) || multi.includes(f) || BRAND_WORDS.has(f);
}
/**
 * Round 8 · an ordinary word in another inflection ("Doctors", "Crónicos", "Nurses"): singular/plural and gender
 * variants only (a looser stem would make made-up names like "Brightwave" look ordinary). Never a brand or known name.
 */
const ordinaryLoose = (f: string) => {
  if (ordinary(f)) return true;
  if (BRAND_WORDS.has(f) || isKnownOrg(f) || f.length < 4) return false;
  return inflections(f).some((x) => x !== f && x.length >= 3 && escoVocabulary().has(x));
};
const inflections = (f: string) => [f.replace(/s$/, ""), f.replace(/es$/, ""), f.replace(/ies$/, "y"), f.replace(/os$/, "as"), f.replace(/as$/, "os"), f.replace(/o$/, "a"), f.replace(/a$/, "o"), f.replace(/os$/, "o"), f.replace(/as$/, "a"), `${f}s`, f.replace(/oes$/, "ao"), f.replace(/aes$/, "ao")];
// R6-I1 · brand names are never "ordinary", even when ESCO happens to contain the word.
const ordinary = (f: string) => !escoLoaded() || ((escoVocabulary().has(f) || FUNCTION_WORDS.has(f) || NEUTRAL_WORDS.has(f) || isPlaceOrCommon(f)) && !BRAND_WORDS.has(f));

/** Organisations named in `text` (as written). */
/** NFKC etc., and a sentence glued to the next ("notes.I write") split, so it never looks like "Node.js". */
// R7-M3 · an English possessive is the name itself ("Mapfre's chatbot" → "Mapfre chatbot").
const prep = (text: string) => normalizeFacts(text).replace(/(\p{Ll})\.(\p{Lu})/gu, "$1. $2").replace(/(\p{L})['’]s\b/gu, "$1");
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
      // Brand words that are also ordinary words elsewhere ("Atento", "Bolt") never count as the first word of a sentence.
      if (i === 0 && SOFT_CURATED.has(f)) return;
      // The curated big names (Google, Microsoft…) always count; a name from the job DB that is also an ordinary word only
      // with a capital inside a sentence.
      if (!curated.has(f) && ordinary(f) && (i === 0 || !/^\p{Lu}/u.test(w))) return;
      if (!/^[\p{Lu}\d]/u.test(w) && (ordinary(f) || f.length <= 3)) return;
      out.add(w);
    });
  }
  return [...out];
}

/**
 * Round 8 · tool names that are also ordinary words ("indeed", "notion", "slack", "word", "go", "rust", "spark",
 * "chef", "linear", "cursor"…) count as tools only when written with a capital AND in a tool context ("used Notion",
 * "with Slack", "experience in Spark", "ferramentas: …", "herramientas como …").
 */
const AMBIGUOUS_TOOLS = new Set(
  "indeed|notion|slack|teams|word|office|git|go|rust|swift|spark|chef|puppet|linear|cursor|figma|monday|asana|excel|access|outlook|sage|box|front|close|make|apollo|gong|harvest|segment|amplitude|loom|miro|obs|unity|maya|vegas|nice|mural|framer|dynamics|workday|lever|greenhouse|mocha|jest|insomnia|moz|sentry|kong|render|temporal|shield|basecamp|wrike|teamwork|toggl|zoom|meet|dropbox|airflow".split("|"),
);
/** Strong tool context (up to 3 words before the name, a list may follow: "used Slack, Notion and Figma"). */
const TOOL_CONTEXT_STRONG = /\b(?:used|use|uses|using|experience (?:in|with)|skilled in|proficient in|knowledge of|tools?|stack|software|platforms?|apps?|ferramentas?|programas?|plataformas?|aplica[cç][oõ]es|usei|uso|utilizei|utilizo|herramientas?|aplicaciones|us[eé]|utilic[eé])\b(?:[\s,:]+(?:and|e|y|&)?\s*[\p{L}\d.+#-]+){0,4}?[\s,:]*(?:and|e|y|&)?\s*$/iu;
/** Weak tool context: the word right before the name ("in Notion", "with Slack", "over Zoom", "no Teams"). */
const TOOL_CONTEXT_WEAK = /\b(?:with|in|com|em|con|en)\s+$/iu;
function ambiguousToolUses(t: string): string[] {
  const out: string[] = [];
  for (const m of t.matchAll(/[\p{L}\d][\p{L}\d.+#-]*/gu)) {
    const w = m[0];
    const f = foldText(w).trim();
    if (!AMBIGUOUS_TOOLS.has(f) || !/^\p{Lu}/u.test(w)) continue;
    const before = t.slice(Math.max(0, m.index! - 80), m.index!);
    // Weekdays and months ("Monday") only with a strong context ("used Monday").
    if (TOOL_CONTEXT_STRONG.test(before) || (!MONTHS_DAYS.has(f) && TOOL_CONTEXT_WEAK.test(before))) out.push(w);
  }
  return out;
}
const CAMEL = /^(?:[a-z]+[A-Z][A-Za-z]+|[A-Z][a-z]+[A-Z][A-Za-z]*)$/;
/** R10 (1) · camel-case words outside the tools dictionary, counted only in a tool context ("used TikTok Ads", "in YouTube Studio"). */
function camelToolUses(t: string): string[] {
  const out: string[] = [];
  for (const m of t.matchAll(/[\p{L}\d][\p{L}\d.+#-]*/gu)) {
    const w = m[0].replace(/[.]+$/, "");
    if (!CAMEL.test(w) || isTool(foldText(w).trim()) || isKnownOrg(foldText(w).trim()) || COMMON.has(foldText(w).trim())) continue;
    const before = t.slice(Math.max(0, m.index! - 80), m.index!);
    if (TOOL_CONTEXT_STRONG.test(before) || TOOL_CONTEXT_WEAK.test(before)) out.push(w);
  }
  return out;
}
/** Tools and skills named in `text`: tool-shaped tokens, the tools dictionary, ESCO skill labels (folded). */
export function toolMentions(text: string): { token: string[]; phrase: string[] } {
  const t = prep(text);
  const token = [...t.matchAll(new RegExp(TECH_SHAPE.source, "gu")), ...t.matchAll(new RegExp(KNOWN_TOOLS.source, "gi"))]
    .map((m) => m[0])
    .filter((x) => !/^(?:I|A|CV|OK|AI|IA|EU|UK|US|USA|EMEA|LATAM|APAC|CET|CEST|GMT|UTC|WET|WEST|EST|EDT|PST|PDT|BRT|ART|EUR|USD|GBP|BRL|MXN|ARS|COP|CLP|PT|EN|ES|FR|DE|IT|HR|RH|PhD|MBA|BSc|MSc|BA|MA|CEO|CTO|CFO|COO|CMO|VP|PM|Q[1-4]|H[12]|N\/A)$/.test(x) && !COMMON.has(foldText(x).trim()) && !isKnownOrg(foldText(x).trim()))
    .filter((x) => !AMBIGUOUS_TOOLS.has(foldText(x).trim()))
    // R10 (3) · a legal suffix ("S.A.", "GmbH", "Ltd") is part of an organisation name, never a tool.
    .filter((x) => !isLegalToken(x))
    // R10 (1) · camel-case brand words (YouTube, TikTok, PayPal, iPhone, SoundCloud, LinkedIn) are tools only in a tool
    // context, like the ambiguous words; camel-case names in the tools dictionary (JavaScript, TypeScript) count anywhere.
    .filter((x) => !(CAMEL.test(x) && !isTool(foldText(x).trim())))
    // R9 (2) · abbreviations and time marks are never tools ("a.m.", "p.m.", "e.g.", "i.e.", "etc.", "approx.", "14h").
    .filter((x) => !/^(?:a\.?m|p\.?m|e\.?g|i\.?e|etc|approx|aprox|vs|ca|cf|n\.?º|no|nr|h|hr|hrs|min|mins|seg|sec|km|kg|p\.?ex|ex|q\.?v|ps|ok|pt|eng)\.?$/i.test(x.trim()) && !/^\d+[hH](?:\d{2})?$/.test(x.trim()));
  token.push(...ambiguousToolUses(t), ...camelToolUses(t));
  // R7-B1 · ESCO language skills ("speak Portuguese") are left to the language check (one multilingual table).
  const phrase = wordsIn(foldText(t), [...CURATED_TOOLS, ...escoSkillPhrases()]).filter((p) => languagesIn(p).size === 0 && !AMBIGUOUS_TOOLS.has(p) && !SOFT_SKILLS.has(p));
  return { token, phrase };
}

/** True when the folded `phrase` is supported by the folded source text. */
/**
 * Codex tuning (07/12, owner decision; QA 530554e) · one exact term: "AI" (capitalised acronym), "artificial intelligence",
 * "inteligência artificial" / "inteligencia artificial", and "IA" ONLY in a Portuguese/Spanish/French line (lowercase "ia"
 * is a Portuguese verb; "Des Moines, IA" and "Internal Audit (IA)" are not AI).
 */
const AI_PHRASES = new Set(["artificial intelligence", "inteligencia artificial"]);
const AI_ACRONYM = /(?<![\p{L}\d])AI(?![\p{L}\d])/u;
const IA_ACRONYM = /(?<![\p{L}\d])IA(?![\p{L}\d])/u;
/** Function words that only Portuguese, Spanish or French use (no "des", "la", "e", "y", "en": names and English carry them). */
const ROMANCE_WORDS = new Set("de|da|do|das|dos|em|com|para|que|uma|por|con|del|los|las|el|una|les|une|avec|pour|et".split("|"));
const romanceLine = (line: string) => new Set((foldText(line).match(/\p{L}+/gu) ?? []).filter((w) => ROMANCE_WORDS.has(w))).size >= 2;
function aiInSource(idx: SourceIndex): boolean {
  if (AI_ACRONYM.test(idx.raw) || [...AI_PHRASES].some((x) => idx.fsrc.includes(` ${x} `))) return true;
  return idx.raw.split(/\n|(?<=[.!?;])\s+/).some((line) => IA_ACRONYM.test(line) && romanceLine(line));
}
function phraseSupported(phrase: string, idx: SourceIndex): boolean {
  if (idx.fsrc.includes(` ${phrase} `)) return true;
  if (AI_PHRASES.has(phrase) && aiInSource(idx)) return true;
  if (escoSiblings(phrase).some((x) => idx.fsrc.includes(` ${x} `))) return true;
  // Every content word present (light stemming, or a shared beginning: "poda" ↔ "podo", "customer service" ↔ "served customers").
  const words = phrase.split(" ").filter((w) => w.length >= 3 && !FUNCTION_WORDS.has(w));
  return words.length > 0 && words.every((w) => wordSupported(w, idx));
}

type SourceIndex = { fsrc: string; raw: string; stems: Set<string>; prefixes: Set<string> };
const sourceIndex = (source: string, allow: string[]): SourceIndex => {
  const raw = normalizeFacts([source, ...allow].join("\n"));
  const fsrc = foldText(raw);
  const words = fsrc.trim().split(" ").filter((w) => w.length >= 3);
  return { fsrc, raw, stems: new Set(words.map(stem)), prefixes: new Set(words.flatMap((w) => [3, 4, 5].map((k) => w.slice(0, k)))) };
};
/** R5-M1 · a word is in the source by its stem, or by a shared beginning (verb ↔ noun: podo/poda, trato/tratamento). */
/**
 * Codex tuning (07/12) · irregular verb ↔ noun families the stem and prefix rules cannot join ("rever traduções" ↔
 * "revisão de traduções"). Exact folded words only; every member is an ordinary review word, never a name.
 */
const LEMMA_GROUPS: string[][] = [
  "rever|revejo|reve|reves|revemos|revendo|revi|reviu|revisao|revisoes|revisar|reviso|revisei|revisou|revisor|revisora|revisores|revisoras|revisando|revisado|revisada|revision|revisiones|revise",
].map((g) => g.split("|"));
function wordSupported(w: string, idx: SourceIndex): boolean {
  if (idx.fsrc.includes(` ${w} `) || idx.stems.has(stem(w))) return true;
  const group = LEMMA_GROUPS.find((g) => g.includes(w));
  if (group?.some((x) => idx.fsrc.includes(` ${x} `))) return true;
  const k = Math.max(3, Math.min(5, w.length - 1));
  return idx.prefixes.has(w.slice(0, k));
}

/** R5-B1 · words that open a sentence or a phrase and are never part of a name ("At Example Labs", "No Hospital de …"). */
const LEAD_WORDS = new Set(
  "at|in|on|before|after|since|today|yesterday|now|then|during|from|with|for|by|while|when|as|also|and|but|so|previously|currently|recently|no|na|nos|nas|em|en|el|la|los|las|o|a|os|as|do|da|dos|das|del|al|durante|desde|antes|depois|hoje|ahora|agora|para|com|con|ate|hasta|tambem|tambien|y|e|ou|pero|mas|actualmente|atualmente|the|my|our".split("|"),
);
/** R6-B1 · words that end a name: pronouns and sentence words that follow it ("at Example Labs I review…"). */
const STOP_WORDS = new Set("i|i'm|im|i've|ive|i'd|id|i'll|we|my|our|he|she|they|it|you|eu|yo|nos|nosotros|nós|ele|ela|ellos|ellas|and|e|y|or|ou|o|but|mas|pero|as|como|where|onde|donde|since|desde|while|enquanto|mientras".split("|"));
const CONNECTORS = new Set("de|da|do|dos|das|del|la|el|of|the|and|&|y|e|di|du|von|van".split("|"));
const GENERIC_ORG_WORDS = /^(?:university|universidade|universidad|instituto|institute|escola|escuela|school|college|banco|bank|hospital|clinica|clinic|fundacao|fundacion|foundation|grupo|group|company|companhia|compania|labs?|studio|studios|academy|academia|centro|center|centre)$/;
const LEGAL = /\s+(?:inc|ltd|llc|plc|sa|s a|lda|sl|gmbh|ag|bv|corp|corporation|company|co|group|holding|holdings)$/u;
/**
 * R10 (3) · a legal suffix, with or without its period ("Ltd.", "Inc.", "S.A.", "Lda.", "GmbH.", "Co.", "Corp.", "S.L."), is
 * part of the name and marks it as an organisation: never an abbreviation, never a tool, never cut away.
 */
const LEGAL_TOKEN = /^(?:Inc|Ltd|Ltda|LLC|PLC|plc|SA|S\.A|S\.A\.|Lda|SL|S\.L|S\.L\.|GmbH|AG|BV|NV|SAS|SARL|SpA|Srl|SRL|Corp|Co|Cia|Bros)\.?$/;
export const isLegalToken = (w: string) => LEGAL_TOKEN.test(w.trim());
/**
 * R11 · digits, digits with separators (3, 14:30, 9h, 22h00, 2024-05, 03/12) or digits with a.m./p.m./h/min are never a
 * name or an organisation.
 */
export function isNumericSpan(span: string): boolean {
  const rest = span
    .replace(/\d+/g, " ")
    .replace(/(?:^|[\s\d:./,-])(?:a\.?\s?m|p\.?\s?m|h|hr|hrs|min|mins|horas?|hours?)\.?(?=$|[\s\d:./,-])/gi, " ")
    .replace(/[\s:./,º-]+/g, "");
  return /\d/.test(span) && rest === "";
}
/** The span plus the period of a trailing legal suffix when the text has it ("Hummingtone Ltd" → "Hummingtone Ltd."). */
function withLegalDot(span: string, text: string): string {
  const last = span.trim().split(/\s+/).pop() ?? "";
  return isLegalToken(last) && !span.endsWith(".") && text.includes(`${span}.`) ? `${span}.` : span;
}
/** Trims the leading words of an organisation match that are common words (R5-B1). */
function trimLead(span: string): string {
  const words = span.trim().split(/\s+/);
  while (words.length > 1) {
    const f = foldText(words[0]!).trim();
    if (LEAD_WORDS.has(f) || (ordinary(f) && !GENERIC_ORG_WORDS.test(f))) words.shift();
    else break;
  }
  return words.join(" ");
}
/** R6-B1 · a name stops before a pronoun or a common word once it has started ("Example Labs I review" → "Example Labs"). */
function cutTail(span: string): string {
  const words = span.trim().split(/\s+/);
  // R10 (3) · up to a legal suffix the words are the name, ordinary or not ("Pinhal Eventos S.A.", "Kestrel Co."); it ends there.
  const legalAt = words.findIndex((w) => isLegalToken(w));
  if (legalAt > 0) return words.slice(0, legalAt + 1).join(" ");
  const out: string[] = [];
  for (const w of words) {
    const f = foldText(w).trim();
    // A capitalised word right after a connector stays ("Universidade de Coimbra", "Hospital de Santa Maria").
    const afterConnector = out.length > 0 && CONNECTORS.has(foldText(out[out.length - 1]!).trim()) && /^\p{Lu}/u.test(w);
    if (out.length && !afterConnector && (STOP_WORDS.has(f) || (!CONNECTORS.has(f) && w !== "&" && ordinary(f) && !GENERIC_ORG_WORDS.test(f) && !isKnownOrg(f)))) break;
    out.push(w);
  }
  while (out.length > 1 && CONNECTORS.has(foldText(out[out.length - 1]!).trim())) out.pop();
  return out.join(" ");
}
const content = (w: string) => !CONNECTORS.has(w) && w !== "&";
/**
 * Supported when the whole name, the name without a legal suffix, a leading part, or a trailing part is in the source.
 * R6-I1 (5) · a part counts only when it has 2+ content words, or 1 distinctive word (not a generic "University",
 * "Hospital"…), and starts with a content word: "de Coimbra" alone never supports "Universidade de Coimbra".
 */
function orgSupported(o: string, idx: SourceIndex): boolean {
  const words = foldText(o).trim().split(" ").filter(Boolean);
  const has = (part: string[]) => idx.fsrc.includes(` ${part.join(" ")} `) || idx.fsrc.includes(` ${part.join(" ").replace(LEGAL, "")} `);
  if (has(words)) return true;
  // R9 · the core of the name: without trailing places, legal suffixes and connectors ("Example Labs Lisbon" → "Example Labs").
  const core = [...words];
  while (core.length > 1 && (CONNECTORS.has(core[core.length - 1]!) || LEGAL.test(` ${core[core.length - 1]!}`) || PLACES.has(core[core.length - 1]!) || placesData().has(core[core.length - 1]!) || countryNames().has(core[core.length - 1]!))) core.pop();
  // The core must keep a word that is not a generic organisation word ("Universidade do Porto" → "Universidade" is not a core).
  if (core.length < words.length && core.some((w) => content(w) && !GENERIC_ORG_WORDS.test(w)) && has(core)) return true;
  // Any other part supports only with a DISTINCTIVE word in it (not a generic "Clínica/Hospital/Labs", not a place, not an
  // ordinary word): "Clínica Veterinaria Sur de Huelva" is not supported by "Clínica Veterinária do Sul".
  const distinctiveWord = (w: string) => content(w) && !GENERIC_ORG_WORDS.test(w) && !isPlaceOrCommon(w) && !ordinaryLoose(w);
  const ok = (part: string[]) => content(part[0]!) && content(part[part.length - 1]!) && part.some(distinctiveWord);
  // A known organisation ("Jerónimo Martins") is supported only by its whole name (a surname in allowNames is not it).
  if (isKnownOrg(words.join(" "))) return false;
  for (let i = 1; i < words.length; i++) {
    const tail = words.slice(i);
    if (ok(tail) && tail.filter(content).length >= 2 && has(tail)) return true;
    const head = words.slice(0, words.length - i);
    if (ok(head) && has(head)) return true;
  }
  return false;
}
/** Organisations in `text` the source does not name (known list or organisation-shaped). */
export function unsupportedOrgs(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  return orgMentions(text)
    .map((o) => {
      const f = foldText(o).trim();
      // R6-I1 (4) · a known name stays whole ("El Corte Inglés"); a shaped match is trimmed and cut.
      return isKnownOrg(f) ? o : cutTail(trimLead(o));
    })
    .filter((o) => {
      const f = foldText(o).trim();
      return (isKnownOrg(f) || !isPlaceOrCommon(f)) && !orgSupported(o, idx);
    });
}
/** Tools and skills in `text` the source does not support (an ESCO skill in another of its languages counts). */
export function unsupportedTools(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  const { token, phrase } = toolMentions(text);
  return [...token.filter((tk) => {
    const f = foldText(tk).trim();
    // Codex tuning (07/12; QA 530554e) · an all-caps acronym as written is supported by the same acronym + "s" in the same
    // capitals in the source ("API" ↔ "REST APIs", "LLM" ↔ "LLMs"). Never ambiguous or dictionary tool words ("Teams",
    // "Word", "Node", "SASS" ↔ "SAS"): those need the exact word.
    const plural = /^[A-Z]{2,}$/.test(tk) && !AMBIGUOUS_TOOLS.has(f) && !new RegExp(KNOWN_TOOLS.source, "i").test(` ${f} `) && new RegExp(`(?<![\\p{L}\\d])${tk}s(?![\\p{L}\\d])`, "u").test(idx.raw);
    return !!f && !idx.fsrc.includes(` ${f} `) && !plural;
  }), ...phrase.filter((p) => !phraseSupported(p, idx))];
}

/**
 * Context rule. HARD after an employment verb ("worked at/for/with", "joined", "previously at", "trabalhei na/no/em/para",
 * "estive na/no", "colaborei com", "trabajé en/para", "estuve en"); SOFT after a bare short preposition. An article may sit
 * between ("com a Médis", "con la …", "at the …"). Names that are wholly common (languages, countries, places, months,
 * days, time zones, tools, ordinary words) are skipped.
 */
// R11 · a name never starts with a digit-only token ("at 3 p.m.", "en 2024-05"): a leading digit needs a letter in the same
// token ("3M", "7-Eleven").
const NAME_TOKEN = "(?:\\p{Lu}|\\d+(?=[\\p{L}\\d&+'-]*\\p{L}))[\\p{L}\\d&+'-]*(?:\\.[\\p{L}\\d]+)*";
const NAME_SPAN = `(${NAME_TOKEN}(?:\\s+(?:&\\s*)?(?:${NAME_TOKEN}|&|Co\\.?|de|da|do|del|of)){0,4})`;
const ARTICLE = "(?:(?:o|a|os|as|el|la|los|las|the|um|uma|un|una)\\s+)?";
const EMPLOY_VERB =
  "(?:worked|work|working|collaborated|collaborate|collaborating|partnered|employed|hired|interned|consulted|freelanced|volunteered|joined|join|previously|trabalhei|trabalho|trabalhava|trabalhou|estive|estou|estava|colaborei|colaboro|colaborava|estagiei|trabaj[eé]|trabajo|trabajaba|estuve|estaba|colabor[eé]|colaboro|did (?:support|rating|work|reviews?|deliveries))";
const EMPLOY_CTX = new RegExp(`(?:^|[^\\p{L}])${EMPLOY_VERB}(?:\\s+\\p{Ll}+){0,3}?\\s+(?:at|for|by|in|na|no|nos|nas|em|para|pela|pelo|en)\\s+${ARTICLE}${NAME_SPAN}`, "giu");
/** "collaborated with / colaborei com / colaboré con / partnered with" + a name (HARD). Bare "with/com/con" is not. */
const COLLAB = new RegExp(`(?:^|[^\\p{L}])(?:collaborated|collaborate|collaborating|partnered|colaborei|colaboro|colaborava|colaborou|colabor[eé]|colaboraba)\\s+(?:\\p{Ll}+\\s+){0,2}?(?:with|com|con|junto com|junto con)\\s+${ARTICLE}${NAME_SPAN}`, "giu");
const JOINED = new RegExp(`(?:^|[^\\p{L}])(?:joined|joining|join)\\s+${ARTICLE}${NAME_SPAN}`, "giu");
const PREP_CTX = new RegExp(`(?:^|[^\\p{L}])(?:at|for|by|na|no|nos|nas|em|para|pela|pelo|en)\\s+${ARTICLE}${NAME_SPAN}`, "gu");
/** "with/com/con" + a capitalised name is more often people or things ("con Pacientes Crónicos"): only ever "unknown_name". */
const WITH_CTX = new RegExp(`(?:^|[^\\p{L}])(?:with|com|con)\\s+${ARTICLE}${NAME_SPAN}`, "gu");
/**
 * R7 point 3 · more HARD employment phrases (EN/PT/ES): "spent N years at", "my last/previous/current role was at", "my time
 * at", "N years at", "part of the X team", "as an X employee", "currently with", "I was (an intern) at"; "passei N anos na",
 * "o meu último trabalho foi na", "fui <cargo> na", "fiz parte da equipa da"; "pasé N años en", "mi último trabajo fue en",
 * "fui <cargo> en", "formé parte del equipo de".
 */
const NUMWORD = "(?:\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|un|una|dos|cuatro|siete|ocho|nueve|diez|several|many|alguns|algumas|varios|varias)";
const EMPLOY_PHRASES: RegExp[] = [
  new RegExp(`\\bspent\\s+(?:\\S+\\s+){0,3}?(?:years?|months?|weeks?)\\s+(?:at|with|in)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b(?:my|our)\\s+(?:last|previous|current|first|former|latest)\\s+(?:role|job|position|employer|company|contract)\\s+(?:was\\s+|is\\s+)?(?:at|with|in|for)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  // R10 · "my last employer was X", "o meu último empregador foi a X", "mi último empleador fue X".
  new RegExp(`\\b(?:my|our)\\s+(?:(?:last|previous|current|first|former|latest)\\s+)?(?:employer|company|workplace)\\s+(?:was|is|has been)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b(?:o\\s+)?meu\\s+(?:(?:ultimo|último|anterior|atual|primeiro)\\s+)?(?:empregador|patrao|patrão|local de trabalho)\\s+(?:foi|é|e|era)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\bmi\\s+(?:(?:ultimo|último|anterior|actual|primer)\\s+)?(?:empleador|empresa|lugar de trabajo)\\s+(?:fue|es|era)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b(?:my\\s+time|my\\s+years|my\\s+work)\\s+(?:at|with)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b${NUMWORD}\\s+(?:years?|months?)\\s+(?:at|with)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b[Pp]art\\s+of\\s+(?:the\\s+)?${NAME_SPAN}\\s+team\\b`, "gu"),
  new RegExp(`\\b[Aa]s\\s+(?:an?|the)\\s+${NAME_SPAN}\\s+(?:employee|contractor|intern|staff member|agent|rider|driver|courier|associate|consultant)\\b`, "gu"),
  new RegExp(`\\b(?:[Aa]|[Aa]n)\\s+${NAME_SPAN}\\s+(?:employee|contractor|intern|rider|driver|courier|associate)\\b`, "gu"),
  new RegExp(`\\b(?:currently|presently|now)\\s+(?:with|at)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b(?:I|we)\\s+(?:was|were|have been|ve been|am|m)\\s+(?:(?:an?|the)\\s+(?:\\p{Ll}+\\s+){0,2})?(?:at|with)\\s+${ARTICLE}${NAME_SPAN}`, "gu"),
  new RegExp(`\\bpassei\\s+(?:\\S+\\s+){0,3}?(?:anos?|meses)\\s+(?:na|no|em|com)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b(?:o\\s+)?meu\\s+(?:ultimo|último|anterior|atual|primeiro)\\s+(?:trabalho|emprego|empregador|cargo|contrato)\\s+(?:foi|é|e)\\s+(?:na|no|em|com|a|o)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\b[Ff]ui\\s+(?:\\p{Ll}+\\s+){1,3}(?:na|no|em|en|para)\\s+${ARTICLE}${NAME_SPAN}`, "gu"),
  new RegExp(`\\b(?:fiz|faço|fazia)\\s+parte\\s+da\\s+equipa\\s+(?:da|do|de)\\s+${NAME_SPAN}`, "giu"),
  new RegExp(`\\bpas[eé]\\s+(?:\\S+\\s+){0,3}?(?:años?|meses)\\s+en\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\bmi\\s+(?:ultimo|último|anterior|actual|primer)\\s+(?:trabajo|empleo|empleador|puesto|contrato)\\s+(?:fue|es)\\s+(?:en|con|para)\\s+${ARTICLE}${NAME_SPAN}`, "giu"),
  new RegExp(`\\bform[eé]\\s+parte\\s+del\\s+equipo\\s+de\\s+${NAME_SPAN}`, "giu"),
];
/** R6-I1 (2) · a name at the start of a sentence followed by an employment verb ("Securitas employed me", "Atento was my employer"). */
const INITIAL_EMPLOYER = new RegExp(`^${NAME_SPAN}\\s+(?:hired me|employed me|recruited me|contracted me|was my (?:\\p{Ll}+\\s+)?(?:employer|company|client|job|workplace)|contratou-me|me contratou|me contrató|me empleó|foi o meu empregador|fue mi empleador)`, "u");
/** R7 point 4 · after an employment phrase, platform names (LinkedIn, WhatsApp, Teams…) are organisations too. */
const PLATFORM_ORGS = new Set("linkedin|whatsapp|teams|zoom|slack|google|facebook|instagram|tiktok|youtube|meta|x|twitter|microsoft".split("|"));
const isTool = (f: string) => wordsIn(` ${f} `, CURATED_TOOLS).length > 0 || new RegExp(KNOWN_TOOLS.source, "i").test(f);
function allCommon(span: string): boolean {
  if (isKnownOrg(foldText(span).trim())) return false;
  if (/^[A-Z0-9]{2,5}$/.test(span.trim())) return true; // acronyms: the tool check handles them
  return foldText(span).trim().split(" ").every((w) => !w || (ordinaryLoose(w) && !isKnownOrg(w)) || CONNECTORS.has(w) || isTool(w) || /^\d+$/.test(w));
}
const sentencesOf = (text: string) => prep(text).split(/(?<=[.!?;:])\s+|\n+/);
/**
 * R9 (1) · in an employment context the WHOLE capitalised span is the name (connectors de/da/do/del/la/& kept): words are
 * never dropped because they are common, generic or places ("Clínica Animal Lagos"). Only pronouns end it ("Example Labs I").
 */
function cutPronouns(span: string): string {
  const words = span.trim().split(/\s+/);
  const out: string[] = [];
  for (const w of words) {
    const f = foldText(w).trim();
    // Pronouns end the name; so does any lowercase word that is not a connector (the keyword part of some patterns is
    // case-insensitive, so the span may run into "con otras enfermeras" / "in the ER").
    if (out.length && (STOP_WORDS.has(f) || (!/^[\p{Lu}\d&]/u.test(w) && !CONNECTORS.has(f)))) break;
    out.push(w);
    if (out.length > 1 && isLegalToken(w)) break; // R10 (3) · the name ends with its legal suffix
  }
  while (out.length > 1 && CONNECTORS.has(foldText(out[out.length - 1]!).trim())) out.pop();
  return out.join(" ");
}
/**
 * R9 (1) · an employment span is skipped only when it is plainly not a name: a place, country or language alone, or only
 * ordinary words with no organisation cue ("Área de Vendas", "Customer Success", "Night Shifts"). A generic organisation
 * word (Clínica, Hospital, Escola, Banco, Labs…) together with anything else makes it a name to check.
 */
function notANameInEmployment(span: string): boolean {
  const f = foldText(span).trim();
  if (isKnownOrg(f)) return false;
  if (/^[A-Z0-9]{2,5}$/.test(span.trim())) return true; // acronyms: the tool check handles them
  const words = f.split(" ").filter((w) => w && !CONNECTORS.has(w));
  if (!words.length) return true;
  const generic = words.filter((w) => GENERIC_ORG_WORDS.test(w)).length;
  if (generic && words.length > 1) return false;
  if (generic === words.length) return true; // "Hospital" alone
  // A place, country, language, month or time zone on its own ("worked in Portugal", "Rio de Janeiro") is not a name.
  if (words.every((w) => PLACES.has(w) || placesData().has(f) || countryNames().has(w) || countryNames().has(f) || LANGUAGE_WORDS.includes(w) || MONTHS_DAYS.has(w) || TIMEZONES.has(w))) return true;
  if (placesData().has(f) || PLACES.has(f)) return true;
  // A single ordinary word ("worked at Night", "na Loja") is not a name either; two or more capitalised words are (Lead R9).
  // R10 (2) · a single word is a name when it is distinctive ("na Ressonar"), even if ESCO happens to list it once.
  return words.length === 1 && !PLATFORM_ORGS.has(words[0]!) && nameOrdinary(words[0]!);
}
/**
 * R9 Lead decision (verifier is the second net) · an employment span made ONLY of ordinary words (ESCO, common words,
 * places, demonyms, languages) and generic organisation words ("Customer Success", "Área de Vendas", "Serviço Nacional de
 * Saúde", "Clínica Animal Lagos") is SOFT (`unknown_org`) when the source lacks it; the verifier decides. A span with any
 * distinctive word, a trailing legal/organisation suffix (Lda, Inc, GmbH, Labs, Solutions…) or on the known list stays HARD.
 */
const LEGAL_SUFFIX = /^(?:inc|ltd|ltda|limited|llc|plc|sa|lda|sl|gmbh|ag|bv|nv|sas|sarl|spa|srl|corp|corporation|company|co|group|grupo|holding|holdings|labs?|technologies|technology|solutions|consulting|consultores|partners|systems|software)$/;
// Compass and position words are place words in names ("Clínica Veterinaria Sur", "Norte Shopping").
const COMPASS = new Set("north|south|east|west|northern|southern|eastern|western|central|norte|sul|sur|este|leste|oeste|centro|nordeste|noroeste|sudeste|sudoeste|suroeste|alto|baixo|bajo|grande|nova|novo|nueva|nuevo|new|old|velho|velha|viejo|vieja".split("|"));
/**
 * R10 (2) · a word that is ordinary INSIDE a name: common/place/demonym/compass/generic organisation words, or a dictionary
 * (ESCO) word used in more than 2 ESCO entries in some inflection. A word ESCO uses once or twice ("Ressonar") or not at
 * all ("Hummingtone") is distinctive, and one distinctive word makes the whole employment span HARD.
 */
const RARE_IN_ESCO = 2;
function nameOrdinary(f: string): boolean {
  if (!escoLoaded()) return true;
  if (BRAND_WORDS.has(f)) return false;
  if (isPlaceOrCommon(f) || GENERIC_ORG_WORDS.test(f) || COMPASS.has(f) || CONNECTORS.has(f) || FUNCTION_WORDS.has(f) || NEUTRAL_WORDS.has(f)) return true;
  if (!ordinaryLoose(f)) return false;
  return [f, ...inflections(f)].some((x) => x.length >= 3 && escoWordCount(x) > RARE_IN_ESCO);
}
export function commonOnlySpan(span: string): boolean {
  const f = foldText(span).trim();
  if (!f || isKnownOrg(f)) return false;
  if (span.trim().split(/\s+/).some((w) => isLegalToken(w))) return false;
  const words = f.split(" ").filter((w) => w && !CONNECTORS.has(w));
  if (!words.length || LEGAL_SUFFIX.test(words[words.length - 1]!)) return false;
  return words.every((w) => nameOrdinary(w));
}
function spans(re: RegExp, sentence: string, employment = false): string[] {
  const out: string[] = [];
  for (const m of sentence.matchAll(new RegExp(re.source, re.flags))) {
    const raw = m[1]!.replace(/[.,;:'-]+$/, "").trim();
    const span = withLegalDot(employment ? cutPronouns(raw) : cutTail(raw), sentence);
    // Some patterns are case-insensitive for their keywords: the name itself must still start with a capital or a digit.
    if (!span || !/^[\p{Lu}\d]/u.test(span) || isNumericSpan(span)) continue;
    const common = isKnownOrg(foldText(span).trim()) ? false : employment ? notANameInEmployment(span) : allCommon(span);
    if (!common) out.push(span);
  }
  return out;
}
/** Names after an employment verb (HARD). */
export function employmentOrgMentions(text: string): string[] {
  const out = new Set<string>();
  for (const sentence of sentencesOf(text)) {
    for (const s of [...spans(EMPLOY_CTX, sentence, true), ...spans(JOINED, sentence, true), ...spans(COLLAB, sentence, true), ...EMPLOY_PHRASES.flatMap((re) => spans(re, sentence, true))]) out.add(s);
    const m = INITIAL_EMPLOYER.exec(sentence.trim());
    if (m) {
      const span = cutTail(m[1]!);
      if (span && !allCommon(span)) out.add(span);
    }
  }
  return [...out];
}
/** Names after a bare short preposition (SOFT unless an employment verb is there). */
export function contextOrgMentions(text: string): string[] {
  const out = new Set<string>();
  for (const sentence of sentencesOf(text)) for (const s of spans(PREP_CTX, sentence)) out.add(s);
  return [...out];
}
export function withMentions(text: string): string[] {
  const out = new Set<string>();
  for (const sentence of sentencesOf(text)) for (const s of spans(WITH_CTX, sentence)) out.add(s);
  return [...out];
}
/**
 * Second net (SOFT): a capitalised word inside a sentence that is not common (ESCO vocabulary minus brands, frequent
 * words, demonyms, languages, countries, places, months, days, time zones), not an acronym, not a tool.
 */
const HYPHEN_JOINERS = new Set("to|into|and|para|a|e|de|y|al|en".split("|"));
export function capitalCandidates(text: string): string[] {
  const out = new Set<string>();
  for (const sentence of sentencesOf(text)) {
    const words = sentence.match(/[\p{L}\d][\p{L}\d&'’.+-]*/gu) ?? [];
    words.forEach((raw, i) => {
      if (i === 0) return;
      const w = raw.replace(/[.'’-]+$/, "");
      if (!/^\p{Lu}\p{Ll}/u.test(w) || /['’\d]/.test(w)) return;
      const f = foldText(w).trim();
      if (!f || ordinaryLoose(f) || isTool(f)) return;
      // Codex tuning (07/12) · a hyphenated compound made only of language, demonym, country or place words joined by
      // "to/para/a/de…" ("English-to-European", "Portuguese-English") is a language pair, not a name.
      const parts = w.includes("-") ? f.split(" ").filter(Boolean) : [];
      if (parts.length > 1 && parts.every((p) => HYPHEN_JOINERS.has(p) || isPlaceOrCommon(p)) && parts.some((p) => !HYPHEN_JOINERS.has(p))) return;
      // Title case of an ordinary phrase ("Contrato Indefinido", "Customer Success"): the word before is a capitalised ordinary word.
      const prev = words[i - 1] ?? "";
      if (/^\p{Lu}/u.test(prev) && i - 1 > 0 && ordinaryLoose(foldText(prev).trim())) return;
      out.add(w);
    });
  }
  return [...out];
}
/**
 * R5-I3 · generic skills: a 2–3-word phrase whose head is a skill noun ("data pipelines", "stakeholder management", "unit
 * tests", "análise de dados") is a fact: its describing word must be in the source.
 */
const SKILL_HEAD_EN = "management|analysis|analytics|pipeline|pipelines|testing|tests|engineering|development|design|onboarding|modelling|modeling|automation|reporting|forecasting|auditing|optimization|optimisation|strategy|operations|queries";
const SKILL_HEAD_PT_ES = "gestao|analise|analises|analisis|desenvolvimento|desarrollo|testes|pruebas|automacao|automatizacion|concecao|otimizacao|optimizacion|estrategia|operacoes|operaciones";
const PT_ES_POSSESSIVES = "meu|minha|meus|minhas|teu|tua|teus|tuas|seu|sua|seus|suas|nosso|nossa|nossos|nossas|vosso|vossa|vossos|vossas|mi|mis|tu|tus|su|sus|nuestro|nuestra|nuestros|nuestras|vuestro|vuestra|vuestros|vuestras";
// Codex tuning (07/12) · PT/ES possessives describe nothing ("vosso design", "nuestro equipo"): never a skill's describing word.
const DETERMINERS = new Set(
  ("the|a|an|my|our|their|your|his|her|its|o|a|os|as|um|uma|el|la|los|las|un|una|de|da|do|dos|das|del|and|e|y|of|for|in|with|this|that|" +
    "meu|minha|meus|minhas|teu|tua|teus|tuas|seu|sua|seus|suas|nosso|nossa|nossos|nossas|vosso|vossa|vossos|vossas|dele|dela|deles|delas|" +
    "mi|mis|tu|tus|su|sus|nuestro|nuestra|nuestros|nuestras|vuestro|vuestra|vuestros|vuestras").split("|"),
);
export function skillPhraseMentions(text: string): { phrase: string; modifiers: string[] }[] {
  const f = foldText(prep(text));
  const out: { phrase: string; modifiers: string[] }[] = [];
  // A describing word is a noun or adjective, never a verb in the past ("ran tests", "wrote reports", "built pipelines" → the
  // verb is not the skill; "built data pipelines" still has "data").
  const PAST = /^(?:ran|led|wrote|built|did|made|ran|took|gave|got|saw|set|put|kept|held|brought|bought|taught|thought|found|sent|spent|left|met|won|read|began|drew|grew|knew|rode|drove|chose|spoke|broke|wore|ate|fed|fell|felt|fought|hid|hung|lost|meant|paid|said|sold|shot|shut|sat|slept|stood|struck|swam|swore|told|understood|woke)$/;
  // Codex tuning (07/12) · with a "re" prefix too (rewrote, rebuilt, redid): still a verb. Not "reset"/"reread" (QA 530554e):
  // those are nouns and adjectives too ("reset automation").
  const past = (w: string) => PAST.test(w) || (w.startsWith("re") && !/^re(?:set|read)$/.test(w) && PAST.test(w.slice(2)));
  const contentWord = (w: string | undefined) => !!w && w.length >= 3 && !DETERMINERS.has(w) && !FUNCTION_WORDS.has(w) && !NEUTRAL_WORDS.has(w) && !past(w) && !/[a-z]{3,}ed$/.test(w);
  for (const m of f.matchAll(new RegExp(` ([a-z][a-z0-9+#-]*) (${SKILL_HEAD_EN})(?= ([a-z0-9]+)|\\s*$| )`, "g"))) {
    const [, mod, head, next] = m;
    if (/ing$/.test(head!) && next && !DETERMINERS.has(next) && !FUNCTION_WORDS.has(next)) continue;
    if (contentWord(mod)) out.push({ phrase: `${mod} ${head}`, modifiers: [mod!] });
  }
  // QA 530554e · a possessive after the skill noun describes nothing: the word after it is the one to check ("gestão das
  // minhas campanhas" → "gestao campanhas", "análise dos seus dados" → "analise dados").
  for (const m of f.matchAll(new RegExp(` (${SKILL_HEAD_PT_ES}) (?:(?:de|da|do|dos|das|del|de la|de los|de las) )?(?:(?:${PT_ES_POSSESSIVES}) )?([a-z][a-z0-9+#-]*)`, "g"))) {
    if (contentWord(m[2])) out.push({ phrase: `${m[1]} ${m[2]}`, modifiers: [m[2]!] });
  }
  return out;
}

/**
 * Round 8 (Lead: general rules) · in a MESSAGE or a LETTER an organisation is a fact only in an employment or credential
 * context: an employment verb/phrase, "<Name> hired me / was my employer", a work noun in the same sentence (worked, role,
 * job, team, contract, intern, shift, turno, trabalho, empleo…) with the name after "at/na/no/em/en/para/for/by", a
 * possessive + role ("Mapfre's call centre"), or a school after a study verb. Elsewhere ("Uber drivers know me", "Google
 * Maps helps me plan routes", "Tesla drivers…") a name is free. The CV text of CREATE is employment context by itself.
 */
const WORK_NOUN = /\b(?:work|worked|working|works|job|jobs|role|roles|position|positions|team|teams|contract|contracts|contractor|intern|interned|internship|shift|shifts|employer|employers|employee|employees|employed|hired|hire|staff|career|office|company|companies|project|projects|trabalho|trabalhos|trabalhei|trabalhava|trabalhou|trabalhar|emprego|empregado|empregada|empregador|contrato|contratos|contratou|estagio|estagiei|estagiaria|estagiario|turno|turnos|equipa|equipas|cargo|funcao|projeto|projetos|empresa|empresas|empleo|empleos|trabajo|trabajos|trabaje|trabajaba|trabajar|puesto|equipo|equipos|practicas|becario|becaria|proyecto|proyectos|empleado|empleada|support|supported|supporting|handled|handling|served|serving|reviewed|reviewing|rated|rating|annotated|labelled|labeled|delivered|delivering|deliveries|drove|assisted|answered|freelance|freelanced|gig|gigs|entregas|entreguei|entregue|apoio|apoiei|atendi|atendimento|avaliei|reparti|repartos|atendí|atención|soporte|evalué)\b/;
const STUDY = /\b(?:studied|study|studying|graduated|graduate|degree|diploma|bachelor|master|masters|phd|course|certified|certification|certificate|estudei|estudou|estudar|licenciei|licenciatura|mestrado|curso|formei|formado|formada|certificado|certificada|estudie|estudio|estudiar|me gradue|grado|master|carrera)\b/;
const POSSESSIVE_ROLE = new RegExp(`${NAME_SPAN}\\s+(?:call cent(?:re|er)|contact cent(?:re|er)|support team|warehouse|store|shop|office|team|headquarters|plant|factory|hospital|clinic)\\b`, "gu");
const WITH_ARTICLE_CTX = new RegExp(`(?:^|[^\\p{L}])(?:with|com|con)\\s+(?:o|a|os|as|el|la|los|las|the)\\s+${NAME_SPAN}`, "gu");
/** Unsupported organisations in a message/letter (employment/credential context only), before the hard/soft split. */
function messageOrgCandidates(text: string, source: string, allow: string[]): string[] {
  const idx = sourceIndex(source, allow);
  const out = new Set<string>();
  for (const c of employmentOrgMentions(text)) if (!orgSupported(c, idx)) out.add(c);
  for (const sentence of sentencesOf(text)) {
    const f = ` ${foldText(sentence)} `;
    const work = WORK_NOUN.test(f) || STUDY.test(f);
    if (!work) continue;
    // A known or organisation-shaped name used as a workplace: right after a preposition ("for Bolt", "na Sonae", "at Acme
    // Corp"), or as the subject of "is/was where I…" ("Microsoft is where I learned…"). A name after "on/via/through"
    // (a job board: "found the role on Indeed") or as a customer ("Airbnb guests") is not a workplace.
    for (const o of orgMentions(sentence)) {
      const fo = foldText(o).trim();
      const name = isKnownOrg(fo) ? o : cutTail(trimLead(o));
      const fn = foldText(name).trim();
      if (!name || MONTHS_DAYS.has(fn) || TIMEZONES.has(fn) || LANGUAGE_WORDS.includes(fn) || countryNames().has(fn)) continue;
      const at = f.indexOf(` ${fn} `);
      const before = at >= 0 ? f.slice(Math.max(0, at - 24), at + 1) : "";
      const after = at >= 0 ? f.slice(at + fn.length + 1, at + fn.length + 30) : "";
      const workplace =
        /\b(?:at|for|by|in|na|no|nos|nas|em|en|para|pela|pelo|com a|com o|con la|con el|with the|from)\s+(?:the\s+|a\s+|o\s+|el\s+|la\s+)?$/.test(before) ||
        (isKnownOrg(fn) && /\b(?:with|com|con)\s+$/.test(before)) ||
        /^\s*(?:is|was|foi|e|fue|es)\s+(?:where|onde|donde|my|o meu|mi)\b/.test(after);
      if (workplace && (isKnownOrg(fn) || !isPlaceOrCommon(fn)) && !orgSupported(name, idx)) out.add(name);
    }
    // A name after a short preposition, in a sentence about work or study.
    for (const c of spans(PREP_CTX, sentence, true)) if (!orgSupported(c, idx)) out.add(c);
    // Possessive + role ("Mapfre's call centre", after the possessive is folded away).
    for (const c0 of spans(POSSESSIVE_ROLE, sentence)) {
      const c = trimLead(c0);
      if (!orgSupported(c, idx) && (isKnownOrg(foldText(c).trim()) || orgMentions(c).length)) out.add(c);
    }
  }
  // Weekdays, months, time zones, languages and countries are never employers ("Monday" is also a company name).
  return dropFragments([...out].filter((n) => {
    if (isNumericSpan(n)) return false;
    const f = foldText(n).trim();
    return !(MONTHS_DAYS.has(f) || TIMEZONES.has(f) || LANGUAGE_WORDS.includes(f) || countryNames().has(f));
  }));
}
/** R10 (3) · one name, once: drop a found name that is part of a longer one ("Ondaverde S.L" inside "Ondaverde S.L."). */
function dropFragments(names: string[]): string[] {
  const f = names.map((n) => ` ${foldText(n).trim()} `);
  return names.filter((n, i) => !f.some((g, j) => j !== i && (g.length > f[i]!.length ? g.includes(f[i]!) : g === f[i]! && j < i)));
}
/** HARD organisations in a message/letter: a distinctive word, a legal suffix or a known name. */
function messageHardOrgs(text: string, source: string, allow: string[]): string[] {
  return messageOrgCandidates(text, source, allow).filter((n) => !commonOnlySpan(n));
}
/** SOFT (`unknown_org`) organisations in a message/letter: ordinary words only; the verifier decides. */
function messageCommonOrgs(text: string, source: string, allow: string[]): string[] {
  return messageOrgCandidates(text, source, allow).filter((n) => commonOnlySpan(n));
}
/** SOFT names in a message/letter: in a sentence about work or study, unknown capitalised names and names after "with/com/con". */
function messageSoftNames(text: string, source: string, allow: string[], hard: Set<string>): FactFlag[] {
  const idx = sourceIndex(source, allow);
  const out = new Map<string, FactFlag>();
  const add = (t: string, reason: FactFlag["reason"]) => {
    const f = foldText(t).trim();
    if (!f || hard.has(f) || [...hard].some((h) => h.includes(f) || f.includes(h)) || out.has(f)) return;
    out.set(f, { text: t, reason });
  };
  for (const c of messageCommonOrgs(text, source, allow)) add(c, "unknown_org");
  for (const sentence of sentencesOf(text)) {
    const f = ` ${foldText(sentence)} `;
    if (!WORK_NOUN.test(f) && !STUDY.test(f)) continue;
    // "projeto com a X", "trabalhei com a X", "colaborei com a X": an organisation to confirm (RF-I2).
    // Only with an article ("com a X", "con la X", "with the X"): "Estoy con Contrato Indefinido" is not a company.
    for (const c of spans(WITH_ARTICLE_CTX, sentence)) if (!orgSupported(c, idx) && !allCommon(c)) add(c, "unknown_org");
    for (const c of capitalCandidates(sentence)) {
      const fc = foldText(c).trim();
      if (!idx.fsrc.includes(` ${fc} `) && !wordSupported(fc, idx) && !isKnownOrg(fc)) add(c, "unknown_name");
    }
  }
  return [...out.values()];
}

/** HARD organisations (CREATE text: every name is in employment context): known list or shape, and names after an employment verb. */
function strictOrgCandidates(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  const out = new Set(unsupportedOrgs(text, source, allow));
  for (const c of employmentOrgMentions(text)) if (!orgSupported(c, idx)) out.add(c);
  return dropFragments([...out].filter((n) => !isNumericSpan(n)));
}
export function strictUnsupportedOrgs(text: string, source: string, allow: string[] = []): string[] {
  return strictOrgCandidates(text, source, allow).filter((n) => !commonOnlySpan(n));
}
/**
 * Round 8 · generic soft skills are never HARD facts (teamwork, communication, time management…); leadership is
 * covered by the leadership-verb rule.
 */
const SOFT_SKILLS = new Set(
  ("teamwork|team work|team player|communication|communications|communication skills|interpersonal skills|time management|problem solving|problem-solving|critical thinking|adaptability|flexibility|creativity|leadership|organisation|organization|organisational skills|organizational skills|attention to detail|work ethic|customer service|customer focus|empathy|resilience|multitasking|self-management|" +
    "trabalho em equipa|trabalho em equipe|comunicacao|gestao do tempo|resolucao de problemas|pensamento critico|adaptabilidade|criatividade|lideranca|organizacao|atencao ao detalhe|empatia|" +
    "trabajo en equipo|comunicacion|gestion del tiempo|resolucion de problemas|pensamiento critico|adaptabilidad|creatividad|liderazgo|organizacion|atencion al detalle|empatia")
    .split("|"),
);
/** HARD tools/skills (messages, letters, CREATE): dictionary, ESCO, generic skill phrases whose describing word is missing. */
export function strictUnsupportedSkills(text: string, source: string, allow: string[] = []): string[] {
  const idx = sourceIndex(source, allow);
  const out = new Set(unsupportedTools(text, source, allow));
  for (const sp of skillPhraseMentions(text)) if (!SOFT_SKILLS.has(sp.phrase) && !idx.fsrc.includes(` ${sp.phrase} `) && !sp.modifiers.some((w) => wordSupported(w, idx))) out.add(sp.phrase);
  return [...[...out].filter((x) => !SOFT_SKILLS.has(foldText(x).trim()))];
}

/** A soft flag: accepted (soft mode) and shown to the person for confirmation. */
export type FactFlag = { text: string; reason: "unknown_name" | "unknown_org" | "verifier" | "not_verified" };
/** SOFT (CREATE text): names after a bare preposition and capitalised candidates the source lacks. */
export function softFactFlags(text: string, source: string, allow: string[] = [], opts: { message?: boolean } = {}): FactFlag[] {
  if (opts.message) return messageSoftNames(text, source, allow, new Set(messageHardOrgs(text, source, allow).map((x) => foldText(x).trim())));
  const idx = sourceIndex(source, allow);
  const hard = new Set(strictUnsupportedOrgs(text, source, allow).map((x) => foldText(x).trim()));
  const out = new Map<string, FactFlag>();
  const add = (t: string, reason: FactFlag["reason"]) => {
    const f = foldText(t).trim();
    if (!f || hard.has(f) || [...hard].some((h) => h.includes(f) || f.includes(h)) || out.has(f)) return;
    out.set(f, { text: t, reason });
  };
  for (const c of strictOrgCandidates(text, source, allow)) if (commonOnlySpan(c)) add(c, "unknown_org");
  for (const c of contextOrgMentions(text)) if (!orgSupported(c, idx)) add(c, "unknown_org");
  for (const c of withMentions(text)) if (!orgSupported(c, idx)) add(c, "unknown_name");
  for (const c of capitalCandidates(text)) {
    const f = foldText(c).trim();
    if (!idx.fsrc.includes(` ${f} `) && !wordSupported(f, idx)) add(c, "unknown_name");
  }
  return [...out.values()];
}

/**
 * HARD facts of `text` that the source does not support. `allow`: names that are always fine. `strict` (CREATE text,
 * messages, letters): also names after employment verbs and generic skill phrases; `message`: organisations only in an
 * employment/credential context (round 8). The soft ones: softFactFlags.
 */
export function unsupportedFacts(text: string, source: string, allow: string[] = [], opts: { strict?: boolean; message?: boolean } = {}): string[] {
  if (opts.message) return [...new Set([...messageHardOrgs(text, source, allow), ...strictUnsupportedSkills(text, source, allow)])];
  if (opts.strict) return [...new Set([...strictUnsupportedOrgs(text, source, allow), ...strictUnsupportedSkills(text, source, allow)])];
  return [...new Set([...unsupportedOrgs(text, source, allow), ...unsupportedTools(text, source, allow)])];
}
