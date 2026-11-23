import type NSpell from "nspell";

type Dict = { aff: Uint8Array; dic: Uint8Array };
/** English and Spanish only: the Portuguese dictionary needs minutes to load, so Portuguese CVs are reported as not evaluated. */
const LOADERS: Record<string, () => Promise<{ default: Dict }>> = {
  en: () => import("dictionary-en"),
  "en-gb": () => import("dictionary-en-gb"),
  es: () => import("dictionary-es"),
};
export const SPELL_LANGS = ["en", "es"];

const cache = new Map<string, Promise<NSpell>>();
function speller(lang: string) {
  let p = cache.get(lang);
  if (!p) {
    p = Promise.all([import("nspell"), LOADERS[lang]()]).then(([ns, d]) => ns.default(d.default as never));
    cache.set(lang, p);
  }
  return p;
}

/** Terms common in CVs that general dictionaries lack. Anything written three or more times is also treated as deliberate jargon. */
const TECH = new Set("backoffice digitalisation digitisation digitalization digitization localization organization optimization prioritization figma sketch framer wireframes wireframe prototyping prototypes roadmap roadmaps backlog stakeholders stakeholder onboarding workflow workflows saas api apis backend frontend fullstack ux ui cms crm erp kpis kpi okrs agile scrum kanban devops frontend github gitlab linkedin portfolio rlhf llm llms prompts nlp annotation annotations multilingual remote async lms html css javascript typescript react python sql nosql aws gcp azure docker kubernetes seo sem cro analytics dashboards dashboard usability accessibility wcag microservices fintech healthtech edtech startups startup freelance freelancer".split(" "));

/** Words that are probably typing slips: not in the dictionary, not a name, not a term used repeatedly. A suggestion for the reader, never a verdict. */
export async function findTypos(text: string, lang: string): Promise<{ words: string[]; count: number } | null> {
  if (!SPELL_LANGS.includes(lang)) return null;
  try {
    // English CVs mix American and British spelling: a word is fine if either dictionary accepts it.
    const spellers = await Promise.all((lang === "en" ? ["en", "en-gb"] : [lang]).map(speller));
    const sp = { correct: (w: string) => spellers.some((x) => x.correct(w)) };
    // Addresses, handles and file names are not prose: any token with a dot, slash, underscore or @ inside is left out, and so are the words of the person's own name.
    const clean = text.split(/\s+/).filter((t) => !/[@/\\_]|\w\.\w/.test(t)).join(" ");
    const own = new Set(text.split("\n").slice(0, 3).join(" ").toLowerCase().match(/\p{L}{3,}/gu) ?? []);
    const seen = new Map<string, number>();
    for (const m of clean.matchAll(/\p{L}[\p{L}'’]{3,}/gu)) {
      const w = m[0].replace(/['’]s?$/i, "");
      if (w.length >= 4) seen.set(w, (seen.get(w) ?? 0) + 1);
    }
    const lower = new Map<string, number>();
    for (const [w, n] of seen) lower.set(w.toLowerCase(), (lower.get(w.toLowerCase()) ?? 0) + n);
    const bad: string[] = [];
    for (const [w] of seen) {
      if (/^\p{Lu}/u.test(w)) continue; // names, products, acronyms, sentence starts
      const lw = w.toLowerCase();
      if (own.has(lw) || TECH.has(lw) || (lower.get(lw) ?? 0) >= 3 || sp.correct(w) || sp.correct(w.replace(/’/g, "'"))) continue;
      bad.push(w);
    }
    return { words: [...new Set(bad)].slice(0, 8), count: new Set(bad).size };
  } catch {
    return null;
  }
}
