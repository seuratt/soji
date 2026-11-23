/** Conservative text signals, shared by scoring, bullet feedback and previews. These do not verify a claim. */
export type EvidenceKind = "outcome" | "scope" | "qualitative" | "none";
export type BulletEvidence = { kind: EvidenceKind; quantified: boolean; supported: boolean };

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const ACTIONS = new Set((
  "assess apply lead evaluate review design develop build create deliver improve reduce increase manage implement launch write produce " +
  "analyse analyze research test train mentor coordinate collaborate facilitate automate optimize optimise define direct oversee " +
  "plan negotiate publish resolve establish support maintain translate edit audit rank benchmark refine validate conduct " +
  "led built ran won grew wrote drove made took taught sold cut spent oversaw began chose kept held gave brought found got put sent " +
  "shaped spoke understood set met paid read assessora avalio avaliar aplico lidero desenvolvo crio revejo reduzo " +
  "evaluo aplico desarrollo reviso creo coordino"
).split(/\s+/));

export function opensWithAction(text: string): boolean {
  const first = fold(text.trim().replace(/^[^\p{L}]+/u, "").split(/\s+/)[0] ?? "");
  // Known present-tense verbs as well as regular past tense. No inference about seniority or ownership.
  return ACTIONS.has(first) || (/^[a-z]{3,}ed$/.test(first)) || /\p{L}{3,}(ei|ou|aste|aram|imos|ieron)$/u.test(first);
}

/** Verbs that show a supporting role, and verbs that show leading or owning. Used to keep rewrites honest and to describe scope. */
export const ASSIST_VERB = /\b(assist(?:ed|ing)?|help(?:ed|ing)?|support(?:ed|ing)?|contribut(?:ed|ing)?|collaborat(?:ed|ing)?|particip(?:ated|ating)?|join(?:ed)?|ajud\w+|apoi\w+|colabor\w+|particip\w+|auxili\w+|ayud\w+)\b/i;
export const LEAD_VERB = /\b(led|lead|leading|owned|owning|directed|headed|spearhead\w*|oversaw|managed|founded|established|drove|ran|head of|liderei|lider\w*|dirigi|geri|coorden\w+|gestion\w+|dirig\w+|fund\w+)\b/i;

const PAST_IRREGULAR = new Set("led built ran won grew wrote drove made took taught sold cut spent oversaw began chose kept held gave brought found got put sent shaped spoke understood set met paid read".split(" "));

/** Tense of the verb a bullet opens with: "past" (regular -ed or a known irregular), "present" (a known base verb), or null when unclear. */
export function openingTense(text: string): "past" | "present" | null {
  const first = fold(text.trim().replace(/^[^\p{L}]+/u, "").split(/\s+/)[0] ?? "");
  if (!first) return null;
  if (PAST_IRREGULAR.has(first) || /^[a-z]{3,}ed$/.test(first)) return "past";
  return ACTIONS.has(first) ? "present" : null;
}

const AMOUNT = "\\d+(?:[.,]\\d+)*(?:\\+)?";
const UNIT = "invoices?|students?|pupils?|learners?|orders?|meals?|papers?|publications?|hectares?|vehicles?|deliveries|shipments?|claims?|audits?|lessons?|classes|workshops?|candidates?|interviews?|leads?|deals?|accounts?|transactions?|facturas?|faturas?|alunos?|alumnos?|encomendas?|pedidos?|refei[cç][oõ]es|comidas?|patients?|notes?|records?|reports?|articles?|guides?|reviewers?|annotators?|users?|customers?|clients?|projects?|screens?|interfaces?|teams?|people|employees?|prompts?|answers?|responses?|models?|releases?|launches?|sessions?|contracts?|cases?|requests?|tickets?|tests?|hours?|minutes?|seconds?|days?|weeks?|months?|countries|markets?|endpoints?|documents?|workflows?|pacientes?|notas?|registos?|relatorios?|artigos?|guias?|avaliadores?|utilizadores?|clientes?|projetos?|equipas?|pessoas|horas?|minutos?|segundos?|dias?|semanas?|meses|paises|informes?|usuarios?|proyectos?|equipos?|personas";
const COUNT = new RegExp(`\\b(?!(?:19|20)\\d{2}\\s+(?:for|in|of|on|at|from|to|by|with|and|the|since|until)\\b)${AMOUNT}\\s+(?:[a-z]{2,}\\s+){0,2}(?:${UNIT})\\b`, "i");
/** "80 invoices per day", "200 orders per shift", "12,000 words per week": a number, one noun and a cadence, whatever the profession. */
const CADENCE = /\b\d+(?:[.,]\d+)*\+?\s+(?:[a-z]+\s+){0,2}[a-z]{3,}\s+(?:per|a|each|every|por|cada|al|en cada|en|no|in)\s+(?:la\s+)?(?:day|week|month|year|quarter|shift|class|session|sprint|dia|semana|mes|ano|turno|turma|clase|total)\b/;
const TEAM = new RegExp(`\\b(?:team|equipa|equipo|caseload)\\s+(?:of|de)\\s+${AMOUNT}\\b`, "i");
const MEASURE = /\b(uptime|availability|reliability|throughput|coverage|disponibilidade|fiabilidade|disponibilidad|errors?|accuracy|agreement|time|costs?|revenue|sales|retention|conversion|speed|latency|production|productivity|satisfaction|adoption|missed tasks|erros?|precisao|tempo|custos?|receita|vendas|retencao|conversao|velocidade|producao|produtividade|satisfacao|adocao|errores?|tiempo|ingresos|costes?)\b/;
const CHANGE = /\b(redu[cj]\w*|increas\w*|improv\w*|cut|grew|grow\w*|sav\w*|accelerat\w*|boost\w*|lower\w*|rais\w*|melhor\w*|aument\w*|diminu\w*|reduz\w*|mejor\w*|ahorr\w*)\b/;
const PERCENT = /\b\d+(?:[.,]\d+)?\s*%/;
const MONEY = /[$€£]\s*\d|\b\d[\d.,]*\s*(?:usd|eur|gbp)\b/;

export function bulletEvidence(raw: string): BulletEvidence {
  const text = fold(raw)
    .replace(/https?:\/\/\S+|\S+@\S+/g, " ")
    .replace(/\[add:[^\]]*\]/g, " ");
  // A percentage/currency needs a measured object. Product versions and numbered screens are not impact.
  const measured = text.split(/[;.!?](?:\s|$)/).some((part) => MEASURE.test(part) && (PERCENT.test(part) || MONEY.test(part)));
  const scope = COUNT.test(text) || TEAM.test(text) || CADENCE.test(text);
  const quantified = measured || scope;
  const outcome = quantified && CHANGE.test(text) && MEASURE.test(text);
  // Concrete transitions or mechanisms can be useful evidence without invented percentages.
  const qualitative = /\b(replac\w*|convert\w*|migrat\w*|substitu\w*)\b.{0,70}\b(paper|manual|legacy|papel)\b.{0,70}\b(digital|automat\w*)\b/.test(text)
    || /\b(eliminat\w*|remov\w*|automat\w*)\b.{0,50}\b(manual (data entry|reporting|checks|handover)|duplicate (records|entries)|paper[- ]based workflows?)\b/.test(text);
  const kind: EvidenceKind = outcome ? "outcome" : quantified ? "scope" : qualitative ? "qualitative" : "none";
  return { kind, quantified, supported: kind !== "none" };
}
