import { isAiCompany } from "@/lib/cv/ai-company";
/**
 * V9 QA I1/I4 · Area concepts: what a profession or a secondary area ("Product Designer", "Gestão de produto · avançado",
 * "Liderança de equipas", "Desenvolvimento front-end") means for the matching.
 *
 * - `label`: recognises the concept in a label typed or picked in pt, en or es (accent- and case-insensitive).
 * - `roles`: the match engine's role types the concept opens (src/lib/cv/match.ts ROLE_CATEGORIES).
 * - `title`: the job titles that really belong to the concept. A role type opened only by a concept (not chosen by the
 *   person) keeps a job only when its title matches (`roleGuards`): "Gestão de produto" opens the business category to
 *   reach Product Manager roles, but "Senior Strategic Finance Manager" (same category) stays out.
 * - `kw`: plain words for the database pre-filter of Worldwide roles (title LIKE), in the languages titles use.
 * - Leadership is a modifier, not a function: it opens no role type; it boosts lead / manager / head titles WITHIN the
 *   person's functions only.
 */
export type ConceptId =
  | "product_management" | "product_design" | "graphic_design" | "frontend" | "backend" | "fullstack" | "mobile" | "devops"
  | "security" | "qa" | "data" | "ml_ai" | "ai_training" | "project" | "operations" | "marketing" | "sales" | "support"
  | "writing" | "translation" | "hr" | "finance" | "admin" | "leadership";

type Concept = {
  id: ConceptId;
  label: RegExp;
  roles: string[];
  /** Titles that belong to the concept (folded). */
  title: RegExp;
  /** APP-551: titles that never belong to it even when `title` matches ("Mechanical Design Engineer" is not product design). */
  not?: RegExp;
  /** APP-551: titles that belong to it whatever `not` says ("Product Designer, Machine Learning"). */
  strong?: RegExp;
  /** QA I3: titles that never belong to it, not even by a strong signal ("Hardware Interaction Designer"). */
  veto?: RegExp;
  /** QA I3: weak signals do not count in an engineering title ("Software Engineer, UI Automation"), except "Design Engineer". */
  engineeringNot?: boolean;
  /** QA B2: a web / back-end word that keeps the title in the concept whatever `not` says. */
  signal?: RegExp;
  kw: string[];
};

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * APP-551 · Physical engineering and other fields that share the words "design" and "engineer" with product design and
 * software ("Mechanical Design Engineer", "Organizational Design Lead", "Principal Robotic Controls Engineer"). A person of
 * those fields still gets them by their own words (world-score phrases), never through the product / software concepts.
 *
 * QA B2: only words that name a physical or other field on their own. Ordinary words ("process", "test", "network",
 * "automation", "verification", "safety", "space", "launch", "materials") count only as the field of the role noun
 * ("Process Design Consultant", "Test Engineer", "Controls Engineer"), never as the subject of a software role ("Backend
 * Engineer, Payment Processing", "Frontend Engineer, Test Platform").
 */
const FIELD_WORDS =
  "mechanical|mecanic|electrical|electronics?|eletric|optical|optics|photonic|hardware|aeronautic|aerospace|aircraft|avionics|propulsion|" +
  "aerostructures?|structural|civil|organi[sz]ational|packaging|circuit|asic|fpga|rf|pcb|emc|reliability|interior|landscape|instructional|" +
  "curriculum|learning experience|fashion|apparel|footwear|garment|textile|outerwear|menswear|womenswear|jewel\\w*|furniture|industrial|revit|" +
  "bim|cad|drafting|piping|hvac|plumbing|mep|kitchen|floral|qpu|quantum|silicon|analog|mixed[- ]signal|embedded|firmware|thermal|antenna|" +
  "power (electronics|systems)|substation|architectural|automotive|robot|robotic|robotics|manufactur\\w*|tooling|mold|mould|composites?|" +
  "chemical|biomedical|medical device|nuclear|naval|marine|satellite|spacecraft|rocket|starship|telecom|hazardous|chiller|construction|" +
  "geotech\\w*|surveying|weapons?|munitions";
/** Ordinary words that name a field only right before the role noun ("Test Engineer", "Process Design Consultant"). */
const FIELD_BEFORE_ROLE =
  "(process|test|validation|verification|safety|controls?|network|systems|automation|launch|space|materials|power|lighting|sound|level|set|" +
  "costume|exhibit(ion)?)\\s+(design\\s+)?(engineer|designer|consultant|manager|lead|technician|specialist)";
const OTHER = new RegExp(`\\b(${FIELD_WORDS})\\b|\\b${FIELD_BEFORE_ROLE}\\b|\\b(design transfer|engineering design)\\b`);
/** Software titles outside web / product work (for the web and software concepts). */
const NOT_SOFTWARE = new RegExp(`${OTHER.source}|\\b(security engineer|machine learning|ml engineer|data (engineer|scien\\w*)|sre|devops)\\b`);
/** QA B2: a web / back-end word in the title keeps a software role whatever field words it also has. */
const WEB_SIGNAL = /\b(front[- ]?end|frontend|back[- ]?end|backend|full[- ]?stack|fullstack|web (developer|engineer)|react|javascript|typescript|node(\.js)?|python|golang|java|ruby|php|api|server[- ]side)\b/;

/**
 * "Design Engineer" is a product / front-end title only bare or after a level or a design / web word ("Senior Design
 * Engineer", "UI Design Engineer"); after any other word it is a physical field ("EMC Design Engineer", "Aerostructures
 * Design Engineer", "Product Design Engineer" in hardware).
 */
const DESIGN_ENGINEER = "(^|[(,&/:|-]\\s*|\\b(senior|sr\\.?|staff|lead|principal|founding|founder|ui|ux|web|front[- ]?end|frontend|brand|creative|software|i{1,3})\\s+)design engineer";
/** Engineering titles: "design system" or "UX" there is front-end work, not the designer's profession (QA I3). */
const ENGINEERING_TITLE = /\b(engineer|engineering|developer|programmer)\b/;
const DESIGN_ENGINEER_RX = new RegExp(DESIGN_ENGINEER);

export const CONCEPTS: Concept[] = [
  { id: "product_management", label: /\b(gest(ao|ion) de (produtos?|productos?)|gestor(a)? de produto|product (manage|owner|strateg|lead|discovery|analy)|estrategia de produc?to|\bpm\b|roadmap)/, roles: ["operations"], title: /\b(product (manager|owner|lead|director|management|ops|operations)|head of product|vp,? product|gestor(a)? de produto|\bp\.?m\.?\b)/, not: /\b(product (manager|owner|lead),? (hardware|mechanical|electrical|semiconductor|silicon))/, kw: ["product manager", "product owner", "head of product", "product lead", "gestor de produto"] },
  {
    id: "product_design",
    label: /\b(product design|design(er)? de produto|ux|ui\b|user experience|experiencia do utilizador|experiencia de usuario|interac(cao|tion|cion)|interface|usabilid|user research|service design|design system|design engineer|design lead|lider de design|lideranca de design|head of design|design manag|diret(or|ora) de design)/,
    roles: ["design"],
    // Weak signals ("designer", "design lead", "UX Designer") count only outside other fields and engineering titles; strong ones always.
    title: new RegExp(`\\b(designer|design (lead|manager|director|principal|technologist|ops|operations)|(director|vp|head|vice president),? (of )?(product |ux |user experience )?design\\b|ui\\b|(ux|ui) (designer|design|research|researcher|writer|lead|manager|director|architect)|user experience|usabil|(ux|user|design) research)|${DESIGN_ENGINEER}`),
    // Other design disciplines (graphic, brand, games, print, marketing, editorial) are graphic_design's; physical fields their own.
    not: new RegExp(`${OTHER.source}|\\b(product design engineer|engineering design|graphic|brand|motion|art director|creative director|technical designer|game|narrative|illustrat|3d|print|visual merchand|packaging|marketing|editorial|production designer)\\b`),
    strong: /\b(product designer|product design (lead|manager|director|intern|internship)|(ux|ui|ui\/ux|ux\/ui|user experience|user interface|interaction|visual|digital|web|app|mobile|service|(?<!learning )experience|conversational|content)\s*(\/\s*\w+\s*)?designer|(ux|ui) (design|research|writer|lead|manager|director)|user experience design|(ux|user|design) research|usability|head of (product )?design|(product|ux) design (team|org|lead))/,
    veto: /\b(hardware|industrial|learning experience|instructional)\b/,
    engineeringNot: true,
    kw: ["product designer", "ux designer", "ui designer", "ui/ux", "ux/ui", "design lead", "head of design", "design manager", "user research", "interaction design", "design system", "designer"],
  },
  { id: "graphic_design", label: /\b(grafic|graphic|brand|marca|motion|ilustra|illustrat|video|fotograf|photograph|criativ|creativ|game design|3d\b)/, roles: ["design"], title: /\b(designer|creative|graphic|brand|motion|illustrat|video|art director)/, not: OTHER, kw: ["graphic designer", "brand designer", "motion designer", "creative", "illustrator"] },
  {
    id: "frontend",
    label: /\b(front[- ]?end|desenvolvimento web|web develop|desarrollo web|programador web|desenvolvedor web|desarrollador web|web programm|react|javascript|typescript|html|css|vue|angular|design engineer)/,
    roles: ["software_it"],
    // "Front End of the Business" is not front-end work: the phrase needs a role noun or stands alone as one word.
    title: new RegExp(`\\b(front[- ]?end\\s*(\\/\\s*\\w+\\s*)?(developer|engineer|dev|lead|architect|programmer|specialist|platform|infrastructure|team)|frontend|full[- ]?stack|fullstack|react(?! native)|javascript|typescript|vue|angular|web (developer|engineer|programmer|designer)|ui (engineer|developer)|programador web|desenvolvedor web|wordpress|shopify|design systems?)|${DESIGN_ENGINEER}`),
    not: new RegExp(`${NOT_SOFTWARE.source}|\\b(react native|ios|android|mobile)\\b`),
    signal: WEB_SIGNAL,
    kw: ["frontend", "front-end", "front end", "full stack", "full-stack", "fullstack", "react", "web developer", "javascript", "design engineer"],
  },
  { id: "backend", label: /\b(back[- ]?end|servidor|server[- ]side|node|python|java\b|golang|api\b|apis\b|bases de dados|databases?)/, roles: ["software_it"], title: /\b(back[- ]?end|backend|server|api|platform|python|java\b|golang|node|full[- ]?stack|software (engineer|developer))/, not: NOT_SOFTWARE, signal: WEB_SIGNAL, kw: ["backend", "back-end", "back end", "software engineer", "python", "java"] },
  // "Programador web" is front-end / web (above), not every software role.
  { id: "fullstack", label: /\b(full[- ]?stack|programa(dor|cao|cion)(?! web)|desenvolv(edor|imento) de software|software (engineer|develop)|engenh(eiro|aria) de software|ingenier(o|ia) de software|tech lead|cto\b)/, roles: ["software_it"], title: /\b(software|developer|programador|desarrollador|desenvolvedor|full[- ]?stack|front[- ]?end|back[- ]?end|web (engineer|developer)|tech lead)/, not: NOT_SOFTWARE, signal: WEB_SIGNAL, kw: ["software engineer", "software developer", "full stack", "programador", "desarrollador"] },
  { id: "mobile", label: /\b(mobile|movel|movil|ios\b|android|flutter|react native|swift|kotlin)/, roles: ["software_it"], title: /\b(mobile|ios|android|flutter|react native)/, kw: ["mobile", "ios", "android", "flutter"] },
  { id: "devops", label: /\b(devops|sre\b|cloud|infraestrutura|infrastructure|infraestructura|aws|azure|kubernetes|docker|platform engineer|arquitet(o|ura) de solu)/, roles: ["software_it"], title: /\b(devops|sre|site reliability|cloud|infrastructure|platform|kubernetes|solutions architect)/, kw: ["devops", "cloud", "infrastructure", "sre", "platform engineer"] },
  { id: "security", label: /\b(seguranca|security|ciberseg|cybersec|seguridad|pentest|penetration)/, roles: ["software_it"], title: /\b(security|seguran|seguridad|cyber|pentest|soc\b)/, kw: ["security", "cyber"] },
  { id: "qa", label: /\b(\bqa\b|quality assurance|testes|testing|tester|automacao de testes|test automation|controlo de qualidade|calidad)/, roles: ["data_qa", "software_it"], title: /\b(qa|quality|test|tester|sdet)/, kw: ["qa", "quality", "tester", "test"] },
  { id: "data", label: /\b(dados|data\b|datos|analytics|analitica|analise de dados|business intelligence|\bbi\b|sql|estatistic|statistic|power bi|tableau)/, roles: ["software_it", "data_qa"], title: /\b(data|analyt|analista|bi\b|business intelligence|insights)/, kw: ["data", "analyst", "analytics", "analista"] },
  { id: "ml_ai", label: /\b(machine learning|aprendizagem automatica|aprendizaje automatico|inteligencia artificial|artificial intelligence|\bia\b|\bai\b|\bml\b|llm|deep learning|nlp|computer vision|prompt)/, roles: ["software_it"], title: /\b(machine learning|ml\b|ai\b|artificial intelligence|llm|nlp|deep learning|prompt|data scien)/, kw: ["machine learning", "ai ", "ml ", "llm"] },
  // QA I5: AI-training work by its own words (trainer, annotator, rater, evaluator), never AI engineering.
  {
    id: "ai_training",
    label: /\b(rlhf|treino de ia|treinador(a)? de ia|ai train|ai tutor|entrenamiento de ia|entrenador(a)? de ia|anotacao|anotador(a)?|annotat|anotacion|etiquetagem de dados|data label|avaliador(a)? de ia|ai evaluat|ai rater)/,
    roles: ["rlhf", "annotation"],
    // QA R2-I4: evaluator / rater / reviewer only next to an AI context ("Credit Evaluator" is not AI training).
    title: /\b(ai (trainer|tutor|rater|evaluator|reviewer|annotator|writer|data (specialist|trainer))|rlhf|anotador(a|es)?|treinador(a)? de ia|annotat\w*|label(l)?(ing|er)|data annotation|prompt writer|linguistic evaluator|search quality|ai training)\b|^(?=.*\b(ai|ia|llm|models?|search|data|dados|annotation|linguistic|response|rlhf|prompt|chatbot|generative|genai)\b).*\b(evaluat\w*|raters?|reviewers?|avaliador(a|es)?|evaluador(a|es)?)\b/,
    not: /\b(engineer|engineering|developer|scientist|architect|researcher|technical staff|(product|program|engineering) manager)\b/,
    kw: ["ai trainer", "annotator", "annotation", "labeling", "labelling", "data annotation", "evaluator", "rater", "rlhf", "ai tutor"],
  },
  { id: "project", label: /\b(gest(ao|ion) de projet|gestor(a)? de projet|project manag|program manag|scrum|agile|agil|delivery|pmo|business analys|analista de negocio)/, roles: ["operations"], title: /\b(project|program|scrum|agile|delivery|pmo|business analyst|analista de negocio)/, kw: ["project manager", "program manager", "scrum", "delivery manager"] },
  { id: "operations", label: /\b(operac(oes|iones)|operations|logistic|supply chain|cadeia de abastecimento|melhoria de processos|process improvement|lean|six sigma)/, roles: ["operations"], title: /\b(operations|ops\b|logistic|supply|process|operaciones|operacoes)/, kw: ["operations", "logistics", "supply chain"] },
  { id: "marketing", label: /\b(marketing|seo\b|sem\b|growth|redes sociais|social media|redes sociales|conteudos|contenidos|content|publicidade|publicidad|advertis|brand manager)/, roles: ["sales_marketing"], title: /\b(marketing|growth|seo|content|brand|social|community|campaign)/, kw: ["marketing", "growth", "seo", "content"] },
  { id: "sales", label: /\b(vendas|ventas|sales|comercial|business development|desenvolvimento de negocio|account (executive|manager)|negocia)/, roles: ["sales_marketing"], title: /\b(sales|account (executive|manager)|business development|bdr|sdr|comercial|vendas|ventas)/, kw: ["sales", "account executive", "business development", "comercial"] },
  { id: "support", label: /\b(apoio ao cliente|atendimento|customer (support|success|service)|soporte|suporte|helpdesk|atencion al cliente)/, roles: ["support"], // QA R2-M3: customer or user support, not engineering / purchasing / sales support.
    title: /\b(customer (support|success|service|care|experience)|user support|client (support|services?)|help ?desk|service desk|support (agent|specialist|representative|associate|advisor|team)|contact cent(er|re)|call cent(er|re)|atendimento|apoio ao cliente|soporte|atencion al cliente)/,
    not: /\b(engineer|engineering|purchasing|fabrication|sales support|technical data)\b/,
    kw: ["support", "customer success", "customer service"] },
  { id: "writing", label: /\b(escrita|redac|writ|copy|conteudo|editor|revisao de texto|proofread|jornal|journal|periodis|documenta)/, roles: ["writing"], title: /\b(writer|writing|copy|editor|content|redator|redactor|documentation)/, kw: ["writer", "copywriter", "editor", "content"] },
  { id: "translation", label: /\b(tradu(cao|ccion|tor)|translat|interpret|locali[sz]|legenda|subtit|transcri)/, roles: ["language"], title: /\b(translat|tradu|locali[sz]|interpret|linguist|subtit|transcri)/, kw: ["translator", "localization", "linguist", "tradutor"] },
  { id: "hr", label: /\b(recursos humanos|human resources|\bhr\b|recruta|recruit|recluta|talent|people (operations|partner)|gestao de talento)/, roles: ["operations"], title: /\b(recruit|talent|hr\b|human resources|people|recursos humanos|recrut|reclut)/, kw: ["recruiter", "talent", "people", "human resources"] },
  { id: "finance", label: /\b(financ|contabil|accounting|contab|fiscal|tesouraria|treasury|auditor)/, roles: [], title: /\b(accountant|accounting|contabil\w*|contador|bookkeep\w*|tax|treasury|audit\w*|controller|payroll|fp&a|financial (analyst|accountant|controller|reporting|planning)|finance (manager|analyst|director|business partner|lead))\b/, not: /\b(account (executive|manager|director|lead|development|representative)|key account|banker|advis[oe]r|crime|sales|business development|partnership)\b/, kw: ["finance", "accountant", "financial"] },
  { id: "admin", label: /\b(administra|assistente|assistant|asistente|secretar|recepc|virtual assistant)/, roles: ["admin_va"], title: /\b(assistant|assistente|asistente|admin|secretar|office\b)/, kw: ["assistant", "administrative", "office"] },
  { id: "leadership", label: /\b(lideran|leadership|liderazgo|lider\b|leader|gest(ao|ion) de (pessoas|equipas|equipos|people)|people manage|team (lead|manage)|chefia|mentor|direc(ao|cion))/, roles: [], title: /\b(lead|leader|head of|manager|director|principal|staff|chief|vp\b|chefe|gestor|jefe|responsable)/, kw: [] },
];

const BY_ID = new Map(CONCEPTS.map((c) => [c.id, c]));
export const conceptById = (id: string) => BY_ID.get(id as ConceptId);

/** Concepts recognised in a label (several can match: "Product Designer" → product_design). Leadership included. */
export function conceptsOf(label: string | null | undefined): ConceptId[] {
  if (!label) return [];
  const t = fold(label);
  const ids = CONCEPTS.filter((c) => c.label.test(t)).map((c) => c.id);
  // QA I5: "Treinador de IA" is AI-training work, not AI engineering.
  // QA R2-I2: nor general data work ("Anotação de dados" is annotation, not data engineering).
  return ids.includes("ai_training") ? ids.filter((id) => id !== "ml_ai" && id !== "data") : ids;
}

/** Role types implied by labels (leadership and finance imply none). */
export function conceptRoles(labels: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const l of labels) for (const id of conceptsOf(l)) for (const r of BY_ID.get(id)!.roles) out.add(r);
  return [...out];
}

/** APP-551 · Does a (folded) title belong to a concept? Strong signals always; the others only outside `not`. */
export function titleIn(id: ConceptId, foldedTitle: string): boolean {
  const c = BY_ID.get(id);
  if (!c) return false;
  if (c.veto?.test(foldedTitle)) return false;
  if (c.strong?.test(foldedTitle)) return true;
  if (!c.title.test(foldedTitle)) return false;
  if (c.engineeringNot && ENGINEERING_TITLE.test(foldedTitle) && !DESIGN_ENGINEER_RX.test(foldedTitle)) return false;
  return !(c.not?.test(foldedTitle) && !c.signal?.test(foldedTitle));
}

/**
 * QA I4 · Title guards for the role types opened only by concepts: role → the concepts whose titles keep a job. A role the
 * person chose explicitly (targetRoles) has no guard. An empty map when nothing was opened by a concept.
 */
export function roleGuards(labels: (string | null | undefined)[], chosenRoles: string[]): Map<string, ConceptId[]> {
  const chosen = new Set(chosenRoles);
  const guards = new Map<string, ConceptId[]>();
  for (const l of labels)
    for (const id of conceptsOf(l)) {
      const c = BY_ID.get(id)!;
      for (const r of c.roles) {
        if (chosen.has(r)) continue;
        const g = guards.get(r) ?? [];
        if (!g.includes(id)) guards.set(r, [...g, id]);
      }
    }
  return guards;
}

/** Does a job matched through `role` pass the concept guards? (No guard for that role → yes.) */
export function passesGuard(role: string | null | undefined, title: string, guards: Map<string, ConceptId[]>, company = ""): boolean {
  if (!role) return true;
  const g = guards.get(role);
  if (!g?.length) return true;
  // AI-training platforms curate their categories: an AI-training role there needs no title proof.
  if (g.includes("ai_training") && isAiCompany(company)) return true;
  const t = fold(title);
  return g.some((id) => titleIn(id, t));
}

export type WeightedLabel = {
  label: string;
  weight: number;
  /** APP-551: where the label comes from, for "Porque te serve" (profession, a sought title or a secondary area). */
  from?: "profession" | "title" | "area";
  /** The label as the person wrote it (the English ESCO label is matched too, but the person's own words are shown). */
  shown?: string;
  level?: "basic" | "mid" | "adv";
};

/** What made a title relevant: the best label (with its weight), how many concepts matched and the leadership bonus. */
export type ConceptHit = { score: number; best: WeightedLabel | null; leadership: boolean };

/** Extra points for each further concept of the person in the same title (capped): "Full Stack Engineer" for a web developer. */
const MORE_CONCEPT = 5;
const MORE_CONCEPT_MAX = 10;
const LEADERSHIP = 10;

/**
 * QA I1, retuned in APP-551 · Concept relevance of a job title for a person. Each concept of the person carries the
 * highest weight of the labels that name it (profession 40, sought titles 30, areas by level); a title scores the best
 * weight among the concepts it belongs to, plus a little for each further one (a web developer's "Full Stack" is front-end
 * and software at once, never twice the points). Leadership adds 10 only when the title is a lead / manager title AND
 * belongs to one of the person's functions. 0 = unrelated.
 */
export function conceptTitleHit(title: string, labels: WeightedLabel[]): ConceptHit {
  const t = fold(title);
  const best = new Map<ConceptId, WeightedLabel>();
  let lead = false;
  for (const l of labels)
    for (const id of conceptsOf(l.label)) {
      if (id === "leadership") {
        lead = true;
        continue;
      }
      const cur = best.get(id);
      if (!cur || l.weight > cur.weight) best.set(id, l);
    }
  const hits = [...best].filter(([id]) => titleIn(id, t)).map(([, l]) => l).sort((a, b) => b.weight - a.weight);
  if (!hits.length) return { score: 0, best: null, leadership: false };
  let score = hits[0].weight + Math.min(MORE_CONCEPT_MAX, MORE_CONCEPT * (hits.length - 1));
  const leadership = lead && BY_ID.get("leadership")!.title.test(t);
  if (leadership) score += LEADERSHIP;
  return { score, best: hits[0], leadership };
}

export const conceptTitleScore = (title: string, labels: WeightedLabel[]) => conceptTitleHit(title, labels).score;

/** Plain words for the database pre-filter (title LIKE), most specific first, at most `max`. Never a lone "design". */
export function conceptKeywords(labels: (string | null | undefined)[], max = 12): string[] {
  const out: string[] = [];
  for (const l of labels)
    for (const id of conceptsOf(l))
      for (const k of BY_ID.get(id)!.kw) if (!out.includes(k)) out.push(k);
  return out.slice(0, max);
}
