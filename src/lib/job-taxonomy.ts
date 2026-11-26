import { slugify } from "./slugify";
import { TAXONOMY_EXTRA } from "./i18n-extra";

type L = { en: string; pt: string; es: string; fr?: string; de?: string; it?: string; hi?: string };

export type JobCategory = {
  slug: string;
  /** Matched against the ENGLISH job title. A job can belong to several categories. */
  match: RegExp;
  name: L;
  blurb: L;
};

/**
 * Field taxonomy for aggregator pages. Order = priority: the first match is a
 * job's "primary" category (breadcrumbs, related jobs). Jobs are classified at
 * request time from their title, so every future job is picked up automatically
 * with no DB change. To add a field: add an entry here (and re-check coverage
 * with `npx tsx scripts/taxonomy-coverage.ts`).
 */
export const JOB_CATEGORIES: JobCategory[] = [
  {
    slug: "ai-safety-red-teaming",
    match: /\bsafety\b|red[- ]?team|break-it/i,
    name: { en: "AI Safety & Red Teaming", pt: "Segurança de IA e Red Teaming", es: "Seguridad de IA y Red Teaming" },
    blurb: {
      en: "AI safety roles stress-test models with adversarial prompts, review risky outputs and help labs find failure modes before release.",
      pt: "As funções de segurança de IA testam modelos com prompts adversariais, revêm respostas de risco e ajudam os laboratórios a encontrar falhas antes do lançamento.",
      es: "Los puestos de seguridad de IA ponen a prueba los modelos con prompts adversariales, revisan salidas de riesgo y ayudan a los laboratorios a detectar fallos antes del lanzamiento.",
    },
  },
  {
    slug: "legal",
    match: /attorney|lawyer|\blegal\b|counsel|paralegal|biglaw|litigation|\bipo?\b law/i,
    name: { en: "Legal & Law", pt: "Direito e Jurídico", es: "Derecho y Jurídico" },
    blurb: {
      en: "Lawyers and legal professionals review AI answers on contracts, litigation, compliance and regulation, and write expert-level legal tasks used to train models.",
      pt: "Advogados e profissionais jurídicos avaliam respostas de IA sobre contratos, contencioso, compliance e regulação, e criam tarefas jurídicas de nível especialista para treinar modelos.",
      es: "Abogados y profesionales jurídicos evalúan respuestas de IA sobre contratos, litigios, cumplimiento y regulación, y crean tareas jurídicas de nivel experto para entrenar modelos.",
    },
  },
  {
    slug: "healthcare-medicine",
    match: /medic|clinic|physician|hospitalist|health|inpatient|outpatient|\bicd\b|\bdrg\b|\bccs\b|pharma|psychiatr|oncolog|nurs|biostat|regulatory affairs|life sciences|\bmd\b/i,
    name: { en: "Healthcare & Medicine", pt: "Saúde e Medicina", es: "Salud y Medicina" },
    blurb: {
      en: "Physicians, clinicians and life-science experts grade medical answers for accuracy and safety and help build clinical benchmarks for AI systems.",
      pt: "Médicos, clínicos e especialistas em ciências da vida avaliam a precisão e a segurança de respostas médicas e ajudam a criar benchmarks clínicos para sistemas de IA.",
      es: "Médicos, clínicos y expertos en ciencias de la vida evalúan la precisión y seguridad de respuestas médicas y ayudan a crear benchmarks clínicos para sistemas de IA.",
    },
  },
  {
    slug: "mental-health-psychology",
    match: /mental|suicide|trauma|addiction|eating disorder|safeguarding|psycholog|behavioral|substance use|self-harm/i,
    name: { en: "Mental Health & Psychology", pt: "Saúde Mental e Psicologia", es: "Salud Mental y Psicología" },
    blurb: {
      en: "Psychology and mental-health specialists help AI respond safely and sensitively on topics like trauma, addiction and adolescent wellbeing.",
      pt: "Especialistas em psicologia e saúde mental ajudam a IA a responder de forma segura e sensível em temas como trauma, dependências e bem-estar de adolescentes.",
      es: "Especialistas en psicología y salud mental ayudan a que la IA responda de forma segura y sensible en temas como trauma, adicciones y bienestar adolescente.",
    },
  },
  {
    slug: "finance-accounting",
    match: /financ|account|audit|invest|credit|equity|private equity|venture capital|banking|payroll|fp&a|securities|\bcpa\b|valuation/i,
    name: { en: "Finance & Accounting", pt: "Finanças e Contabilidade", es: "Finanzas y Contabilidad" },
    blurb: {
      en: "Finance and accounting experts evaluate AI on modelling, valuation, audit, credit and investment questions and author realistic professional tasks.",
      pt: "Especialistas em finanças e contabilidade avaliam a IA em modelação, avaliação de empresas, auditoria, crédito e investimento, e criam tarefas profissionais realistas.",
      es: "Expertos en finanzas y contabilidad evalúan la IA en modelado, valoración, auditoría, crédito e inversión y crean tareas profesionales realistas.",
    },
  },
  {
    slug: "languages-translation",
    match: /language expert|language evaluator|bilingual|transcription|linguist|translat|audio recording expert|voice recorder/i,
    name: { en: "Languages & Translation", pt: "Idiomas e Tradução", es: "Idiomas y Traducción" },
    blurb: {
      en: "Native and bilingual speakers evaluate, transcribe and record content so AI works well in more languages and dialects.",
      pt: "Falantes nativos e bilingues avaliam, transcrevem e gravam conteúdo para que a IA funcione bem em mais idiomas e dialetos.",
      es: "Hablantes nativos y bilingües evalúan, transcriben y graban contenido para que la IA funcione bien en más idiomas y dialectos.",
    },
  },
  {
    slug: "data-collection-annotation",
    match: /video record|video annotat|annotat|selfie|facial data|data collection|data contributor|gameplay|vlogger|exocentric|360|human intelligence collector|video-data|puzzle solver|professional gamer|voice record|audio recording|data-video|v[ií]deos?\b/i,
    name: { en: "Data Collection & Annotation", pt: "Recolha e Anotação de Dados", es: "Recolección y Anotación de Datos" },
    blurb: {
      en: "Contributors record video, audio and images or label datasets that teach AI to see, hear and understand the real world.",
      pt: "Os contribuidores gravam vídeo, áudio e imagens ou etiquetam datasets que ensinam a IA a ver, ouvir e compreender o mundo real.",
      es: "Los colaboradores graban vídeo, audio e imágenes o etiquetan conjuntos de datos que enseñan a la IA a ver, oír y entender el mundo real.",
    },
  },
  {
    slug: "robotics",
    match: /robot/i,
    name: { en: "Robotics", pt: "Robótica", es: "Robótica" },
    blurb: {
      en: "Robotics roles generate and validate the demonstration data and skills that train physical AI systems.",
      pt: "As funções de robótica geram e validam os dados de demonstração e as competências que treinam sistemas de IA física.",
      es: "Los puestos de robótica generan y validan los datos de demostración y habilidades que entrenan sistemas de IA física.",
    },
  },
  {
    slug: "software-engineering",
    match: /software|developer|backend|frontend|full-stack|devops|coder|coding|github|open source|qa engineer|database reliability|data engineer|cuda|ui engineer|security engineer|appsec|cyber|\bmcp\b|\bswe\b|programmer(?!.*cam)|infrastructure engineering|forward deployed|\bit manager|information systems|systems analyst|user support|security onion|data privacy/i,
    name: { en: "Software Engineering & Coding", pt: "Engenharia de Software e Programação", es: "Ingeniería de Software y Programación" },
    blurb: {
      en: "Engineers review and write code, build evaluation tasks and help frontier models get better at real-world software work.",
      pt: "Engenheiros revêm e escrevem código, criam tarefas de avaliação e ajudam os modelos de ponta a melhorar em trabalho de software do mundo real.",
      es: "Ingenieros revisan y escriben código, crean tareas de evaluación y ayudan a los modelos de frontera a mejorar en trabajo de software del mundo real.",
    },
  },
  {
    slug: "ai-ml-data-science",
    match: /machine learning|\bml\b|ai\/ml|ai engineer|data scien|data analy|statistic|\bai (consulting|domain|data)|research engineer|technical staff|frontier ai/i,
    name: { en: "AI, ML & Data Science", pt: "IA, ML e Ciência de Dados", es: "IA, ML y Ciencia de Datos" },
    blurb: {
      en: "Data scientists and ML practitioners design experiments, evaluate model reasoning and turn real analysis work into training data.",
      pt: "Cientistas de dados e profissionais de ML desenham experiências, avaliam o raciocínio dos modelos e transformam trabalho analítico real em dados de treino.",
      es: "Científicos de datos y profesionales de ML diseñan experimentos, evalúan el razonamiento de los modelos y convierten trabajo analítico real en datos de entrenamiento.",
    },
  },
  {
    slug: "engineering-science",
    match: /\bcad\b|\bcam\b|mechanical|civil|aerospace|aerodynamic|physics|materials science|circuit|control system|cnc|fusion|solidworks|freecad|hardware|cfd|chemi|biolog|mathematic|\bstem\b|manufactur|altium|inventor|structural|engineering expert/i,
    name: { en: "Engineering & Science", pt: "Engenharia e Ciência", es: "Ingeniería y Ciencia" },
    blurb: {
      en: "Engineers and scientists in physics, mathematics, CAD, mechanical and civil fields write and grade technical problems at expert level.",
      pt: "Engenheiros e cientistas de física, matemática, CAD, mecânica e civil criam e avaliam problemas técnicos de nível especialista.",
      es: "Ingenieros y científicos de física, matemáticas, CAD, mecánica y civil crean y evalúan problemas técnicos de nivel experto.",
    },
  },
  {
    slug: "design-creative",
    match: /\b(ux|ui)\b|designer|design expert|animator|motion graphics|graphic|video editor|colorist|editor \(|media composer|final cut|producer|music(?!\s+teacher)|fl studio|audio expert|brand & creative|\b3d\b|cgi/i,
    name: { en: "Design & Creative", pt: "Design e Criatividade", es: "Diseño y Creatividad" },
    blurb: {
      en: "Designers, editors and creatives judge AI-generated visuals, layouts and media and produce high-quality reference work.",
      pt: "Designers, editores e criativos avaliam imagens, layouts e media gerados por IA e produzem trabalho de referência de alta qualidade.",
      es: "Diseñadores, editores y creativos juzgan imágenes, maquetaciones y medios generados por IA y producen trabajo de referencia de alta calidad.",
    },
  },
  {
    slug: "writing-editing",
    match: /writer|writing|editor|author|journalist|reporter|publications|(?<!tele)communications|linguistics/i,
    name: { en: "Writing & Editing", pt: "Escrita e Edição", es: "Escritura y Edición" },
    blurb: {
      en: "Writers and editors grade long-form answers, craft high-quality responses and improve how AI communicates.",
      pt: "Escritores e editores avaliam respostas longas, criam respostas de alta qualidade e melhoram a forma como a IA comunica.",
      es: "Escritores y editores evalúan respuestas extensas, crean respuestas de alta calidad y mejoran la forma en que la IA se comunica.",
    },
  },
  {
    slug: "education",
    match: /educat|teacher|school|classroom|assessor|postsecondary|training & development/i,
    name: { en: "Education & Teaching", pt: "Educação e Ensino", es: "Educación y Enseñanza" },
    blurb: {
      en: "Educators and subject teachers evaluate AI explanations and write assessment content across subjects and levels.",
      pt: "Educadores e professores avaliam explicações de IA e criam conteúdo de avaliação em várias disciplinas e níveis.",
      es: "Educadores y profesores evalúan explicaciones de IA y crean contenido de evaluación en distintas materias y niveles.",
    },
  },
  {
    slug: "consulting-business",
    match: /consult|strategy|strategic|management|business|operations|product manager|product owner|program|procurement|supply chain|purchasing|real estate|process improvement/i,
    name: { en: "Consulting & Business", pt: "Consultoria e Negócios", es: "Consultoría y Negocios" },
    blurb: {
      en: "Consultants, product and operations professionals test whether AI can handle real strategy, planning and business workflows.",
      pt: "Consultores e profissionais de produto e operações testam se a IA consegue lidar com estratégia, planeamento e processos de negócio reais.",
      es: "Consultores y profesionales de producto y operaciones comprueban si la IA puede manejar estrategia, planificación y procesos de negocio reales.",
    },
  },
  {
    slug: "sales-marketing",
    match: /sales|marketing|revenue|\bcrm\b|hubspot|salesforce|customer|brand|community manager|google analytics|shopify|stripe/i,
    name: { en: "Sales & Marketing", pt: "Vendas e Marketing", es: "Ventas y Marketing" },
    blurb: {
      en: "Sales, marketing and RevOps experts evaluate AI on campaigns, pipelines, CRM work and customer communication.",
      pt: "Especialistas em vendas, marketing e RevOps avaliam a IA em campanhas, pipelines, trabalho de CRM e comunicação com clientes.",
      es: "Expertos en ventas, marketing y RevOps evalúan la IA en campañas, pipelines, trabajo de CRM y comunicación con clientes.",
    },
  },
  {
    slug: "recruiting-hr",
    match: /recruit|talent|people ops|\bhr\b|human resources/i,
    name: { en: "Recruiting & HR", pt: "Recrutamento e RH", es: "Reclutamiento y RRHH" },
    blurb: {
      en: "Recruiters and people-ops professionals help assess AI on hiring, talent and HR tasks.",
      pt: "Recrutadores e profissionais de people ops ajudam a avaliar a IA em tarefas de contratação, talento e RH.",
      es: "Reclutadores y profesionales de people ops ayudan a evaluar la IA en tareas de contratación, talento y RRHH.",
    },
  },
  {
    slug: "defense-public-safety",
    match: /military|naval|\bdod\b|defense|cleared|federal|government|\bgov\b|dispatcher|public safety/i,
    name: { en: "Defense & Public Safety", pt: "Defesa e Segurança Pública", es: "Defensa y Seguridad Pública" },
    blurb: {
      en: "Subject-matter experts from the military, government and emergency services help AI handle specialised public-sector scenarios.",
      pt: "Especialistas das forças armadas, da administração pública e dos serviços de emergência ajudam a IA a lidar com cenários especializados do setor público.",
      es: "Expertos de las fuerzas armadas, la administración pública y los servicios de emergencia ayudan a la IA a manejar escenarios especializados del sector público.",
    },
  },
  {
    slug: "admin-support",
    match: /assistant|secretary|data entry|customer support|travel agent|document reviewer|clio|toast pos|buildium|transactions associate|personal trainer|data partnerships/i,
    name: { en: "Administrative & Support", pt: "Administrativo e Apoio", es: "Administrativo y Soporte" },
    blurb: {
      en: "Administrative, support and operations specialists evaluate AI on everyday office tools, record-keeping and assistant-style tasks.",
      pt: "Especialistas administrativos, de apoio e de operações avaliam a IA em ferramentas de escritório, registo de dados e tarefas de assistente.",
      es: "Especialistas administrativos, de soporte y de operaciones evalúan la IA en herramientas de oficina, registro de datos y tareas de asistente.",
    },
  },
  {
    slug: "ai-evaluator",
    match: /evaluator|evaluation|grading|\brater\b|ai trainer|ai training|domain expert|subject matter expert|\bsme\b/i,
    name: { en: "AI Evaluator & Trainer", pt: "Avaliador e Treinador de IA", es: "Evaluador y Entrenador de IA" },
    blurb: {
      en: "Evaluator and trainer roles score model outputs against rubrics, compare responses and write the feedback that shapes how AI behaves.",
      pt: "As funções de avaliador e treinador pontuam respostas dos modelos segundo rubricas, comparam respostas e escrevem o feedback que molda o comportamento da IA.",
      es: "Los puestos de evaluador y entrenador puntúan las respuestas de los modelos según rúbricas, comparan respuestas y escriben el feedback que moldea el comportamiento de la IA.",
    },
  },
];

// Merge the FR/DE/IT texts (generated in i18n-extra.ts) into the tables above.
for (const c of JOB_CATEGORIES) {
  const x = (TAXONOMY_EXTRA.categories as Record<string, { name: object; blurb: object }>)[c.slug];
  if (x) {
    Object.assign(c.name, x.name);
    Object.assign(c.blurb, x.blurb);
  }
}

export const MIN_JOBS_INDEXABLE = 3;

/** Medical (health-information) coding: "coder" here means ICD/DRG coding, not programming. */
const MEDICAL_CODING = /\b(inpatient|outpatient|medical|clinical|records|facility|icd|drg|ccs|cic|cpc|hcc|cpt)\b[^]*\bcod(er|ing)\b|\bcod(er|ing)\b[^]*\b(icd|drg|ccs|cic|cpc|hcc|cpt)\b/i;

export function classifyTitle(title: string): JobCategory[] {
  const found = JOB_CATEGORIES.filter((c) => c.match.test(title));
  return MEDICAL_CODING.test(title) ? found.filter((c) => c.slug !== "software-engineering") : found;
}

export function getCategory(slug: string) {
  return JOB_CATEGORIES.find((c) => c.slug === slug);
}

export function pick(value: L, locale: string) {
  return value[locale as keyof L] ?? value.en;
}

/* ---------- Companies / platforms ---------- */

/** Optional hand-written intros. Any other company gets a generic page automatically. */
const COMPANY_INTRO: Record<string, L> = {
  mercor: {
    en: "Mercor is a marketplace that connects domain experts with AI labs and companies for model training, evaluation and expert-review projects.",
    pt: "A Mercor é um marketplace que liga especialistas de várias áreas a laboratórios de IA e empresas para projetos de treino, avaliação e revisão de modelos.",
    es: "Mercor es un marketplace que conecta a expertos de distintos ámbitos con laboratorios de IA y empresas para proyectos de entrenamiento, evaluación y revisión de modelos.",
  },
  micro1: {
    en: "Micro1 is a platform that matches skilled professionals with AI labs and companies for training, evaluation and data-collection work.",
    pt: "A Micro1 é uma plataforma que liga profissionais qualificados a laboratórios de IA e empresas para trabalho de treino, avaliação e recolha de dados.",
    es: "Micro1 es una plataforma que conecta a profesionales cualificados con laboratorios de IA y empresas para trabajos de entrenamiento, evaluación y recolección de datos.",
  },
};

for (const [key, texts] of Object.entries(TAXONOMY_EXTRA.companyIntro)) {
  if (COMPANY_INTRO[key]) Object.assign(COMPANY_INTRO[key], texts);
}

export function companySlug(company: string) {
  return slugify(company);
}

export function companyIntro(company: string, locale: string) {
  const entry = COMPANY_INTRO[companySlug(company)];
  return entry ? pick(entry, locale) : null;
}
