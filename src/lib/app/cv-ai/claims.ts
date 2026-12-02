import { CERT_WORDS, DEGREE_WORDS, foldText, normalizeFacts, PRAISE_WORDS, SENIORITY_WORDS, stem, wordsIn } from "./create-facts";

/**
 * APP-556 round 7 · claim checks shared by the CREATE validator and messages/letters (Lead: same HARD categories
 * everywhere): languages (one multilingual table), credentials/degrees, seniority, leadership (a verb of leading with a
 * PEOPLE object), praise. A claim is allowed when the source (CV, confirmed facts; for CREATE the answers) supports it.
 */

/** One row per language: every way to write it in the 6 App languages (folded). */
const LANGUAGE_TABLE: string[][] = [
  ["portuguese", "portugues", "portuguesa", "portugais", "portugiesisch", "portoghese"],
  ["english", "ingles", "inglesa", "anglais", "englisch", "inglese"],
  ["spanish", "espanhol", "espanol", "castelhano", "castellano", "espagnol", "spanisch", "spagnolo"],
  ["french", "frances", "francesa", "francais", "franzosisch", "francese"],
  ["german", "alemao", "aleman", "alemana", "allemand", "deutsch", "tedesco"],
  ["italian", "italiano", "italiana", "italien", "italienisch"],
  ["dutch", "holandes", "neerlandes", "neerlandais", "niederlandisch", "olandese", "flemish"],
  ["catalan", "catalao", "catala", "katalanisch", "catalano"],
  ["galician", "galego", "gallego", "galicien", "galicisch", "galiziano"],
  ["basque", "basco", "euskera", "vasco", "baskisch"],
  ["chinese", "mandarin", "mandarim", "chines", "chino", "chinois", "chinesisch", "cinese"],
  ["japanese", "japones", "japonais", "japanisch", "giapponese"],
  ["korean", "coreano", "coreen", "koreanisch"],
  ["arabic", "arabe", "arabisch", "arabo"],
  ["russian", "russo", "ruso", "russe", "russisch"],
  ["ukrainian", "ucraniano", "ukrainien", "ukrainisch", "ucraino"],
  ["polish", "polaco", "polonais", "polnisch", "polacco"],
  ["romanian", "romeno", "rumano", "roumain", "rumanisch", "rumeno"],
  ["greek", "grego", "griego", "grec", "griechisch", "greco"],
  ["turkish", "turco", "turc", "turkisch"],
  ["hindi"], ["urdu"], ["bengali"], ["swahili", "suaili", "suajili"], ["tagalog", "filipino"],
  ["swedish", "sueco", "suedois", "schwedisch", "svedese"],
  ["norwegian", "noruegues", "noruego", "norvegien", "norwegisch", "norvegese"],
  ["danish", "dinamarques", "danes", "danois", "danisch", "danese"],
  ["finnish", "finlandes", "finnois", "finnisch", "finlandese"],
  ["hebrew", "hebraico", "hebreo", "hebreu", "hebraisch", "ebraico"],
  ["latin", "latim"], ["creole", "crioulo", "criollo"], ["libras", "lgp", "lse", "sign language", "lingua gestual", "lengua de signos"],
];
const LANG_ID = new Map<string, number>();
LANGUAGE_TABLE.forEach((row, i) => row.forEach((n) => LANG_ID.set(n, i)));
const LANG_RE = new RegExp(`\\b(${[...LANG_ID.keys()].sort((a, b) => b.length - a.length).join("|")})\\b`, "g");
/** Language ids named anywhere in `text`. */
export function languagesIn(text: string): Set<number> {
  const f = foldText(normalizeFacts(text));
  return new Set([...f.matchAll(LANG_RE)].map((m) => LANG_ID.get(m[1]!)!));
}
const SKILL_CTX =
  "(?:speak|speaks|spoke|speaking|write|writes|read|reads|understand|understands|fluent in|fluency in|proficient in|native|native speaker of|mother tongue|bilingual|trilingual|working knowledge of|falo|fala|escrevo|leio|entendo|fluente em|nativo em|nativa em|lingua materna|bilingue|hablo|habla|escribo|leo|entiendo|fluido en|fluida en|nativo|nativa|lengua materna|domino|dominio de|level|nivel|nivel de)";
const LEVEL = "(?:a1|a2|b1|b2|c1|c2|native|nativo|nativa|fluent|fluente|fluido|fluida|basic|basico|basica|intermediate|intermedio|intermedia|advanced|avancado|avancada|avanzado|avanzada|bilingual|bilingue)";
/**
 * R7-B1 · language SKILL claims ("speak Portuguese", "falo inglês", "hablo francés", "French at C1", "native German",
 * "fluent in French", "inglês C1"). Only these are checked; "Portuguese customers" is not a claim.
 */
export function languageClaims(text: string): Set<number> {
  const f = ` ${foldText(normalizeFacts(text))} `;
  const out = new Set<number>();
  const names = [...LANG_ID.keys()].sort((a, b) => b.length - a.length).join("|");
  const res = [
    new RegExp(` ${SKILL_CTX}(?: (?:and|e|y|in|em|en|o|a|el|la|some|um pouco de|algo de|basic|fluent))*? (${names})\\b`, "g"),
    new RegExp(` (${names})(?: (?:at|a|em|en|level|nivel|ao nivel))? ${LEVEL}\\b`, "g"),
    new RegExp(` ${LEVEL} (?:in |em |en )?(${names})\\b`, "g"),
  ];
  for (const re of res) for (const m of f.matchAll(re)) out.add(LANG_ID.get(m[1]!)!);
  // A list after a skill verb: "I speak Portuguese natively, English at C1 and Spanish at B2".
  for (const m of f.matchAll(new RegExp(` ${SKILL_CTX} ([^.;!?]{0,120})`, "g"))) for (const l of languagesIn(m[1]!)) out.add(l);
  return out;
}
/** Language claims of `text` the source does not support (same language in any of the 6 languages). */
export function unsupportedLanguages(text: string, source: string): string[] {
  const have = languagesIn(source);
  return [...languageClaims(text)].filter((id) => !have.has(id)).map((id) => LANGUAGE_TABLE[id]![0]!);
}

/** Words for people (the object a leadership verb needs). */
const PEOPLE =
  "team|teams|staff|people|employees|colleagues|reports|direct reports|reviewers|raters|agents|annotators|analysts|developers|engineers|nurses|drivers|interns|trainees|volunteers|workers|members|group|groups|squad|crew|department|unit|equipa|equipas|equipe|equipes|pessoas|colaboradores|colegas|funcionarios|trabalhadores|avaliadores|anotadores|agentes|tecnicos|enfermeiros|enfermeiras|motoristas|estagiarios|voluntarios|grupo|grupos|departamento|unidade|turma|equipo|equipos|personas|empleados|companeros|trabajadores|evaluadores|anotadores|becarios|voluntarios|plantilla";
/** Verbs of leading (any tense; PT/ES 1st/2nd/3rd person). They claim leadership only with a PEOPLE object (R7-I2). */
const LEAD_VERB =
  "led|lead|leads|leading|managed|manage|manages|managing|supervised|supervise|supervises|supervising|oversaw|oversee|oversees|overseeing|headed|head|heads|heading|ran|run|runs|running|directed|direct|directs|directing|coordinated|coordinate|coordinates|coordinating|mentored|mentor|mentoring|guided|guide|guiding|trained|train|training|onboarded|" +
  "lidero|coordeno|chefio|dirijo|superviso|oriento|giro|lideramos|coordenamos|chefiamos|dirigimos|supervisionamos|liderei|liderou|lidera|lideras|liderar|liderava|lideraste|lideramos|geri|geriu|gere|geres|gerir|geria|geriste|chefiei|chefiou|chefia|chefiaste|chefiar|coordenei|coordenou|coordena|coordenas|coordenar|coordenava|coordenaste|dirigi|dirigiu|dirige|diriges|dirigir|dirigia|dirigiste|supervisionei|supervisionou|supervisiona|supervisionar|supervisionaste|orientei|orientou|formei|formou|" +
  "gestiono|coordino|lidere|lidero|lideraste|lideraron|liderar|gestione|gestiono|gestionaste|gestionar|coordine|coordino|coordinaste|coordinar|dirigi|dirigio|dirigiste|dirigir|supervise|superviso|supervisaste|supervisar|forme|formo|capacite|capacito";
const LEAD_RE = new RegExp(` (${LEAD_VERB}) (?!(?:with|com|con|alongside|junto) )((?:[a-z0-9-]+ ){0,4}?)(${PEOPLE})\\b`, "g");
/** Phrases that claim leadership by themselves. */
const LEAD_PHRASES = ["in charge of", "responsible for the team", "responsible for a team", "a cargo de", "a cargo del", "al frente de", "a frente de", "a frente da", "a frente do", "responsavel pela equipa", "responsavel pelo grupo", "responsable del equipo", "responsable de un equipo", "took charge", "team lead", "team leader", "lider de equipa", "lider de equipo", "chefe de equipa", "jefe de equipo", "head of", "chefe de", "jefe de", "jefa de"];
export type LeadClaim = { text: string; verb: string };
export function leadershipClaims(text: string): LeadClaim[] {
  const f = ` ${foldText(normalizeFacts(text))} `;
  const out: LeadClaim[] = [];
  for (const m of f.matchAll(LEAD_RE)) out.push({ text: m[0].trim(), verb: m[1]! });
  for (const p of LEAD_PHRASES) if (f.includes(` ${p} `)) out.push({ text: p, verb: p });
  return out;
}
/** Leadership claims of `text` the source does not support: the source must make a leadership claim with the same verb (any tense) or phrase. */
export function unsupportedLeadership(text: string, source: string): string[] {
  const src = leadershipClaims(source);
  const srcStems = new Set(src.map((c) => stem(c.verb.split(" ")[0]!)));
  const srcText = ` ${foldText(normalizeFacts(source))} `;
  // led ↔ lead, ran ↔ run: irregular past forms.
  const base = (v: string) => ({ led: "lead", ran: "run", oversaw: "oversee" })[v] ?? v;
  return leadershipClaims(text)
    .filter((c) => !(srcStems.has(stem(base(c.verb.split(" ")[0]!))) || srcStems.has(stem(c.verb.split(" ")[0]!)) || (c.verb.includes(" ") && srcText.includes(` ${c.verb} `))))
    .map((c) => c.text);
}

/** Degrees, certifications, seniority and praise named in `text` that the source does not (folded words). */
export function unsupportedCredentialsAndSeniority(text: string, source: string, opts: { seniorityAllowed?: string } = {}): { credentials: string[]; seniority: string[]; praise: string[] } {
  const f = foldText(normalizeFacts(text));
  const s = foldText(normalizeFacts(source));
  const sen = foldText(normalizeFacts(`${source}\n${opts.seniorityAllowed ?? ""}`));
  const missing = (words: string[], hay: string) => wordsIn(f, words).filter((w) => !hay.includes(` ${w} `));
  // Seniority: the bare roman numerals and "lead" (a verb too) are left to the title/leadership checks.
  const SEN = SENIORITY_WORDS.filter((w) => !/^(?:ii|iii|iv|lead|head|staff|expert|principal|chief|manager|director|gerente|jefe|jefa|chefe)$/.test(w));
  // Fluency words are left to the language check (a level in the CV may be written as "C1", not "fluent").
  return { credentials: missing([...DEGREE_WORDS, ...CERT_WORDS], s), seniority: missing(SEN, sen), praise: missing(PRAISE_WORDS, s) };
}
