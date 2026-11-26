/**
 * Role landing pages ("Remote developer jobs", "Remote data analyst jobs"...).
 *
 * Roles are matched on the ENGLISH job title, like fields in job-taxonomy.ts, so every new job is picked up
 * automatically. A page exists as soon as one open role matches, and is indexable and listed in the sitemap from
 * MIN_JOBS_INDEXABLE roles; with none it returns 404. Nothing is invented: a role with no supply has no page.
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
};

export const JOB_ROLES: JobRole[] = [
  {
    slug: "developer",
    match: /developer|software engineer|programmer|full[- ]?stack|back[- ]?end|front[- ]?end|devops|site reliability|\bsre\b|machine learning engineer|ai\/ml engineer|\bcoding\b/i,
    name: { en: "Remote developer jobs", pt: "Vagas remotas de programador", es: "Empleos remotos de desarrollador", fr: "Emplois de développeur à distance", de: "Remote-Jobs für Entwickler", it: "Lavori da remoto per sviluppatori", hi: "रिमोट डेवलपर जॉब" },
    intro: {
      en: "Developers and software engineers write, review and test code for AI labs and companies: reviewing model-written code, building coding tasks with reference solutions and contributing to evaluation sets. Roles are remote, project-based and paid by the hour.",
      pt: "Programadores e engenheiros de software escrevem, revêem e testam código para laboratórios de IA e empresas: avaliam código escrito por modelos, criam tarefas de programação com soluções de referência e contribuem para conjuntos de avaliação. As vagas são remotas, por projeto e pagas à hora.",
      es: "Desarrolladores e ingenieros de software escriben, revisan y prueban código para laboratorios de IA y empresas: revisan código escrito por modelos, crean tareas de programación con soluciones de referencia y aportan a conjuntos de evaluación. Los puestos son remotos, por proyecto y pagados por hora.",
      fr: "Les développeurs et ingénieurs logiciels écrivent, relisent et testent du code pour des laboratoires d'IA et des entreprises : relecture de code écrit par des modèles, création de tâches de programmation avec solutions de référence et contribution à des jeux d'évaluation. Les offres sont à distance, par projet et payées à l'heure.",
      de: "Entwickler und Softwareingenieure schreiben, prüfen und testen Code für KI-Labore und Unternehmen: Sie bewerten von Modellen geschriebenen Code, erstellen Programmieraufgaben mit Musterlösungen und tragen zu Bewertungssätzen bei. Die Stellen sind remote, projektbasiert und stundenweise bezahlt.",
      it: "Sviluppatori e ingegneri del software scrivono, rivedono e testano codice per laboratori di IA e aziende: rivedono codice scritto da modelli, creano compiti di programmazione con soluzioni di riferimento e contribuiscono a set di valutazione. Le offerte sono da remoto, a progetto e pagate a ore.",
      hi: "डेवलपर और सॉफ़्टवेयर इंजीनियर AI लैब और कंपनियों के लिए कोड लिखते, समीक्षा करते और टेस्ट करते हैं: मॉडल के लिखे कोड की समीक्षा, संदर्भ समाधान वाले कोडिंग टास्क बनाना और मूल्यांकन सेट में योगदान। भूमिकाएँ रिमोट, प्रोजेक्ट-आधारित और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "data-analyst",
    match: /data analyst|data scientist|data engineer|analytics|statistician|business intelligence|\bbi analyst\b/i,
    name: { en: "Remote data analyst jobs", pt: "Vagas remotas de analista de dados", es: "Empleos remotos de analista de datos", fr: "Emplois d'analyste de données à distance", de: "Remote-Jobs für Datenanalysten", it: "Lavori da remoto per analisti di dati", hi: "रिमोट डेटा एनालिस्ट जॉब" },
    intro: {
      en: "Data analysts, data scientists and data engineers write analysis problems, check queries and models, and grade AI-written analysis for correctness. Roles are remote and paid by the hour.",
      pt: "Analistas de dados, cientistas de dados e engenheiros de dados criam problemas de análise, verificam consultas e modelos e avaliam a correção de análises escritas por IA. As vagas são remotas e pagas à hora.",
      es: "Analistas de datos, científicos de datos e ingenieros de datos crean problemas de análisis, revisan consultas y modelos y evalúan la corrección de análisis escritos por IA. Los puestos son remotos y pagados por hora.",
      fr: "Les analystes de données, data scientists et ingénieurs de données écrivent des problèmes d'analyse, vérifient requêtes et modèles et évaluent l'exactitude d'analyses écrites par l'IA. Les offres sont à distance et payées à l'heure.",
      de: "Datenanalysten, Data Scientists und Dateningenieure erstellen Analyseaufgaben, prüfen Abfragen und Modelle und bewerten die Richtigkeit KI-geschriebener Analysen. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Analisti di dati, data scientist e ingegneri dei dati creano problemi di analisi, controllano query e modelli e valutano la correttezza di analisi scritte dall'IA. Le offerte sono da remoto e pagate a ore.",
      hi: "डेटा एनालिस्ट, डेटा साइंटिस्ट और डेटा इंजीनियर विश्लेषण की समस्याएँ लिखते हैं, क्वेरी और मॉडल जाँचते हैं और AI के लिखे विश्लेषण की सटीकता आँकते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "writing",
    match: /copywrit|writer|journalis|proofread|\bbook editor|copy ?edit|content writ/i,
    name: { en: "Remote writing and editing jobs", pt: "Vagas remotas de escrita e edição", es: "Empleos remotos de escritura y edición", fr: "Emplois de rédaction et d'édition à distance", de: "Remote-Jobs für Schreiben und Lektorat", it: "Lavori da remoto di scrittura e editing", hi: "रिमोट लेखन और संपादन जॉब" },
    intro: {
      en: "Writers, editors and journalists evaluate AI-generated text for clarity, tone and accuracy, and write reference answers and rubrics. Roles are remote, flexible and paid by the hour.",
      pt: "Escritores, editores e jornalistas avaliam texto gerado por IA quanto a clareza, tom e rigor, e escrevem respostas de referência e critérios. As vagas são remotas, flexíveis e pagas à hora.",
      es: "Escritores, editores y periodistas evalúan texto generado por IA en claridad, tono y exactitud, y redactan respuestas de referencia y criterios. Los puestos son remotos, flexibles y pagados por hora.",
      fr: "Les rédacteurs, éditeurs et journalistes évaluent des textes générés par l'IA pour la clarté, le ton et l'exactitude, et rédigent des réponses de référence et des grilles. Les offres sont à distance, flexibles et payées à l'heure.",
      de: "Autoren, Lektoren und Journalisten bewerten KI-generierte Texte auf Klarheit, Ton und Genauigkeit und schreiben Musterantworten und Bewertungsraster. Die Stellen sind remote, flexibel und stundenweise bezahlt.",
      it: "Scrittori, editor e giornalisti valutano testi generati dall'IA per chiarezza, tono e accuratezza e scrivono risposte di riferimento e griglie. Le offerte sono da remoto, flessibili e pagate a ore.",
      hi: "लेखक, संपादक और पत्रकार AI के बनाए पाठ को स्पष्टता, लहजे और सटीकता के लिए आँकते हैं और संदर्भ उत्तर व रूब्रिक लिखते हैं। भूमिकाएँ रिमोट, लचीली और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "hr-recruiting",
    match: /\bhr\b|human resources|recruit|talent acquisition|people operations/i,
    name: { en: "Remote HR and recruiting jobs", pt: "Vagas remotas de RH e recrutamento", es: "Empleos remotos de RR. HH. y reclutamiento", fr: "Emplois RH et recrutement à distance", de: "Remote-Jobs in HR und Recruiting", it: "Lavori da remoto in HR e recruiting", hi: "रिमोट एचआर और भर्ती जॉब" },
    intro: {
      en: "HR and recruiting professionals evaluate AI answers on hiring, employment law and people operations, and write realistic HR scenarios. Roles are remote and paid by the hour.",
      pt: "Profissionais de RH e recrutamento avaliam respostas de IA sobre contratação, direito do trabalho e gestão de pessoas e criam cenários realistas de RH. As vagas são remotas e pagas à hora.",
      es: "Profesionales de RR. HH. y reclutamiento evalúan respuestas de IA sobre contratación, derecho laboral y gestión de personas y crean escenarios realistas de RR. HH. Los puestos son remotos y pagados por hora.",
      fr: "Les professionnels RH et du recrutement évaluent des réponses d'IA sur l'embauche, le droit du travail et la gestion des personnes, et écrivent des scénarios RH réalistes. Les offres sont à distance et payées à l'heure.",
      de: "HR- und Recruiting-Fachleute bewerten KI-Antworten zu Einstellung, Arbeitsrecht und Personalarbeit und schreiben realistische HR-Szenarien. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Professionisti HR e del recruiting valutano risposte dell'IA su assunzioni, diritto del lavoro e gestione delle persone e scrivono scenari HR realistici. Le offerte sono da remoto e pagate a ore.",
      hi: "एचआर और भर्ती पेशेवर भर्ती, रोज़गार क़ानून और पीपल ऑपरेशंस पर AI के जवाबों को आँकते हैं और यथार्थवादी एचआर परिदृश्य लिखते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "accounting",
    match: /accountant|accounting|bookkeep|\bcpa\b|\btax\b|payroll|fp&a|(?<!task )auditor|financial audit/i,
    name: { en: "Remote accounting jobs", pt: "Vagas remotas de contabilidade", es: "Empleos remotos de contabilidad", fr: "Emplois de comptabilité à distance", de: "Remote-Jobs in der Buchhaltung", it: "Lavori da remoto in contabilità", hi: "रिमोट अकाउंटिंग जॉब" },
    intro: {
      en: "Accountants, auditors and tax specialists review AI answers on bookkeeping, tax, audit and reporting, and write professional tasks with reference solutions. Roles are remote and paid by the hour.",
      pt: "Contabilistas, auditores e especialistas fiscais avaliam respostas de IA sobre contabilidade, impostos, auditoria e relato financeiro e criam tarefas profissionais com soluções de referência. As vagas são remotas e pagas à hora.",
      es: "Contadores, auditores y especialistas fiscales evalúan respuestas de IA sobre contabilidad, impuestos, auditoría e informes y crean tareas profesionales con soluciones de referencia. Los puestos son remotos y pagados por hora.",
      fr: "Les comptables, auditeurs et fiscalistes évaluent des réponses d'IA sur la comptabilité, la fiscalité, l'audit et le reporting, et écrivent des tâches professionnelles avec solutions de référence. Les offres sont à distance et payées à l'heure.",
      de: "Buchhalter, Prüfer und Steuerspezialisten bewerten KI-Antworten zu Buchführung, Steuern, Prüfung und Berichtswesen und schreiben Fachaufgaben mit Musterlösungen. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Contabili, revisori e specialisti fiscali valutano risposte dell'IA su contabilità, tasse, revisione e reportistica e scrivono compiti professionali con soluzioni di riferimento. Le offerte sono da remoto e pagate a ore.",
      hi: "अकाउंटेंट, ऑडिटर और टैक्स विशेषज्ञ बहीखाता, टैक्स, ऑडिट और रिपोर्टिंग पर AI के जवाबों की समीक्षा करते हैं और संदर्भ समाधान वाले पेशेवर टास्क लिखते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "graphic-design",
    match: /graphic|illustrat|visual design|brand design|motion design|\bdesigner\b/i,
    name: { en: "Remote graphic design jobs", pt: "Vagas remotas de design gráfico", es: "Empleos remotos de diseño gráfico", fr: "Emplois de design graphique à distance", de: "Remote-Jobs im Grafikdesign", it: "Lavori da remoto di graphic design", hi: "रिमोट ग्राफ़िक डिज़ाइन जॉब" },
    intro: {
      en: "Graphic designers and illustrators critique and create visual assets for projects that help train AI systems, and review AI-generated imagery. Roles are remote and paid by the hour.",
      pt: "Designers gráficos e ilustradores criticam e criam elementos visuais para projetos que ajudam a treinar sistemas de IA e avaliam imagens geradas por IA. As vagas são remotas e pagas à hora.",
      es: "Diseñadores gráficos e ilustradores critican y crean recursos visuales para proyectos que ayudan a entrenar sistemas de IA y revisan imágenes generadas por IA. Los puestos son remotos y pagados por hora.",
      fr: "Les graphistes et illustrateurs critiquent et créent des visuels pour des projets d'entraînement de systèmes d'IA et relisent des images générées par l'IA. Les offres sont à distance et payées à l'heure.",
      de: "Grafikdesigner und Illustratoren bewerten und erstellen visuelle Inhalte für Projekte zum Training von KI-Systemen und prüfen KI-generierte Bilder. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Graphic designer e illustratori criticano e creano risorse visive per progetti che aiutano ad addestrare sistemi di IA e rivedono immagini generate dall'IA. Le offerte sono da remoto e pagate a ore.",
      hi: "ग्राफ़िक डिज़ाइनर और इलस्ट्रेटर AI सिस्टम को सिखाने वाले प्रोजेक्ट के लिए दृश्य सामग्री की आलोचना और रचना करते हैं और AI-निर्मित चित्रों की समीक्षा करते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "ux-designer",
    match: /\bux\b|ui\/ux|user experience|product design/i,
    name: { en: "Remote UX designer jobs", pt: "Vagas remotas de designer UX", es: "Empleos remotos de diseñador UX", fr: "Emplois de designer UX à distance", de: "Remote-Jobs für UX-Designer", it: "Lavori da remoto per UX designer", hi: "रिमोट UX डिज़ाइनर जॉब" },
    intro: {
      en: "UX and product designers review interfaces, prototypes and AI-generated designs against usability principles. Roles are remote and paid by the hour.",
      pt: "Designers UX e de produto avaliam interfaces, protótipos e designs gerados por IA segundo princípios de usabilidade. As vagas são remotas e pagas à hora.",
      es: "Diseñadores UX y de producto revisan interfaces, prototipos y diseños generados por IA según principios de usabilidad. Los puestos son remotos y pagados por hora.",
      fr: "Les designers UX et produit évaluent interfaces, prototypes et designs générés par l'IA selon les principes d'utilisabilité. Les offres sont à distance et payées à l'heure.",
      de: "UX- und Produktdesigner bewerten Oberflächen, Prototypen und KI-generierte Entwürfe nach Usability-Prinzipien. Die Stellen sind remote und stundenweise bezahlt.",
      it: "UX e product designer valutano interfacce, prototipi e design generati dall'IA secondo principi di usabilità. Le offerte sono da remoto e pagate a ore.",
      hi: "UX और प्रोडक्ट डिज़ाइनर उपयोगिता के सिद्धांतों के आधार पर इंटरफ़ेस, प्रोटोटाइप और AI-निर्मित डिज़ाइन की समीक्षा करते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "sales",
    match: /\bsales\b|account executive|business development|\brevenue\b/i,
    name: { en: "Remote sales jobs", pt: "Vagas remotas de vendas", es: "Empleos remotos de ventas", fr: "Emplois de vente à distance", de: "Remote-Jobs im Vertrieb", it: "Lavori da remoto nelle vendite", hi: "रिमोट सेल्स जॉब" },
    intro: {
      en: "Sales professionals and revenue experts write realistic sales scenarios and grade AI answers on prospecting, negotiation and operations. Roles are remote and paid by the hour.",
      pt: "Profissionais de vendas e especialistas em receita criam cenários de vendas realistas e avaliam respostas de IA sobre prospeção, negociação e operações. As vagas são remotas e pagas à hora.",
      es: "Profesionales de ventas y expertos en ingresos crean escenarios de ventas realistas y evalúan respuestas de IA sobre prospección, negociación y operaciones. Los puestos son remotos y pagados por hora.",
      fr: "Les professionnels de la vente et experts du chiffre d'affaires écrivent des scénarios de vente réalistes et évaluent des réponses d'IA sur la prospection, la négociation et les opérations. Les offres sont à distance et payées à l'heure.",
      de: "Vertriebsprofis und Umsatzexperten schreiben realistische Vertriebsszenarien und bewerten KI-Antworten zu Akquise, Verhandlung und Abläufen. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Professionisti delle vendite ed esperti di ricavi scrivono scenari di vendita realistici e valutano risposte dell'IA su prospezione, negoziazione e operazioni. Le offerte sono da remoto e pagate a ore.",
      hi: "सेल्स पेशेवर और राजस्व विशेषज्ञ यथार्थवादी सेल्स परिदृश्य लिखते हैं और प्रॉस्पेक्टिंग, मोल-भाव और ऑपरेशंस पर AI के जवाब आँकते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "customer-service",
    match: /customer (service|support|success|experience)|support (specialist|agent)|help ?desk/i,
    name: { en: "Remote customer service jobs", pt: "Vagas remotas de apoio ao cliente", es: "Empleos remotos de atención al cliente", fr: "Emplois de service client à distance", de: "Remote-Jobs im Kundenservice", it: "Lavori da remoto nel servizio clienti", hi: "रिमोट कस्टमर सर्विस जॉब" },
    intro: {
      en: "Customer support and customer success specialists test assistants on realistic support tasks and grade responses for tone and accuracy. Roles are remote and paid by the hour.",
      pt: "Especialistas de apoio e sucesso do cliente testam assistentes em tarefas de apoio realistas e avaliam respostas quanto a tom e rigor. As vagas são remotas e pagas à hora.",
      es: "Especialistas de atención y éxito del cliente prueban asistentes en tareas de soporte realistas y evalúan respuestas en tono y exactitud. Los puestos son remotos y pagados por hora.",
      fr: "Les spécialistes du support et de la réussite client testent des assistants sur des tâches de support réalistes et évaluent les réponses pour le ton et l'exactitude. Les offres sont à distance et payées à l'heure.",
      de: "Kundensupport- und Customer-Success-Spezialisten testen Assistenten an realistischen Support-Aufgaben und bewerten Antworten nach Ton und Genauigkeit. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Specialisti di supporto e customer success testano assistenti su compiti di supporto realistici e valutano le risposte per tono e accuratezza. Le offerte sono da remoto e pagate a ore.",
      hi: "कस्टमर सपोर्ट और कस्टमर सक्सेस विशेषज्ञ यथार्थवादी सपोर्ट कार्यों पर असिस्टेंट को परखते हैं और जवाबों को लहजे और सटीकता के लिए आँकते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "marketing",
    match: /marketing|\bseo\b|growth|brand strategy|content strategy|advertis/i,
    name: { en: "Remote marketing jobs", pt: "Vagas remotas de marketing", es: "Empleos remotos de marketing", fr: "Emplois de marketing à distance", de: "Remote-Jobs im Marketing", it: "Lavori da remoto nel marketing", hi: "रिमोट मार्केटिंग जॉब" },
    intro: {
      en: "Marketers and brand strategists review AI-written campaigns, copy and strategy for quality and accuracy. Roles are remote and paid by the hour.",
      pt: "Profissionais de marketing e estrategas de marca avaliam campanhas, textos e estratégias escritos por IA quanto a qualidade e rigor. As vagas são remotas e pagas à hora.",
      es: "Profesionales de marketing y estrategas de marca revisan campañas, textos y estrategias escritos por IA en calidad y exactitud. Los puestos son remotos y pagados por hora.",
      fr: "Les marketeurs et stratèges de marque évaluent campagnes, textes et stratégies écrits par l'IA pour la qualité et l'exactitude. Les offres sont à distance et payées à l'heure.",
      de: "Marketer und Markenstrategen bewerten KI-geschriebene Kampagnen, Texte und Strategien auf Qualität und Genauigkeit. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Marketer e brand strategist valutano campagne, testi e strategie scritti dall'IA per qualità e accuratezza. Le offerte sono da remoto e pagate a ore.",
      hi: "मार्केटर और ब्रांड रणनीतिकार AI के लिखे अभियानों, कॉपी और रणनीति की गुणवत्ता और सटीकता की समीक्षा करते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "project-manager",
    match: /project manag|program manag|product manag|scrum|delivery manag/i,
    name: { en: "Remote project manager jobs", pt: "Vagas remotas de gestor de projetos", es: "Empleos remotos de gestor de proyectos", fr: "Emplois de chef de projet à distance", de: "Remote-Jobs im Projektmanagement", it: "Lavori da remoto per project manager", hi: "रिमोट प्रोजेक्ट मैनेजर जॉब" },
    intro: {
      en: "Project and program managers evaluate AI plans, schedules and status reports and write realistic management scenarios. Roles are remote and paid by the hour.",
      pt: "Gestores de projetos e de programas avaliam planos, cronogramas e relatórios de estado gerados por IA e criam cenários de gestão realistas. As vagas são remotas e pagas à hora.",
      es: "Gestores de proyectos y de programas evalúan planes, cronogramas e informes de estado de la IA y crean escenarios de gestión realistas. Los puestos son remotos y pagados por hora.",
      fr: "Les chefs de projet et de programme évaluent plans, calendriers et rapports d'avancement de l'IA et écrivent des scénarios de gestion réalistes. Les offres sont à distance et payées à l'heure.",
      de: "Projekt- und Programmmanager bewerten KI-Pläne, Zeitpläne und Statusberichte und schreiben realistische Management-Szenarien. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Project e program manager valutano piani, cronoprogrammi e rapporti di stato dell'IA e scrivono scenari di gestione realistici. Le offerte sono da remoto e pagate a ore.",
      hi: "प्रोजेक्ट और प्रोग्राम मैनेजर AI की योजनाओं, समय-सारणियों और स्थिति रिपोर्टों का मूल्यांकन करते हैं और यथार्थवादी प्रबंधन परिदृश्य लिखते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "virtual-assistant",
    // Includes remote customer support: in the live data those are the assistant-style roles searchers of "virtual assistant jobs" want (S1).
    match: /virtual assistant|executive assistant|personal assistant|administrative|admin (assistant|support)|office (manager|assistant|administrator)|secretar|receptionist|data entry|customer (service|support|success|experience)|support (specialist|agent)|help ?desk/i,
    // "(Paid Hourly)" is appended on the server only when every listed role shows an hourly pay range (roles.headlinePaid).
    headline: {
      en: "Remote Virtual Assistant & Customer Support Jobs",
      pt: "Vagas Remotas de Assistente Virtual e Apoio ao Cliente",
      es: "Empleos Remotos de Asistente Virtual y Atención al Cliente",
      fr: "Emplois à distance d'assistant virtuel et de service client",
      de: "Remote-Jobs als virtueller Assistent und im Kundenservice",
      it: "Lavori da remoto come assistente virtuale e nel servizio clienti",
      hi: "रिमोट वर्चुअल असिस्टेंट और ग्राहक सहायता जॉब",
    },
    guide: "virtual-assistant-jobs-where-to-find-and-how-to-land-one-1",
    name: { en: "Remote virtual assistant jobs", pt: "Vagas remotas de assistente virtual", es: "Empleos remotos de asistente virtual", fr: "Emplois d'assistant virtuel à distance", de: "Remote-Jobs als virtueller Assistent", it: "Lavori da remoto come assistente virtuale", hi: "रिमोट वर्चुअल असिस्टेंट जॉब" },
    intro: {
      en: "Virtual assistants, administrative assistants and customer support specialists test AI assistants on scheduling, email, customer conversations and everyday admin tasks and grade the results. These are mostly AI-training and evaluation roles that use customer-support and admin experience, done remotely and paid per hour by the platforms listed.",
      pt: "Assistentes virtuais, assistentes administrativos e especialistas de apoio ao cliente testam assistentes de IA em agendamento, email, conversas com clientes e tarefas administrativas do dia a dia e avaliam os resultados. São sobretudo vagas de treino e avaliação de IA que aproveitam experiência em apoio ao cliente e administração, feitas à distância e pagas à hora pelas plataformas indicadas.",
      es: "Asistentes virtuales, asistentes administrativos y especialistas de atención al cliente prueban asistentes de IA en agenda, correo, conversaciones con clientes y tareas administrativas cotidianas y evalúan los resultados. Son sobre todo puestos de entrenamiento y evaluación de IA que aprovechan experiencia en atención al cliente y administración, en remoto y pagados por hora por las plataformas indicadas.",
      fr: "Les assistants virtuels, assistants administratifs et spécialistes du service client testent des assistants d'IA sur la planification, les e-mails, les échanges avec les clients et les tâches administratives courantes et évaluent les résultats. Ce sont surtout des missions d'entraînement et d'évaluation d'IA qui s'appuient sur une expérience en service client et en administration, à distance et payées à l'heure par les plateformes indiquées.",
      de: "Virtuelle Assistenten, Verwaltungsassistenten und Kundenservice-Fachkräfte testen KI-Assistenten bei Terminplanung, E-Mail, Kundengesprächen und alltäglichen Verwaltungsaufgaben und bewerten die Ergebnisse. Es handelt sich meist um KI-Trainings- und Bewertungsrollen, die Erfahrung im Kundenservice und in der Verwaltung nutzen, remote und von den genannten Plattformen stundenweise bezahlt.",
      it: "Assistenti virtuali, assistenti amministrativi e specialisti dell'assistenza clienti testano assistenti IA su agenda, email, conversazioni con i clienti e attività amministrative quotidiane e valutano i risultati. Sono soprattutto ruoli di addestramento e valutazione dell'IA che sfruttano esperienza in assistenza clienti e amministrazione, da remoto e pagati a ore dalle piattaforme indicate.",
      hi: "वर्चुअल असिस्टेंट, प्रशासनिक असिस्टेंट और ग्राहक सहायता विशेषज्ञ शेड्यूलिंग, ईमेल, ग्राहक बातचीत और रोज़मर्रा के प्रशासनिक कामों पर AI असिस्टेंट को परखते हैं और नतीजे आँकते हैं। ये ज़्यादातर AI ट्रेनिंग और मूल्यांकन की भूमिकाएँ हैं जिनमें ग्राहक सहायता और एडमिन का अनुभव काम आता है; काम रिमोट है और सूचीबद्ध प्लेटफ़ॉर्म घंटे के हिसाब से भुगतान करते हैं।",
    },
  },
  {
    slug: "social-media",
    match: /social media|community manager/i,
    name: { en: "Remote social media jobs", pt: "Vagas remotas de redes sociais", es: "Empleos remotos de redes sociales", fr: "Emplois de réseaux sociaux à distance", de: "Remote-Jobs in Social Media", it: "Lavori da remoto nei social media", hi: "रिमोट सोशल मीडिया जॉब" },
    intro: {
      en: "Social media managers and community managers review AI-written posts, replies and content plans. Roles are remote and paid by the hour.",
      pt: "Gestores de redes sociais e de comunidade avaliam publicações, respostas e planos de conteúdo escritos por IA. As vagas são remotas e pagas à hora.",
      es: "Gestores de redes sociales y de comunidad revisan publicaciones, respuestas y planes de contenido escritos por IA. Los puestos son remotos y pagados por hora.",
      fr: "Les community managers et responsables des réseaux sociaux évaluent publications, réponses et plans de contenu écrits par l'IA. Les offres sont à distance et payées à l'heure.",
      de: "Social-Media- und Community-Manager bewerten KI-geschriebene Beiträge, Antworten und Content-Pläne. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Social media manager e community manager valutano post, risposte e piani di contenuto scritti dall'IA. Le offerte sono da remoto e pagate a ore.",
      hi: "सोशल मीडिया और कम्युनिटी मैनेजर AI के लिखे पोस्ट, जवाबों और कंटेंट योजनाओं की समीक्षा करते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
  {
    slug: "business-analyst",
    match: /business analyst|management analyst|strategy (analyst|consultant)|management consult|operations analyst|business consult/i,
    name: { en: "Remote business analyst jobs", pt: "Vagas remotas de analista de negócios", es: "Empleos remotos de analista de negocios", fr: "Emplois d'analyste métier à distance", de: "Remote-Jobs für Business-Analysten", it: "Lavori da remoto per business analyst", hi: "रिमोट बिज़नेस एनालिस्ट जॉब" },
    intro: {
      en: "Business and management analysts and consultants evaluate AI analysis, strategy and process answers and write realistic case tasks. Roles are remote and paid by the hour.",
      pt: "Analistas de negócios, de gestão e consultores avaliam respostas de IA sobre análise, estratégia e processos e criam casos práticos realistas. As vagas são remotas e pagas à hora.",
      es: "Analistas de negocios, de gestión y consultores evalúan respuestas de IA sobre análisis, estrategia y procesos y crean casos prácticos realistas. Los puestos son remotos y pagados por hora.",
      fr: "Les analystes métier, analystes de gestion et consultants évaluent des réponses d'IA sur l'analyse, la stratégie et les processus et écrivent des cas pratiques réalistes. Les offres sont à distance et payées à l'heure.",
      de: "Business- und Managementanalysten sowie Berater bewerten KI-Antworten zu Analyse, Strategie und Prozessen und schreiben realistische Fallaufgaben. Die Stellen sind remote und stundenweise bezahlt.",
      it: "Business analyst, analisti di gestione e consulenti valutano risposte dell'IA su analisi, strategia e processi e scrivono casi realistici. Le offerte sono da remoto e pagate a ore.",
      hi: "बिज़नेस और मैनेजमेंट एनालिस्ट और सलाहकार विश्लेषण, रणनीति और प्रक्रिया पर AI के जवाबों को आँकते हैं और यथार्थवादी केस टास्क लिखते हैं। भूमिकाएँ रिमोट और घंटे के हिसाब से भुगतान वाली हैं।",
    },
  },
];

export const ROLE_BY_SLUG = new Map(JOB_ROLES.map((r) => [r.slug, r]));
export const pickLoc = (v: Loc, locale: string) => v[locale as keyof Loc] ?? v.en;

export function matchesRole(role: JobRole, englishTitle: string) {
  return role.match.test(englishTitle);
}
