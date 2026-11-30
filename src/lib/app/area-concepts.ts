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

type Concept = { id: ConceptId; label: RegExp; roles: string[]; title: RegExp; kw: string[] };

export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const CONCEPTS: Concept[] = [
  { id: "product_management", label: /\b(gest(ao|ion) de (produtos?|productos?)|gestor(a)? de produto|product (manage|owner|strateg|lead|discovery|analy)|estrategia de produc?to|\bpm\b|roadmap)/, roles: ["operations"], title: /\b(product (manager|owner|lead|director|management|ops|operations)|head of product|vp,? product|gestor(a)? de produto|\bp\.?m\.?\b)/, kw: ["product manager", "product owner", "head of product", "product lead", "gestor de produto"] },
  { id: "product_design", label: /\b(product design|design(er)? de produto|ux|ui\b|user experience|experiencia do utilizador|experiencia de usuario|interac(cao|tion|cion)|interface|usabilid|user research|service design|design system)/, roles: ["design"], title: /\b(design|designer|ux|ui\b|user experience|(user|ux|design) research|usabil)/, kw: ["designer", "ux", "ui ", "design", "user research"] },
  { id: "graphic_design", label: /\b(grafic|graphic|brand|marca|motion|ilustra|illustrat|video|fotograf|photograph|criativ|creativ|game design|3d\b)/, roles: ["design"], title: /\b(design|designer|creative|graphic|brand|motion|illustrat|video|art director)/, kw: ["designer", "graphic", "creative", "motion", "brand"] },
  { id: "frontend", label: /\b(front[- ]?end|desenvolvimento web|web develop|desarrollo web|react|javascript|typescript|html|css|vue|angular)/, roles: ["software_it"], title: /\b(front[- ]?end|frontend|react|javascript|typescript|web (developer|engineer)|ui engineer|full[- ]?stack)/, kw: ["frontend", "front-end", "front end", "react", "javascript", "web developer", "full stack", "full-stack", "fullstack"] },
  { id: "backend", label: /\b(back[- ]?end|servidor|server[- ]side|node|python|java\b|golang|api\b|apis\b|bases de dados|databases?)/, roles: ["software_it"], title: /\b(back[- ]?end|backend|server|api|platform|python|java\b|golang|node|full[- ]?stack|software engineer)/, kw: ["backend", "back-end", "back end", "software engineer", "python", "java"] },
  { id: "fullstack", label: /\b(full[- ]?stack|programa(dor|cao|cion)|desenvolv(edor|imento) de software|software (engineer|develop)|engenh(eiro|aria) de software|ingenier(o|ia) de software|tech lead|cto\b)/, roles: ["software_it"], title: /\b(software|developer|engineer|programador|desarrollador|full[- ]?stack|tech lead)/, kw: ["software engineer", "developer", "programador", "desarrollador", "full stack"] },
  { id: "mobile", label: /\b(mobile|movel|movil|ios\b|android|flutter|react native|swift|kotlin)/, roles: ["software_it"], title: /\b(mobile|ios|android|flutter|react native)/, kw: ["mobile", "ios", "android", "flutter"] },
  { id: "devops", label: /\b(devops|sre\b|cloud|infraestrutura|infrastructure|infraestructura|aws|azure|kubernetes|docker|platform engineer|arquitet(o|ura) de solu)/, roles: ["software_it"], title: /\b(devops|sre|site reliability|cloud|infrastructure|platform|kubernetes|solutions architect)/, kw: ["devops", "cloud", "infrastructure", "sre", "platform engineer"] },
  { id: "security", label: /\b(seguranca|security|ciberseg|cybersec|seguridad|pentest|penetration)/, roles: ["software_it"], title: /\b(security|seguran|seguridad|cyber|pentest|soc\b)/, kw: ["security", "cyber"] },
  { id: "qa", label: /\b(\bqa\b|quality assurance|testes|testing|tester|automacao de testes|test automation|controlo de qualidade|calidad)/, roles: ["data_qa", "software_it"], title: /\b(qa|quality|test|tester|sdet)/, kw: ["qa", "quality", "tester", "test"] },
  { id: "data", label: /\b(dados|data\b|datos|analytics|analitica|analise de dados|business intelligence|\bbi\b|sql|estatistic|statistic|power bi|tableau)/, roles: ["software_it", "data_qa"], title: /\b(data|analyt|analista|bi\b|business intelligence|insights)/, kw: ["data", "analyst", "analytics", "analista"] },
  { id: "ml_ai", label: /\b(machine learning|aprendizagem automatica|aprendizaje automatico|inteligencia artificial|artificial intelligence|\bia\b|\bai\b|\bml\b|llm|deep learning|nlp|computer vision|prompt)/, roles: ["software_it"], title: /\b(machine learning|ml\b|ai\b|artificial intelligence|llm|nlp|deep learning|prompt|data scien)/, kw: ["machine learning", "ai ", "ml ", "llm"] },
  { id: "ai_training", label: /\b(rlhf|treino de ia|ai train|entrenamiento de ia|anotacao|annotation|anotacion)/, roles: ["rlhf", "annotation"], title: /./, kw: [] },
  { id: "project", label: /\b(gest(ao|ion) de projet|gestor(a)? de projet|project manag|program manag|scrum|agile|agil|delivery|pmo|business analys|analista de negocio)/, roles: ["operations"], title: /\b(project|program|scrum|agile|delivery|pmo|business analyst|analista de negocio)/, kw: ["project manager", "program manager", "scrum", "delivery manager"] },
  { id: "operations", label: /\b(operac(oes|iones)|operations|logistic|supply chain|cadeia de abastecimento|melhoria de processos|process improvement|lean|six sigma)/, roles: ["operations"], title: /\b(operations|ops\b|logistic|supply|process|operaciones|operacoes)/, kw: ["operations", "logistics", "supply chain"] },
  { id: "marketing", label: /\b(marketing|seo\b|sem\b|growth|redes sociais|social media|redes sociales|conteudos|contenidos|content|publicidade|publicidad|advertis|brand manager)/, roles: ["sales_marketing"], title: /\b(marketing|growth|seo|content|brand|social|community|campaign)/, kw: ["marketing", "growth", "seo", "content"] },
  { id: "sales", label: /\b(vendas|ventas|sales|comercial|business development|desenvolvimento de negocio|account (executive|manager)|negocia)/, roles: ["sales_marketing"], title: /\b(sales|account (executive|manager)|business development|bdr|sdr|comercial|vendas|ventas)/, kw: ["sales", "account executive", "business development", "comercial"] },
  { id: "support", label: /\b(apoio ao cliente|atendimento|customer (support|success|service)|soporte|suporte|helpdesk|atencion al cliente)/, roles: ["support"], title: /\b(support|customer|success|service|helpdesk|atendimento|soporte)/, kw: ["support", "customer success", "customer service"] },
  { id: "writing", label: /\b(escrita|redac|writ|copy|conteudo|editor|revisao de texto|proofread|jornal|journal|periodis|documenta)/, roles: ["writing"], title: /\b(writer|writing|copy|editor|content|redator|redactor|documentation)/, kw: ["writer", "copywriter", "editor", "content"] },
  { id: "translation", label: /\b(tradu(cao|ccion|tor)|translat|interpret|locali[sz]|legenda|subtit|transcri)/, roles: ["language"], title: /\b(translat|tradu|locali[sz]|interpret|linguist|subtit|transcri)/, kw: ["translator", "localization", "linguist", "tradutor"] },
  { id: "hr", label: /\b(recursos humanos|human resources|\bhr\b|recruta|recruit|recluta|talent|people (operations|partner)|gestao de talento)/, roles: ["operations"], title: /\b(recruit|talent|hr\b|human resources|people|recursos humanos|recrut|reclut)/, kw: ["recruiter", "talent", "people", "human resources"] },
  { id: "finance", label: /\b(financ|contabil|accounting|contab|fiscal|tesouraria|treasury|auditor)/, roles: [], title: /\b(financ|account|contab|tax|treasury|audit|controller)/, kw: ["finance", "accountant", "financial"] },
  { id: "admin", label: /\b(administra|assistente|assistant|asistente|secretar|recepc|virtual assistant)/, roles: ["admin_va"], title: /\b(assistant|assistente|asistente|admin|secretar|office)/, kw: ["assistant", "administrative", "office"] },
  { id: "leadership", label: /\b(lideran|leadership|liderazgo|lider\b|leader|gest(ao|ion) de (pessoas|equipas|equipos|people)|people manage|team (lead|manage)|chefia|mentor|direc(ao|cion))/, roles: [], title: /\b(lead|leader|head of|manager|director|principal|staff|chief|vp\b|chefe|gestor|jefe|responsable)/, kw: [] },
];

const BY_ID = new Map(CONCEPTS.map((c) => [c.id, c]));
export const conceptById = (id: string) => BY_ID.get(id as ConceptId);

/** Concepts recognised in a label (several can match: "Product Designer" → product_design). Leadership included. */
export function conceptsOf(label: string | null | undefined): ConceptId[] {
  if (!label) return [];
  const t = fold(label);
  return CONCEPTS.filter((c) => c.label.test(t)).map((c) => c.id);
}

/** Role types implied by labels (leadership and finance imply none). */
export function conceptRoles(labels: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const l of labels) for (const id of conceptsOf(l)) for (const r of BY_ID.get(id)!.roles) out.add(r);
  return [...out];
}

/**
 * QA I4 · Title guards for the role types opened only by concepts: role → the titles that keep a job. A role the person
 * chose explicitly (targetRoles) has no guard. Returns [] guards when nothing was opened by a concept.
 */
export function roleGuards(labels: (string | null | undefined)[], chosenRoles: string[]): Map<string, RegExp[]> {
  const chosen = new Set(chosenRoles);
  const guards = new Map<string, RegExp[]>();
  for (const l of labels)
    for (const id of conceptsOf(l)) {
      const c = BY_ID.get(id)!;
      for (const r of c.roles) {
        if (chosen.has(r)) continue;
        guards.set(r, [...(guards.get(r) ?? []), c.title]);
      }
    }
  return guards;
}

/** Does a job matched through `role` pass the concept guards? (No guard for that role → yes.) */
export function passesGuard(role: string | null | undefined, title: string, guards: Map<string, RegExp[]>): boolean {
  if (!role) return true;
  const g = guards.get(role);
  if (!g?.length) return true;
  const t = fold(title);
  return g.some((rx) => rx.test(t));
}

export type WeightedLabel = { label: string; weight: number };

/**
 * QA I1 · Concept relevance of a job title for a person: each recognised concept of the profession (weight 40) and of the
 * secondary areas (weight by level) adds its weight once when the title belongs to it. Leadership adds 10 only when the
 * title is a lead / manager title AND belongs to one of the person's functions. 0 = unrelated.
 */
export function conceptTitleScore(title: string, labels: WeightedLabel[]): number {
  const t = fold(title);
  let score = 0;
  let functionHit = false;
  let leadership = 0;
  const seen = new Set<ConceptId>();
  for (const { label, weight } of labels)
    for (const id of conceptsOf(label)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const c = BY_ID.get(id)!;
      if (id === "leadership") {
        leadership = Math.max(leadership, 10);
        continue;
      }
      if (id === "ai_training") continue;
      if (c.title.test(t)) {
        score += weight;
        functionHit = true;
      }
    }
  if (functionHit && leadership && BY_ID.get("leadership")!.title.test(t)) score += leadership;
  return score;
}

/** Plain words for the database pre-filter (title LIKE), most specific first, at most `max`. */
export function conceptKeywords(labels: (string | null | undefined)[], max = 12): string[] {
  const out: string[] = [];
  for (const l of labels)
    for (const id of conceptsOf(l))
      for (const k of BY_ID.get(id)!.kw) if (!out.includes(k)) out.push(k);
  return out.slice(0, max);
}
