/**
 * Part 2 of SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (Pedro, 16/12): in place of the AI-tailored CV per job, a rule-based list of
 * "O que esta vaga pede e o teu CV não mostra". No AI, no guessing: an item appears only when the ad names it in plain words
 * (a tool or skill from the list below, a language, a number of years) and the CV text does not show it. The person then
 * adds it in CV Studio (base CV or a version). Pure: no database, no clock of its own.
 */

export type ChecklistItem =
  | { k: "skill"; label: string }
  | { k: "language"; code: string }
  | { k: "years"; years: number; cvYears: number | null };

export type ChecklistCv = {
  /** Every word of the CV the person applies with (headline, summary, skills, roles, bullets, certifications). */
  text: string;
  /** Language codes the CV or the profile shows (ISO 639-1). */
  languages: string[];
  /** Months of work the CV shows (cv-deduce `workMonths`), null when unknown. */
  months: number | null;
};

export type ChecklistJob = {
  title: string;
  /** The ad's text (any language). */
  text: string;
  /** Language codes the ad's facets list (besides English). */
  languages: string[];
};

export const CHECKLIST_MAX = 6;

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Tools and skills recruiters write the same way in every language. Each entry: label shown, then the patterns (folded,
 * whole words) that count as the CV showing it. Kept to names that are unambiguous on their own.
 */
const SKILLS: [string, RegExp][] = [
  ...(
    [
      ["Excel", "excel"], ["Google Sheets", "google sheets|sheets"], ["Power BI", "power ?bi"], ["Tableau", "tableau"], ["Looker", "looker"],
      ["SQL", "sql|postgres(?:ql)?|mysql"], ["Python", "python"], ["JavaScript", "javascript|js"], ["TypeScript", "typescript|ts"], ["React", "react(?:\\.js|js)?"],
      ["Node.js", "node(?:\\.js|js)?"], ["Java", "java"], ["C#", "c#|\\.net|dotnet"], ["PHP", "php"], ["Go", "golang"], ["Ruby", "ruby"], ["Kotlin", "kotlin"], ["Swift", "swift"],
      ["AWS", "aws|amazon web services"], ["Azure", "azure"], ["Google Cloud", "gcp|google cloud"], ["Docker", "docker"], ["Kubernetes", "kubernetes|k8s"], ["Git", "git|github|gitlab"],
      ["Figma", "figma"], ["Sketch", "sketch"], ["Adobe Photoshop", "photoshop"], ["Adobe Illustrator", "illustrator"], ["InDesign", "indesign"], ["Premiere Pro", "premiere"], ["After Effects", "after effects"],
      ["Canva", "canva"], ["AutoCAD", "autocad"], ["Revit", "revit"], ["SolidWorks", "solidworks"], ["MATLAB", "matlab"],
      ["Salesforce", "salesforce"], ["HubSpot", "hubspot"], ["Zendesk", "zendesk"], ["Intercom", "intercom"], ["Freshdesk", "freshdesk"], ["Jira", "jira"], ["Confluence", "confluence"],
      ["Notion", "notion"], ["Asana", "asana"], ["Trello", "trello"], ["Slack", "slack"], ["SAP", "sap"], ["Primavera", "primavera"], ["QuickBooks", "quickbooks"], ["Xero", "xero"],
      ["Shopify", "shopify"], ["WordPress", "wordpress"], ["Google Analytics", "google analytics|ga4"], ["Google Ads", "google ads|adwords"], ["Meta Ads", "meta ads|facebook ads"], ["SEO", "seo"],
      ["Mailchimp", "mailchimp"], ["Klaviyo", "klaviyo"], ["Agile / Scrum", "agile|scrum|kanban"], ["Machine learning", "machine learning|ml"], ["Data annotation", "data annotation|annotation|labell?ing"],
      ["RLHF", "rlhf"], ["Prompt engineering", "prompt(?:ing| engineering| writing)"], ["Transcription", "transcription|transcricao|transcripcion"], ["Translation", "translation|traducao|traduccion"],
      ["Proofreading", "proofreading|revisao de texto|correccion"], ["Copywriting", "copywriting"], ["Customer support", "customer (?:support|service)|apoio ao cliente|atencion al cliente"],
      ["Project management", "project management|gestao de projetos|gestion de proyectos"], ["PMP", "pmp"], ["Six Sigma", "six sigma|lean"],
      ["Driving licence", "driving licen[cs]e|driver'?s licen[cs]e|carta de conducao|carnet de conducir|permis de conduire|fuhrerschein"],
      ["IFRS", "ifrs"], ["Bookkeeping", "bookkeeping|contabilidade|contabilidad"], ["Payroll", "payroll|processamento salarial|nominas"],
      ["CRM", "crm"], ["ERP", "erp"], ["UX research", "ux research|user research"], ["Prototyping", "prototyp\\w*|prototipagem|prototipado"], ["Design systems", "design systems?"],
    ] as [string, string][]
  ).map(([label, re]): [string, RegExp] => [label, new RegExp(`(?:^|[^a-z0-9+#.])(?:${re})(?=$|[^a-z0-9+#])`)]),
];

/** Language names (folded) per code, in the languages the ads come in, to find "fluent German" / "alemão fluente". */
const LANGUAGE_NAMES: Record<string, string[]> = {
  pt: ["portuguese", "portugues", "portugais", "portugiesisch", "portoghese"],
  es: ["spanish", "espanhol", "espanol", "castellano", "espagnol", "spanisch", "spagnolo"],
  fr: ["french", "frances", "francais", "franzosisch", "francese"],
  de: ["german", "alemao", "aleman", "allemand", "deutsch", "tedesco"],
  it: ["italian", "italiano", "italien", "italienisch"],
  nl: ["dutch", "holandes", "neerlandes", "neerlandais", "niederlandisch", "olandese"],
  pl: ["polish", "polaco", "polonais", "polnisch", "polacco"],
  ja: ["japanese", "japones", "japonais", "japanisch", "giapponese"],
  zh: ["chinese", "mandarin", "chines", "chino", "chinois", "chinesisch", "cinese"],
  ar: ["arabic", "arabe", "arabisch", "arabo"],
  hi: ["hindi"],
  ru: ["russian", "russo", "ruso", "russe", "russisch"],
  tr: ["turkish", "turco", "turc", "turkisch"],
  sv: ["swedish", "sueco", "suedois", "schwedisch", "svedese"],
  ko: ["korean", "coreano", "coreen", "koreanisch"],
  en: ["english", "ingles", "anglais", "englisch", "inglese"],
};
/** Words next to a language name that make it a requirement, not just a mention ("German market"). */
const LEVEL_NEAR = /(fluent|fluency|native|proficien\w*|business[- ]level|advanced|c1|c2|b2|fluente|nativo|nativa|fluido|fluida|avancado|avanzado|courant|bilingue|bilingual|flie[sß]end|verhandlungssicher|madrelingua|speak|speaking|written and spoken|falar|hablar|dominio|dominio de)/;

/** "3+ years", "mínimo de 5 anos", "al menos 2 años", "5 ans d'expérience", "3 Jahre Erfahrung". */
const YEARS_RE = /(?:^|[^0-9])(\d{1,2})\s*(?:\+|-\s*\d{1,2})?\s*(?:years?|yrs?|anos?|anos|años|ans|jahre|anni)\b(?:\s+(?:of\s+)?(?:\w+\s+){0,3}?(?:experience|experiencia|experiência|expérience|experience|erfahrung|esperienza|professional|work|working|relevant|hands-on|de\s+experiencia|de\s+experiência|d'expérience))/g;

/** Years the ad asks for: the largest plain number 1–15 next to an experience word. Null when it names none. */
export function yearsAsked(text: string): number | null {
  const f = text.toLowerCase();
  let best: number | null = null;
  for (const m of f.matchAll(YEARS_RE)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 15 && (best === null || n > best)) best = n;
  }
  return best;
}

/** Languages the ad asks for in its words ("fluent German"), besides the facets. */
export function languagesAsked(text: string): string[] {
  const f = fold(text);
  const out: string[] = [];
  for (const [code, names] of Object.entries(LANGUAGE_NAMES)) {
    if (code === "en") continue;
    for (const n of names) {
      const re = new RegExp(`(?:^|[^a-z])${n}(?=$|[^a-z])`, "g");
      for (const m of f.matchAll(re)) {
        const near = f.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + n.length + 40);
        if (LEVEL_NEAR.test(near)) {
          out.push(code);
          break;
        }
      }
      if (out.includes(code)) break;
    }
  }
  return out;
}

/** The CV shows a language: its code in `languages`, or its name in the CV text. */
const cvHasLanguage = (cv: ChecklistCv, code: string) => cv.languages.includes(code) || (LANGUAGE_NAMES[code] ?? []).some((n) => new RegExp(`(?:^|[^a-z])${n}(?=$|[^a-z])`).test(fold(cv.text)));

/** Skills of the list the ad names (title + text), in the ad's order of first mention. */
export function skillsAsked(job: Pick<ChecklistJob, "title" | "text">): string[] {
  const f = fold(`${job.title}\n${job.text}`);
  return SKILLS.map(([label, re]) => ({ label, at: f.search(re) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.label);
}

/** What the ad asks and the CV does not show: languages first, then years, then skills; at most CHECKLIST_MAX. */
export function cvChecklist(job: ChecklistJob, cv: ChecklistCv): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const langs = [...new Set([...job.languages.filter((c) => c && c !== "en"), ...languagesAsked(`${job.title}\n${job.text}`)])];
  for (const code of langs) if (!cvHasLanguage(cv, code)) items.push({ k: "language", code });
  const years = yearsAsked(job.text);
  const cvYears = cv.months === null ? null : Math.floor(cv.months / 12);
  if (years !== null && (cvYears === null || cvYears < years)) items.push({ k: "years", years, cvYears });
  const text = fold(cv.text);
  for (const label of skillsAsked(job)) {
    const re = SKILLS.find(([l]) => l === label)![1];
    if (!re.test(text)) items.push({ k: "skill", label });
  }
  return items.slice(0, CHECKLIST_MAX);
}

/** All the words of a CV document, for `ChecklistCv.text`. */
export function cvDocText(doc: {
  headline?: string; summary?: string; skills?: string[]; certifications?: string[];
  experience?: { title?: string; company?: string; bullets?: string[] }[];
  education?: { institution?: string; degree?: string }[];
  languages?: { language?: string; level?: string }[];
}): string {
  return [
    doc.headline, doc.summary, ...(doc.skills ?? []), ...(doc.certifications ?? []),
    ...(doc.experience ?? []).flatMap((e) => [e.title, e.company, ...(e.bullets ?? [])]),
    ...(doc.education ?? []).flatMap((e) => [e.institution, e.degree]),
    ...(doc.languages ?? []).flatMap((l) => [l.language, l.level]),
  ].filter(Boolean).join("\n");
}
