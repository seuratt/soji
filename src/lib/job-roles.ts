/**
 * Role landing pages ("Remote developer jobs", "Remote data analyst jobs"...).
 *
 * Roles are matched on the ENGLISH job title, like fields in job-taxonomy.ts, so every new job is picked up
 * automatically. A page exists as soon as one open role matches, and is indexable and listed in the sitemap from
 * MIN_JOBS_INDEXABLE roles; with none it returns 404. Nothing is invented: a role with no supply has no page.
 * Intros describe the work only; the role page adds "remote and paid by the hour" only when every listed role shows hourly
 * USD pay (everyRoleShowsHourlyPay), otherwise just "remote".
 */
export type Loc = { en: string; pt: string; es: string; fr: string; de: string; it: string; hi: string };

export type JobRole = {
  slug: string;
  match: RegExp;
  /** Full page title, e.g. "Remote developer jobs". */
  name: Loc;
  intro: Loc;
  /** Search-intent H1/title used instead of `name`, followed by the live count (traffic plan S1). */
  headline?: Loc;
  /** Slug of the blog guide this hub links to (and whose article shows the "N open now" block). */
  guide?: string;
  /**
   * AI training hub (SEO-25): `match` runs on the English title AND summary; `form` is the searched title/H1 ("AI jobs for nurses");
   * `tech` adds remote Tech & Startups roles whose title matches and that are AI training work (TECH_AI_SIGNAL), linking to their
   * Tech page. `keywords` pre-filter the Tech table in SQL.
   */
  aiHub?: { form: Loc; tech?: { keywords: string[] } };
};

/** A Tech & Startups role counts for an AI hub only when it is AI training work (xAI, Prolific, Meridial… "AI Trainer Project"). */
export const TECH_AI_SIGNAL = /\bAI (?:trainer|training|tutor|tutoring)\b|\brlhf\b|human feedback|data annotat|model (?:training|evaluation)|\bLLM\b/i;

export const JOB_ROLES: JobRole[] = [
  {
    slug: "developer",
    match: /developer|software engineer|programmer|full[- ]?stack|back[- ]?end|front[- ]?end|devops|site reliability|\bsre\b|machine learning engineer|ai\/ml engineer|\bcoding\b/i,
    name: { en: "Remote developer jobs", pt: "Vagas remotas de programador", es: "Empleos remotos de desarrollador", fr: "Emplois de développeur à distance", de: "Remote-Jobs für Entwickler", it: "Lavori da remoto per sviluppatori", hi: "रिमोट डेवलपर जॉब" },
    intro: {
      en: "Developers and software engineers write, review and test code for AI labs and companies: reviewing model-written code, building coding tasks with reference solutions and contributing to evaluation sets.",
      pt: "Programadores e engenheiros de software escrevem, revêem e testam código para laboratórios de IA e empresas: avaliam código escrito por modelos, criam tarefas de programação com soluções de referência e contribuem para conjuntos de avaliação.",
      es: "Desarrolladores e ingenieros de software escriben, revisan y prueban código para laboratorios de IA y empresas: revisan código escrito por modelos, crean tareas de programación con soluciones de referencia y aportan a conjuntos de evaluación.",
      fr: "Les développeurs et ingénieurs logiciels écrivent, relisent et testent du code pour des laboratoires d'IA et des entreprises : relecture de code écrit par des modèles, création de tâches de programmation avec solutions de référence et contribution à des jeux d'évaluation.",
      de: "Entwickler und Softwareingenieure schreiben, prüfen und testen Code für KI-Labore und Unternehmen: Sie bewerten von Modellen geschriebenen Code, erstellen Programmieraufgaben mit Musterlösungen und tragen zu Bewertungssätzen bei.",
      it: "Sviluppatori e ingegneri del software scrivono, rivedono e testano codice per laboratori di IA e aziende: rivedono codice scritto da modelli, creano compiti di programmazione con soluzioni di riferimento e contribuiscono a set di valutazione.",
      hi: "डेवलपर और सॉफ़्टवेयर इंजीनियर AI लैब और कंपनियों के लिए कोड लिखते, समीक्षा करते और टेस्ट करते हैं: मॉडल के लिखे कोड की समीक्षा, संदर्भ समाधान वाले कोडिंग टास्क बनाना और मूल्यांकन सेट में योगदान।",
    },
  },
  {
    slug: "data-analyst",
    match: /data analyst|data scientist|data engineer|analytics|statistician|business intelligence|\bbi analyst\b/i,
    name: { en: "Remote data analyst jobs", pt: "Vagas remotas de analista de dados", es: "Empleos remotos de analista de datos", fr: "Emplois d'analyste de données à distance", de: "Remote-Jobs für Datenanalysten", it: "Lavori da remoto per analisti di dati", hi: "रिमोट डेटा एनालिस्ट जॉब" },
    intro: {
      en: "Data analysts, data scientists and data engineers write analysis problems, check queries and models, and grade AI-written analysis for correctness.",
      pt: "Analistas de dados, cientistas de dados e engenheiros de dados criam problemas de análise, verificam consultas e modelos e avaliam a correção de análises escritas por IA.",
      es: "Analistas de datos, científicos de datos e ingenieros de datos crean problemas de análisis, revisan consultas y modelos y evalúan la corrección de análisis escritos por IA.",
      fr: "Les analystes de données, data scientists et ingénieurs de données écrivent des problèmes d'analyse, vérifient requêtes et modèles et évaluent l'exactitude d'analyses écrites par l'IA.",
      de: "Datenanalysten, Data Scientists und Dateningenieure erstellen Analyseaufgaben, prüfen Abfragen und Modelle und bewerten die Richtigkeit KI-geschriebener Analysen.",
      it: "Analisti di dati, data scientist e ingegneri dei dati creano problemi di analisi, controllano query e modelli e valutano la correttezza di analisi scritte dall'IA.",
      hi: "डेटा एनालिस्ट, डेटा साइंटिस्ट और डेटा इंजीनियर विश्लेषण की समस्याएँ लिखते हैं, क्वेरी और मॉडल जाँचते हैं और AI के लिखे विश्लेषण की सटीकता आँकते हैं।",
    },
  },
  {
    slug: "writing",
    match: /copywrit|writer|journalis|proofread|\bbook editor|copy ?edit|content writ/i,
    name: { en: "Remote writing and editing jobs", pt: "Vagas remotas de escrita e edição", es: "Empleos remotos de escritura y edición", fr: "Emplois de rédaction et d'édition à distance", de: "Remote-Jobs für Schreiben und Lektorat", it: "Lavori da remoto di scrittura e editing", hi: "रिमोट लेखन और संपादन जॉब" },
    intro: {
      en: "Writers, editors and journalists evaluate AI-generated text for clarity, tone and accuracy, and write reference answers and rubrics.",
      pt: "Escritores, editores e jornalistas avaliam texto gerado por IA quanto a clareza, tom e rigor, e escrevem respostas de referência e critérios.",
      es: "Escritores, editores y periodistas evalúan texto generado por IA en claridad, tono y exactitud, y redactan respuestas de referencia y criterios.",
      fr: "Les rédacteurs, éditeurs et journalistes évaluent des textes générés par l'IA pour la clarté, le ton et l'exactitude, et rédigent des réponses de référence et des grilles.",
      de: "Autoren, Lektoren und Journalisten bewerten KI-generierte Texte auf Klarheit, Ton und Genauigkeit und schreiben Musterantworten und Bewertungsraster.",
      it: "Scrittori, editor e giornalisti valutano testi generati dall'IA per chiarezza, tono e accuratezza e scrivono risposte di riferimento e griglie.",
      hi: "लेखक, संपादक और पत्रकार AI के बनाए पाठ को स्पष्टता, लहजे और सटीकता के लिए आँकते हैं और संदर्भ उत्तर व रूब्रिक लिखते हैं।",
    },
  },
  {
    slug: "hr-recruiting",
    match: /\bhr\b|human resources|recruit|talent acquisition|people operations/i,
    name: { en: "Remote HR and recruiting jobs", pt: "Vagas remotas de RH e recrutamento", es: "Empleos remotos de RR. HH. y reclutamiento", fr: "Emplois RH et recrutement à distance", de: "Remote-Jobs in HR und Recruiting", it: "Lavori da remoto in HR e recruiting", hi: "रिमोट एचआर और भर्ती जॉब" },
    intro: {
      en: "HR and recruiting professionals evaluate AI answers on hiring, employment law and people operations, and write realistic HR scenarios.",
      pt: "Profissionais de RH e recrutamento avaliam respostas de IA sobre contratação, direito do trabalho e gestão de pessoas e criam cenários realistas de RH.",
      es: "Profesionales de RR. HH. y reclutamiento evalúan respuestas de IA sobre contratación, derecho laboral y gestión de personas y crean escenarios realistas de RR. HH.",
      fr: "Les professionnels RH et du recrutement évaluent des réponses d'IA sur l'embauche, le droit du travail et la gestion des personnes, et écrivent des scénarios RH réalistes.",
      de: "HR- und Recruiting-Fachleute bewerten KI-Antworten zu Einstellung, Arbeitsrecht und Personalarbeit und schreiben realistische HR-Szenarien.",
      it: "Professionisti HR e del recruiting valutano risposte dell'IA su assunzioni, diritto del lavoro e gestione delle persone e scrivono scenari HR realistici.",
      hi: "एचआर और भर्ती पेशेवर भर्ती, रोज़गार क़ानून और पीपल ऑपरेशंस पर AI के जवाबों को आँकते हैं और यथार्थवादी एचआर परिदृश्य लिखते हैं।",
    },
  },
  {
    slug: "accounting",
    match: /accountant|accounting|bookkeep|\bcpa\b|\btax\b|payroll|fp&a|(?<!task )auditor|financial audit/i,
    name: { en: "Remote accounting jobs", pt: "Vagas remotas de contabilidade", es: "Empleos remotos de contabilidad", fr: "Emplois de comptabilité à distance", de: "Remote-Jobs in der Buchhaltung", it: "Lavori da remoto in contabilità", hi: "रिमोट अकाउंटिंग जॉब" },
    intro: {
      en: "Accountants, auditors and tax specialists review AI answers on bookkeeping, tax, audit and reporting, and write professional tasks with reference solutions.",
      pt: "Contabilistas, auditores e especialistas fiscais avaliam respostas de IA sobre contabilidade, impostos, auditoria e relato financeiro e criam tarefas profissionais com soluções de referência.",
      es: "Contadores, auditores y especialistas fiscales evalúan respuestas de IA sobre contabilidad, impuestos, auditoría e informes y crean tareas profesionales con soluciones de referencia.",
      fr: "Les comptables, auditeurs et fiscalistes évaluent des réponses d'IA sur la comptabilité, la fiscalité, l'audit et le reporting, et écrivent des tâches professionnelles avec solutions de référence.",
      de: "Buchhalter, Prüfer und Steuerspezialisten bewerten KI-Antworten zu Buchführung, Steuern, Prüfung und Berichtswesen und schreiben Fachaufgaben mit Musterlösungen.",
      it: "Contabili, revisori e specialisti fiscali valutano risposte dell'IA su contabilità, tasse, revisione e reportistica e scrivono compiti professionali con soluzioni di riferimento.",
      hi: "अकाउंटेंट, ऑडिटर और टैक्स विशेषज्ञ बहीखाता, टैक्स, ऑडिट और रिपोर्टिंग पर AI के जवाबों की समीक्षा करते हैं और संदर्भ समाधान वाले पेशेवर टास्क लिखते हैं।",
    },
  },
  {
    slug: "graphic-design",
    match: /graphic|illustrat|visual design|brand design|motion design|\bdesigner\b/i,
    name: { en: "Remote graphic design jobs", pt: "Vagas remotas de design gráfico", es: "Empleos remotos de diseño gráfico", fr: "Emplois de design graphique à distance", de: "Remote-Jobs im Grafikdesign", it: "Lavori da remoto di graphic design", hi: "रिमोट ग्राफ़िक डिज़ाइन जॉब" },
    intro: {
      en: "Graphic designers and illustrators critique and create visual assets for projects that help train AI systems, and review AI-generated imagery.",
      pt: "Designers gráficos e ilustradores criticam e criam elementos visuais para projetos que ajudam a treinar sistemas de IA e avaliam imagens geradas por IA.",
      es: "Diseñadores gráficos e ilustradores critican y crean recursos visuales para proyectos que ayudan a entrenar sistemas de IA y revisan imágenes generadas por IA.",
      fr: "Les graphistes et illustrateurs critiquent et créent des visuels pour des projets d'entraînement de systèmes d'IA et relisent des images générées par l'IA.",
      de: "Grafikdesigner und Illustratoren bewerten und erstellen visuelle Inhalte für Projekte zum Training von KI-Systemen und prüfen KI-generierte Bilder.",
      it: "Graphic designer e illustratori criticano e creano risorse visive per progetti che aiutano ad addestrare sistemi di IA e rivedono immagini generate dall'IA.",
      hi: "ग्राफ़िक डिज़ाइनर और इलस्ट्रेटर AI सिस्टम को सिखाने वाले प्रोजेक्ट के लिए दृश्य सामग्री की आलोचना और रचना करते हैं और AI-निर्मित चित्रों की समीक्षा करते हैं।",
    },
  },
  {
    slug: "ux-designer",
    match: /\bux\b|ui\/ux|user experience|product design/i,
    name: { en: "Remote UX designer jobs", pt: "Vagas remotas de designer UX", es: "Empleos remotos de diseñador UX", fr: "Emplois de designer UX à distance", de: "Remote-Jobs für UX-Designer", it: "Lavori da remoto per UX designer", hi: "रिमोट UX डिज़ाइनर जॉब" },
    intro: {
      en: "UX and product designers review interfaces, prototypes and AI-generated designs against usability principles.",
      pt: "Designers UX e de produto avaliam interfaces, protótipos e designs gerados por IA segundo princípios de usabilidade.",
      es: "Diseñadores UX y de producto revisan interfaces, prototipos y diseños generados por IA según principios de usabilidad.",
      fr: "Les designers UX et produit évaluent interfaces, prototypes et designs générés par l'IA selon les principes d'utilisabilité.",
      de: "UX- und Produktdesigner bewerten Oberflächen, Prototypen und KI-generierte Entwürfe nach Usability-Prinzipien.",
      it: "UX e product designer valutano interfacce, prototipi e design generati dall'IA secondo principi di usabilità.",
      hi: "UX और प्रोडक्ट डिज़ाइनर उपयोगिता के सिद्धांतों के आधार पर इंटरफ़ेस, प्रोटोटाइप और AI-निर्मित डिज़ाइन की समीक्षा करते हैं।",
    },
  },
  {
    slug: "sales",
    match: /\bsales\b|account executive|business development|\brevenue\b/i,
    name: { en: "Remote sales jobs", pt: "Vagas remotas de vendas", es: "Empleos remotos de ventas", fr: "Emplois de vente à distance", de: "Remote-Jobs im Vertrieb", it: "Lavori da remoto nelle vendite", hi: "रिमोट सेल्स जॉब" },
    intro: {
      en: "Sales professionals and revenue experts write realistic sales scenarios and grade AI answers on prospecting, negotiation and operations.",
      pt: "Profissionais de vendas e especialistas em receita criam cenários de vendas realistas e avaliam respostas de IA sobre prospeção, negociação e operações.",
      es: "Profesionales de ventas y expertos en ingresos crean escenarios de ventas realistas y evalúan respuestas de IA sobre prospección, negociación y operaciones.",
      fr: "Les professionnels de la vente et experts du chiffre d'affaires écrivent des scénarios de vente réalistes et évaluent des réponses d'IA sur la prospection, la négociation et les opérations.",
      de: "Vertriebsprofis und Umsatzexperten schreiben realistische Vertriebsszenarien und bewerten KI-Antworten zu Akquise, Verhandlung und Abläufen.",
      it: "Professionisti delle vendite ed esperti di ricavi scrivono scenari di vendita realistici e valutano risposte dell'IA su prospezione, negoziazione e operazioni.",
      hi: "सेल्स पेशेवर और राजस्व विशेषज्ञ यथार्थवादी सेल्स परिदृश्य लिखते हैं और प्रॉस्पेक्टिंग, मोल-भाव और ऑपरेशंस पर AI के जवाब आँकते हैं।",
    },
  },
  {
    slug: "customer-service",
    match: /customer (service|support|success|experience)|support (specialist|agent)|help ?desk/i,
    name: { en: "Remote customer service jobs", pt: "Vagas remotas de apoio ao cliente", es: "Empleos remotos de atención al cliente", fr: "Emplois de service client à distance", de: "Remote-Jobs im Kundenservice", it: "Lavori da remoto nel servizio clienti", hi: "रिमोट कस्टमर सर्विस जॉब" },
    intro: {
      en: "Customer support and customer success specialists test assistants on realistic support tasks and grade responses for tone and accuracy.",
      pt: "Especialistas de apoio e sucesso do cliente testam assistentes em tarefas de apoio realistas e avaliam respostas quanto a tom e rigor.",
      es: "Especialistas de atención y éxito del cliente prueban asistentes en tareas de soporte realistas y evalúan respuestas en tono y exactitud.",
      fr: "Les spécialistes du support et de la réussite client testent des assistants sur des tâches de support réalistes et évaluent les réponses pour le ton et l'exactitude.",
      de: "Kundensupport- und Customer-Success-Spezialisten testen Assistenten an realistischen Support-Aufgaben und bewerten Antworten nach Ton und Genauigkeit.",
      it: "Specialisti di supporto e customer success testano assistenti su compiti di supporto realistici e valutano le risposte per tono e accuratezza.",
      hi: "कस्टमर सपोर्ट और कस्टमर सक्सेस विशेषज्ञ यथार्थवादी सपोर्ट कार्यों पर असिस्टेंट को परखते हैं और जवाबों को लहजे और सटीकता के लिए आँकते हैं।",
    },
  },
  {
    slug: "marketing",
    match: /marketing|\bseo\b|growth|brand strategy|content strategy|advertis/i,
    name: { en: "Remote marketing jobs", pt: "Vagas remotas de marketing", es: "Empleos remotos de marketing", fr: "Emplois de marketing à distance", de: "Remote-Jobs im Marketing", it: "Lavori da remoto nel marketing", hi: "रिमोट मार्केटिंग जॉब" },
    intro: {
      en: "Marketers and brand strategists review AI-written campaigns, copy and strategy for quality and accuracy.",
      pt: "Profissionais de marketing e estrategas de marca avaliam campanhas, textos e estratégias escritos por IA quanto a qualidade e rigor.",
      es: "Profesionales de marketing y estrategas de marca revisan campañas, textos y estrategias escritos por IA en calidad y exactitud.",
      fr: "Les marketeurs et stratèges de marque évaluent campagnes, textes et stratégies écrits par l'IA pour la qualité et l'exactitude.",
      de: "Marketer und Markenstrategen bewerten KI-geschriebene Kampagnen, Texte und Strategien auf Qualität und Genauigkeit.",
      it: "Marketer e brand strategist valutano campagne, testi e strategie scritti dall'IA per qualità e accuratezza.",
      hi: "मार्केटर और ब्रांड रणनीतिकार AI के लिखे अभियानों, कॉपी और रणनीति की गुणवत्ता और सटीकता की समीक्षा करते हैं।",
    },
  },
  {
    slug: "project-manager",
    match: /project manag|program manag|product manag|scrum|delivery manag/i,
    name: { en: "Remote project manager jobs", pt: "Vagas remotas de gestor de projetos", es: "Empleos remotos de gestor de proyectos", fr: "Emplois de chef de projet à distance", de: "Remote-Jobs im Projektmanagement", it: "Lavori da remoto per project manager", hi: "रिमोट प्रोजेक्ट मैनेजर जॉब" },
    intro: {
      en: "Project and program managers evaluate AI plans, schedules and status reports and write realistic management scenarios.",
      pt: "Gestores de projetos e de programas avaliam planos, cronogramas e relatórios de estado gerados por IA e criam cenários de gestão realistas.",
      es: "Gestores de proyectos y de programas evalúan planes, cronogramas e informes de estado de la IA y crean escenarios de gestión realistas.",
      fr: "Les chefs de projet et de programme évaluent plans, calendriers et rapports d'avancement de l'IA et écrivent des scénarios de gestion réalistes.",
      de: "Projekt- und Programmmanager bewerten KI-Pläne, Zeitpläne und Statusberichte und schreiben realistische Management-Szenarien.",
      it: "Project e program manager valutano piani, cronoprogrammi e rapporti di stato dell'IA e scrivono scenari di gestione realistici.",
      hi: "प्रोजेक्ट और प्रोग्राम मैनेजर AI की योजनाओं, समय-सारणियों और स्थिति रिपोर्टों का मूल्यांकन करते हैं और यथार्थवादी प्रबंधन परिदृश्य लिखते हैं।",
    },
  },
  {
    slug: "virtual-assistant",
    // Genuine assistant/admin titles only; customer support has its own hub (customer-service). QA decision 2026-11-26.
    match: /virtual assistant|executive assistant|administrative assistant|admin(istrative)? support|receptionist|data entry/i,
    // "(Paid Hourly)" is appended on the server only when every listed role shows an hourly pay range (roles.headlinePaid).
    headline: {
      en: "Remote Virtual Assistant Jobs",
      pt: "Vagas Remotas de Assistente Virtual",
      es: "Empleos Remotos de Asistente Virtual",
      fr: "Emplois d'assistant virtuel à distance",
      de: "Remote-Jobs als virtueller Assistent",
      it: "Lavori da remoto come assistente virtuale",
      hi: "रिमोट वर्चुअल असिस्टेंट जॉब",
    },
    guide: "virtual-assistant-jobs-where-to-find-and-how-to-land-one-1",
    name: { en: "Remote virtual assistant jobs", pt: "Vagas remotas de assistente virtual", es: "Empleos remotos de asistente virtual", fr: "Emplois d'assistant virtuel à distance", de: "Remote-Jobs als virtueller Assistent", it: "Lavori da remoto come assistente virtuale", hi: "रिमोट वर्चुअल असिस्टेंट जॉब" },
    intro: {
      en: "Virtual and administrative assistants test AI assistants on scheduling, email and everyday admin tasks and grade the results.",
      pt: "Assistentes virtuais e administrativos testam assistentes de IA em agendamento, email e tarefas administrativas do dia a dia e avaliam os resultados.",
      es: "Asistentes virtuales y administrativos prueban asistentes de IA en agenda, correo y tareas administrativas cotidianas y evalúan los resultados.",
      fr: "Les assistants virtuels et administratifs testent des assistants d'IA sur la planification, les e-mails et les tâches administratives courantes et évaluent les résultats.",
      de: "Virtuelle und Verwaltungsassistenten testen KI-Assistenten bei Terminplanung, E-Mail und alltäglichen Verwaltungsaufgaben und bewerten die Ergebnisse.",
      it: "Assistenti virtuali e amministrativi testano assistenti IA su agenda, email e attività amministrative quotidiane e valutano i risultati.",
      hi: "वर्चुअल और प्रशासनिक असिस्टेंट शेड्यूलिंग, ईमेल और रोज़मर्रा के प्रशासनिक कामों पर AI असिस्टेंट को परखते हैं और नतीजे आँकते हैं।",
    },
  },
  {
    slug: "social-media",
    match: /social media|community manager/i,
    name: { en: "Remote social media jobs", pt: "Vagas remotas de redes sociais", es: "Empleos remotos de redes sociales", fr: "Emplois de réseaux sociaux à distance", de: "Remote-Jobs in Social Media", it: "Lavori da remoto nei social media", hi: "रिमोट सोशल मीडिया जॉब" },
    intro: {
      en: "Social media managers and community managers review AI-written posts, replies and content plans.",
      pt: "Gestores de redes sociais e de comunidade avaliam publicações, respostas e planos de conteúdo escritos por IA.",
      es: "Gestores de redes sociales y de comunidad revisan publicaciones, respuestas y planes de contenido escritos por IA.",
      fr: "Les community managers et responsables des réseaux sociaux évaluent publications, réponses et plans de contenu écrits par l'IA.",
      de: "Social-Media- und Community-Manager bewerten KI-geschriebene Beiträge, Antworten und Content-Pläne.",
      it: "Social media manager e community manager valutano post, risposte e piani di contenuto scritti dall'IA.",
      hi: "सोशल मीडिया और कम्युनिटी मैनेजर AI के लिखे पोस्ट, जवाबों और कंटेंट योजनाओं की समीक्षा करते हैं।",
    },
  },
  {
    slug: "business-analyst",
    match: /business analyst|management analyst|strategy (analyst|consultant)|management consult|operations analyst|business consult/i,
    name: { en: "Remote business analyst jobs", pt: "Vagas remotas de analista de negócios", es: "Empleos remotos de analista de negocios", fr: "Emplois d'analyste métier à distance", de: "Remote-Jobs für Business-Analysten", it: "Lavori da remoto per business analyst", hi: "रिमोट बिज़नेस एनालिस्ट जॉब" },
    intro: {
      en: "Business and management analysts and consultants evaluate AI analysis, strategy and process answers and write realistic case tasks.",
      pt: "Analistas de negócios, de gestão e consultores avaliam respostas de IA sobre análise, estratégia e processos e criam casos práticos realistas.",
      es: "Analistas de negocios, de gestión y consultores evalúan respuestas de IA sobre análisis, estrategia y procesos y crean casos prácticos realistas.",
      fr: "Les analystes métier, analystes de gestion et consultants évaluent des réponses d'IA sur l'analyse, la stratégie et les processus et écrivent des cas pratiques réalistes.",
      de: "Business- und Managementanalysten sowie Berater bewerten KI-Antworten zu Analyse, Strategie und Prozessen und schreiben realistische Fallaufgaben.",
      it: "Business analyst, analisti di gestione e consulenti valutano risposte dell'IA su analisi, strategia e processi e scrivono casi realistici.",
      hi: "बिज़नेस और मैनेजमेंट एनालिस्ट और सलाहकार विश्लेषण, रणनीति और प्रक्रिया पर AI के जवाबों को आँकते हैं और यथार्थवादी केस टास्क लिखते हैं।",
    },
  },
  /* ---- AI training hubs (SEO-25): searched forms from plan §2.2; title + summary rule; remote Tech AI-training roles included ---- */
  {
    slug: "nurses",
    match: /\bnurs/i,
    aiHub: {
      form: { en: "AI jobs for nurses", pt: "Vagas de IA para enfermeiros", es: "Trabajos de IA para enfermeras", fr: "Emplois en IA pour infirmiers", de: "KI-Jobs für Pflegekräfte", it: "Lavori nell'IA per infermieri", hi: "नर्सों के लिए AI जॉब" },
      tech: { keywords: ["nurs"] },
    },
    name: { en: "AI jobs for nurses", pt: "Vagas de IA para enfermeiros", es: "Trabajos de IA para enfermeras", fr: "Emplois en IA pour infirmiers", de: "KI-Jobs für Pflegekräfte", it: "Lavori nell'IA per infermieri", hi: "नर्सों के लिए AI जॉब" },
    intro: {
      en: "Nurses review and write answers to clinical questions so AI models give safe, accurate health information: patient care scenarios, medication questions, triage and nursing procedures.",
      pt: "Enfermeiros revêem e escrevem respostas a perguntas clínicas para que os modelos de IA deem informação de saúde segura e correta: cenários de cuidados ao doente, medicação, triagem e procedimentos de enfermagem.",
      es: "Enfermeras y enfermeros revisan y redactan respuestas a preguntas clínicas para que los modelos de IA den información de salud segura y correcta: cuidados al paciente, medicación, triaje y procedimientos de enfermería.",
      fr: "Les infirmiers relisent et rédigent des réponses à des questions cliniques pour que les modèles d'IA donnent des informations de santé sûres et exactes : soins aux patients, médicaments, triage et actes infirmiers.",
      de: "Pflegekräfte prüfen und schreiben Antworten auf klinische Fragen, damit KI-Modelle sichere, korrekte Gesundheitsinformationen geben: Patientenversorgung, Medikamente, Triage und Pflegeabläufe.",
      it: "Gli infermieri rivedono e scrivono risposte a domande cliniche perché i modelli di IA diano informazioni sanitarie sicure e corrette: assistenza ai pazienti, farmaci, triage e procedure infermieristiche.",
      hi: "नर्सें क्लिनिकल सवालों के जवाब जाँचती और लिखती हैं ताकि AI मॉडल सुरक्षित और सही स्वास्थ्य जानकारी दें: मरीज़ की देखभाल, दवाइयाँ, ट्राइएज और नर्सिंग प्रक्रियाएँ।",
    },
  },
  {
    slug: "ai-tutor",
    match: /\btutor(?:s|ing)?\b/i,
    aiHub: {
      form: { en: "AI tutor jobs", pt: "Vagas de tutor de IA", es: "Empleos de tutor de IA", fr: "Emplois de tuteur d'IA", de: "KI-Tutor-Jobs", it: "Lavori da tutor di IA", hi: "AI ट्यूटर जॉब" },
      tech: { keywords: ["tutor"] },
    },
    name: { en: "AI tutor jobs", pt: "Vagas de tutor de IA", es: "Empleos de tutor de IA", fr: "Emplois de tuteur d'IA", de: "KI-Tutor-Jobs", it: "Lavori da tutor di IA", hi: "AI ट्यूटर जॉब" },
    intro: {
      en: "AI tutors teach models a subject: they write hard questions and worked solutions, find the mistakes in the model's answers and explain step by step how to fix them.",
      pt: "Os tutores de IA ensinam uma disciplina aos modelos: escrevem perguntas difíceis e resoluções completas, encontram os erros nas respostas do modelo e explicam passo a passo como corrigi-los.",
      es: "Los tutores de IA enseñan una materia a los modelos: escriben preguntas difíciles y soluciones completas, encuentran los errores en las respuestas del modelo y explican paso a paso cómo corregirlos.",
      fr: "Les tuteurs d'IA enseignent une matière aux modèles : ils rédigent des questions difficiles et des solutions détaillées, repèrent les erreurs dans les réponses du modèle et expliquent pas à pas comment les corriger.",
      de: "KI-Tutoren bringen Modellen ein Fach bei: Sie schreiben schwierige Fragen und ausgearbeitete Lösungen, finden Fehler in den Antworten des Modells und erklären Schritt für Schritt, wie man sie behebt.",
      it: "I tutor di IA insegnano una materia ai modelli: scrivono domande difficili e soluzioni svolte, trovano gli errori nelle risposte del modello e spiegano passo per passo come correggerli.",
      hi: "AI ट्यूटर मॉडल को कोई विषय सिखाते हैं: वे कठिन सवाल और हल लिखते हैं, मॉडल के जवाबों में गलतियाँ ढूँढते हैं और चरण-दर-चरण समझाते हैं कि उन्हें कैसे ठीक करें।",
    },
  },
  {
    slug: "rlhf",
    match: /rlhf|preference|human feedback/i,
    aiHub: {
      form: { en: "RLHF jobs", pt: "Vagas de RLHF", es: "Empleos de RLHF", fr: "Emplois RLHF", de: "RLHF-Jobs", it: "Lavori RLHF", hi: "RLHF जॉब" },
      tech: { keywords: ["rlhf", "human feedback", "preference"] },
    },
    name: { en: "RLHF jobs", pt: "Vagas de RLHF", es: "Empleos de RLHF", fr: "Emplois RLHF", de: "RLHF-Jobs", it: "Lavori RLHF", hi: "RLHF जॉब" },
    intro: {
      en: "RLHF (reinforcement learning from human feedback) work means comparing and rating AI answers against guidelines; those preferences are used to train models to give the answers people rate higher.",
      pt: "O trabalho de RLHF (aprendizagem por reforço com feedback humano) consiste em comparar e avaliar respostas de IA segundo diretrizes; essas preferências servem para treinar os modelos a dar as respostas mais bem avaliadas.",
      es: "El trabajo de RLHF (aprendizaje por refuerzo con retroalimentación humana) consiste en comparar y valorar respuestas de IA según pautas; esas preferencias sirven para entrenar a los modelos a dar las respuestas mejor valoradas.",
      fr: "Le travail RLHF (apprentissage par renforcement à partir de retours humains) consiste à comparer et noter des réponses d'IA selon des consignes ; ces préférences servent à entraîner les modèles à donner les réponses les mieux notées.",
      de: "RLHF-Arbeit (Reinforcement Learning from Human Feedback) heißt, KI-Antworten nach Richtlinien zu vergleichen und zu bewerten; mit diesen Präferenzen lernen Modelle, die besser bewerteten Antworten zu geben.",
      it: "Il lavoro RLHF (apprendimento per rinforzo dal feedback umano) consiste nel confrontare e valutare risposte di IA secondo linee guida; queste preferenze servono ad addestrare i modelli a dare le risposte valutate meglio.",
      hi: "RLHF (ह्यूमन फ़ीडबैक से रीइन्फ़ोर्समेंट लर्निंग) के काम में दिशानिर्देशों के अनुसार AI जवाबों की तुलना और रेटिंग की जाती है; इन पसंदों से मॉडल बेहतर आँके गए जवाब देना सीखते हैं।",
    },
  },
  {
    slug: "teachers",
    match: /teacher|educat/i,
    aiHub: {
      form: { en: "AI trainer jobs for teachers", pt: "Vagas de treinador de IA para professores", es: "Trabajos de entrenador de IA para profesores", fr: "Emplois d'entraîneur d'IA pour enseignants", de: "KI-Trainer-Jobs für Lehrkräfte", it: "Lavori da trainer IA per insegnanti", hi: "शिक्षकों के लिए AI ट्रेनर जॉब" },
      tech: { keywords: ["teach", "educat"] },
    },
    name: { en: "AI trainer jobs for teachers", pt: "Vagas de treinador de IA para professores", es: "Trabajos de entrenador de IA para profesores", fr: "Emplois d'entraîneur d'IA pour enseignants", de: "KI-Trainer-Jobs für Lehrkräfte", it: "Lavori da trainer IA per insegnanti", hi: "शिक्षकों के लिए AI ट्रेनर जॉब" },
    intro: {
      en: "Teachers and educators write lessons, questions and model explanations, and judge whether AI answers are correct and pitched at the right level for learners.",
      pt: "Professores e educadores escrevem lições, perguntas e explicações-modelo e avaliam se as respostas da IA estão certas e ao nível adequado para quem aprende.",
      es: "Profesores y educadores escriben lecciones, preguntas y explicaciones modelo, y evalúan si las respuestas de la IA son correctas y están al nivel adecuado para quien aprende.",
      fr: "Les enseignants et éducateurs rédigent des leçons, des questions et des explications modèles, et jugent si les réponses de l'IA sont justes et adaptées au niveau des apprenants.",
      de: "Lehrkräfte schreiben Lektionen, Fragen und Mustererklärungen und beurteilen, ob KI-Antworten richtig und auf dem passenden Niveau für Lernende sind.",
      it: "Insegnanti ed educatori scrivono lezioni, domande e spiegazioni modello e valutano se le risposte dell'IA sono corrette e al livello giusto per chi impara.",
      hi: "शिक्षक पाठ, सवाल और मॉडल व्याख्याएँ लिखते हैं और आँकते हैं कि AI के जवाब सही हैं और सीखने वालों के स्तर के अनुसार हैं या नहीं।",
    },
  },
  {
    slug: "biology",
    match: /biolog/i,
    aiHub: {
      form: { en: "AI training jobs in biology", pt: "Vagas de treino de IA em biologia", es: "Trabajos de entrenamiento de IA en biología", fr: "Emplois d'entraînement d'IA en biologie", de: "KI-Trainingsjobs in der Biologie", it: "Lavori di addestramento IA in biologia", hi: "बायोलॉजी में AI ट्रेनिंग जॉब" },
      tech: { keywords: ["biolog"] },
    },
    name: { en: "AI training jobs in biology", pt: "Vagas de treino de IA em biologia", es: "Trabajos de entrenamiento de IA en biología", fr: "Emplois d'entraînement d'IA en biologie", de: "KI-Trainingsjobs in der Biologie", it: "Lavori di addestramento IA in biologia", hi: "बायोलॉजी में AI ट्रेनिंग जॉब" },
    intro: {
      en: "Biologists write and check questions in molecular biology, genetics, ecology and physiology, and grade AI reasoning on experiments and data.",
      pt: "Biólogos escrevem e verificam perguntas de biologia molecular, genética, ecologia e fisiologia e avaliam o raciocínio da IA sobre experiências e dados.",
      es: "Biólogos escriben y revisan preguntas de biología molecular, genética, ecología y fisiología, y evalúan el razonamiento de la IA sobre experimentos y datos.",
      fr: "Les biologistes rédigent et vérifient des questions de biologie moléculaire, génétique, écologie et physiologie, et évaluent le raisonnement de l'IA sur des expériences et des données.",
      de: "Biologen schreiben und prüfen Fragen aus Molekularbiologie, Genetik, Ökologie und Physiologie und bewerten die Argumentation der KI zu Experimenten und Daten.",
      it: "I biologi scrivono e controllano domande di biologia molecolare, genetica, ecologia e fisiologia e valutano il ragionamento dell'IA su esperimenti e dati.",
      hi: "जीवविज्ञानी मॉलिक्यूलर बायोलॉजी, जेनेटिक्स, इकोलॉजी और फ़िज़ियोलॉजी के सवाल लिखते और जाँचते हैं और प्रयोगों व डेटा पर AI के तर्क को आँकते हैं।",
    },
  },
  {
    slug: "chemistry",
    match: /chemi/i,
    aiHub: {
      form: { en: "AI training jobs in chemistry", pt: "Vagas de treino de IA em química", es: "Trabajos de entrenamiento de IA en química", fr: "Emplois d'entraînement d'IA en chimie", de: "KI-Trainingsjobs in der Chemie", it: "Lavori di addestramento IA in chimica", hi: "केमिस्ट्री में AI ट्रेनिंग जॉब" },
      tech: { keywords: ["chemi"] },
    },
    name: { en: "AI training jobs in chemistry", pt: "Vagas de treino de IA em química", es: "Trabajos de entrenamiento de IA en química", fr: "Emplois d'entraînement d'IA en chimie", de: "KI-Trainingsjobs in der Chemie", it: "Lavori di addestramento IA in chimica", hi: "केमिस्ट्री में AI ट्रेनिंग जॉब" },
    intro: {
      en: "Chemists write and check problems in organic, analytical and physical chemistry, verify reactions and calculations, and grade AI answers for correctness and safety.",
      pt: "Químicos escrevem e verificam problemas de química orgânica, analítica e física, confirmam reações e cálculos e avaliam respostas da IA quanto a correção e segurança.",
      es: "Químicos escriben y revisan problemas de química orgánica, analítica y física, verifican reacciones y cálculos, y evalúan respuestas de la IA en corrección y seguridad.",
      fr: "Les chimistes rédigent et vérifient des problèmes de chimie organique, analytique et physique, contrôlent réactions et calculs, et évaluent l'exactitude et la sécurité des réponses de l'IA.",
      de: "Chemiker schreiben und prüfen Aufgaben aus organischer, analytischer und physikalischer Chemie, kontrollieren Reaktionen und Rechnungen und bewerten KI-Antworten auf Richtigkeit und Sicherheit.",
      it: "I chimici scrivono e controllano problemi di chimica organica, analitica e fisica, verificano reazioni e calcoli e valutano correttezza e sicurezza delle risposte dell'IA.",
      hi: "रसायनज्ञ ऑर्गेनिक, एनालिटिकल और फ़िज़िकल केमिस्ट्री की समस्याएँ लिखते और जाँचते हैं, अभिक्रियाएँ और गणनाएँ सत्यापित करते हैं और AI जवाबों की सटीकता व सुरक्षा आँकते हैं।",
    },
  },
  {
    slug: "dental",
    // "dent" alone would match "student", "independent", "president": only dental, dentist(s) and dentistry count.
    match: /\bdent(?:al|ists?|istry)\b/i,
    aiHub: {
      form: { en: "AI training jobs for dentists", pt: "Vagas de treino de IA para dentistas", es: "Trabajos de entrenamiento de IA para dentistas", fr: "Emplois d'entraînement d'IA pour dentistes", de: "KI-Trainingsjobs für Zahnärzte", it: "Lavori di addestramento IA per dentisti", hi: "दंत चिकित्सकों के लिए AI ट्रेनिंग जॉब" },
      tech: { keywords: ["dental", "dentist"] },
    },
    name: { en: "AI training jobs for dentists", pt: "Vagas de treino de IA para dentistas", es: "Trabajos de entrenamiento de IA para dentistas", fr: "Emplois d'entraînement d'IA pour dentistes", de: "KI-Trainingsjobs für Zahnärzte", it: "Lavori di addestramento IA per dentisti", hi: "दंत चिकित्सकों के लिए AI ट्रेनिंग जॉब" },
    intro: {
      en: "Dentists and dental professionals review AI answers on diagnosis, treatment planning, procedures and patient advice, and write expert reference answers.",
      pt: "Dentistas e profissionais de saúde oral revêem respostas da IA sobre diagnóstico, planos de tratamento, procedimentos e conselhos ao doente e escrevem respostas de referência.",
      es: "Dentistas y profesionales de la salud bucodental revisan respuestas de la IA sobre diagnóstico, planes de tratamiento, procedimientos y consejos al paciente, y redactan respuestas de referencia.",
      fr: "Les dentistes et professionnels dentaires relisent les réponses de l'IA sur le diagnostic, les plans de traitement, les actes et les conseils aux patients, et rédigent des réponses de référence.",
      de: "Zahnärzte und zahnmedizinische Fachkräfte prüfen KI-Antworten zu Diagnose, Behandlungsplanung, Eingriffen und Patientenberatung und schreiben fachliche Musterantworten.",
      it: "Dentisti e professionisti odontoiatrici rivedono le risposte dell'IA su diagnosi, piani di trattamento, procedure e consigli ai pazienti e scrivono risposte di riferimento.",
      hi: "दंत चिकित्सक और डेंटल पेशेवर निदान, इलाज की योजना, प्रक्रियाओं और मरीज़ को सलाह पर AI जवाबों की समीक्षा करते हैं और विशेषज्ञ संदर्भ जवाब लिखते हैं।",
    },
  },
  {
    slug: "architecture",
    // Building architects, not software, cloud or solutions architects.
    match: /(?<!\b(?:software|solutions?|cloud|data|systems?|enterprise|security|technical|platform|network|infrastructure|application|it|ai|ml)\s)architect(?!ure engineer)/i,
    aiHub: {
      form: { en: "AI training jobs for architects", pt: "Vagas de treino de IA para arquitetos", es: "Trabajos de entrenamiento de IA para arquitectos", fr: "Emplois d'entraînement d'IA pour architectes", de: "KI-Trainingsjobs für Architekten", it: "Lavori di addestramento IA per architetti", hi: "आर्किटेक्ट्स के लिए AI ट्रेनिंग जॉब" },
      tech: { keywords: ["architect"] },
    },
    name: { en: "AI training jobs for architects", pt: "Vagas de treino de IA para arquitetos", es: "Trabajos de entrenamiento de IA para arquitectos", fr: "Emplois d'entraînement d'IA pour architectes", de: "KI-Trainingsjobs für Architekten", it: "Lavori di addestramento IA per architetti", hi: "आर्किटेक्ट्स के लिए AI ट्रेनिंग जॉब" },
    intro: {
      en: "Architects review AI answers on building design, codes and regulations, materials and drawings, and write expert tasks and reference answers.",
      pt: "Arquitetos revêem respostas da IA sobre projeto de edifícios, normas e regulamentos, materiais e desenhos e escrevem tarefas e respostas de referência.",
      es: "Arquitectos revisan respuestas de la IA sobre diseño de edificios, normativa, materiales y planos, y redactan tareas y respuestas de referencia.",
      fr: "Les architectes relisent les réponses de l'IA sur la conception de bâtiments, les normes et règlements, les matériaux et les plans, et rédigent des tâches et réponses de référence.",
      de: "Architekten prüfen KI-Antworten zu Gebäudeentwurf, Normen und Vorschriften, Materialien und Plänen und schreiben fachliche Aufgaben und Musterantworten.",
      it: "Gli architetti rivedono le risposte dell'IA su progettazione di edifici, norme e regolamenti, materiali e disegni e scrivono compiti e risposte di riferimento.",
      hi: "आर्किटेक्ट भवन डिज़ाइन, कोड और नियमों, सामग्री और ड्रॉइंग पर AI जवाबों की समीक्षा करते हैं और विशेषज्ञ टास्क व संदर्भ जवाब लिखते हैं।",
    },
  },
];

export const ROLE_BY_SLUG = new Map(JOB_ROLES.map((r) => [r.slug, r]));
export const pickLoc = (v: Loc, locale: string) => v[locale as keyof Loc] ?? v.en;

/** Fields match the English title; AI training hubs (aiHub) also read the English summary. */
export function matchesRole(role: JobRole, englishTitle: string, englishSummary = "") {
  return role.match.test(role.aiHub ? `${englishTitle}\n${englishSummary}` : englishTitle);
}
