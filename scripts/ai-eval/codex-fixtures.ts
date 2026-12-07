/**
 * Codex tuning set · 8 FICTITIOUS CVs (invented people, employers and schools; no names, contacts or links: the CV format
 * has none), in PT and EN, for the profiles SOJI sees most: AI trainer, designer, support, developer, translator and a
 * nurse turned medical coder. Each is paired with public roles from jobs.snapshot.json; some pairings are imperfect on
 * purpose (a translator without German for a German role) so gaps[] and the "no invented facts" rules are exercised.
 */
import type { EvalFixture } from "./fixtures";

const L = (language: string, level: string) => ({ language, level });

export const CODEX_FIXTURES: EvalFixture[] = [
  {
    id: "cx-ai-trainer-en", area: "ai-trainer", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "AI data trainer and writing evaluator",
      summary: "Writer and AI trainer with 3 years rating and rewriting model answers for accuracy, tone and safety.",
      experience: [
        { company: "Northgate Data Services", title: "AI Trainer (contract)", start: "2023-03", end: "Present", location: "Remote", bullets: ["Rated and rewrote about 60 model answers a week against written guidelines", "Wrote adversarial prompts to test refusal and safety behaviour", "Flagged guideline gaps to the project lead in a weekly report"] },
        { company: "Brightline Media", title: "Content Writer", start: "2020-01", end: "2023-02", location: "Manchester", bullets: ["Wrote and edited 8 to 10 articles a month on consumer technology", "Fact-checked drafts from freelance writers"] },
      ],
      education: [{ institution: "University of Leeds", degree: "BA English Literature", year: "2019" }],
      skills: ["Response evaluation", "Prompt writing", "Editing", "Fact-checking", "Style guides"],
      languages: [L("English", "Native"), L("French", "B1")], certifications: [],
    },
    jobs: ["mercor-ai-safety-red-teamer", "mercor-writing-expert"],
  },
  {
    id: "cx-ai-trainer-pt", area: "ai-trainer", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Avaliadora de respostas de IA",
      summary: "Licenciada em Linguística, com 2 anos a avaliar e corrigir respostas de modelos de linguagem em português.",
      experience: [
        { company: "Vértice Anotações", title: "Avaliadora de IA (freelancer)", start: "2023-09", end: "Atual", location: "Remoto", bullets: ["Avaliação de respostas de chatbots em português europeu segundo critérios de rigor e segurança", "Correção de traduções automáticas de inglês para português", "Classificação de conteúdos sensíveis em lotes de 200 exemplos"] },
        { company: "Escola de Línguas Atlântico", title: "Professora de Português", start: "2021-09", end: "2023-07", location: "Braga", bullets: ["Aulas de português a turmas de adultos estrangeiros", "Preparação de testes de nível"] },
      ],
      education: [{ institution: "Universidade do Minho", degree: "Licenciatura em Ciências da Linguagem", year: "2021" }],
      skills: ["Avaliação de respostas de IA", "Revisão de texto", "Tradução EN-PT", "Classificação de conteúdos"],
      languages: [L("Português", "Nativo"), L("Inglês", "C1"), L("Espanhol", "B2")], certifications: [],
    },
    jobs: ["mercor-ai-safety-practitioner", "mercor-writing-expert"],
  },
  {
    id: "cx-designer-pt", area: "designer", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Designer de produto UX/UI",
      summary: "Designer com 4 anos em aplicações web e móveis, da pesquisa com utilizadores aos protótipos testados.",
      experience: [
        { company: "Estúdio Ponto Norte", title: "Designer UX/UI", start: "2022-02", end: "Atual", location: "Porto", bullets: ["Redesenho do fluxo de reservas de uma aplicação de clínicas, testado com 12 utilizadores", "Criação e manutenção de uma biblioteca de componentes no Figma", "Entrevistas com utilizadores e síntese de resultados para a equipa de produto"] },
        { company: "Agência Faro Digital", title: "Designer Gráfica", start: "2020-06", end: "2022-01", location: "Faro", bullets: ["Peças para redes sociais e sites de clientes de turismo"] },
      ],
      education: [{ institution: "Escola Superior de Artes e Design", degree: "Licenciatura em Design de Comunicação", year: "2020" }],
      skills: ["Figma", "Prototipagem", "Testes de usabilidade", "Design systems", "Entrevistas com utilizadores"],
      languages: [L("Português", "Nativo"), L("Inglês", "C1")], certifications: ["Google UX Design Certificate"],
    },
    jobs: ["mercor-ux-ui-product-designer-uk", "tech:senior-product-designer-ashby-0f7d27"],
  },
  {
    id: "cx-support-en", area: "support", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Technical customer support specialist",
      summary: "Support specialist with 4 years in SaaS help desks, handling tickets, chat and bug reports for paying customers.",
      experience: [
        { company: "Cloudbridge Software", title: "Customer Support Specialist", start: "2022-04", end: "Present", location: "Dublin", bullets: ["Answered about 45 tickets and chats a day in Zendesk", "Reproduced bugs and filed them in Jira with clear steps", "Wrote 30 help-centre articles for common questions"] },
        { company: "Parcelpoint", title: "Customer Service Agent", start: "2020-09", end: "2022-03", location: "Dublin", bullets: ["Handled delivery questions by phone and e-mail"] },
      ],
      education: [{ institution: "Dublin Business College", degree: "Diploma in Business Studies", year: "2020" }],
      skills: ["Zendesk", "Jira", "Bug reproduction", "Help-centre writing", "API basics"],
      languages: [L("English", "Native"), L("Spanish", "B2")], certifications: [],
    },
    jobs: ["tech:technical-customer-support-specialist-elevenlabs-cca00d", "tech:product-support-specialist-emea-ashby-3a2485"],
  },
  {
    id: "cx-support-pt", area: "support", docLanguage: "pt", messageLanguage: "pt",
    cv: {
      headline: "Técnico de suporte informático",
      summary: "Técnico de suporte com 5 anos em helpdesk de primeira linha, Windows e redes de escritório.",
      experience: [
        { company: "InfoServiços Lda", title: "Técnico de Helpdesk", start: "2021-01", end: "Atual", location: "Lisboa", bullets: ["Resolução de pedidos de suporte Windows e Office por telefone e acesso remoto", "Configuração de portáteis novos para cerca de 20 colaboradores por mês", "Gestão de contas de utilizadores no Active Directory"] },
        { company: "Loja TecnoCasa", title: "Técnico de Reparações", start: "2019-03", end: "2020-12", location: "Setúbal", bullets: ["Diagnóstico e reparação de computadores de clientes"] },
      ],
      education: [{ institution: "Escola Profissional de Setúbal", degree: "Curso Profissional de Técnico de Gestão de Equipamentos Informáticos", year: "2019" }],
      skills: ["Windows", "Active Directory", "Office 365", "Acesso remoto", "Redes de escritório"],
      languages: [L("Português", "Nativo"), L("Inglês", "B2")], certifications: ["CompTIA A+"],
    },
    jobs: ["tech:customer-support-engineer-tier-1-windows-brazil-jumpcloud-f108b9"],
  },
  {
    id: "cx-developer-en", area: "developer", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Backend developer (Python and SQL)",
      summary: "Backend developer with 5 years building APIs and data jobs in Python and PostgreSQL.",
      experience: [
        { company: "Ledgerline", title: "Backend Developer", start: "2021-05", end: "Present", location: "Remote", bullets: ["Built and maintained REST APIs in Python (FastAPI) used by the billing team", "Wrote SQL reports and nightly data jobs on PostgreSQL", "Cut a slow invoice export from 40 minutes to 6 by rewriting its queries"] },
        { company: "Webcraft Studio", title: "Junior Developer", start: "2019-09", end: "2021-04", location: "Bristol", bullets: ["Built small e-commerce sites for local shops"] },
      ],
      education: [{ institution: "University of the West of England", degree: "BSc Computer Science", year: "2019" }],
      skills: ["Python", "FastAPI", "PostgreSQL", "SQL", "Git", "Docker"],
      languages: [L("English", "Native")], certifications: [],
    },
    jobs: ["micro1-software-engineer", "mercor-shopify-sql-expert"],
  },
  {
    id: "cx-translator-pt", area: "translator", docLanguage: "pt", messageLanguage: "en",
    cv: {
      headline: "Tradutora EN-PT e revisora",
      summary: "Tradutora freelancer com 6 anos de tradução técnica e de marketing de inglês para português europeu.",
      experience: [
        { company: "Trabalho independente", title: "Tradutora freelancer", start: "2019-01", end: "Atual", location: "Remoto", bullets: ["Tradução de manuais técnicos e textos de marketing de inglês para português", "Revisão de traduções de outros tradutores para agências", "Uso diário de memórias de tradução no Trados e no memoQ"] },
        { company: "Agência Palavra Certa", title: "Tradutora júnior", start: "2017-10", end: "2018-12", location: "Lisboa", bullets: ["Tradução de documentos comerciais"] },
      ],
      education: [{ institution: "Universidade Nova de Lisboa", degree: "Mestrado em Tradução", year: "2017" }],
      skills: ["Tradução EN-PT", "Revisão", "Trados", "memoQ", "Localização"],
      languages: [L("Português", "Nativo"), L("Inglês", "C2"), L("Francês", "B2")], certifications: [],
    },
    jobs: ["tech:translator-linguist-freelance-elevenlabs-0bc168", "tech:data-annotation-specialist-german-writer-translator-cohere-4196b3"],
  },
  {
    id: "cx-medical-coder-en", area: "medical", docLanguage: "en", messageLanguage: "en",
    cv: {
      headline: "Medical coder and former ward nurse",
      summary: "Registered nurse with 5 years on medical wards, now 2 years coding inpatient records with ICD-10.",
      experience: [
        { company: "Riverside Health Records", title: "Clinical Coder", start: "2023-01", end: "Present", location: "Remote", bullets: ["Coded inpatient discharge records with ICD-10 and OPCS-4", "Queried clinicians when notes were unclear before coding", "Took part in monthly coding audits"] },
        { company: "St Aldwyn Hospital", title: "Staff Nurse", start: "2018-02", end: "2022-12", location: "Leicester", bullets: ["Cared for up to 8 patients a shift on an acute medical ward", "Kept care records in the electronic patient record"] },
      ],
      education: [{ institution: "University of Leicester", degree: "BSc Adult Nursing", year: "2018" }],
      skills: ["ICD-10", "OPCS-4", "Clinical coding", "Electronic patient records", "Clinical documentation"],
      languages: [L("English", "Native")], certifications: ["Accredited Clinical Coder"],
    },
    jobs: ["mercor-healthcare-operations-evaluator", "tech:fractional-clinical-nursing-informaticist-lunar-e5cc32"],
  },
];
