/**
 * AI hub titles in the words people search (SEO-14, plan §2.2): "AI training jobs for lawyers", "Vagas de IA para advogados",
 * "Treinador de IA em árabe", "Vagas de treino de IA para brasileiros". Used for the <title>, H1 and meta description of the
 * category, language and country hubs. Slugs do not change (no redirects).
 *
 * English hubs run experiment e9-hub-titles (SEO-15): variant A "AI training jobs…", variant B "AI trainer jobs…", pages split
 * by a stable hash of the hub, never by visitor, so Google always sees one title per page. PT/ES and the others have no test.
 */
import { slugBucket } from "./job-title";

export const HUB_LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"] as const;
type HubLocale = (typeof HUB_LOCALES)[number];
type Loc7 = Record<HubLocale, string>;
export type HubKind = "category" | "language" | "country";
export type HubVariant = "A" | "B";

/** The part after "AI training jobs" per field (Hindi puts it first: "वकीलों के लिए AI ट्रेनिंग जॉब"). */
export const CATEGORY_FORMS: Record<string, Loc7> = {
  "ai-safety-red-teaming": { en: "in AI safety & red teaming", pt: "em segurança de IA e red teaming", es: "en seguridad de IA y red teaming", fr: "en sécurité de l'IA et red teaming", de: "in KI-Sicherheit & Red Teaming", it: "in sicurezza dell'IA e red teaming", hi: "AI सेफ़्टी और रेड टीमिंग में" },
  legal: { en: "for lawyers", pt: "para advogados", es: "para abogados", fr: "pour avocats", de: "für Anwälte", it: "per avvocati", hi: "वकीलों के लिए" },
  "healthcare-medicine": { en: "for doctors & medical experts", pt: "para médicos e especialistas de saúde", es: "para médicos y expertos en salud", fr: "pour médecins et experts médicaux", de: "für Ärzte & medizinische Fachkräfte", it: "per medici ed esperti sanitari", hi: "डॉक्टरों और मेडिकल विशेषज्ञों के लिए" },
  "mental-health-psychology": { en: "for psychologists & therapists", pt: "para psicólogos e terapeutas", es: "para psicólogos y terapeutas", fr: "pour psychologues et thérapeutes", de: "für Psychologen & Therapeuten", it: "per psicologi e terapeuti", hi: "मनोवैज्ञानिकों और थेरेपिस्ट के लिए" },
  "finance-accounting": { en: "for accountants & finance", pt: "para contabilistas e especialistas em finanças", es: "para contadores y expertos en finanzas", fr: "pour comptables et experts en finance", de: "für Buchhalter & Finanzexperten", it: "per contabili ed esperti di finanza", hi: "अकाउंटेंट और फ़ाइनेंस विशेषज्ञों के लिए" },
  "languages-translation": { en: "for translators", pt: "para tradutores", es: "para traductores", fr: "pour traducteurs", de: "für Übersetzer", it: "per traduttori", hi: "अनुवादकों के लिए" },
  "data-collection-annotation": { en: "in data annotation", pt: "em anotação de dados", es: "en anotación de datos", fr: "en annotation de données", de: "in der Datenannotation", it: "nell'annotazione dei dati", hi: "डेटा एनोटेशन में" },
  robotics: { en: "in robotics", pt: "em robótica", es: "en robótica", fr: "en robotique", de: "in der Robotik", it: "nella robotica", hi: "रोबोटिक्स में" },
  "software-engineering": { en: "for software engineers", pt: "para engenheiros de software", es: "para ingenieros de software", fr: "pour ingénieurs logiciel", de: "für Softwareentwickler", it: "per ingegneri del software", hi: "सॉफ़्टवेयर इंजीनियरों के लिए" },
  "ai-ml-data-science": { en: "for data scientists & ML engineers", pt: "para cientistas de dados e engenheiros de ML", es: "para científicos de datos e ingenieros de ML", fr: "pour data scientists et ingénieurs ML", de: "für Data Scientists & ML-Ingenieure", it: "per data scientist e ingegneri ML", hi: "डेटा साइंटिस्ट और ML इंजीनियरों के लिए" },
  "engineering-science": { en: "for engineers & scientists", pt: "para engenheiros e cientistas", es: "para ingenieros y científicos", fr: "pour ingénieurs et scientifiques", de: "für Ingenieure & Naturwissenschaftler", it: "per ingegneri e scienziati", hi: "इंजीनियरों और वैज्ञानिकों के लिए" },
  "design-creative": { en: "for designers & creatives", pt: "para designers e criativos", es: "para diseñadores y creativos", fr: "pour designers et créatifs", de: "für Designer & Kreative", it: "per designer e creativi", hi: "डिज़ाइनरों और क्रिएटिव लोगों के लिए" },
  "writing-editing": { en: "for writers & editors", pt: "para escritores e editores", es: "para escritores y editores", fr: "pour rédacteurs et éditeurs", de: "für Autoren & Lektoren", it: "per scrittori ed editor", hi: "लेखकों और संपादकों के लिए" },
  education: { en: "for teachers", pt: "para professores", es: "para profesores", fr: "pour enseignants", de: "für Lehrkräfte", it: "per insegnanti", hi: "शिक्षकों के लिए" },
  "consulting-business": { en: "for consultants & business experts", pt: "para consultores e especialistas de negócio", es: "para consultores y expertos en negocios", fr: "pour consultants et experts métier", de: "für Berater & Business-Experten", it: "per consulenti ed esperti di business", hi: "कंसल्टेंट और बिज़नेस विशेषज्ञों के लिए" },
  "sales-marketing": { en: "for sales & marketing experts", pt: "para especialistas de vendas e marketing", es: "para expertos en ventas y marketing", fr: "pour experts en vente et marketing", de: "für Vertriebs- & Marketingexperten", it: "per esperti di vendite e marketing", hi: "सेल्स और मार्केटिंग विशेषज्ञों के लिए" },
  "recruiting-hr": { en: "for recruiters & HR", pt: "para recrutadores e RH", es: "para reclutadores y RR. HH.", fr: "pour recruteurs et RH", de: "für Recruiter & HR", it: "per recruiter e HR", hi: "रिक्रूटर और HR के लिए" },
  "defense-public-safety": { en: "for defense & public safety experts", pt: "para especialistas em defesa e segurança pública", es: "para expertos en defensa y seguridad pública", fr: "pour experts défense et sécurité publique", de: "für Verteidigungs- & Sicherheitsexperten", it: "per esperti di difesa e sicurezza pubblica", hi: "रक्षा और सार्वजनिक सुरक्षा विशेषज्ञों के लिए" },
  "admin-support": { en: "for admin & support staff", pt: "para profissionais administrativos e de apoio", es: "para profesionales administrativos y de soporte", fr: "pour profils administratifs et support", de: "für Verwaltung & Support", it: "per personale amministrativo e di supporto", hi: "एडमिन और सपोर्ट स्टाफ़ के लिए" },
  "ai-evaluator": { en: "for AI evaluators & raters", pt: "para avaliadores de IA", es: "para evaluadores de IA", fr: "pour évaluateurs d'IA", de: "für KI-Bewerter", it: "per valutatori di IA", hi: "AI इवैल्यूएटर और रेटर के लिए" },
};

/** Fields whose English title uses "AI trainer jobs" when the e9 test is off (the searched form for teachers). */
const EN_TRAINER_DEFAULT = new Set(["education"]);

/** {x} = the field tail, the language name or the country. */
const TEMPLATES: Record<HubKind, Loc7> = {
  category: { en: "{lead} {x}", pt: "Vagas de IA {x}", es: "Trabajos de IA {x}", fr: "Emplois d'entraînement IA {x}", de: "KI-Trainingsjobs {x}", it: "Lavori di addestramento IA {x}", hi: "{x} AI ट्रेनिंग जॉब" },
  language: { en: "{lead} in {x}", pt: "Treinador de IA em {x}", es: "Entrenador de IA en {x}", fr: "Entraîneur d'IA en {x}", de: "KI-Trainer-Jobs auf {x}", it: "Addestratore IA in {x}", hi: "{x} में AI ट्रेनिंग जॉब" },
  country: { en: "{lead} in {x}", pt: "Vagas de treino de IA para {x}", es: "Entrenador de IA en {x}", fr: "Emplois d'entraînement IA – {x}", de: "KI-Trainingsjobs – {x}", it: "Lavori di addestramento IA – {x}", hi: "{x} में AI ट्रेनिंग जॉब" },
};

const EN_LEAD: Record<HubVariant, string> = { A: "AI training jobs", B: "AI trainer jobs" };

/** PT country hubs name the people ("para brasileiros"), as searched. Country slug -> plural demonym (pt-PT). */
export const PT_DEMONYMS: Record<string, string> = {
  "united-states": "norte-americanos", "united-kingdom": "britânicos", canada: "canadianos", australia: "australianos", portugal: "portugueses",
  brazil: "brasileiros", spain: "espanhóis", mexico: "mexicanos", germany: "alemães", france: "franceses", italy: "italianos", india: "indianos",
  pakistan: "paquistaneses", bangladesh: "bangladeshianos", philippines: "filipinos", indonesia: "indonésios", vietnam: "vietnamitas",
  egypt: "egípcios", nigeria: "nigerianos", kenya: "quenianos", "south-africa": "sul-africanos",
};

/** English country names that read with "the" ("in the United States"). */
const EN_THE = new Set(["united-states", "united-kingdom", "philippines"]);

/** Word for "remote" in the <title> suffix: the hubs list remote roles. */
export const REMOTE_WORD: Loc7 = { en: "remote", pt: "remoto", es: "remoto", fr: "à distance", de: "remote", it: "da remoto", hi: "रिमोट" };

const isHubLocale = (l: string): l is HubLocale => (HUB_LOCALES as readonly string[]).includes(l);

/** Variant of an English hub under e9: B for the share of hubs set in the experiment while it runs, null when it is off. */
export function hubVariant(kind: HubKind, slug: string, locale: string, exp: { on: boolean; split: number } | null | undefined): HubVariant | null {
  if (locale !== "en" || !exp?.on) return null;
  return slugBucket(`${kind}/${slug}`) < exp.split ? "B" : "A";
}

/**
 * The searched form for a hub, or null when there is none (the hub keeps its old title).
 * `name`: the localised language or country name, as the page shows it. `variant`: e9 result for English (null = test off).
 */
export function hubSearchForm(kind: HubKind, slug: string, locale: string, name: string, variant: HubVariant | null = null): string | null {
  const l: HubLocale = isHubLocale(locale) ? locale : "en";
  let x: string;
  if (kind === "category") {
    const forms = CATEGORY_FORMS[slug];
    if (!forms) return null;
    x = forms[l];
  } else if (kind === "language") {
    // Language names are lower case inside a sentence in PT/ES/FR/IT; English and German keep the capital.
    x = ["pt", "es", "fr", "it"].includes(l) ? name.toLocaleLowerCase(l) : name;
  } else {
    x = l === "pt" ? PT_DEMONYMS[slug] ?? name : l === "en" && EN_THE.has(slug) ? `the ${name}` : name;
  }
  const lead = EN_LEAD[variant ?? (kind === "category" && EN_TRAINER_DEFAULT.has(slug) ? "B" : "A")];
  return TEMPLATES[kind][l].replace("{lead}", lead).replace("{x}", x);
}

/** <title> of a hub with a searched form: "AI training jobs for lawyers (remote)". */
export const hubTitle = (form: string, locale: string) => `${form} (${REMOTE_WORD[isHubLocale(locale) ? locale : "en"]})`;
