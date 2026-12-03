/**
 * APP-560 · fictional CVs for the AI quality set (Pedro A11). Invented people: no real names, contacts or links (the CV
 * format has no name/contact fields; everything here is what the worker would receive). Each one is paired with 2–3 real
 * roles from the local database (`jobs`: SOJI job slugs, or "tech:<slug>" for Tech & Startups). Several pairings are
 * deliberately imperfect (a nurse for a virtual-care role, a chef for an operations evaluator) so the `gaps[]` and the
 * "no invented facts" rules are exercised, not only the easy fits.
 */
import type { CvDocLike } from "../ai-worker/types";

export type EvalFixture = { id: string; area: string; docLanguage: "pt" | "en" | "es"; messageLanguage: "pt" | "en" | "es"; cv: Omit<CvDocLike, "links">; jobs: string[] };

const L = (language: string, level: string) => ({ language, level });

export const FIXTURES: EvalFixture[] = [
  {
    id: "nurse-pt", area: "nurse", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Enfermeira de cuidados gerais", summary: "Enfermeira com 6 anos em medicina interna e urgência, habituada a triagem e registos clínicos.",
      experience: [
        { company: "Hospital de Santa Clara", title: "Enfermeira", start: "2019-02", end: "Atual", location: "Coimbra", bullets: ["Triagem de doentes na urgência com o protocolo de Manchester", "Administração de terapêutica e registo no sistema clínico", "Formação de 4 enfermeiros recém-chegados"] },
        { company: "Lar São Bento", title: "Enfermeira", start: "2017-09", end: "2019-01", location: "Coimbra", bullets: ["Acompanhamento de 30 residentes com doença crónica", "Articulação com médicos de família e famílias"] },
      ],
      education: [{ institution: "Escola Superior de Enfermagem de Coimbra", degree: "Licenciatura em Enfermagem", year: "2017" }],
      skills: ["Triagem de Manchester", "Registos clínicos", "Gestão de terapêutica", "Educação para a saúde"],
      languages: [L("Português", "Nativo"), L("Inglês", "B2"), L("Espanhol", "B1")], certifications: ["Suporte Básico de Vida"],
    },
    jobs: ["tech:nurse-practitioner-part-time-virtual-health-assessment-team-oscar-health-0fde89", "mercor-healthcare-operations-evaluator", "tech:fractional-clinical-nursing-informaticist-lunar-e5cc32"],
  },
  {
    id: "nurse-es", area: "nurse", docLanguage: "es", messageLanguage: "es",
    cv: {
      headline: "Enfermero de atención primaria", summary: "Enfermero con 4 años en centros de salud, consultas de crónicos y vacunación.",
      experience: [
        { company: "Centro de Salud Delicias", title: "Enfermero", start: "2021-01", end: "Actualidad", location: "Zaragoza", bullets: ["Consultas de seguimiento de pacientes diabéticos e hipertensos", "Campañas de vacunación para unas 800 personas al año"] },
        { company: "Clínica Ebro", title: "Enfermero", start: "2020-03", end: "2020-12", location: "Zaragoza", bullets: ["Curas y extracciones en consulta externa"] },
      ],
      education: [{ institution: "Universidad de Zaragoza", degree: "Grado en Enfermería", year: "2019" }],
      skills: ["Atención primaria", "Vacunación", "Pacientes crónicos", "Telemedicina"],
      languages: [L("Español", "Nativo"), L("Inglés", "C1")], certifications: [],
    },
    jobs: ["tech:bilingual-spanish-nurse-practitioner-virtual-health-assessment-oscar-health-2cdcf3", "mercor-public-health-communications-evaluator"],
  },
  {
    id: "driver-pt", area: "driver", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Motorista de distribuição", summary: "Motorista com 8 anos em distribuição urbana e planeamento de rotas diárias.",
      experience: [
        { company: "Transportes Rápidos do Norte", title: "Motorista de pesados", start: "2018-05", end: "Atual", location: "Porto", bullets: ["Entregas diárias em 25 a 35 pontos na área do Porto", "Planeamento de rotas com aplicação de navegação da empresa", "Registo de entregas e incidências no terminal portátil"] },
        { company: "Mercado Abastecedor", title: "Motorista", start: "2016-01", end: "2018-04", location: "Porto", bullets: ["Distribuição de frescos para restaurantes"] },
      ],
      education: [{ institution: "Escola Secundária Garcia de Orta", degree: "12.º ano", year: "2010" }],
      skills: ["Planeamento de rotas", "Carta de pesados (C)", "Registo de entregas", "Atendimento ao cliente"],
      languages: [L("Português", "Nativo"), L("Inglês", "A2")], certifications: ["CAM - Certificado de Aptidão para Motorista"],
    },
    jobs: ["mercor-operations-inventory-capacity-planning-evaluator", "tech:product-support-specialist-emea-ashby-3a2485"],
  },
  {
    id: "designer-en", area: "designer", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Product designer", summary: "Product designer with 5 years in web and mobile apps, from research to tested prototypes.",
      experience: [
        { company: "Northwind Apps", title: "Product Designer", start: "2021-04", end: "Present", location: "Remote", bullets: ["Redesigned the onboarding flow; completion went from 41% to 58%", "Ran 12 usability sessions per quarter with the research team", "Kept the Figma component library for 3 product teams"] },
        { company: "Blue Pine Studio", title: "UI Designer", start: "2019-06", end: "2021-03", location: "Lisbon", bullets: ["Designed marketing sites and landing pages for small businesses"] },
      ],
      education: [{ institution: "IADE", degree: "BA Visual Communication", year: "2019" }],
      skills: ["Figma", "Prototyping", "Usability testing", "Design systems", "HTML/CSS basics"],
      languages: [L("English", "C1"), L("Portuguese", "Native")], certifications: [],
    },
    jobs: ["mercor-ux-ui-product-designer-uk", "tech:senior-product-designer-ashby-0f7d27", "mercor-design-expert"],
  },
  {
    id: "designer-pt", area: "designer", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Designer gráfica", summary: "Designer gráfica com 3 anos em identidade visual, redes sociais e materiais impressos.",
      experience: [
        { company: "Agência Faro Criativo", title: "Designer Gráfica", start: "2022-01", end: "Atual", location: "Faro", bullets: ["Criação de identidades visuais para 9 marcas locais", "Peças semanais para redes sociais de 5 clientes"] },
        { company: "Gráfica Algarve", title: "Estagiária de design", start: "2021-06", end: "2021-12", location: "Faro", bullets: ["Paginação de folhetos e cartazes"] },
      ],
      education: [{ institution: "Universidade do Algarve", degree: "Licenciatura em Design de Comunicação", year: "2021" }],
      skills: ["Adobe Illustrator", "Photoshop", "InDesign", "Identidade visual"],
      languages: [L("Português", "Nativo"), L("Inglês", "B2")], certifications: [],
    },
    jobs: ["mercor-website-designer-uk", "tech:creative-designer-fixed-term-contract-mozilla-b40101"],
  },
  {
    id: "data-analyst-en", area: "data analyst", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Data analyst", summary: "Data analyst with 4 years turning sales and operations data into weekly reports and dashboards.",
      experience: [
        { company: "Retail Group Iberia", title: "Data Analyst", start: "2022-02", end: "Present", location: "Madrid", bullets: ["Built the weekly sales dashboard used by 40 store managers", "Wrote SQL queries for promotions analysis", "Automated a monthly Excel report, cutting it from two days to two hours"] },
        { company: "Logistica Sur", title: "Junior Analyst", start: "2020-09", end: "2022-01", location: "Seville", bullets: ["Cleaned delivery data and checked it against invoices"] },
      ],
      education: [{ institution: "Universidad de Sevilla", degree: "BSc Statistics", year: "2020" }],
      skills: ["SQL", "Excel", "Power BI", "Python (pandas)", "Data cleaning"],
      languages: [L("Spanish", "Native"), L("English", "C1")], certifications: ["Microsoft PL-300"],
    },
    jobs: ["mercor-data-analysis-quantitative-readouts-evaluator", "tech:staff-data-analyst-marketing-1password-d2ed3f", "mercor-bi-dashboards-performance-reporting-evaluator"],
  },
  {
    id: "data-analyst-es", area: "data analyst", docLanguage: "es", messageLanguage: "es",
    cv: {
      headline: "Analista de datos", summary: "Analista de datos con 2 años en marketing digital y medición de campañas.",
      experience: [
        { company: "Agencia Norte Digital", title: "Analista de Datos", start: "2023-03", end: "Actualidad", location: "Bilbao", bullets: ["Informes mensuales de campañas para 15 clientes", "Limpieza de datos de Google Analytics y CRM"] },
      ],
      education: [{ institution: "Universidad de Deusto", degree: "Grado en Administración y Dirección de Empresas", year: "2022" }],
      skills: ["Google Analytics", "Looker Studio", "Excel", "SQL básico"],
      languages: [L("Español", "Nativo"), L("Euskera", "C1"), L("Inglés", "B2")], certifications: [],
    },
    jobs: ["mercor-market-research-competitive-intelligence-evaluator", "mercor-data-quality-crm-operations-evaluator"],
  },
  {
    id: "chef-pt", area: "chef", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Chefe de cozinha", summary: "Chefe de cozinha com 10 anos em restauração, gestão de equipa, custos e stock.",
      experience: [
        { company: "Restaurante Maré Alta", title: "Chefe de Cozinha", start: "2018-03", end: "Atual", location: "Cascais", bullets: ["Gestão de uma equipa de 7 pessoas na cozinha", "Fichas técnicas e custo por prato para a carta sazonal", "Encomendas semanais e controlo de stock com folha de cálculo"] },
        { company: "Hotel Atlântico", title: "Subchefe", start: "2014-05", end: "2018-02", location: "Estoril", bullets: ["Organização de banquetes até 200 pessoas"] },
      ],
      education: [{ institution: "Escola de Hotelaria e Turismo do Estoril", degree: "Curso de Cozinha e Produção Alimentar", year: "2013" }],
      skills: ["Gestão de equipa", "Controlo de custos", "HACCP", "Gestão de stock"],
      languages: [L("Português", "Nativo"), L("Inglês", "B1"), L("Francês", "A2")], certifications: ["HACCP nível 2"],
    },
    jobs: ["mercor-operations-inventory-capacity-planning-evaluator", "mercor-process-improvement-sops-evaluator"],
  },
  {
    id: "chef-en", area: "chef", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Sous chef", summary: "Sous chef with 6 years in busy restaurant kitchens, menu costing and food safety.",
      experience: [
        { company: "The Harbour Kitchen", title: "Sous Chef", start: "2020-01", end: "Present", location: "Dublin", bullets: ["Ran the pass on services of up to 150 covers", "Trained new commis chefs on prep and food safety", "Wrote standard recipes for the new seasonal menu"] },
        { company: "Café Nord", title: "Chef de Partie", start: "2018-04", end: "2019-12", location: "Dublin", bullets: ["Managed the grill section"] },
      ],
      education: [{ institution: "Technological University Dublin", degree: "Certificate in Culinary Arts", year: "2018" }],
      skills: ["Menu costing", "Food safety", "Team training", "Stock control"],
      languages: [L("English", "Native")], certifications: ["HACCP Level 2"],
    },
    jobs: ["mercor-process-improvement-sops-evaluator", "mercor-operations-inventory-capacity-planning-evaluator"],
  },
  {
    id: "developer-en", area: "developer", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Full-stack developer", summary: "Full-stack developer with 5 years building web apps in TypeScript and Python.",
      experience: [
        { company: "Ledgerly", title: "Software Engineer", start: "2021-05", end: "Present", location: "Remote", bullets: ["Built the invoicing API in Node.js and PostgreSQL", "Moved the front end from JavaScript to TypeScript and React", "Reviewed pull requests for a team of 6 engineers"] },
        { company: "Mapa Labs", title: "Junior Developer", start: "2019-07", end: "2021-04", location: "Porto", bullets: ["Maintained Django apps for internal tools"] },
      ],
      education: [{ institution: "Universidade do Porto", degree: "MSc Informatics Engineering", year: "2019" }],
      skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "Python", "Django"],
      languages: [L("English", "C1"), L("Portuguese", "Native")], certifications: [],
    },
    jobs: ["micro1-software-engineer", "mercor-shopify-sql-expert", "tech:developer-relations-linear-333d35"],
  },
  {
    id: "developer-es", area: "developer", docLanguage: "es", messageLanguage: "es",
    cv: {
      headline: "Desarrolladora backend", summary: "Desarrolladora backend con 3 años en Java y servicios en la nube.",
      experience: [
        { company: "Banco Digital Andino", title: "Desarrolladora Backend", start: "2022-06", end: "Actualidad", location: "Lima", bullets: ["Desarrollo de microservicios en Java con Spring Boot", "Pruebas unitarias e integración continua en GitLab"] },
        { company: "Software Pacífico", title: "Practicante de Desarrollo", start: "2021-09", end: "2022-05", location: "Lima", bullets: ["Corrección de errores en una aplicación de inventario"] },
      ],
      education: [{ institution: "Universidad Nacional de Ingeniería", degree: "Ingeniería de Sistemas", year: "2021" }],
      skills: ["Java", "Spring Boot", "SQL", "GitLab CI", "AWS"],
      languages: [L("Español", "Nativo"), L("Inglés", "B2")], certifications: ["AWS Cloud Practitioner"],
    },
    jobs: ["micro1-software-engineer", "mercor-cobol-programming-expert"],
  },
  {
    id: "ai-trainer-en", area: "AI trainer", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "AI response rater", summary: "AI trainer with 2 years rating and writing model answers in English and Portuguese.",
      experience: [
        { company: "Example Labs", title: "AI Rater", start: "2024-01", end: "Present", location: "Remote", bullets: ["Rated model answers against detailed rubrics", "Wrote reference answers for writing and reasoning tasks", "Flagged unsafe outputs following the safety guidelines"] },
        { company: "Lingo Translations", title: "Translator", start: "2021-03", end: "2023-12", location: "Remote", bullets: ["Translated product pages from English to Portuguese"] },
      ],
      education: [{ institution: "Universidade de Lisboa", degree: "BA Linguistics", year: "2020" }],
      skills: ["Rubric-based rating", "Writing", "Translation", "Annotation"],
      languages: [L("Portuguese", "Native"), L("English", "C2")], certifications: ["SOJI Academy certificate"],
    },
    jobs: ["mercor-writing-expert", "mercor-ai-safety-red-teamer", "tech:data-annotation-specialist-german-writer-translator-cohere-4196b3"],
  },
  {
    id: "ai-trainer-pt", area: "AI trainer", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Avaliador de respostas de IA", summary: "Avaliador de respostas de IA há 1 ano, com formação em Direito.",
      experience: [
        { company: "Plataforma Exemplo", title: "Avaliador de IA", start: "2024-09", end: "Atual", location: "Remoto", bullets: ["Avaliação de respostas de modelos de linguagem em português", "Revisão de respostas sobre temas jurídicos"] },
      ],
      education: [{ institution: "Universidade Católica Portuguesa", degree: "Licenciatura em Direito", year: "2023" }],
      skills: ["Avaliação de respostas", "Direito civil", "Escrita"],
      languages: [L("Português", "Nativo"), L("Inglês", "C1")], certifications: [],
    },
    jobs: ["mercor-legal-expert", "mercor-writing-expert"],
  },
  {
    id: "support-en", area: "customer support", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Customer support specialist", summary: "Customer support specialist with 4 years in SaaS help desks, by chat and e-mail.",
      experience: [
        { company: "Flowdesk", title: "Support Specialist", start: "2021-08", end: "Present", location: "Remote", bullets: ["Answered about 60 tickets a day by chat and e-mail", "Wrote 30 help-centre articles", "Escalated bugs to engineering with clear reproduction steps"] },
        { company: "City Telecom", title: "Call Centre Agent", start: "2019-10", end: "2021-07", location: "Manchester", bullets: ["Handled billing and account calls"] },
      ],
      education: [{ institution: "Manchester College", degree: "BTEC Business", year: "2019" }],
      skills: ["Zendesk", "Intercom", "Help-centre writing", "Bug triage"],
      languages: [L("English", "Native"), L("Spanish", "B1")], certifications: [],
    },
    jobs: ["tech:technical-customer-support-specialist-elevenlabs-cca00d", "tech:product-support-specialist-americas-ashby-2c753d", "mercor-user-customer-research-feedback-synthesis-evaluator"],
  },
  {
    id: "support-es", area: "customer support", docLanguage: "es", messageLanguage: "es",
    cv: {
      headline: "Agente de atención al cliente", summary: "Agente de atención al cliente con 3 años en comercio electrónico.",
      experience: [
        { company: "Tienda Sol Online", title: "Agente de Atención al Cliente", start: "2022-01", end: "Actualidad", location: "Ciudad de México", bullets: ["Atención por chat, correo y teléfono sobre pedidos y devoluciones", "Registro de incidencias en el sistema de tickets"] },
      ],
      education: [{ institution: "Universidad Autónoma Metropolitana", degree: "Licenciatura en Comunicación", year: "2021" }],
      skills: ["Atención al cliente", "Zendesk", "Resolución de incidencias"],
      languages: [L("Español", "Nativo"), L("Inglés", "B2"), L("Portugués", "B1")], certifications: [],
    },
    jobs: ["tech:customer-support-engineer-tier-1-windows-brazil-jumpcloud-f108b9", "mercor-people-ops-recruiting-evaluator"],
  },
  {
    id: "teacher-pt", area: "teacher", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Professora de Matemática", summary: "Professora de Matemática do 3.º ciclo e secundário há 9 anos.",
      experience: [
        { company: "Agrupamento de Escolas de Setúbal", title: "Professora de Matemática", start: "2016-09", end: "Atual", location: "Setúbal", bullets: ["Aulas a turmas do 7.º ao 12.º ano", "Preparação de alunos para o exame nacional", "Coordenação do clube de matemática"] },
      ],
      education: [{ institution: "Universidade de Lisboa", degree: "Mestrado em Ensino da Matemática", year: "2016" }],
      skills: ["Ensino de Matemática", "Avaliação", "Planificação de aulas", "Moodle"],
      languages: [L("Português", "Nativo"), L("Inglês", "C1")], certifications: [],
    },
    jobs: ["mercor-education-school-evaluator", "mercor-data-science-expert"],
  },
  {
    id: "teacher-en", area: "teacher", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "English teacher", summary: "English as a second language teacher with 5 years teaching adults online and in class.",
      experience: [
        { company: "Bright Words School", title: "ESL Teacher", start: "2020-02", end: "Present", location: "Valencia", bullets: ["Taught groups of 8 to 12 adults from A2 to C1", "Prepared students for Cambridge exams", "Designed online lessons for remote classes"] },
      ],
      education: [{ institution: "University of Leeds", degree: "BA English Literature", year: "2018" }],
      skills: ["ESL teaching", "CELTA methods", "Lesson design", "Online teaching"],
      languages: [L("English", "Native"), L("Spanish", "B2")], certifications: ["CELTA"],
    },
    jobs: ["mercor-education-school-evaluator", "mercor-writing-expert", "tech:translator-linguist-freelance-elevenlabs-0bc168"],
  },
  {
    id: "accountant-pt", area: "accountant", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Contabilista certificado", summary: "Contabilista certificado com 7 anos em PME, fecho de contas e obrigações fiscais.",
      experience: [
        { company: "Gabinete Contas Certas", title: "Contabilista", start: "2018-01", end: "Atual", location: "Braga", bullets: ["Contabilidade de 25 empresas clientes", "Declarações de IVA, IRC e IES", "Fecho de contas anual e reporte à gerência"] },
        { company: "Têxteis Minho", title: "Técnico de Contabilidade", start: "2016-03", end: "2017-12", location: "Guimarães", bullets: ["Reconciliações bancárias e lançamentos diários"] },
      ],
      education: [{ institution: "Universidade do Minho", degree: "Licenciatura em Contabilidade", year: "2015" }],
      skills: ["Contabilidade geral", "IVA e IRC", "Excel", "Primavera ERP"],
      languages: [L("Português", "Nativo"), L("Inglês", "B2")], certifications: ["Contabilista Certificado (OCC)"],
    },
    jobs: ["mercor-accounting-expert", "mercor-general-finance-accounting-evaluator", "tech:senior-accountant-supabase-0e4a2f"],
  },
  {
    id: "accountant-es", area: "accountant", docLanguage: "es", messageLanguage: "es",
    cv: {
      headline: "Contadora", summary: "Contadora con 5 años en auditoría y finanzas corporativas.",
      experience: [
        { company: "Auditores Asociados del Plata", title: "Auditora Senior", start: "2021-04", end: "Actualidad", location: "Buenos Aires", bullets: ["Auditoría de estados financieros de clientes industriales", "Coordinación de un equipo de 3 auditores junior"] },
        { company: "Estudio Contable Ríos", title: "Asistente Contable", start: "2019-03", end: "2021-03", location: "Buenos Aires", bullets: ["Liquidación de impuestos y conciliaciones"] },
      ],
      education: [{ institution: "Universidad de Buenos Aires", degree: "Contadora Pública", year: "2019" }],
      skills: ["Auditoría", "NIIF", "Excel avanzado", "Impuestos"],
      languages: [L("Español", "Nativo"), L("Inglés", "C1")], certifications: [],
    },
    jobs: ["mercor-finance-operations-audit-support-evaluator", "mercor-fp-and-a-corporate-finance-evaluator"],
  },
];

/**
 * Pedro's own CV: a placeholder slot only (A11). Fill `cv` locally from his real CV file when he says so; never commit it.
 * While it is null the runner skips it.
 */
export const OWNER_SLOT: { id: string; docLanguage: "pt"; messageLanguage: "pt"; cv: EvalFixture["cv"] | null; jobs: string[] } = {
  id: "owner",
  docLanguage: "pt",
  messageLanguage: "pt",
  cv: null,
  jobs: ["mercor-ai-safety-practitioner", "mercor-writing-expert"],
};
