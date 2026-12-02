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
  "led|lead|leading|leader|leadership|managed|manage|managing|manages|management of|supervised|supervising|supervisor|oversaw|oversee|overseeing|headed|heading the|ran the|ran a|running the|run the|coordinated|coordinating|coordinator|directed|directing|in charge|spearheaded|spearheading|orchestrated|owned the|mentored|liderou|liderei|liderar|liderando|lideranca|lider|gerente|geriu|gerir|geri|chefe|chefiou|chefiei|coordenei|coordenou|coordenar|coordenador|coordenadora|coordenacao|dirigi|dirigiu|dirigir|supervisionei|supervisionou|responsavel por|responsavel pela|responsavel pelo|responsavel pelos|responsavel pelas|encarregado|encarregada|a cargo de|a cargo del|lidero|lidere|dirigio|dirigi la|coordine|coordino|coordinador|coordinadora|responsable de|responsable del|encargado|encargada|jefe|jefa|gestiono|supervise|superviso|al frente de|a frente de",
);
export const SENIORITY_WORDS = list("senior|sr|junior lead|lead|head|expert|staff|principal|chief|manager|director|diretor|diretora|directora|gerente|jefe|jefa|chefe|especialista senior|senior specialist|specialist ii|specialist iii|level ii|level iii|ii|iii|iv");
export const NUMBER_WORDS = list(
  "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|hundreds|thousand|thousands|million|millions|billion|dozen|dozens|several dozen|" +
    "dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quatorze|quinze|dezasseis|dezesseis|dezassete|dezessete|dezoito|dezanove|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|centenas|mil|milhares|milhao|milhoes|dezenas|duzentos|trezentos|quinhentos|" +
    "cuatro|siete|ocho|nueve|diez|doce|trece|catorce|dieciseis|diecisiete|dieciocho|diecinueve|veinte|treinta|cuarenta|cincuenta|sesenta|ochenta|cien|ciento|cientos|centenares|millon|millones|decenas|docena|docenas|doscientos|trescientos|quinientos",
);

/** Common SaaS, tools and concepts (single and multi-word) the ESCO labels do not cover well. */
export const CURATED_TOOLS = list(
  "google sheets|google docs|google drive|google slides|google workspace|google analytics|google ads|gmail|slack|zoom|microsoft teams|skype|excel|powerpoint|outlook|office 365|microsoft 365|notion|jira|confluence|trello|asana|clickup|airtable|zapier|hubspot|salesforce|zendesk|freshdesk|intercom|gorgias|shopify|wordpress|wix|squarespace|webflow|canva|figma|sketch|photoshop|illustrator|indesign|premiere|after effects|lightroom|davinci resolve|final cut|chatgpt|copilot|midjourney|label studio|labelbox|cvat|prodigy|python|java|javascript|typescript|sql|rust|ruby|php|kotlin|swift|scala|bash|html|css|react|angular|vue|django|flask|node|docker|kubernetes|terraform|aws|azure|gcp|linux|git|github|gitlab|tableau|power bi|looker|metabase|spss|stata|matlab|sap|oracle|quickbooks|xero|primavera|autocad|revit|solidworks|" +
    "machine learning|deep learning|artificial intelligence|data annotation|data labeling|data labelling|data analysis|data science|data entry|prompt engineering|natural language processing|nlp|computer vision|llm|large language models|rlhf|reinforcement learning|neural networks|seo|sem|crm|erp|agile|scrum|kanban|lean|six sigma|ux|ui|ux design|ui design|qa|quality assurance|devops|ci cd|api|rest api|etl|big data|blockchain|cybersecurity",
);

let escoCache: string[] | null = null;
/** Multi-word ESCO skill labels (2–4 words, folded), loaded once. Empty when the data file is missing (tests in other repos). */
export function escoSkillPhrases(): string[] {
  if (escoCache) return escoCache;
  const out = new Set<string>();
  try {
    const raw = JSON.parse(gunzipSync(readFileSync(join(process.cwd(), "data", "esco-derived", "esco.json.gz"))).toString("utf8")) as { skills: (string | null)[][] };
    for (const s of raw.skills) {
      for (const field of s.slice(2)) {
        for (const label of String(field ?? "").split("|")) {
          const f = foldText(label).trim();
          const n = f.split(" ").length;
          if (n >= 2 && n <= 4 && f.length >= 6 && f.length <= 40) out.add(f);
        }
      }
    }
  } catch {
    /* no data file: curated list only */
  }
  escoCache = [...out];
  return escoCache;
}

/** Whole-word phrase occurrences of `words` in folded text. */
export function wordsIn(folded: string, words: string[]): string[] {
  return words.filter((w) => folded.includes(` ${w} `));
}
