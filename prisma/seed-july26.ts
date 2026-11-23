import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Translation = { title: string; summary: string; description: string };
type JobInput = {
  slug: string;
  company: string;
  location: string;
  contractType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "FREELANCE";
  salaryMin: number | null;
  salaryMax: number | null;
  referralUrl: string;
  en: Translation;
  pt: Translation;
};

// ---------------------------------------------------------------------------
// Bucket B: generic "Evaluator" roles — same template, domain phrase swapped.
// ---------------------------------------------------------------------------

const evaluatorRoles: {
  slug: string;
  titleEn: string;
  titlePt: string;
  domainEn: string;
  domainPt: string;
  referralUrl: string;
}[] = [
  {
    slug: "mercor-bi-dashboards-performance-reporting-evaluator",
    titleEn: "BI Dashboards & Performance Reporting Evaluator",
    titlePt: "Avaliador de Dashboards de BI e Reporting de Performance",
    domainEn: "BI dashboards / performance reporting",
    domainPt: "dashboards de BI / reporting de performance",
    referralUrl: "https://t.mercor.com/kppoO",
  },
  {
    slug: "mercor-cybersecurity-it-grc-evaluator",
    titleEn: "Cybersecurity & IT GRC Evaluator",
    titlePt: "Avaliador de Cibersegurança e IT GRC",
    domainEn: "cybersecurity / IT GRC",
    domainPt: "cibersegurança / IT GRC",
    referralUrl: "https://t.mercor.com/b29MV",
  },
  {
    slug: "mercor-data-analysis-quantitative-readouts-evaluator",
    titleEn: "Data Analysis & Quantitative Readouts Evaluator",
    titlePt: "Avaliador de Análise de Dados e Relatórios Quantitativos",
    domainEn: "data analysis / quantitative readouts",
    domainPt: "análise de dados / relatórios quantitativos",
    referralUrl: "https://t.mercor.com/KMCg7",
  },
  {
    slug: "mercor-data-quality-crm-operations-evaluator",
    titleEn: "Data Quality & CRM Operations Evaluator",
    titlePt: "Avaliador de Qualidade de Dados e Operações de CRM",
    domainEn: "data quality / CRM operations",
    domainPt: "qualidade de dados / operações de CRM",
    referralUrl: "https://t.mercor.com/pXVZx",
  },
  {
    slug: "mercor-document-deck-production-qa-evaluator",
    titleEn: "Document & Deck Production QA Evaluator",
    titlePt: "Avaliador de QA de Documentos e Apresentações",
    domainEn: "document/deck production QA",
    domainPt: "controlo de qualidade de documentos e apresentações",
    referralUrl: "https://t.mercor.com/EVAwo",
  },
  {
    slug: "mercor-education-school-evaluator",
    titleEn: "Education & School Evaluator",
    titlePt: "Avaliador de Educação e Gestão Escolar",
    domainEn: "education / school",
    domainPt: "educação / gestão escolar",
    referralUrl: "https://t.mercor.com/bIJCN",
  },
  {
    slug: "mercor-fp-and-a-corporate-finance-evaluator",
    titleEn: "FP&A & Corporate Finance Evaluator",
    titlePt: "Avaliador de FP&A e Finanças Corporativas",
    domainEn: "FP&A / corporate finance",
    domainPt: "FP&A / finanças corporativas",
    referralUrl: "https://t.mercor.com/reazw",
  },
  {
    slug: "mercor-finance-operations-audit-support-evaluator",
    titleEn: "Finance Operations & Audit Support Evaluator",
    titlePt: "Avaliador de Operações Financeiras e Apoio a Auditoria",
    domainEn: "finance operations / audit support",
    domainPt: "operações financeiras / apoio a auditoria",
    referralUrl: "https://t.mercor.com/BWDdg",
  },
  {
    slug: "mercor-general-business-strategy-management-evaluator",
    titleEn: "General Business Strategy & Management Evaluator",
    titlePt: "Avaliador de Estratégia Empresarial e Gestão",
    domainEn: "general business strategy / management",
    domainPt: "estratégia empresarial / gestão",
    referralUrl: "https://t.mercor.com/GW0iu",
  },
  {
    slug: "mercor-general-finance-accounting-evaluator",
    titleEn: "General Finance & Accounting Evaluator",
    titlePt: "Avaliador de Finanças e Contabilidade",
    domainEn: "general finance / accounting",
    domainPt: "finanças / contabilidade",
    referralUrl: "https://t.mercor.com/gvkS0",
  },
  {
    slug: "mercor-healthcare-operations-evaluator",
    titleEn: "Healthcare Operations Evaluator",
    titlePt: "Avaliador de Operações de Saúde",
    domainEn: "healthcare operations",
    domainPt: "operações de saúde",
    referralUrl: "https://t.mercor.com/acnMD",
  },
  {
    slug: "mercor-investment-analysis-valuation-credit-evaluator",
    titleEn: "Investment Analysis, Valuation & Credit Evaluator",
    titlePt: "Avaliador de Análise de Investimento, Avaliação e Crédito",
    domainEn: "investment analysis / valuation / credit",
    domainPt: "análise de investimento / avaliação / crédito",
    referralUrl: "https://t.mercor.com/EjRWQ",
  },
  {
    slug: "mercor-market-research-competitive-intelligence-evaluator",
    titleEn: "Market Research & Competitive Intelligence Evaluator",
    titlePt: "Avaliador de Pesquisa de Mercado e Inteligência Competitiva",
    domainEn: "market research / competitive intelligence",
    domainPt: "pesquisa de mercado / inteligência competitiva",
    referralUrl: "https://t.mercor.com/xkkRT",
  },
  {
    slug: "mercor-operations-inventory-capacity-planning-evaluator",
    titleEn: "Operations, Inventory & Capacity Planning Evaluator",
    titlePt: "Avaliador de Operações, Inventário e Planeamento de Capacidade",
    domainEn: "operations / inventory / capacity planning",
    domainPt: "operações / inventário / planeamento de capacidade",
    referralUrl: "https://t.mercor.com/aW3wv",
  },
  {
    slug: "mercor-people-ops-recruiting-evaluator",
    titleEn: "People Ops & Recruiting Evaluator",
    titlePt: "Avaliador de People Ops e Recrutamento",
    domainEn: "people ops / recruiting",
    domainPt: "people ops / recrutamento",
    referralUrl: "https://t.mercor.com/YRoyy",
  },
  {
    slug: "mercor-personal-finance-consumer-planning-evaluator",
    titleEn: "Personal Finance & Consumer Planning Evaluator",
    titlePt: "Avaliador de Finanças Pessoais e Planeamento do Consumidor",
    domainEn: "personal finance / consumer planning",
    domainPt: "finanças pessoais / planeamento financeiro do consumidor",
    referralUrl: "https://t.mercor.com/26vMW",
  },
  {
    slug: "mercor-process-improvement-sops-evaluator",
    titleEn: "Process Improvement & SOPs Evaluator",
    titlePt: "Avaliador de Melhoria de Processos e SOPs",
    domainEn: "process improvement / SOPs",
    domainPt: "melhoria de processos / SOPs",
    referralUrl: "https://t.mercor.com/42D35",
  },
  {
    slug: "mercor-product-launch-experiment-readiness-evaluator",
    titleEn: "Product Launch & Experiment Readiness Evaluator",
    titlePt: "Avaliador de Lançamento de Produto e Preparação de Experiências",
    domainEn: "product launch / experiment readiness",
    domainPt: "lançamento de produto / preparação de experiências",
    referralUrl: "https://t.mercor.com/4QF2E",
  },
  {
    slug: "mercor-product-management-roadmap-prd-evaluator",
    titleEn: "Product Management, Roadmap & PRD Evaluator",
    titlePt: "Avaliador de Gestão de Produto, Roadmap e PRDs",
    domainEn: "product management / roadmap / PRD",
    domainPt: "gestão de produto / roadmap / PRDs",
    referralUrl: "https://t.mercor.com/PI7er",
  },
  {
    slug: "mercor-program-management-implementation-planning-evaluator",
    titleEn: "Program Management & Implementation Planning Evaluator",
    titlePt: "Avaliador de Gestão de Programas e Planeamento de Implementação",
    domainEn: "program management / implementation planning",
    domainPt: "gestão de programas / planeamento de implementação",
    referralUrl: "https://t.mercor.com/cUZ1F",
  },
  {
    slug: "mercor-public-health-communications-evaluator",
    titleEn: "Public Health Communications Evaluator",
    titlePt: "Avaliador de Comunicação em Saúde Pública",
    domainEn: "public health communications",
    domainPt: "comunicação em saúde pública",
    referralUrl: "https://t.mercor.com/LC1Wq",
  },
  {
    slug: "mercor-spreadsheet-qa-workbook-maintenance-evaluator",
    titleEn: "Spreadsheet QA & Workbook Maintenance Evaluator",
    titlePt: "Avaliador de QA de Folhas de Cálculo e Manutenção de Workbooks",
    domainEn: "spreadsheet QA / workbook maintenance",
    domainPt: "QA de folhas de cálculo / manutenção de workbooks",
    referralUrl: "https://t.mercor.com/ayc5J",
  },
  {
    slug: "mercor-user-customer-research-feedback-synthesis-evaluator",
    titleEn: "User & Customer Research / Feedback Synthesis Evaluator",
    titlePt: "Avaliador de Investigação de Utilizadores/Clientes e Síntese de Feedback",
    domainEn: "user/customer research and feedback synthesis",
    domainPt: "investigação de utilizadores/clientes e síntese de feedback",
    referralUrl: "https://t.mercor.com/WwGlY",
  },
];

function evaluatorEn({ domainEn }: { domainEn: string }): Omit<Translation, "title"> {
  return {
    summary: `Evaluate AI-generated ${domainEn} work products for accuracy, rigor, and quality — fully remote, flexible hours.`,
    description: `Mercor is hiring expert Evaluators in ${domainEn} to review and assess AI-generated work products (documents, spreadsheets, and slide decks) for accuracy, rigor, and domain quality. You'll apply deep subject-matter expertise to grade outputs, on a remote, hourly engagement.

## What you'll do

- Evaluate AI-generated artifacts against domain-specific quality rubrics
- Identify factual, aesthetic, and presentation errors
- Provide clear, structured written feedback

## What we're looking for

- 5+ years of relevant professional experience in ${domainEn}
- Native or professional fluency in English
- Highly proficient in Microsoft Office and Google Workspace, especially Slides
- Advanced degree (Master's or higher) is a plus

## Pay & logistics

Independent contractor role, paid hourly, weekly payouts via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
  };
}

function evaluatorPt({ domainPt }: { domainPt: string }): Omit<Translation, "title"> {
  return {
    summary: `Avalia produtos de trabalho gerados por IA em ${domainPt} quanto a precisão, rigor e qualidade — 100% remoto, horário flexível.`,
    description: `A Mercor está a contratar Avaliadores especialistas em ${domainPt} para rever e avaliar produtos de trabalho gerados por IA (documentos, folhas de cálculo e apresentações) quanto a precisão, rigor e qualidade técnica. Vais aplicar conhecimento especializado profundo para classificar resultados, num regime remoto e à hora.

## O que vais fazer

- Avaliar artefactos gerados por IA face a rubricas de qualidade específicas do domínio
- Identificar erros factuais, estéticos e de apresentação
- Dar feedback escrito claro e estruturado

## O que procuramos

- 5+ anos de experiência profissional relevante em ${domainPt}
- Inglês fluente (nativo ou profissional)
- Elevada proficiência em Microsoft Office e Google Workspace, especialmente Slides
- Grau avançado (Mestrado ou superior) é uma mais-valia

## Pagamento & logística

Função como contratado independente, paga à hora, com pagamentos semanais via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
  };
}

const evaluatorJobs: JobInput[] = evaluatorRoles.map((r) => ({
  slug: r.slug,
  company: "Mercor",
  location: "Worldwide",
  contractType: "CONTRACT",
  salaryMin: null,
  salaryMax: null,
  referralUrl: r.referralUrl,
  en: { title: r.titleEn, ...evaluatorEn(r) },
  pt: { title: r.titlePt, ...evaluatorPt(r) },
}));

// ---------------------------------------------------------------------------
// Bucket A + C: unique roles with their own descriptions.
// ---------------------------------------------------------------------------

const uniqueJobs: JobInput[] = [
  {
    slug: "mercor-accounting-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/hIino",
    en: {
      title: "Accounting Expert",
      summary:
        "Design grading criteria and score AI-generated accounting work — reconciliations, close packages, technical memos — fully remote, flexible hours.",
      description: `Mercor is partnering with a leading AI research organization to engage experienced accountants for a project evaluating how well AI systems perform real-world accounting work. Rather than producing deliverables yourself, you'll define what excellent work looks like.

## What you'll do

- Design precise, task-specific grading criteria for real-world accounting deliverables (reconciliations, close packages, financial statements and disclosures, workpapers, technical accounting memos)
- Score AI-generated and human work samples against those criteria, with detailed written justifications for every score
- Apply consistent, evidence-based judgment so scores are reproducible and defensible
- Incorporate structured feedback from senior reviewers and iterate quickly

## What we're looking for

- 5+ years of professional accounting experience, ideally in audit, assurance, or advisory at a leading firm, or in a senior accounting role at a large public company
- CPA or equivalent certification strongly preferred
- Deep fluency in US GAAP, month-end close, reconciliations, financial statement preparation, and audit-ready workpapers
- Exceptionally strong written communication
- Prior experience with AI training or evaluation is a plus

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Contabilidade",
      summary:
        "Desenha critérios de avaliação e classifica trabalho de contabilidade gerado por IA — reconciliações, fecho de contas, memos técnicos — 100% remoto.",
      description: `A Mercor está a colaborar com uma organização de investigação em IA de topo para envolver contabilistas experientes num projeto que avalia o desempenho de sistemas de IA em trabalho real de contabilidade. Em vez de produzires entregáveis, vais definir o que é um trabalho de excelência.

## O que vais fazer

- Desenhar critérios de avaliação precisos e específicos para entregáveis reais de contabilidade (reconciliações, fecho de contas, demonstrações financeiras e anexos, papéis de trabalho, memos técnicos)
- Classificar amostras de trabalho geradas por IA e por humanos face a esses critérios, com justificações escritas detalhadas
- Aplicar julgamento consistente e baseado em evidência para que as classificações sejam reprodutíveis e defensáveis
- Incorporar feedback estruturado de revisores seniores e iterar rapidamente

## O que procuramos

- 5+ anos de experiência profissional em contabilidade, idealmente em auditoria, assurance ou advisory numa firma de topo, ou em cargo sénior de contabilidade numa empresa cotada
- Certificação CPA ou equivalente fortemente preferida
- Domínio profundo de US GAAP, fecho mensal, reconciliações, preparação de demonstrações financeiras e papéis de trabalho de auditoria
- Comunicação escrita excecional
- Experiência prévia com treino ou avaliação de IA é uma mais-valia

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-accounting-specialist-uk",
    company: "Mercor",
    location: "United Kingdom",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/W4GuD",
    en: {
      title: "Accounting Specialist (UK-Based)",
      summary:
        "UK-based ASC 606 revenue recognition specialists needed to build and evaluate accounting scenarios for a frontier AI lab — up to 40 hrs/week.",
      description: `Mercor is recruiting UK-based Accounting Specialists with ASC 606 revenue recognition experience for a research project with a leading frontier AI lab.

## What you'll do

- Create, review, and evaluate high-quality accounting scenarios involving revenue recognition, technical accounting, audit, and financial reporting
- Analyze customer contracts, performance obligations, transaction price allocation, and revenue timing
- Apply technical accounting judgment and explain revenue recognition conclusions clearly
- Contribute high-quality training data for frontier AI systems, up to 40 hours per week

## What we're looking for

- Background at a leading accounting, audit, or advisory firm (Big Four, mid-tier, or equivalent)
- Hands-on experience with ASC 606 revenue recognition, contract review, and revenue policy assessment
- Must be based in the United Kingdom with the right to work there

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Contabilidade (Reino Unido)",
      summary:
        "Especialistas em reconhecimento de receita (ASC 606) sediados no Reino Unido para construir e avaliar cenários de contabilidade para um laboratório de IA de topo — até 40h/semana.",
      description: `A Mercor está a recrutar Especialistas em Contabilidade sediados no Reino Unido, com experiência em reconhecimento de receita (ASC 606), para um projeto de investigação com um laboratório de IA de topo.

## O que vais fazer

- Criar, rever e avaliar cenários de contabilidade de alta qualidade envolvendo reconhecimento de receita, contabilidade técnica, auditoria e reporting financeiro
- Analisar contratos com clientes, obrigações de desempenho, alocação de preço da transação e momento de reconhecimento de receita
- Aplicar julgamento técnico contabilístico e explicar claramente as conclusões
- Contribuir com dados de treino de alta qualidade para sistemas de IA, até 40 horas por semana

## O que procuramos

- Background numa firma de contabilidade, auditoria ou advisory de topo (Big Four, mid-tier ou equivalente)
- Experiência prática com ASC 606, revisão de contratos e avaliação de políticas de receita
- Sediado no Reino Unido, com direito a trabalhar no país

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-credit-expert",
    company: "Mercor",
    location: "United States, United Kingdom, Canada, Europe, or Australia",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/SZxVL",
    en: {
      title: "Credit Expert",
      summary:
        "Bring credit and financial-modeling expertise to a frontier AI research project — at least 10 hrs/week, fully remote.",
      description: `Mercor is recruiting US/UK/Canada/Europe/Australia-based Credit Experts for a research project with a leading foundational model AI lab.

## What you'll do

Apply your credit expertise across at least one of: credit and financial modeling, credit rating analysis, cash flow and liquidity analysis, covenant analysis, liquidation and recovery analysis, or structured credit and securitization analysis. Successful contributions increase the odds of being selected for future projects.

## What we're looking for

- At least 2 years of experience at a top firm (credit hedge fund, private credit, leveraged finance, restructuring advisory, or distressed debt fund)
- Able to commit at least 10 hours per week
- Based in the US, UK, Canada, Europe, or Australia

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Crédito",
      summary:
        "Aplica a tua experiência em crédito e modelação financeira num projeto de investigação de IA de topo — mínimo 10h/semana, 100% remoto.",
      description: `A Mercor está a recrutar Especialistas em Crédito sediados nos EUA/Reino Unido/Canadá/Europa/Austrália para um projeto de investigação com um laboratório de IA de topo.

## O que vais fazer

Aplicar a tua experiência em crédito numa ou mais destas áreas: modelação de crédito e financeira, análise de rating de crédito, análise de cash flow e liquidez, análise de covenants, análise de liquidação e recuperação, ou crédito estruturado e titularização. Contribuições bem-sucedidas aumentam a probabilidade de seres selecionado para projetos futuros.

## O que procuramos

- Pelo menos 2 anos de experiência numa firma de topo (hedge fund de crédito, crédito privado, leveraged finance, restructuring advisory, ou fundo de dívida distressed)
- Disponibilidade de pelo menos 10 horas por semana
- Sediado nos EUA, Reino Unido, Canadá, Europa ou Austrália

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-design-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: 80,
    salaryMax: 150,
    referralUrl: "https://t.mercor.com/fh8L3",
    en: {
      title: "Design Expert",
      summary:
        "Design grading criteria and score AI-generated design work — brand systems, campaigns, layouts — $80–$150/hr, fully remote.",
      description: `Mercor is partnering with a leading AI research organization to engage experienced designers for a project evaluating how well AI systems perform real-world design work. Rather than producing deliverables yourself, you'll define what excellent work looks like.

## What you'll do

- Design precise, task-specific grading criteria for real-world design deliverables (brand identity systems, campaign and marketing visuals, presentation and layout design, packaging concepts, digital and social assets)
- Score AI-generated and human work samples against those criteria, with detailed written justifications
- Apply consistent, evidence-based judgment so scores are reproducible and defensible
- Incorporate structured feedback from senior reviewers and iterate quickly

## What we're looking for

- 5+ years of professional experience in graphic, brand, or visual design
- Background at a world-class design studio or creative agency, or a senior design role at a leading consumer or technology brand
- Deep fluency in typography, layout, color, composition, and brand systems
- Exceptionally strong written communication
- Prior experience with AI training or evaluation is a plus

## Pay & logistics

$80–$150 per hour. Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Design",
      summary:
        "Desenha critérios de avaliação e classifica trabalho de design gerado por IA — sistemas de marca, campanhas, layouts — $80–$150/h, 100% remoto.",
      description: `A Mercor está a colaborar com uma organização de investigação em IA de topo para envolver designers experientes num projeto que avalia o desempenho de sistemas de IA em trabalho real de design. Em vez de produzires entregáveis, vais definir o que é um trabalho de excelência.

## O que vais fazer

- Desenhar critérios de avaliação precisos para entregáveis reais de design (sistemas de identidade de marca, visuais de campanha, apresentações e layouts, conceitos de embalagem, ativos digitais e sociais)
- Classificar amostras de trabalho geradas por IA e por humanos face a esses critérios, com justificações escritas detalhadas
- Aplicar julgamento consistente e baseado em evidência
- Incorporar feedback estruturado de revisores seniores e iterar rapidamente

## O que procuramos

- 5+ anos de experiência profissional em design gráfico, de marca ou visual
- Background num estúdio de design ou agência criativa de topo, ou cargo sénior numa marca de consumo ou tecnologia
- Domínio profundo de tipografia, layout, cor, composição e sistemas de marca
- Comunicação escrita excecional
- Experiência prévia com treino ou avaliação de IA é uma mais-valia

## Pagamento & logística

$80–$150 por hora. Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-investment-banking-expert",
    company: "Mercor",
    location: "Australia, Austria, Belgium, Canada, France, Germany, Liechtenstein, Luxembourg, Monaco, Netherlands, Switzerland, United Kingdom, United States",
    contractType: "CONTRACT",
    salaryMin: 100,
    salaryMax: 130,
    referralUrl: "https://t.mercor.com/UOC06",
    en: {
      title: "Investment Banking Expert",
      summary:
        "Bring financial modeling and deal experience to a frontier AI research project — $100–$130/hr, at least 10 hrs/week.",
      description: `Mercor is recruiting Investment Banking Experts for a research project with a leading foundational model AI lab.

## What you'll do

Apply your investment banking expertise across at least one of: financial modeling, pitch decks, investment/analysis summaries and memos, or company/industry analysis. This is a minimum four-week engagement with potential for extension.

## What we're looking for

- At least 2 years of experience at a top investment banking firm
- Able to commit at least 10 hours per week
- Based in the US, UK, Canada, Europe, or Australia

## Pay & logistics

$100–$130 per hour, with potential for increases for top performers. Independent contractor role, paid weekly via Stripe or Wise. Fully remote. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Banca de Investimento",
      summary:
        "Aplica a tua experiência em modelação financeira e deals num projeto de investigação de IA de topo — $100–$130/h, mínimo 10h/semana.",
      description: `A Mercor está a recrutar Especialistas em Banca de Investimento para um projeto de investigação com um laboratório de IA de topo.

## O que vais fazer

Aplicar a tua experiência em banca de investimento numa ou mais destas áreas: modelação financeira, pitch decks, memos e sumários de análise de investimento, ou análise de empresas/indústria. Este é um compromisso mínimo de quatro semanas, com potencial de extensão.

## O que procuramos

- Pelo menos 2 anos de experiência numa firma de banca de investimento de topo
- Disponibilidade de pelo menos 10 horas por semana
- Sediado nos EUA, Reino Unido, Canadá, Europa ou Austrália

## Pagamento & logística

$100–$130 por hora, com potencial de aumento para os melhores performers. Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-investment-banking-ma-specialist-uk",
    company: "Mercor",
    location: "United Kingdom",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/S0A9Q",
    en: {
      title: "Investment Banking M&A Specialist (UK-Based)",
      summary:
        "UK-based M&A specialists needed to build banking scenarios for a frontier AI lab — up to 40 hrs/week, fully remote.",
      description: `Mercor is recruiting UK-based Investment Banking M&A Specialists for a research project with a leading frontier AI lab.

## What you'll do

- Create, review, and evaluate high-quality banking and M&A scenarios
- Apply experience in financial modeling, valuation, company/industry analysis, due diligence, and transaction execution
- Translate complex financial information into clear recommendations
- Contribute high-quality training data for frontier AI systems, up to 40 hours per week

## What we're looking for

- Background at a leading global investment bank with a strong M&A practice
- Hands-on M&A transaction experience: financial modeling, due diligence, pitch books, deal execution
- Must be based in the United Kingdom with the right to work there

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em M&A / Banca de Investimento (Reino Unido)",
      summary:
        "Especialistas em M&A sediados no Reino Unido para construir cenários de banca para um laboratório de IA de topo — até 40h/semana, 100% remoto.",
      description: `A Mercor está a recrutar Especialistas em M&A / Banca de Investimento sediados no Reino Unido para um projeto de investigação com um laboratório de IA de topo.

## O que vais fazer

- Criar, rever e avaliar cenários de banca e M&A de alta qualidade
- Aplicar experiência em modelação financeira, avaliação, análise de empresas/indústria, due diligence e execução de transações
- Traduzir informação financeira complexa em recomendações claras
- Contribuir com dados de treino de alta qualidade para sistemas de IA, até 40 horas por semana

## O que procuramos

- Background num banco de investimento global de topo com forte prática de M&A
- Experiência prática em transações de M&A: modelação financeira, due diligence, pitch books, execução de deals
- Sediado no Reino Unido, com direito a trabalhar no país

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-legal-expert",
    company: "Mercor",
    location: "United States, United Kingdom, or Canada",
    contractType: "CONTRACT",
    salaryMin: 100,
    salaryMax: 150,
    referralUrl: "https://t.mercor.com/ozMDC",
    en: {
      title: "Legal Expert (Employment Law)",
      summary:
        "Evaluate AI-generated legal reasoning on employment and labor disputes — $100–$150/hr, 6–15 hrs/week, fully remote.",
      description: `Mercor is partnering with a leading AI lab to train frontier models on high-quality legal reasoning data. We're hiring Legal Experts to evaluate model outputs on realistic employment-law scenarios.

## What you'll do

- Evaluate two AI-generated responses to the same prompt for correctness, accuracy, and client-readiness
- Provide written feedback the research team uses to improve model behavior
- Participate in onboarding office hours and specialty calibration sessions

## What we're looking for

- 2+ years of professional experience in employment/labor law (law firm, in-house, government agency, or union)
- J.D. (U.S.) or LL.B./LL.M. from an accredited law school, licensed to practice in the U.S.
- Strong legal research, writing, and case-law analysis skills

## Pay & logistics

$100–$150/hour, 6–15 hours per week, fully remote, own schedule. Paid weekly via Stripe or Wise. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista Jurídico (Direito Laboral)",
      summary:
        "Avalia raciocínio jurídico gerado por IA em cenários de direito laboral — $100–$150/h, 6–15h/semana, 100% remoto.",
      description: `A Mercor está a colaborar com um laboratório de IA de topo para treinar modelos frontier com dados de raciocínio jurídico de alta qualidade. Estamos a contratar Especialistas Jurídicos para avaliar respostas de modelos em cenários realistas de direito laboral.

## O que vais fazer

- Avaliar duas respostas geradas por IA à mesma pergunta quanto a correção, precisão e prontidão para cliente
- Dar feedback escrito usado pela equipa de investigação para melhorar o comportamento do modelo
- Participar em sessões de onboarding e calibração de especialidade

## O que procuramos

- 2+ anos de experiência profissional em direito laboral/emprego (escritório de advogados, in-house, entidade governamental ou sindicato)
- J.D. (EUA) ou LL.B./LL.M. de uma faculdade de direito reconhecida, licenciado para exercer nos EUA
- Fortes competências de investigação jurídica, escrita e análise de jurisprudência

## Pagamento & logística

$100–$150/hora, 6–15 horas por semana, 100% remoto, horário próprio. Pago semanalmente via Stripe ou Wise. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-ml-nlp-expert-us",
    company: "Mercor",
    location: "United States",
    contractType: "PART_TIME",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/KrOKV",
    en: {
      title: "Machine Learning & NLP Expert (US-Based)",
      summary:
        "Author ML/NLP tasks and evaluate frontier model outputs, ~20 hrs/week, part-time W-2 role placed at a leading AI lab.",
      description: `Join a leading AI lab's GenAI team as a ground-truth expert in machine learning and NLP. This is a part-time W-2 role via Cincinnatus LLC, placed within the client's extended workforce.

## What you'll do

- Design challenging, real-world ML and NLP problems targeting specific capability gaps in a frontier AI model
- Build problems into an agentic development environment using Python
- Evaluate the target model's performance and classify failure modes
- Collaborate with fellow subject-matter experts to keep evaluations consistent

## What we're looking for

- Deep, hands-on experience in ML and/or NLP (industry, research, or graduate/PhD background)
- Working proficiency in Python
- Strong command of modern ML/NLP methods, including transformers and LLMs
- Able to commit approximately 20 hours per week
- Must be based in the United States

## Pay & logistics

Part-time W-2 employment via Cincinnatus LLC, paid via standard payroll. Fully remote within the US.`,
    },
    pt: {
      title: "Especialista em Machine Learning e NLP (EUA)",
      summary:
        "Cria tarefas de ML/NLP e avalia resultados de modelos frontier, ~20h/semana, função part-time W-2 alocada a um laboratório de IA de topo.",
      description: `Junta-te à equipa GenAI de um laboratório de IA de topo como especialista ground-truth em machine learning e NLP. Esta é uma função part-time W-2 via Cincinnatus LLC, alocada à força de trabalho alargada do cliente.

## O que vais fazer

- Desenhar problemas reais e desafiantes de ML/NLP que visem lacunas específicas de capacidade num modelo de IA frontier
- Construir os problemas num ambiente de desenvolvimento agentic usando Python
- Avaliar o desempenho do modelo alvo e classificar os modos de falha
- Colaborar com outros especialistas para manter as avaliações consistentes

## O que procuramos

- Experiência profunda e prática em ML e/ou NLP (indústria, investigação, ou background de mestrado/doutoramento)
- Proficiência prática em Python
- Domínio de métodos modernos de ML/NLP, incluindo transformers e LLMs
- Disponibilidade de cerca de 20 horas por semana
- Sediado nos Estados Unidos

## Pagamento & logística

Emprego part-time W-2 via Cincinnatus LLC, pago por payroll standard. 100% remoto dentro dos EUA.`,
    },
  },
  {
    slug: "mercor-management-consulting-expert",
    company: "Mercor",
    location: "United States or Canada",
    contractType: "PART_TIME",
    salaryMin: 100,
    salaryMax: 100,
    referralUrl: "https://t.mercor.com/piQiZ",
    en: {
      title: "Management Consulting Expert",
      summary:
        "Turn real consulting experience into training scenarios for frontier AI — $100/hr, 15–20 hrs/week, fully async.",
      description: `Frontier AI labs need domain experts who can teach models to think like a top-tier strategy consultant. This project builds a benchmark of real-world consulting scenarios used to train and evaluate AI reasoning on ambiguous, high-stakes business problems.

## What you'll do

- Turn your real consulting experience into complex, realistic business cases with a clear "right answer"
- Show how structured problem-solving (MECE, hypothesis-driven analysis, valuation, market sizing) applies to messy, real scenarios
- Write consultant-grade deliverables (recommendations, exec summaries, slide logic)
- Score AI-generated responses against objective rubrics, flagging weak reasoning or unsupported claims

## What we're looking for

- Several years in management/strategy consulting (MBB, Big Four advisory, boutique, or in-house strategy)
- Strong grounding in structured problem-solving and quantitative reasoning
- Excellent written English
- Based in the United States or Canada, available 15–20 hours per week

## Pay & logistics

$100/hour, paid weekly via Stripe or Wise. Fully remote and asynchronous. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Consultoria de Gestão",
      summary:
        "Transforma experiência real de consultoria em cenários de treino para IA frontier — $100/h, 15–20h/semana, 100% assíncrono.",
      description: `Laboratórios de IA de topo precisam de especialistas de domínio capazes de ensinar modelos a pensar como um consultor de estratégia de topo. Este projeto constrói um benchmark de cenários reais de consultoria usados para treinar e avaliar o raciocínio de IA em problemas de negócio ambíguos e de alto risco.

## O que vais fazer

- Transformar a tua experiência real de consultoria em casos de negócio complexos e realistas, com uma "resposta certa" clara
- Mostrar como problem-solving estruturado (MECE, análise orientada a hipóteses, avaliação, market sizing) se aplica a cenários reais e complexos
- Escrever entregáveis de nível consultor (recomendações, sumários executivos, lógica de slides)
- Classificar respostas geradas por IA face a rubricas objetivas, sinalizando raciocínio fraco ou afirmações sem suporte

## O que procuramos

- Vários anos em consultoria de gestão/estratégia (MBB, Big Four advisory, boutique, ou estratégia in-house)
- Forte base em problem-solving estruturado e raciocínio quantitativo
- Inglês escrito excelente
- Sediado nos Estados Unidos ou Canadá, disponível 15–20 horas por semana

## Pagamento & logística

$100/hora, pago semanalmente via Stripe ou Wise. 100% remoto e assíncrono. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-marketing-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/feNZE",
    en: {
      title: "Marketing Expert",
      summary:
        "Design grading criteria and score AI-generated marketing work — briefs, campaigns, brand positioning — fully remote, flexible hours.",
      description: `Mercor is partnering with a leading AI research organization to engage experienced marketing professionals for a project evaluating how well AI systems perform real-world marketing work.

## What you'll do

- Design precise, task-specific grading criteria for real-world marketing deliverables (creative briefs, campaign concepts and decks, brand positioning and messaging, ad copy, integrated campaign plans)
- Score AI-generated and human work samples against those criteria, with detailed written justifications
- Apply consistent, evidence-based judgment
- Incorporate structured feedback from senior reviewers and iterate quickly

## What we're looking for

- 5+ years of professional experience in marketing or advertising
- Background as a creative director, account lead, or brand strategist at a top-tier agency, or a senior brand role at a leading consumer company
- Deep fluency in creative briefs, campaign development, and brand positioning
- Exceptionally strong written communication

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Marketing",
      summary:
        "Desenha critérios de avaliação e classifica trabalho de marketing gerado por IA — briefings, campanhas, posicionamento de marca — 100% remoto.",
      description: `A Mercor está a colaborar com uma organização de investigação em IA de topo para envolver profissionais de marketing experientes num projeto que avalia o desempenho de sistemas de IA em trabalho real de marketing.

## O que vais fazer

- Desenhar critérios de avaliação precisos para entregáveis reais de marketing (briefings criativos, conceitos e decks de campanha, posicionamento e messaging de marca, copy publicitário, planos de campanha integrados)
- Classificar amostras de trabalho geradas por IA e por humanos face a esses critérios, com justificações escritas detalhadas
- Aplicar julgamento consistente e baseado em evidência
- Incorporar feedback estruturado de revisores seniores e iterar rapidamente

## O que procuramos

- 5+ anos de experiência profissional em marketing ou publicidade
- Background como diretor criativo, account lead, ou brand strategist numa agência de topo, ou cargo sénior de marca numa empresa de consumo líder
- Domínio profundo de briefings criativos, desenvolvimento de campanhas e posicionamento de marca
- Comunicação escrita excecional

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-real-estate-appraisal-expert",
    company: "Mercor",
    location: "United States or Canada",
    contractType: "PART_TIME",
    salaryMin: 60,
    salaryMax: 60,
    referralUrl: "https://t.mercor.com/F4ztD",
    en: {
      title: "Real Estate Appraisal Expert — Visual Document Understanding",
      summary:
        "Author appraisal-domain tasks to benchmark AI visual document understanding — $60/hr, 15–20 hrs/week.",
      description: `Benchmark dataset project evaluating AI models on visual document understanding and instruction-following in the Real Estate Appraisal domain.

## What you'll do

- Design complex, grounded tasks based on real appraisal workflows (comps analysis, valuation reports, property condition assessments)
- Produce expert-level reference outputs with clear, defensible answers
- Define objective rubrics for consistent evaluation
- Frame tasks that test document interpretation and instruction-following over appraisal-related visual documents

## What we're looking for

- Licensed or certified Real Estate Appraiser (Certified Residential, Certified General, or equivalent) in the US or Canada
- Active practice reading and producing appraisal reports and valuation documents
- Based in the United States or Canada, available 15–20 hours per week

## Pay & logistics

$60/hour, paid weekly via Stripe or Wise. Fully remote and asynchronous. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Avaliação Imobiliária — Compreensão de Documentos Visuais",
      summary:
        "Cria tarefas no domínio da avaliação imobiliária para testar compreensão visual de documentos por IA — $60/h, 15–20h/semana.",
      description: `Projeto de benchmark que avalia modelos de IA em compreensão de documentos visuais e seguimento de instruções no domínio da Avaliação Imobiliária.

## O que vais fazer

- Desenhar tarefas complexas e fundamentadas com base em workflows reais de avaliação (análise de comparáveis, relatórios de avaliação, avaliações do estado do imóvel)
- Produzir outputs de referência de nível especialista, com respostas claras e defensáveis
- Definir rubricas objetivas para avaliação consistente
- Criar tarefas que testem interpretação de documentos e seguimento de instruções sobre documentos visuais de avaliação

## O que procuramos

- Avaliador Imobiliário licenciado ou certificado (Certified Residential, Certified General, ou equivalente) nos EUA ou Canadá
- Prática ativa a ler e produzir relatórios de avaliação e documentos de valorização
- Sediado nos Estados Unidos ou Canadá, disponível 15–20 horas por semana

## Pagamento & logística

$60/hora, pago semanalmente via Stripe ou Wise. 100% remoto e assíncrono. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-ux-ui-product-designer-uk",
    company: "Mercor",
    location: "United Kingdom",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/wpAgZ",
    en: {
      title: "UX/UI Product Designer (UK-Based)",
      summary:
        "UK-based product designers with web engineering fluency, evaluating digital product design work for a frontier AI lab.",
      description: `Mercor is recruiting UK-based UX/UI Product Designers with technical web engineering experience for a research project with a leading frontier AI lab. This role is focused on digital product design — not brand identity or marketing sites.

## What you'll do

- Help create, review, and evaluate high-quality UX/UI product scenarios
- Apply experience across user flows, technical constraints, and design-to-engineering handoff
- Work with scenarios drawn from e-commerce, marketplaces, portals, booking flows, onboarding, and dashboards

## What we're looking for

- Experience designing complex web products end-to-end (UX/UI, design systems, component-based design)
- Comfortable with front-end engineering constraints and responsive design tradeoffs
- Must be based in the United Kingdom with the right to work there

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Product Designer UX/UI (Reino Unido)",
      summary:
        "Product designers sediados no Reino Unido, com fluência em engenharia web, a avaliar trabalho de design de produto digital para um laboratório de IA de topo.",
      description: `A Mercor está a recrutar Product Designers UX/UI sediados no Reino Unido, com experiência técnica em engenharia web, para um projeto de investigação com um laboratório de IA de topo. Esta função foca-se em design de produto digital — não identidade de marca ou sites de marketing.

## O que vais fazer

- Ajudar a criar, rever e avaliar cenários de produto UX/UI de alta qualidade
- Aplicar experiência em fluxos de utilizador, restrições técnicas e handoff design-engenharia
- Trabalhar com cenários de e-commerce, marketplaces, portais, fluxos de reserva, onboarding e dashboards

## O que procuramos

- Experiência a desenhar produtos web complexos de ponta a ponta (UX/UI, design systems, design baseado em componentes)
- À vontade com restrições de engenharia front-end e tradeoffs de design responsivo
- Sediado no Reino Unido, com direito a trabalhar no país

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-website-designer-uk",
    company: "Mercor",
    location: "United Kingdom",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/srJ1i",
    en: {
      title: "Website Designer (UK-Based)",
      summary:
        "UK-based website/digital experience designers, evaluating and shaping high-quality website design examples for a frontier AI lab.",
      description: `Mercor is recruiting UK-based Website Designers with experience at leading design studios for a research project with a leading frontier AI lab. Focused specifically on website and digital experience design — not brand identity or logo design.

## What you'll do

- Help create, review, and evaluate high-quality website design examples and digital experiences
- Apply expertise in visual design, UX, and contemporary web design standards
- Critically assess the quality, usability, and visual execution of modern websites, up to 40 hours per week

## What we're looking for

- A portfolio demonstrating excellence in website design, UX/UI, or interactive/editorial platforms
- Experience at a leading digital design studio (strong preference for Pentagram-caliber backgrounds)
- Must be based in the United Kingdom with the right to work there

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Website Designer (Reino Unido)",
      summary:
        "Designers de website/experiência digital sediados no Reino Unido, a avaliar exemplos de design de website de alta qualidade para um laboratório de IA de topo.",
      description: `A Mercor está a recrutar Website Designers sediados no Reino Unido, com experiência em estúdios de design de topo, para um projeto de investigação com um laboratório de IA de topo. Foco específico em design de website e experiência digital — não identidade de marca ou logótipos.

## O que vais fazer

- Ajudar a criar, rever e avaliar exemplos de design de website e experiências digitais de alta qualidade
- Aplicar experiência em design visual, UX e standards modernos de web design
- Avaliar criticamente qualidade, usabilidade e execução visual de websites modernos, até 40 horas por semana

## O que procuramos

- Portefólio que demonstre excelência em design de website, UX/UI, ou plataformas interativas/editoriais
- Experiência num estúdio de design digital de topo (forte preferência por background ao nível de Pentagram)
- Sediado no Reino Unido, com direito a trabalhar no país

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-ai-safety-practitioner",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/gPDH4",
    en: {
      title: "AI Safety Practitioner",
      summary:
        "Evaluate the safety, quality, and alignment of frontier AI models across complex, policy-sensitive topics — fully remote.",
      description: `We are seeking experienced AI Safety Practitioners to evaluate the safety, quality, and alignment of frontier AI models across complex, policy-sensitive, and ambiguous ("grey-area") topics.

## What you'll do

- Evaluate AI-generated responses for safety, factual accuracy, policy compliance, and overall quality
- Review content involving misinformation, political persuasion, self-harm, violence, cyber, and biosecurity domains
- Apply and refine evaluation rubrics for RLHF, SFT, and AI safety benchmarking
- Identify unsafe outputs, hallucinations, reasoning failures, and policy violations

## What we're looking for

- Bachelor's degree or higher in Journalism, Communications, Psychology, Sociology, Public Policy, Law, Biology, Chemistry, Computer Science, or related field
- 5+ years of professional experience in AI Safety, Trust & Safety, journalism, public policy, scientific research, or security
- Excellent written English, critical thinking, and analytical reasoning

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule.`,
    },
    pt: {
      title: "Especialista em Segurança de IA (AI Safety)",
      summary:
        "Avalia a segurança, qualidade e alinhamento de modelos de IA frontier em temas complexos e sensíveis — 100% remoto.",
      description: `Procuramos Especialistas em Segurança de IA (AI Safety) experientes para avaliar a segurança, qualidade e alinhamento de modelos de IA frontier em temas complexos, sensíveis a nível de políticas e ambíguos ("zonas cinzentas").

## O que vais fazer

- Avaliar respostas geradas por IA quanto a segurança, precisão factual, conformidade com políticas e qualidade geral
- Rever conteúdo envolvendo desinformação, persuasão política, autolesão, violência, cyber e biossegurança
- Aplicar e refinar rubricas de avaliação para RLHF, SFT e benchmarking de segurança de IA
- Identificar outputs inseguros, alucinações, falhas de raciocínio e violações de políticas

## O que procuramos

- Licenciatura ou superior em Jornalismo, Comunicação, Psicologia, Sociologia, Políticas Públicas, Direito, Biologia, Química, Informática ou área relacionada
- 5+ anos de experiência profissional em AI Safety, Trust & Safety, jornalismo, políticas públicas, investigação científica ou segurança
- Inglês escrito excelente, pensamento crítico e raciocínio analítico

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio.`,
    },
  },
  {
    slug: "mercor-ai-safety-red-teamer",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/eqVjQ",
    en: {
      title: "AI Safety Red Teamer",
      summary:
        "Identify vulnerabilities in frontier AI systems through adversarial testing — fully remote.",
      description: `We are seeking experienced AI Safety Red Teamers to identify vulnerabilities in frontier AI systems through adversarial testing.

## What you'll do

- Design adversarial prompts to stress-test frontier AI models
- Identify jailbreaks, unsafe behaviours, hallucinations, and policy failures
- Evaluate model robustness across misinformation, cyber, biosecurity, fraud, and political-content domains
- Document vulnerabilities and contribute to safety benchmarking and red-teaming reports

## What we're looking for

- Bachelor's degree or higher in Computer Science, Cybersecurity, Journalism, Psychology, Biology, Chemistry, Public Policy, or related field
- 5+ years of professional experience in AI Safety, AI Red Teaming, Trust & Safety, cybersecurity, or investigative journalism
- Strong analytical reasoning, prompt design, and written communication

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule.`,
    },
    pt: {
      title: "AI Safety Red Teamer",
      summary:
        "Identifica vulnerabilidades em sistemas de IA frontier através de testes adversariais — 100% remoto.",
      description: `Procuramos AI Safety Red Teamers experientes para identificar vulnerabilidades em sistemas de IA frontier através de testes adversariais.

## O que vais fazer

- Desenhar prompts adversariais para testar os limites de modelos de IA frontier
- Identificar jailbreaks, comportamentos inseguros, alucinações e falhas de política
- Avaliar a robustez do modelo em domínios de desinformação, cyber, biossegurança, fraude e conteúdo político
- Documentar vulnerabilidades e contribuir para relatórios de benchmarking de segurança e red-teaming

## O que procuramos

- Licenciatura ou superior em Informática, Cibersegurança, Jornalismo, Psicologia, Biologia, Química, Políticas Públicas ou área relacionada
- 5+ anos de experiência profissional em AI Safety, AI Red Teaming, Trust & Safety, cibersegurança ou jornalismo de investigação
- Forte raciocínio analítico, design de prompts e comunicação escrita

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio.`,
    },
  },
  {
    slug: "mercor-b2b-sales-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/hRO68",
    en: {
      title: "B2B Sales Expert",
      summary:
        "Design grading criteria and score AI-generated B2B sales work — outreach, discovery, proposals — fully remote.",
      description: `Mercor is partnering with a leading AI research organization to engage experienced B2B sales professionals for a project evaluating how well AI systems perform real-world sales work.

## What you'll do

- Design precise, task-specific grading criteria for real-world sales deliverables (prospecting sequences, discovery and demo call plans, account plans, proposals, forecast reviews)
- Score AI-generated and human work samples against those criteria, with detailed written justifications
- Apply consistent, evidence-based judgment

## What we're looking for

- 5+ years of professional B2B sales experience, including quota-carrying roles
- Background as an Account Executive or SDR selling into large enterprises
- Deep fluency in outbound prospecting, discovery, deal management, and forecasting

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Vendas B2B",
      summary:
        "Desenha critérios de avaliação e classifica trabalho de vendas B2B gerado por IA — outreach, discovery, propostas — 100% remoto.",
      description: `A Mercor está a colaborar com uma organização de investigação em IA de topo para envolver profissionais de vendas B2B experientes num projeto que avalia o desempenho de sistemas de IA em trabalho real de vendas.

## O que vais fazer

- Desenhar critérios de avaliação precisos para entregáveis reais de vendas (sequências de prospeção, planos de discovery e demo, planos de conta, propostas, revisões de forecast)
- Classificar amostras de trabalho geradas por IA e por humanos face a esses critérios, com justificações escritas detalhadas
- Aplicar julgamento consistente e baseado em evidência

## O que procuramos

- 5+ anos de experiência profissional em vendas B2B, incluindo funções com quota
- Background como Account Executive ou SDR a vender para grandes empresas
- Domínio profundo de prospeção outbound, discovery, gestão de deals e forecasting

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-cobol-programming-expert",
    company: "Mercor",
    location: "Worldwide (no mainframe access needed)",
    contractType: "CONTRACT",
    salaryMin: 100,
    salaryMax: 200,
    referralUrl: "https://t.mercor.com/P1FqD",
    en: {
      title: "COBOL Programming Expert",
      summary:
        "One-week sprint applying deep COBOL mainframe expertise to a database-migration benchmark — $100–$200/hr.",
      description: `A leading AI research organization is evaluating how advanced AI systems perform in specialized engineering domains, and is seeking expert engineers with deep, hands-on production experience in COBOL. The focus is a benchmark of roughly 100 tasks centered on database migration in COBOL.

## What you'll do

- Apply your language expertise to evaluate technical tasks against real-world professional standards
- Review intricate code-level situations, including database migration scenarios, and provide precise written assessments
- Complete well-defined, time-bounded tasks with explicit evaluation criteria

## What we're looking for

- 5+ years of professional COBOL development on IBM mainframe (z/OS); JCL, CICS, VSAM, DB2; banking, insurance, or government systems
- Demonstrated experience in a supplemental language (Rust, C++, Java, Kotlin/JVM, or Python)
- Experience with financial system backends, especially data/database migration, is a strong plus

## Pay & logistics

$100–$200/hour, based on depth and experience. One-week sprint (2–3 day pilot, then roughly a week of production work). No mainframe access needed.`,
    },
    pt: {
      title: "Especialista em Programação COBOL",
      summary:
        "Sprint de uma semana aplicando experiência profunda em mainframe COBOL a um benchmark de migração de bases de dados — $100–$200/h.",
      description: `Uma organização de investigação em IA de topo está a avaliar o desempenho de sistemas de IA avançados em domínios de engenharia especializados, e procura engenheiros com experiência profunda e prática em produção com COBOL. O foco é um benchmark de cerca de 100 tarefas centradas em migração de bases de dados em COBOL.

## O que vais fazer

- Aplicar a tua experiência na linguagem para avaliar tarefas técnicas face a standards profissionais reais
- Rever situações complexas ao nível de código, incluindo cenários de migração de bases de dados, e fornecer avaliações escritas precisas
- Completar tarefas bem definidas e com prazo, com critérios de avaliação explícitos

## O que procuramos

- 5+ anos de desenvolvimento profissional em COBOL em mainframe IBM (z/OS); JCL, CICS, VSAM, DB2; sistemas bancários, seguros ou governamentais
- Experiência demonstrada numa linguagem suplementar (Rust, C++, Java, Kotlin/JVM ou Python)
- Experiência com backends de sistemas financeiros, especialmente migração de dados/bases de dados, é uma forte mais-valia

## Pagamento & logística

$100–$200/hora, consoante profundidade e experiência. Sprint de uma semana (piloto de 2–3 dias, seguido de cerca de uma semana de trabalho de produção). Sem necessidade de acesso a mainframe.`,
    },
  },
  {
    slug: "mercor-data-science-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/3VCke",
    en: {
      title: "Data Science Expert",
      summary:
        "Design grading criteria and score AI-generated data science work — analyses, models, dashboards — fully remote.",
      description: `Mercor is partnering with a leading AI research organization to engage experienced data scientists for a project evaluating how well AI systems perform real-world data science work.

## What you'll do

- Design precise, task-specific grading criteria for real-world data science deliverables (analyses, models, dashboards, experiment readouts, written recommendations)
- Score AI-generated and human work samples against those criteria, with detailed written justifications
- Apply consistent, evidence-based judgment

## What we're looking for

- 5+ years of professional data science experience in industry
- Background in business operations, product, or growth data science at a top-tier technology company
- Deep fluency in experiment design, A/B testing, metric definition, and SQL/Python analysis

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Data Science",
      summary:
        "Desenha critérios de avaliação e classifica trabalho de data science gerado por IA — análises, modelos, dashboards — 100% remoto.",
      description: `A Mercor está a colaborar com uma organização de investigação em IA de topo para envolver data scientists experientes num projeto que avalia o desempenho de sistemas de IA em trabalho real de data science.

## O que vais fazer

- Desenhar critérios de avaliação precisos para entregáveis reais de data science (análises, modelos, dashboards, resultados de experiências, recomendações escritas)
- Classificar amostras de trabalho geradas por IA e por humanos face a esses critérios, com justificações escritas detalhadas
- Aplicar julgamento consistente e baseado em evidência

## O que procuramos

- 5+ anos de experiência profissional em data science na indústria
- Background em operações de negócio, produto ou growth data science numa empresa tecnológica de topo
- Domínio profundo de desenho de experiências, testes A/B, definição de métricas e análise SQL/Python

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-healthcare-expert-international-physicians",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/NWAi5",
    en: {
      title: "Healthcare Expert — International Physicians",
      summary:
        "Compare and grade AI-generated clinical reasoning on diagnosis and treatment — 10–20 hrs/week, fully remote.",
      description: `Mercor is partnering with a leading AI research lab to train frontier models on high-quality clinical reasoning. We're hiring Healthcare Experts to evaluate and compare model outputs on challenging medical problems.

## What you'll do

- Compare AI-generated responses to the same prompt and decide which one is better
- Read each model's reasoning to inform your judgment
- Explain why one output outperforms the other, citing clinical accuracy and safety
- Provide written feedback the research team uses to improve model behavior

## What we're looking for

- MD, DO, or equivalent professional experience
- 2+ years of professional clinical practice
- Comfortable applying current clinical guidelines and evidence-based medicine
- Excellent written communication with high attention to detail

## Pay & logistics

Flexible workload, 10–20 hours per week. Independent contractor role, paid weekly via Stripe or Wise. Fully remote.`,
    },
    pt: {
      title: "Especialista em Saúde — Médicos Internacionais",
      summary:
        "Compara e classifica raciocínio clínico gerado por IA sobre diagnóstico e tratamento — 10–20h/semana, 100% remoto.",
      description: `A Mercor está a colaborar com um laboratório de IA de topo para treinar modelos frontier com raciocínio clínico de alta qualidade. Estamos a contratar Especialistas em Saúde para avaliar e comparar respostas de modelos em problemas médicos desafiantes.

## O que vais fazer

- Comparar duas respostas geradas por IA à mesma pergunta e decidir qual é melhor
- Ler o raciocínio de cada modelo para informar o teu julgamento
- Explicar porque um output supera o outro, citando precisão clínica e segurança
- Dar feedback escrito usado pela equipa de investigação para melhorar o comportamento do modelo

## O que procuramos

- MD, DO, ou experiência profissional equivalente
- 2+ anos de prática clínica profissional
- À vontade a aplicar guidelines clínicas atuais e medicina baseada em evidência
- Comunicação escrita excelente e elevada atenção ao detalhe

## Pagamento & logística

Carga horária flexível, 10–20 horas por semana. Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto.`,
    },
  },
  {
    slug: "mercor-psychiatry-expert",
    company: "Mercor",
    location: "United States, United Kingdom, Europe, or Australia",
    contractType: "CONTRACT",
    salaryMin: 150,
    salaryMax: 350,
    referralUrl: "https://t.mercor.com/DvPta",
    en: {
      title: "Psychiatry Expert — AI Training",
      summary:
        "Design clinical scenarios and grade AI outputs on mental-health reasoning — $150–$350/hr, ~20 hrs/week.",
      description: `Mercor is partnering with a leading AI lab to train frontier models on high-quality healthcare reasoning data. We are hiring Psychiatry experts to design clinical scenarios and evaluate model outputs against evidence-based standards. Open to general adult Psychiatry attendings, Child & Adolescent, Addiction, Forensic, Consultation-Liaison, and Geriatric Psychiatry subspecialists, and final-year residents.

## What you'll do

- Design clinically realistic prompts and scenarios (diagnostic formulation, medication management, risk assessment, psychotherapy fidelity, capacity evaluation)
- Write "golden" reference responses at attending-level quality
- Grade AI-generated responses against structured rubrics
- Participate in onboarding office hours and specialty calibration sessions

## What we're looking for

- Board-certified Attending Physician with a current, active, unrestricted medical license, or a final-year Resident/board-certified Fellow
- Strong clinical judgment and written communication

## Pay & logistics

$150–$350/hour, set per seniority tier. ~20 hours/week default, fully remote and asynchronous. Paid weekly via Stripe or Wise. Not available to H1-B or STEM OPT candidates.`,
    },
    pt: {
      title: "Especialista em Psiquiatria — Treino de IA",
      summary:
        "Desenha cenários clínicos e classifica outputs de IA sobre raciocínio em saúde mental — $150–$350/h, ~20h/semana.",
      description: `A Mercor está a colaborar com um laboratório de IA de topo para treinar modelos frontier com dados de raciocínio em saúde de alta qualidade. Estamos a contratar especialistas em Psiquiatria para desenhar cenários clínicos e avaliar respostas de modelos face a standards baseados em evidência. Aberto a Attendings de Psiquiatria geral de adultos, subespecialistas em Infantil & Adolescente, Adições, Forense, Consultation-Liaison e Geriátrica, e residentes do último ano.

## O que vais fazer

- Desenhar prompts e cenários clinicamente realistas (formulação diagnóstica, gestão de medicação, avaliação de risco, fidelidade de psicoterapia, avaliação de capacidade)
- Escrever respostas de referência "golden" com qualidade de nível attending
- Classificar respostas geradas por IA face a rubricas estruturadas
- Participar em sessões de onboarding e calibração de especialidade

## O que procuramos

- Attending Physician com certificação board, licença médica ativa e sem restrições, ou Resident do último ano/Fellow certificado
- Forte julgamento clínico e comunicação escrita

## Pagamento & logística

$150–$350/hora, definido por nível de senioridade. ~20 horas/semana por defeito, 100% remoto e assíncrono. Pago semanalmente via Stripe ou Wise. Não disponível para candidatos H1-B ou STEM OPT.`,
    },
  },
  {
    slug: "mercor-writing-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/zIRUo",
    en: {
      title: "Writing Expert",
      summary:
        "Apply literary expertise to review AI-generated narrative content — project-based, flexible participation.",
      description: `Mercor is collaborating with leading AI labs to engage highly accomplished creative writers — playwrights, novelists, journalists, essayists, and social media managers — for advanced AI training projects.

## What you'll do

- Review and refine AI-generated content across plays, novels, short stories, articles, essays, and social media
- Evaluate outputs for literary quality, structure, tone, and thematic depth
- Provide detailed editorial feedback to improve coherence and originality

## What we're looking for

- 10+ years of experience in creative writing (playwriting, journalism, essays, novels, short fiction, or social media)
- A substantial body of published work, awards, or fellowships
- Exceptional command of narrative craft: structure, voice, dialogue, character

## Pay & logistics

Independent contractor role, project-based and flexible. Paid weekly via Stripe or Wise, fully remote.`,
    },
    pt: {
      title: "Especialista em Escrita",
      summary:
        "Aplica experiência literária para rever conteúdo narrativo gerado por IA — projeto flexível, participação por projeto.",
      description: `A Mercor está a colaborar com laboratórios de IA de topo para envolver escritores criativos de grande mérito — dramaturgos, romancistas, jornalistas, ensaístas e gestores de redes sociais — em projetos avançados de treino de IA.

## O que vais fazer

- Rever e refinar conteúdo gerado por IA em peças, romances, contos, artigos, ensaios e redes sociais
- Avaliar outputs quanto a qualidade literária, estrutura, tom e profundidade temática
- Dar feedback editorial detalhado para melhorar coerência e originalidade

## O que procuramos

- 10+ anos de experiência em escrita criativa (dramaturgia, jornalismo, ensaios, romances, ficção curta ou redes sociais)
- Um corpo de trabalho publicado substancial, prémios ou fellowships
- Domínio excecional da arte narrativa: estrutura, voz, diálogo, personagem

## Pagamento & logística

Função como contratado independente, por projeto e flexível. Pago semanalmente via Stripe ou Wise, 100% remoto.`,
    },
  },
  {
    slug: "mercor-shopify-sql-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/xRIdV",
    en: {
      title: "Shopify & SQL Expert",
      summary:
        "Review merchant conversations to improve Shopify's Sidekick AI assistant — ~5–10 hrs/week, fully remote.",
      description: `You'll review real merchant conversations where Shopify's Sidekick answered an analytics or segmentation question and the merchant was unhappy — pinpoint the failing query or filter, determine what it should have been, and categorize the error against a detailed rubric.

## What you'll do

- Read multi-turn merchant ↔ agent conversations, including tool-call cards and returned data
- Identify the query or segment filter the assistant generated, and determine the correct version
- Categorize why the response fell short and write concise, objective explanations

## What we're looking for

- Strong general SQL: WHERE vs HAVING, GROUP BY, ORDER BY/LIMIT, joins, aggregation
- Hands-on Shopify merchant experience strongly preferred
- First-hand experience using Shopify's Sidekick assistant strongly preferred

## Pay & logistics

~5–10 hours/week. Independent contractor role, paid weekly via Stripe or Wise. Fully remote.`,
    },
    pt: {
      title: "Especialista em Shopify e SQL",
      summary:
        "Revê conversas de comerciantes para melhorar o assistente de IA Sidekick da Shopify — ~5–10h/semana, 100% remoto.",
      description: `Vais rever conversas reais de comerciantes em que o Sidekick da Shopify respondeu a uma questão de analytics ou segmentação e o comerciante ficou insatisfeito — identificar a query ou filtro com falha, determinar qual deveria ter sido, e categorizar o erro segundo uma rubrica detalhada.

## O que vais fazer

- Ler conversas multi-turno comerciante ↔ agente, incluindo cartões de tool-call e dados devolvidos
- Identificar a query ou filtro de segmento gerado pelo assistente, e determinar a versão correta
- Categorizar porque a resposta ficou aquém e escrever explicações concisas e objetivas

## O que procuramos

- SQL sólido: WHERE vs HAVING, GROUP BY, ORDER BY/LIMIT, joins, agregação
- Experiência prática como comerciante Shopify fortemente preferida
- Experiência direta a usar o assistente Sidekick da Shopify fortemente preferida

## Pagamento & logística

~5–10 horas/semana. Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto.`,
    },
  },
  {
    slug: "mercor-procurement-expert",
    company: "Mercor",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl: "https://t.mercor.com/ip1Te",
    en: {
      title: "Procurement Expert",
      summary:
        "Author and validate realistic vendor-vetting and contract-renewal tasks for AI training — fully remote.",
      description: `Mercor is building realistic, high-fidelity simulated environments to evaluate and train AI models on real-world procurement workflows for a leading spend-management technology company.

## What you'll do

- Review simulated new-vendor intake requests, benchmarking price and contract terms against realistic reference data
- Consolidate multi-lens reviews (finance, legal, security, IT) into a well-reasoned approval recommendation
- Author step-level rubrics and golden responses that capture how an experienced procurement lead would judge a request
- Audit simulated environments for realism before tasks open

## What we're looking for

- 8+ years of professional experience in procurement, spend operations, or vendor management
- Sourced from mature procurement functions with formal vendor-review processes
- Strong written communication, comfortable producing structured, rubric-style feedback

## Pay & logistics

Independent contractor role, paid weekly via Stripe or Wise. Fully remote, own schedule.`,
    },
    pt: {
      title: "Especialista em Procurement",
      summary:
        "Cria e valida tarefas realistas de qualificação de fornecedores e renovação de contratos para treino de IA — 100% remoto.",
      description: `A Mercor está a construir ambientes simulados realistas e de alta fidelidade para avaliar e treinar modelos de IA em workflows reais de procurement, para uma empresa de tecnologia de spend-management de topo.

## O que vais fazer

- Rever pedidos simulados de admissão de novos fornecedores, comparando preço e termos contratuais com dados de referência realistas
- Consolidar revisões multi-área (finanças, legal, segurança, IT) numa recomendação de aprovação bem fundamentada
- Criar rubricas ao nível de cada passo e respostas de referência que captem como um líder de procurement experiente julgaria um pedido
- Auditar ambientes simulados quanto a realismo antes das tarefas abrirem

## O que procuramos

- 8+ anos de experiência profissional em procurement, spend operations ou gestão de fornecedores
- Vindo de funções de procurement maduras com processos formais de revisão de fornecedores
- Comunicação escrita forte, à vontade a produzir feedback estruturado em formato de rubrica

## Pagamento & logística

Função como contratado independente, paga semanalmente via Stripe ou Wise. 100% remoto, horário próprio.`,
    },
  },
  {
    slug: "micro1-software-engineer",
    company: "Micro1",
    location: "Worldwide",
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    referralUrl:
      "https://refer.micro1.ai/referral/jobs?referralCode=aec22caa-ea78-48d5-ae15-401192f93ccd&linkId=f8ffb31b-3a03-4e8c-862b-d93b4bc34c6e&utm_source=referral&utm_medium=share&utm_campaign=job_referral",
    en: {
      title: "Software Engineer",
      summary:
        "Micro1 has multiple open Software Engineer positions — apply through a lightweight flow with an AI interview.",
      description: `Micro1 currently has several open Software Engineer positions available. Since there are multiple openings, applying to as many as you qualify for meaningfully increases your odds of landing one.

## Application process

Apply through the referral link, complete a short AI interview, and wait to hear back — the same lightweight flow used across Micro1's roles.

## What we're looking for

Strong software engineering fundamentals; specific stack requirements vary by opening and are shown during the application flow.

## Pay & logistics

Remote, contract engagement. Details confirmed during the application process.`,
    },
    pt: {
      title: "Engenheiro de Software",
      summary:
        "A Micro1 tem várias vagas abertas de Engenheiro de Software — candidata-te através de um processo simples com entrevista por IA.",
      description: `A Micro1 tem atualmente várias vagas abertas de Engenheiro de Software. Como há múltiplas vagas, candidatares-te a todas as que qualificares aumenta significativamente as tuas hipóteses de conseguires uma posição.

## Processo de candidatura

Candidata-te através do link de referral, completa uma breve entrevista por IA, e aguarda resposta — o mesmo processo simples usado nas restantes vagas da Micro1.

## O que procuramos

Fundamentos sólidos de engenharia de software; os requisitos técnicos específicos variam por vaga e são apresentados durante o processo de candidatura.

## Pagamento & logística

Remoto, regime de contrato. Detalhes confirmados durante o processo de candidatura.`,
    },
  },
];

const allJobs: JobInput[] = [...uniqueJobs, ...evaluatorJobs];

async function main() {
  let created = 0;
  let skipped = 0;

  for (const job of allJobs) {
    const existing = await prisma.job.findUnique({ where: { slug: job.slug } });
    if (existing) {
      skipped++;
      continue;
    }

    await prisma.job.create({
      data: {
        slug: job.slug,
        company: job.company,
        location: job.location,
        remote: true,
        contractType: job.contractType,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        salaryCurrency: "USD",
        referralUrl: job.referralUrl,
        featured: false,
        active: true,
        translations: {
          create: [
            { locale: "en", ...job.en },
            { locale: "pt", ...job.pt },
            { locale: "es", ...job.en },
          ],
        },
      },
    });
    created++;
  }

  console.log(`July 26 import: ${created} jobs created, ${skipped} already existed.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
