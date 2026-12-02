import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

/**
 * APP-556 round 2 (R2-I1) · the fact vocabulary the CREATE validator checks against the person's answers. Server only.
 * - normalise: NFKC (full-width letters/digits), Cyrillic/Greek look-alikes → Latin, Arabic-Indic and Persian digits →
 *   ASCII, so "Lеd" (Cyrillic е), "１０００" and "٣٠٠٠" are read as "Led", "1000" and "3000";
 * - word lists (EN/PT/ES): languages and fluency adjectives, degrees, certifications/awards, leadership verbs, seniority
 *   titles, number words and quantity words;
 * - tools and skills: a curated list of common SaaS/tools/concepts plus the multi-word skill labels of the ESCO data we ship
 *   (data/esco-derived/esco.json.gz, CC BY 4.0; preferred and alternative labels in PT/EN/ES).
 */

const CONFUSABLES: Record<string, string> = {
  // Cyrillic
  а: "a", в: "b", е: "e", ё: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", і: "i", ј: "j", ѕ: "s", ԁ: "d", ӏ: "l",
  А: "A", В: "B", Е: "E", К: "K", М: "M", Н: "H", О: "O", Р: "P", С: "C", Т: "T", У: "Y", Х: "X", І: "I", Ј: "J", Ѕ: "S",
  // Greek
  α: "a", β: "b", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x", ω: "w",
  Α: "A", Β: "B", Ε: "E", Ζ: "Z", Η: "H", Ι: "I", Κ: "K", Μ: "M", Ν: "N", Ο: "O", Ρ: "P", Τ: "T", Υ: "Y", Χ: "X",
};
const CONFUSABLE_RE = new RegExp(`[${Object.keys(CONFUSABLES).join("")}]`, "g");

/** NFKC + look-alikes + non-ASCII decimal digits → the plain form the checks compare. */
export function normalizeFacts(s: string): string {
  return s
    .normalize("NFKC")
    .replace(CONFUSABLE_RE, (c) => CONFUSABLES[c] ?? c)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

/** A word mixing Latin with Cyrillic or Greek letters (after NFKC): a disguise, never ordinary CV text. */
export const hasMixedScript = (s: string) => s.normalize("NFKC").split(/[^\p{L}]+/u).some((w) => /\p{Script=Latin}/u.test(w) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(w));

const fold = (s: string) => normalizeFacts(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** " word word " form: lower case, no accents, punctuation as spaces (keeps + # . inside tokens like C++, C#, Node.js). */
export const foldText = (s: string) => ` ${fold(s).replace(/[^\p{L}\p{N}+#]+/gu, " ").replace(/\s+/g, " ").trim()} `;

const list = (s: string) => s.split("|").map((w) => w.trim()).filter(Boolean);

export const LANGUAGE_WORDS = list(
  "english|ingles|portuguese|portugues|spanish|espanhol|espanol|castellano|castelhano|french|frances|german|alemao|aleman|italian|italiano|dutch|holandes|neerlandes|flemish|chinese|mandarin|mandarim|chines|chino|cantonese|cantones|japanese|japones|korean|coreano|arabic|arabe|russian|russo|ruso|hindi|urdu|bengali|polish|polaco|turkish|turco|catalan|catalao|galician|galego|gallego|basque|basco|euskera|romanian|romeno|rumano|greek|grego|griego|swedish|sueco|norwegian|noruegues|noruego|danish|dinamarques|danes|finnish|finlandes|ukrainian|ucraniano|czech|checo|hungarian|hungaro|hebrew|hebraico|hebreo|persian|farsi|persa|swahili|suaili|tagalog|filipino|indonesian|indonesio|malay|malaio|vietnamese|vietnamita|thai|tailandes|creole|crioulo|criollo|latin|latim|latin|esperanto|libras|lgp|lse",
);
export const FLUENCY_WORDS = list(
  "fluent|fluently|fluency|bilingual|trilingual|multilingual|polyglot|native speaker|native|mother tongue|fluente|fluencia|bilingue|trilingue|multilingue|poliglota|nativo|nativa|lingua materna|fluido|fluida|lengua materna|nivel nativo|proficient in",
);
export const DEGREE_WORDS = list(
  "master|masters|master s|mestrado|mestre|maestria|maestro en|master en|licenciatura|licenciado|licenciada|bachelor|bachelors|bachelor s|bsc|b sc|msc|m sc|mba|phd|ph d|doctorate|doctoral|doutoramento|doutorado|doutora|doctorado|doctor en|postgraduate|post graduate|pos graduacao|posgrado|pos grado|postgrado|grado en|degree|diploma|diplomado|associate degree|tecnico superior|ctesp",
);
export const CERT_WORDS = list("certified|certification|certificate|certificado|certificada|certificacao|certificacion|accredited|acreditado|acreditada|acreditacion|award|awarded|premio|premiado|premiada|won|winner|vencedor|vencedora|ganador|ganadora|employee of the month");
export const LEADERSHIP_WORDS = list(
  "lideraste|lideras|lideravas|chefiaste|chefias|geriste|geres|coordenaste|coordenas|dirigiste|diriges|supervisionaste|lideraste|lideraron|lideró|gestionaste|gestionas|coordinaste|coordinas|dirigiste|supervisaste|led|lead|leading|leader|leadership|managed|manage|managing|manages|management of|supervised|supervising|supervisor|oversaw|oversee|overseeing|headed|heading the|ran the|ran a|running the|run the|coordinated|coordinating|coordinator|directed|directing|in charge|spearheaded|spearheading|orchestrated|owned the|mentored|liderou|liderei|liderar|liderando|lideranca|lider|gerente|geriu|gerir|geri|chefe|chefiou|chefiei|coordenei|coordenou|coordenar|coordenador|coordenadora|coordenacao|dirigi|dirigiu|dirigir|supervisionei|supervisionou|responsavel por|responsavel pela|responsavel pelo|responsavel pelos|responsavel pelas|encarregado|encarregada|a cargo de|a cargo del|lidero|lidere|dirigio|dirigi la|coordine|coordino|coordinador|coordinadora|responsable de|responsable del|encargado|encargada|jefe|jefa|gestiono|supervise|superviso|al frente de|a frente de",
);
export const SENIORITY_WORDS = list("senior|sr|junior lead|lead|head|expert|staff|principal|chief|manager|director|diretor|diretora|directora|gerente|jefe|jefa|chefe|especialista senior|senior specialist|specialist ii|specialist iii|level ii|level iii|ii|iii|iv");
export const NUMBER_WORDS = list(
  "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|hundreds|thousand|thousands|million|millions|billion|dozen|dozens|several dozen|" +
    "dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quatorze|quinze|dezasseis|dezesseis|dezassete|dezessete|dezoito|dezanove|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|centenas|mil|milhares|milhao|milhoes|dezenas|duzentos|trezentos|quinhentos|" +
    "cuatro|siete|ocho|nueve|diez|doce|trece|catorce|dieciseis|diecisiete|dieciocho|diecinueve|veinte|treinta|cuarenta|cincuenta|sesenta|ochenta|cien|ciento|cientos|centenares|millon|millones|decenas|docena|docenas|doscientos|trescientos|quinientos",
);

/** Common SaaS, tools and concepts (single and multi-word) the ESCO labels do not cover well. */
export const CURATED_TOOLS = list(
  "selenium|cypress|playwright|puppeteer|jest|mocha|pytest|junit|postman|insomnia|swagger|grafana|kibana|prometheus|splunk|elasticsearch|logstash|sentry|new relic|pagerduty|mailchimp|klaviyo|sendgrid|brevo|activecampaign|marketo|pardot|semrush|ahrefs|moz|hotjar|mixpanel|amplitude|segment|optimizely|pandas|numpy|scipy|matplotlib|seaborn|scikit-learn|sklearn|keras|xgboost|langchain|hugging face|huggingface|jupyter|colab|airflow|dbt|kafka|redis|rabbitmq|graphql|nextjs|next.js|nuxt|svelte|tailwind|bootstrap|jquery|webpack|vite|babel|typescript|flutter|react native|xamarin|unity|unreal|blender|maya|cinema 4d|premiere pro|audition|final cut pro|logic pro|ableton|pro tools|obs|loom|miro|mural|lucidchart|visio|balsamiq|invision|zeplin|framer|procreate|capcut|vegas|quickbooks|sage|primavera|phc|moloni|toconline|holded|a3|contaplus|sap fi|sap mm|netsuite|dynamics|odoo|zoho|pipedrive|freshsales|close|outreach|salesloft|gong|lemlist|apollo|calendly|docusign|dropbox|box|onedrive|sharepoint|google meet|webex|teamviewer|anydesk|jira service management|servicenow|zendesk|freshdesk|helpscout|help scout|kustomer|front|livechat|tidio|crisp|aircall|talkdesk|five9|genesys|avaya|ringcentral|twilio|vonage|nice|tableau|qlik|looker studio|data studio|bigquery|redshift|snowflake|databricks|power automate|power apps|uipath|automation anywhere|blue prism|ms project|smartsheet|basecamp|wrike|teamwork|harvest|toggl|deel|remote.com|gusto|workday|bamboohr|personio|greenhouse|lever|ashby|indeed|linkedin recruiter|" +
    "google sheets|google docs|google drive|google slides|google workspace|google analytics|google ads|gmail|slack|zoom|microsoft teams|skype|excel|powerpoint|outlook|office 365|microsoft 365|notion|jira|confluence|trello|asana|clickup|airtable|zapier|hubspot|salesforce|zendesk|freshdesk|intercom|gorgias|shopify|wordpress|wix|squarespace|webflow|canva|figma|sketch|photoshop|illustrator|indesign|premiere|after effects|lightroom|davinci resolve|final cut|chatgpt|copilot|midjourney|label studio|labelbox|cvat|prodigy|python|java|javascript|typescript|sql|rust|ruby|php|kotlin|swift|scala|bash|html|css|react|angular|vue|django|flask|node|docker|kubernetes|terraform|aws|azure|gcp|linux|git|github|gitlab|tableau|power bi|looker|metabase|spss|stata|matlab|sap|oracle|quickbooks|xero|primavera|autocad|revit|solidworks|" +
    "machine learning|deep learning|artificial intelligence|data annotation|data labeling|data labelling|data analysis|data science|data entry|prompt engineering|natural language processing|nlp|computer vision|llm|large language models|rlhf|reinforcement learning|neural networks|seo|sem|crm|erp|agile|scrum|kanban|lean|six sigma|ux|ui|ux design|ui design|qa|quality assurance|devops|ci cd|api|rest api|etl|big data|blockchain|cybersecurity",
);

let escoCache: string[] | null = null;
/** Multi-word ESCO skill labels (2–4 words, folded), loaded once. Empty when the data file is missing (tests in other repos). */
let escoConcept: Map<string, number> | null = null;
let escoMissing = false;
/** False when the ESCO file could not be loaded (then lowercase words are always treated as ordinary words). */
export function escoLoaded(): boolean {
  loadEsco();
  return !escoMissing;
}
const escoLabels: string[][] = [];
let escoVocab: Set<string> | null = null;
const escoCounts = new Map<string, number>();
function loadEsco() {
  if (escoCache) return;
  const out = new Set<string>();
  escoConcept = new Map();
  escoVocab = new Set();
  try {
    const raw = JSON.parse(gunzipSync(readFileSync(join(process.cwd(), "data", "esco-derived", "esco.json.gz"))).toString("utf8")) as { skills: (string | null)[][]; occupations?: (string | null)[][] };
    raw.skills.forEach((s, idx) => {
      const labels: string[] = [];
      for (const field of s.slice(2)) {
        for (const label of String(field ?? "").split("|")) {
          const f = foldText(label).trim();
          if (!f) continue;
          for (const w of new Set(f.split(" "))) {
            escoVocab!.add(w);
            escoCounts.set(w, (escoCounts.get(w) ?? 0) + 1);
          }
          const n = f.split(" ").length;
          if (n >= 2 && n <= 4 && f.length >= 6 && f.length <= 40) {
            out.add(f);
            labels.push(f);
            if (!escoConcept!.has(f)) escoConcept!.set(f, idx);
          }
        }
      }
      escoLabels[idx] = labels;
    });
    for (const o of raw.occupations ?? []) for (const field of o.slice(2)) for (const w of new Set(foldText(String(field ?? "")).trim().split(" "))) {
      if (!w) continue;
      escoVocab!.add(w);
      escoCounts.set(w, (escoCounts.get(w) ?? 0) + 1);
    }
  } catch (e) {
    // R5-M3 · fail closed: say so in the log; callers then treat every lowercase word as ordinary (never an organisation).
    escoMissing = true;
    console.error("[ai] ESCO data not loaded (data/esco-derived/esco.json.gz): skill and vocabulary checks run on the curated lists only.", e instanceof Error ? e.message : e);
  }
  escoCache = [...out];
}
/** Multi-word ESCO skill labels (2–4 words, folded), loaded once. Empty when the data file is missing. */
export function escoSkillPhrases(): string[] {
  loadEsco();
  return escoCache!;
}
/** The other labels (PT/EN/ES, alternatives) of the ESCO concept a phrase belongs to: a translation counts as the same skill. */
export function escoSiblings(phrase: string): string[] {
  loadEsco();
  const idx = escoConcept!.get(phrase);
  return idx === undefined ? [] : escoLabels[idx] ?? [];
}
/** Every word used in ESCO labels (PT/EN/ES): a rough dictionary of ordinary words. */
/**
 * R10 · how many ESCO labels/occupation fields use a word. A word used once or twice in all of ESCO ("ressonar") is not
 * dictionary-common for names: in an employment span it is distinctive.
 */
export function escoWordCount(w: string): number {
  loadEsco();
  return escoCounts.get(w) ?? 0;
}
export function escoVocabulary(): Set<string> {
  loadEsco();
  return escoVocab!;
}

/** Whole-word phrase occurrences of `words` in folded text. */
export function wordsIn(folded: string, words: string[]): string[] {
  return words.filter((w) => folded.includes(` ${w} `));
}

// ---------------------------------------------------------------------------------------------------------------------
// R3-I1 · novelty check: every content word of the created CV's prose must come from the answers. Ban lists can never be
// complete ("seasoned", "selenium", "in half" …); this catches what they miss. Light PT/EN/ES stemming, then a 6-letter
// prefix compare. Allowed without support: function words, neutral action verbs/nouns, section-heading words.
// ---------------------------------------------------------------------------------------------------------------------
const set = (s: string) => new Set(list(s).map((w) => fold(w)));
export const FUNCTION_WORDS = set(
  "the|and|with|for|from|into|onto|over|under|about|that|this|these|those|their|them|they|which|while|when|where|also|each|every|more|most|than|then|such|both|other|others|across|within|without|through|during|using|based|including|between|after|before|until|since|will|would|have|has|had|been|being|were|was|are|its|our|your|some|many|much|very|well|just|only|same|into|upon|onto|whom|whose|what|who|how|why|there|here|still|even|ever|often|again|already|always|around|along|against|among|toward|towards|via|plus|able|available|" +
    "para|com|sem|pelo|pela|pelos|pelas|como|onde|quando|entre|sobre|desde|até|cada|todo|toda|todos|todas|outro|outra|outros|outras|mais|menos|também|este|esta|estes|estas|esse|essa|esses|essas|isso|isto|aquele|aquela|umas|uns|numa|nuns|numas|seu|sua|seus|suas|muito|muita|muitos|muitas|através|durante|segundo|conforme|ainda|sempre|onde|qual|quais|porque|pois|assim|então|depois|antes|junto|cerca|além|" +
    "con|sin|por|donde|cuando|hasta|otro|otra|otros|otras|más|también|estos|estas|ese|esa|esos|esas|eso|esto|aquel|aquella|unas|unos|del|los|las|sus|muy|través|según|todavía|siempre|cual|cuales|porque|pues|así|entonces|después|antes|junto|además",
);
export const NEUTRAL_WORDS = set(
  "annotated|annotating|annotation|annotations|labelled|labeled|labelling|labeling|reviewed|reviewing|review|reviews|rated|rating|ratings|wrote|written|writing|supported|supporting|support|handled|handling|prepared|preparing|organised|organized|organising|organizing|helped|helping|worked|working|work|assisted|assisting|checked|checking|evaluated|evaluating|evaluation|assessed|assessing|tested|testing|created|creating|delivered|delivering|maintained|used|using|applied|applying|followed|following|completed|completing|provided|providing|performed|responded|answered|processed|processing|updated|updating|documented|documenting|collaborated|collaborating|communicated|ensured|ensuring|contributed|participated|carried|responsible|tasks|task|daily|weekly|monthly|regular|regularly|accurate|accurately|clear|clearly|quality|detail|details|consistent|consistently|experience|experienced|background|strong|solid|skills|skill|ability|knowledge|focus|focused|including|various|different|several|multiple|team|teams|role|roles|projects|project|work|job|tasks|people|years|year|months|month|" +
    "anotei|anotou|anotação|anotações|rotulei|rotulagem|revi|reviu|revisei|revisão|revisões|avaliei|avaliou|avaliação|avaliações|escrevi|escreveu|redigi|apoiei|apoiou|apoio|tratei|tratou|preparei|preparação|organizei|organização|ajudei|ajudou|trabalhei|trabalhou|trabalho|verifiquei|verificação|testei|criei|criação|usei|utilizei|utilização|apliquei|segui|respondi|resposta|respostas|processei|atualizei|documentei|colaborei|colaboração|participei|atendi|atendimento|assegurei|garanti|executei|realizei|efetuei|elaborei|elaboração|tarefas|tarefa|diário|diária|diariamente|semanal|semanalmente|mensal|mensalmente|regular|regularmente|rigor|rigoroso|rigorosa|qualidade|detalhe|experiência|experiente|competências|competência|conhecimento|conhecimentos|equipa|equipas|funções|função|projeto|projetos|anos|meses|pessoas|vários|várias|diversos|diversas|" +
    "anoté|etiqueté|etiquetado|revisé|revisión|evalué|evaluación|escribí|redacté|apoyé|apoyo|traté|preparé|preparación|organicé|organización|ayudé|trabajé|trabajo|verifiqué|verificación|probé|creé|creación|usé|utilicé|apliqué|seguí|respondí|respuesta|respuestas|procesé|actualicé|documenté|colaboré|colaboración|participé|atendí|atención|aseguré|garanticé|ejecuté|realicé|elaboré|elaboración|tareas|tarea|diario|diaria|semanal|mensual|calidad|detalle|experiencia|competencias|competencia|conocimiento|conocimientos|equipo|equipos|funciones|función|proyecto|proyectos|años|meses|personas|varios|varias|diversos|diversas",
);
export const HEADING_WORDS = set(
  "experience|education|skills|languages|summary|profile|professional|certifications|other|" +
    "experiência|educação|formação|competências|línguas|idiomas|resumo|perfil|profissional|certificações|outros|" +
    "experiencia|educación|formación|habilidades|idiomas|resumen|perfil|profesional|certificaciones|otros",
);
const SUFFIXES = ["ciones", "cion", "ções", "ção", "mente", "ments", "ment", "ings", "ing", "ados", "adas", "idos", "idas", "ado", "ada", "ido", "ida", "ers", "ies", "ied", "ed", "es", "er", "ly", "ar", "ir", "ei", "ou", "ió", "io", "s", "e", "a", "o", "y"];
/** Light stem: folded, one common suffix off, first 6 letters (enough to match rate/rated/rating, avaliar/avaliei/avaliação). */
export function stem(word: string): string {
  let w = fold(word);
  for (const suf of SUFFIXES) {
    if (w.length - suf.length >= 4 && w.endsWith(suf)) {
      w = w.slice(0, -suf.length);
      break;
    }
  }
  return w.slice(0, 6);
}
const contentWords = (s: string) => (normalizeFacts(s).match(/[\p{L}][\p{L}'’-]*[\p{L}]|[\p{L}]/gu) ?? []).filter((w) => w.replace(/['’-]/g, "").length >= 4);
/** Words of `prose` that the answers never use (none of them function, neutral or heading words). */
export function novelWords(prose: string, answers: string): string[] {
  const words = contentWords(answers);
  const known = new Set(words.map(stem));
  // Shared beginning of 3–5 letters (rates/rated, calibrate/calibration, atendi/atendimento).
  const prefixes = new Set(words.flatMap((w) => [3, 4, 5].map((k) => fold(w).slice(0, k))));
  const out = new Set<string>();
  for (const w of contentWords(prose)) {
    const f = fold(w);
    if (FUNCTION_WORDS.has(f) || NEUTRAL_WORDS.has(f) || HEADING_WORDS.has(f)) continue;
    if (known.has(stem(w))) continue;
    const k = Math.max(3, Math.min(5, f.replace(/['’-]/g, "").length - 1));
    if (prefixes.has(f.slice(0, k))) continue;
    out.add(w);
  }
  return [...out];
}

/** R3-I1 · praise and leadership phrases (also caught by the novelty check unless the answers use them). */
export const PRAISE_WORDS = list(
  "spearheaded|spearheading|orchestrated|reliable|hardworking|hard-working|hard working|dedicated|motivated|highly motivated|passionate|dynamic|results-driven|proactive|self-starter|go-getter|proativo|proativa|dedicado|dedicada|motivado|motivada|apaixonado|apaixonada|dinâmico|dinâmica|fiável|confiável|apasionado|apasionada|dinámico|dinámica|proactivo|proactiva|seasoned|veteran|highly experienced|deep expertise|expert|expertise|top|top performer|outstanding|exceptional|award|awarded|recognised|recognized|recognition|distinguished|renowned|accomplished|proven|took charge|guided a team|guided the team|championed|drove|trained new hires|trained new|onboarded|mentoring|reconhecido|reconhecida|premiado|premiada|destaque|reconocido|reconocida|destacado|destacada",
);
/** R3-I1 · quantity phrases without digits: they need support in the answers too. */
export const QUANTITY_PHRASES = list("in half|by half|half|double|doubled|doubling|twice|triple|tripled|threefold|tenfold|metade|para metade|dobro|duplicou|duplicar|dupliquei|triplicou|mitad|el doble|duplicó|triplicó|percent|per cent|por cento|por ciento");

/** Tool, technology and skill names: tokens shaped like one (SQL, Node.js, C++, PL-300, PowerPoint) or a known name. */
export const TECH_SHAPE = /(?<![\p{L}\p{N}])(?:[A-Z]{2,}[A-Za-z0-9]*|[A-Za-z]+[.+#][A-Za-z0-9+#]+|[A-Za-z]+\+\+|[A-Za-z]+-\d+|[a-z]+[A-Z][A-Za-z]+|[A-Z][a-z]+[A-Z][A-Za-z]*)(?![\p{L}\p{N}])/gu;
export const KNOWN_TOOLS = /\b(python|java|javascript|typescript|kotlin|swift|golang|rust|ruby|php|scala|excel|word|powerpoint|outlook|figma|sketch|photoshop|illustrator|indesign|canva|kubernetes|terraform|docker|ansible|jenkins|react|angular|vue|django|flask|spring|node|tableau|looker|salesforce|hubspot|zendesk|intercom|jira|confluence|notion|trello|asana|sap|oracle|postgres|postgresql|mysql|mongodb|snowflake|databricks|spark|hadoop|pandas|numpy|tensorflow|pytorch|aws|azure|gcp|linux|git|github|gitlab|wordpress|shopify|quickbooks|xero|primavera|autocad|matlab|stata|spss)\b/gi;
