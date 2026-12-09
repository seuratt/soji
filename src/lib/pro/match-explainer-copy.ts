import type { DemoArea, DemoMode, DemoSource } from "./demo-match";

/**
 * Onda 2 · /pro "How we calculate" and the demo without an account. The example's points are the App's real ones
 * (world-score.ts: profession in the title 40, profession written in the title 25, 4 per CV skill found, up to 15;
 * % = 50 + points × 0.6, at most 97; below 18 points not a fit), checked in match-explainer.test.ts.
 * Placeholders: {n}.
 */
export type ExplainerCopy = {
  how: {
    eyebrow: string;
    title: string;
    titleSerif: string;
    lead: string;
    inputsTitle: string;
    inputs: { name: string; body: string }[];
    exampleTitle: string;
    exampleWho: string;
    exampleJob: string;
    exampleSteps: { label: string; pts: string }[];
    exampleTotal: string;
    exampleOthers: string[];
    bands: string;
    incompleteTitle: string;
    incomplete: string[];
    never: string;
  };
  demo: {
    eyebrow: string;
    title: string;
    titleSerif: string;
    lead: string;
    area: string;
    areas: Record<DemoArea, string>;
    country: string;
    countryPick: string;
    mode: string;
    modes: Record<DemoMode, string>;
    button: string;
    sending: string;
    match: string;
    check: string;
    bands: { top: string; high: string; mid: string };
    sources: Record<DemoSource, string>;
    lockedTitle: string;
    lockedBody: string;
    lockedCta: string;
    empty: string;
    error: string;
    noteRemote: string;
    noteOffice: string;
    noCv: string;
  };
};

const en: ExplainerCopy = {
  how: {
    eyebrow: "How we calculate",
    title: "Compatibility,",
    titleSerif: "explained",
    lead: "Every role gets a percentage from 0 to 100, worked out on our server the same way every time, with no AI. It does not promise an interview: it says how close the role is to what you told us.",
    inputsTitle: "What goes in",
    inputs: [
      { name: "CV", body: "Your profession, the roles you held and your skills. Skills that also appear in the ad add points." },
      { name: "Area", body: "Your main area, your secondary areas and the kinds of work you pick (AI training, for example). It weighs the most: the role's title has to belong to your area." },
      { name: "Country", body: "Where you live and where you can work. A role whose ad shuts out your country is not counted as a fit." },
      { name: "Level", body: "Junior, senior, lead… A role two or more levels away from yours is not counted as a fit." },
      { name: "Work mode", body: "Remote, hybrid or on-site. Roles in a mode you do not want leave the fits." },
    ],
    exampleTitle: "An example",
    exampleWho: "Ana is a senior product designer in Portugal. Her CV lists Figma and design systems.",
    exampleJob: "Role: \"Senior Product Designer\", remote, open to Europe; the ad mentions Figma and design systems.",
    exampleSteps: [
      { label: "Her profession is the role's title", pts: "+40" },
      { label: "The profession is written in the title", pts: "+25" },
      { label: "2 CV skills in the ad (4 each, up to 15)", pts: "+8" },
    ],
    exampleTotal: "73 points → 50 + 73 × 0.6 = 94% (very high)",
    exampleOthers: ["Without the CV the skills do not count: 65 points → 89%.", "A \"UX Designer\" role, a neighbouring area, with Figma: 44 points → 76%."],
    bands: "85% or more: very high · 70 to 84%: high · below 70%: medium. Below 18 points a role is not a fit, and no role shows more than 97%.",
    incompleteTitle: "With an incomplete profile",
    incomplete: [
      "No CV: only the area and the roles you write count. Skills add nothing, so the percentages are lower.",
      "No area or role: there is no percentage. You see the newest roles, not ordered by compatibility.",
      "No country: we cannot tell whether you can apply, so roles limited to some countries count for less.",
      "No level or work mode: no role leaves the fits for that reason.",
    ],
    never: "Roles that are not a fit stay in the \"All\" list with the reason. Nothing is hidden.",
  },
  demo: {
    eyebrow: "Try it without an account",
    title: "3 questions,",
    titleSerif: "3 real roles",
    lead: "Answer and see roles open today, with the compatibility worked out as in the App. Your answers are not saved and no AI is used.",
    area: "Your area",
    areas: { ai: "AI training and evaluation", software: "Software and IT", data: "Data and analytics", design: "Design", writing: "Writing, content and translation", support: "Customer support and admin", marketing: "Sales and marketing", operations: "Operations and HR" },
    country: "Country you live in",
    countryPick: "Choose a country",
    mode: "How you want to work",
    modes: { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" },
    button: "Show my 3 roles",
    sending: "Searching…",
    match: "{n}% compatible",
    check: "Eligibility to check",
    bands: { top: "Very high", high: "High", mid: "Medium" },
    sources: { ai: "AI jobs", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} more compatible roles",
    lockedBody: "Create a free account to see them all, with your CV in the calculation.",
    lockedCta: "Create a free account",
    empty: "No compatible roles for these answers yet. Try another area or work mode.",
    error: "We could not search right now. Try again in a little while.",
    noteRemote: "Remote: AI jobs and Tech & Startups roles open to people in the chosen country.",
    noteOffice: "Hybrid and on-site: Worldwide roles with an office in the chosen country.",
    noCv: "Without a CV the percentage uses only your area. In the App your CV, level and languages refine it.",
  },
};

const pt: ExplainerCopy = {
  how: {
    eyebrow: "Como calculamos",
    title: "A compatibilidade,",
    titleSerif: "explicada",
    lead: "Cada vaga recebe uma percentagem de 0 a 100, calculada no nosso servidor sempre da mesma forma, sem IA. Não promete uma entrevista: diz quanto a vaga se aproxima do que nos contaste.",
    inputsTitle: "O que entra",
    inputs: [
      { name: "CV", body: "A tua profissão, os cargos que tiveste e as tuas competências. As competências que também aparecem no anúncio somam pontos." },
      { name: "Área", body: "A tua área principal, as áreas secundárias e os tipos de trabalho que escolhes (treino de IA, por exemplo). É o que mais pesa: o título da vaga tem de ser da tua área." },
      { name: "País", body: "Onde vives e onde podes trabalhar. Uma vaga cujo anúncio exclui o teu país não conta como compatível." },
      { name: "Nível", body: "Júnior, sénior, chefia… Uma vaga a dois ou mais níveis do teu não conta como compatível." },
      { name: "Modo de trabalho", body: "Remoto, híbrido ou presencial. As vagas num modo que não queres saem das compatíveis." },
    ],
    exampleTitle: "Um exemplo",
    exampleWho: "A Ana é product designer sénior em Portugal. O CV dela tem Figma e design systems.",
    exampleJob: "Vaga: \"Senior Product Designer\", remota, aberta à Europa; o anúncio fala de Figma e design systems.",
    exampleSteps: [
      { label: "A profissão dela é o título da vaga", pts: "+40" },
      { label: "A profissão está escrita no título", pts: "+25" },
      { label: "2 competências do CV no anúncio (4 cada, até 15)", pts: "+8" },
    ],
    exampleTotal: "73 pontos → 50 + 73 × 0,6 = 94% (muito alta)",
    exampleOthers: ["Sem o CV, as competências não contam: 65 pontos → 89%.", "Uma vaga de \"UX Designer\", área vizinha, com Figma: 44 pontos → 76%."],
    bands: "85% ou mais: muito alta · 70 a 84%: alta · abaixo de 70%: média. Abaixo de 18 pontos a vaga não é compatível, e nenhuma passa de 97%.",
    incompleteTitle: "Com o perfil incompleto",
    incomplete: [
      "Sem CV: contam só a área e os cargos que escreves. As competências não somam, por isso as percentagens ficam mais baixas.",
      "Sem área nem cargo: não há percentagem. Vês as vagas mais recentes, sem ordem por compatibilidade.",
      "Sem país: não sabemos se te podes candidatar, por isso as vagas limitadas a alguns países valem menos.",
      "Sem nível ou modo de trabalho: nenhuma vaga sai das compatíveis por esse motivo.",
    ],
    never: "As vagas que não são compatíveis continuam na lista \"Todas\", com o motivo. Nada fica escondido.",
  },
  demo: {
    eyebrow: "Experimenta sem conta",
    title: "3 perguntas,",
    titleSerif: "3 vagas reais",
    lead: "Responde e vê vagas abertas hoje, com a compatibilidade calculada como na App. Não guardamos as respostas e não usamos IA.",
    area: "A tua área",
    areas: { ai: "Treino e avaliação de IA", software: "Software e TI", data: "Dados e análise", design: "Design", writing: "Escrita, conteúdo e tradução", support: "Apoio ao cliente e administração", marketing: "Vendas e marketing", operations: "Operações e RH" },
    country: "País onde vives",
    countryPick: "Escolhe um país",
    mode: "Como queres trabalhar",
    modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
    button: "Ver as minhas 3 vagas",
    sending: "A procurar…",
    match: "{n}% compatível",
    check: "Elegibilidade por confirmar",
    bands: { top: "Muito alta", high: "Alta", mid: "Média" },
    sources: { ai: "Vagas de IA", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} vagas compatíveis",
    lockedBody: "Cria uma conta grátis para as veres todas, com o teu CV no cálculo.",
    lockedCta: "Criar conta grátis",
    empty: "Ainda não há vagas compatíveis para estas respostas. Experimenta outra área ou outro modo de trabalho.",
    error: "Não conseguimos procurar agora. Tenta de novo daqui a pouco.",
    noteRemote: "Remoto: vagas de IA e de Tech & Startups abertas a quem vive no país escolhido.",
    noteOffice: "Híbrido e presencial: vagas do Worldwide com escritório no país escolhido.",
    noCv: "Sem CV, a percentagem usa só a tua área. Na App, o teu CV, o nível e as línguas afinam-na.",
  },
};

const es: ExplainerCopy = {
  how: {
    eyebrow: "Cómo lo calculamos",
    title: "La compatibilidad,",
    titleSerif: "explicada",
    lead: "Cada oferta recibe un porcentaje de 0 a 100, calculado en nuestro servidor siempre de la misma forma, sin IA. No promete una entrevista: dice cuánto se acerca la oferta a lo que nos has contado.",
    inputsTitle: "Qué entra",
    inputs: [
      { name: "CV", body: "Tu profesión, los puestos que has tenido y tus habilidades. Las habilidades que también aparecen en el anuncio suman puntos." },
      { name: "Área", body: "Tu área principal, tus áreas secundarias y los tipos de trabajo que eliges (entrenamiento de IA, por ejemplo). Es lo que más pesa: el título de la oferta tiene que ser de tu área." },
      { name: "País", body: "Dónde vives y dónde puedes trabajar. Una oferta cuyo anuncio excluye tu país no cuenta como compatible." },
      { name: "Nivel", body: "Junior, senior, jefatura… Una oferta a dos o más niveles del tuyo no cuenta como compatible." },
      { name: "Modalidad", body: "Remoto, híbrido o presencial. Las ofertas en una modalidad que no quieres salen de las compatibles." },
    ],
    exampleTitle: "Un ejemplo",
    exampleWho: "Ana es product designer senior en Portugal. Su CV incluye Figma y design systems.",
    exampleJob: "Oferta: \"Senior Product Designer\", remota, abierta a Europa; el anuncio habla de Figma y design systems.",
    exampleSteps: [
      { label: "Su profesión es el título de la oferta", pts: "+40" },
      { label: "La profesión está escrita en el título", pts: "+25" },
      { label: "2 habilidades del CV en el anuncio (4 cada una, hasta 15)", pts: "+8" },
    ],
    exampleTotal: "73 puntos → 50 + 73 × 0,6 = 94 % (muy alta)",
    exampleOthers: ["Sin el CV, las habilidades no cuentan: 65 puntos → 89 %.", "Una oferta de \"UX Designer\", área vecina, con Figma: 44 puntos → 76 %."],
    bands: "85 % o más: muy alta · 70 a 84 %: alta · menos de 70 %: media. Por debajo de 18 puntos la oferta no es compatible, y ninguna pasa del 97 %.",
    incompleteTitle: "Con el perfil incompleto",
    incomplete: [
      "Sin CV: cuentan solo el área y los puestos que escribes. Las habilidades no suman, así que los porcentajes son más bajos.",
      "Sin área ni puesto: no hay porcentaje. Ves las ofertas más recientes, sin orden por compatibilidad.",
      "Sin país: no sabemos si puedes postularte, así que las ofertas limitadas a algunos países valen menos.",
      "Sin nivel ni modalidad: ninguna oferta sale de las compatibles por ese motivo.",
    ],
    never: "Las ofertas que no son compatibles siguen en la lista \"Todas\", con el motivo. Nada queda oculto.",
  },
  demo: {
    eyebrow: "Pruébalo sin cuenta",
    title: "3 preguntas,",
    titleSerif: "3 ofertas reales",
    lead: "Responde y ve ofertas abiertas hoy, con la compatibilidad calculada como en la App. No guardamos tus respuestas y no usamos IA.",
    area: "Tu área",
    areas: { ai: "Entrenamiento y evaluación de IA", software: "Software e informática", data: "Datos y análisis", design: "Diseño", writing: "Redacción, contenido y traducción", support: "Atención al cliente y administración", marketing: "Ventas y marketing", operations: "Operaciones y RR. HH." },
    country: "País donde vives",
    countryPick: "Elige un país",
    mode: "Cómo quieres trabajar",
    modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
    button: "Ver mis 3 ofertas",
    sending: "Buscando…",
    match: "{n} % compatible",
    check: "Requisitos por confirmar",
    bands: { top: "Muy alta", high: "Alta", mid: "Media" },
    sources: { ai: "Empleos de IA", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} ofertas compatibles",
    lockedBody: "Crea una cuenta gratis para verlas todas, con tu CV en el cálculo.",
    lockedCta: "Crear cuenta gratis",
    empty: "Todavía no hay ofertas compatibles para estas respuestas. Prueba otra área u otra modalidad.",
    error: "No hemos podido buscar ahora. Vuelve a intentarlo en un rato.",
    noteRemote: "Remoto: empleos de IA y ofertas de Tech & Startups abiertas a quien vive en el país elegido.",
    noteOffice: "Híbrido y presencial: ofertas de Worldwide con oficina en el país elegido.",
    noCv: "Sin CV, el porcentaje usa solo tu área. En la App, tu CV, tu nivel y tus idiomas lo ajustan.",
  },
};

const fr: ExplainerCopy = {
  how: {
    eyebrow: "Comment nous calculons",
    title: "La compatibilité,",
    titleSerif: "expliquée",
    lead: "Chaque offre reçoit un pourcentage de 0 à 100, calculé sur notre serveur toujours de la même façon, sans IA. Il ne promet pas d'entretien : il dit à quel point l'offre se rapproche de ce que vous nous avez dit.",
    inputsTitle: "Ce qui entre",
    inputs: [
      { name: "CV", body: "Votre métier, les postes que vous avez occupés et vos compétences. Les compétences qui figurent aussi dans l'annonce ajoutent des points." },
      { name: "Domaine", body: "Votre domaine principal, vos domaines secondaires et les types de travail choisis (entraînement d'IA, par exemple). C'est ce qui pèse le plus : le titre de l'offre doit relever de votre domaine." },
      { name: "Pays", body: "Où vous vivez et où vous pouvez travailler. Une offre dont l'annonce exclut votre pays ne compte pas comme compatible." },
      { name: "Niveau", body: "Junior, senior, responsable… Une offre à deux niveaux ou plus du vôtre ne compte pas comme compatible." },
      { name: "Mode de travail", body: "Télétravail, hybride ou sur site. Les offres dans un mode que vous ne voulez pas sortent des compatibles." },
    ],
    exampleTitle: "Un exemple",
    exampleWho: "Ana est product designer senior au Portugal. Son CV mentionne Figma et les design systems.",
    exampleJob: "Offre : « Senior Product Designer », en télétravail, ouverte à l'Europe ; l'annonce parle de Figma et de design systems.",
    exampleSteps: [
      { label: "Son métier est le titre de l'offre", pts: "+40" },
      { label: "Le métier est écrit dans le titre", pts: "+25" },
      { label: "2 compétences du CV dans l'annonce (4 chacune, jusqu'à 15)", pts: "+8" },
    ],
    exampleTotal: "73 points → 50 + 73 × 0,6 = 94 % (très élevée)",
    exampleOthers: ["Sans le CV, les compétences ne comptent pas : 65 points → 89 %.", "Une offre « UX Designer », domaine voisin, avec Figma : 44 points → 76 %."],
    bands: "85 % ou plus : très élevée · 70 à 84 % : élevée · moins de 70 % : moyenne. Sous 18 points l'offre n'est pas compatible, et aucune ne dépasse 97 %.",
    incompleteTitle: "Avec un profil incomplet",
    incomplete: [
      "Sans CV : seuls le domaine et les postes que vous écrivez comptent. Les compétences n'ajoutent rien, donc les pourcentages sont plus bas.",
      "Sans domaine ni poste : pas de pourcentage. Vous voyez les offres les plus récentes, sans tri par compatibilité.",
      "Sans pays : nous ne savons pas si vous pouvez postuler, donc les offres limitées à certains pays comptent moins.",
      "Sans niveau ni mode de travail : aucune offre ne sort des compatibles pour cette raison.",
    ],
    never: "Les offres non compatibles restent dans la liste « Toutes », avec la raison. Rien n'est caché.",
  },
  demo: {
    eyebrow: "Essayez sans compte",
    title: "3 questions,",
    titleSerif: "3 offres réelles",
    lead: "Répondez et voyez des offres ouvertes aujourd'hui, avec la compatibilité calculée comme dans l'App. Vos réponses ne sont pas enregistrées et aucune IA n'est utilisée.",
    area: "Votre domaine",
    areas: { ai: "Entraînement et évaluation d'IA", software: "Logiciel et informatique", data: "Données et analyse", design: "Design", writing: "Rédaction, contenu et traduction", support: "Support client et administration", marketing: "Vente et marketing", operations: "Opérations et RH" },
    country: "Pays où vous vivez",
    countryPick: "Choisissez un pays",
    mode: "Comment voulez-vous travailler",
    modes: { remote: "Télétravail", hybrid: "Hybride", onsite: "Sur site" },
    button: "Voir mes 3 offres",
    sending: "Recherche…",
    match: "{n} % compatible",
    check: "Admissibilité à vérifier",
    bands: { top: "Très élevée", high: "Élevée", mid: "Moyenne" },
    sources: { ai: "Emplois IA", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} offres compatibles",
    lockedBody: "Créez un compte gratuit pour les voir toutes, avec votre CV dans le calcul.",
    lockedCta: "Créer un compte gratuit",
    empty: "Pas encore d'offres compatibles pour ces réponses. Essayez un autre domaine ou un autre mode de travail.",
    error: "Impossible de chercher pour le moment. Réessayez dans un instant.",
    noteRemote: "Télétravail : emplois IA et offres Tech & Startups ouvertes aux personnes vivant dans le pays choisi.",
    noteOffice: "Hybride et sur site : offres Worldwide avec un bureau dans le pays choisi.",
    noCv: "Sans CV, le pourcentage n'utilise que votre domaine. Dans l'App, votre CV, votre niveau et vos langues l'affinent.",
  },
};

const de: ExplainerCopy = {
  how: {
    eyebrow: "So rechnen wir",
    title: "Die Passung,",
    titleSerif: "erklärt",
    lead: "Jede Stelle bekommt einen Prozentwert von 0 bis 100, auf unserem Server immer gleich berechnet, ohne KI. Er verspricht kein Vorstellungsgespräch: Er zeigt, wie nah die Stelle an dem ist, was du uns gesagt hast.",
    inputsTitle: "Was einfließt",
    inputs: [
      { name: "Lebenslauf", body: "Dein Beruf, deine bisherigen Stellen und deine Fähigkeiten. Fähigkeiten, die auch in der Anzeige stehen, bringen Punkte." },
      { name: "Bereich", body: "Dein Hauptbereich, deine Nebenbereiche und die Arbeitsarten, die du wählst (zum Beispiel KI-Training). Das zählt am meisten: Der Stellentitel muss zu deinem Bereich gehören." },
      { name: "Land", body: "Wo du lebst und wo du arbeiten darfst. Eine Stelle, deren Anzeige dein Land ausschließt, zählt nicht als passend." },
      { name: "Stufe", body: "Junior, Senior, Leitung… Eine Stelle zwei oder mehr Stufen von deiner entfernt zählt nicht als passend." },
      { name: "Arbeitsmodell", body: "Remote, hybrid oder vor Ort. Stellen in einem Modell, das du nicht willst, fallen aus den passenden." },
    ],
    exampleTitle: "Ein Beispiel",
    exampleWho: "Ana ist Senior Product Designerin in Portugal. In ihrem Lebenslauf stehen Figma und Design Systems.",
    exampleJob: "Stelle: „Senior Product Designer“, remote, offen für Europa; die Anzeige nennt Figma und Design Systems.",
    exampleSteps: [
      { label: "Ihr Beruf ist der Stellentitel", pts: "+40" },
      { label: "Der Beruf steht wörtlich im Titel", pts: "+25" },
      { label: "2 Fähigkeiten aus dem Lebenslauf in der Anzeige (je 4, bis 15)", pts: "+8" },
    ],
    exampleTotal: "73 Punkte → 50 + 73 × 0,6 = 94 % (sehr hoch)",
    exampleOthers: ["Ohne Lebenslauf zählen die Fähigkeiten nicht: 65 Punkte → 89 %.", "Eine „UX Designer“-Stelle, ein Nachbarbereich, mit Figma: 44 Punkte → 76 %."],
    bands: "85 % oder mehr: sehr hoch · 70 bis 84 %: hoch · unter 70 %: mittel. Unter 18 Punkten passt eine Stelle nicht, und keine zeigt mehr als 97 %.",
    incompleteTitle: "Mit unvollständigem Profil",
    incomplete: [
      "Ohne Lebenslauf: Nur der Bereich und die Stellen, die du eingibst, zählen. Fähigkeiten bringen nichts, die Prozentwerte sind also niedriger.",
      "Ohne Bereich und Stelle: kein Prozentwert. Du siehst die neuesten Stellen, nicht nach Passung sortiert.",
      "Ohne Land: Wir wissen nicht, ob du dich bewerben kannst, daher zählen auf einige Länder begrenzte Stellen weniger.",
      "Ohne Stufe oder Arbeitsmodell: Keine Stelle fällt deshalb aus den passenden.",
    ],
    never: "Stellen, die nicht passen, bleiben mit dem Grund in der Liste „Alle“. Nichts wird versteckt.",
  },
  demo: {
    eyebrow: "Ohne Konto ausprobieren",
    title: "3 Fragen,",
    titleSerif: "3 echte Stellen",
    lead: "Antworte und sieh heute offene Stellen, mit der Passung wie in der App berechnet. Deine Antworten werden nicht gespeichert, und es wird keine KI genutzt.",
    area: "Dein Bereich",
    areas: { ai: "KI-Training und -Bewertung", software: "Software und IT", data: "Daten und Analyse", design: "Design", writing: "Text, Content und Übersetzung", support: "Kundensupport und Verwaltung", marketing: "Vertrieb und Marketing", operations: "Operations und HR" },
    country: "Land, in dem du lebst",
    countryPick: "Land wählen",
    mode: "Wie du arbeiten willst",
    modes: { remote: "Remote", hybrid: "Hybrid", onsite: "Vor Ort" },
    button: "Meine 3 Stellen zeigen",
    sending: "Suche läuft…",
    match: "{n} % passend",
    check: "Voraussetzungen prüfen",
    bands: { top: "Sehr hoch", high: "Hoch", mid: "Mittel" },
    sources: { ai: "KI-Jobs", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} weitere passende Stellen",
    lockedBody: "Erstelle ein kostenloses Konto, um alle zu sehen, mit deinem Lebenslauf in der Berechnung.",
    lockedCta: "Kostenloses Konto erstellen",
    empty: "Für diese Antworten gibt es noch keine passenden Stellen. Versuch einen anderen Bereich oder ein anderes Arbeitsmodell.",
    error: "Die Suche ist gerade nicht möglich. Versuch es gleich noch einmal.",
    noteRemote: "Remote: KI-Jobs und Tech-&-Startups-Stellen, offen für Menschen im gewählten Land.",
    noteOffice: "Hybrid und vor Ort: Worldwide-Stellen mit Büro im gewählten Land.",
    noCv: "Ohne Lebenslauf nutzt der Prozentwert nur deinen Bereich. In der App verfeinern ihn dein Lebenslauf, deine Stufe und deine Sprachen.",
  },
};

const it: ExplainerCopy = {
  how: {
    eyebrow: "Come calcoliamo",
    title: "La compatibilità,",
    titleSerif: "spiegata",
    lead: "Ogni offerta riceve una percentuale da 0 a 100, calcolata sul nostro server sempre allo stesso modo, senza IA. Non promette un colloquio: dice quanto l'offerta si avvicina a ciò che ci hai detto.",
    inputsTitle: "Cosa entra",
    inputs: [
      { name: "CV", body: "La tua professione, i ruoli che hai ricoperto e le tue competenze. Le competenze che compaiono anche nell'annuncio aggiungono punti." },
      { name: "Area", body: "La tua area principale, le aree secondarie e i tipi di lavoro che scegli (addestramento dell'IA, per esempio). È ciò che pesa di più: il titolo dell'offerta deve essere della tua area." },
      { name: "Paese", body: "Dove vivi e dove puoi lavorare. Un'offerta il cui annuncio esclude il tuo paese non conta come compatibile." },
      { name: "Livello", body: "Junior, senior, responsabile… Un'offerta a due o più livelli dal tuo non conta come compatibile." },
      { name: "Modalità", body: "Da remoto, ibrida o in sede. Le offerte in una modalità che non vuoi escono dalle compatibili." },
    ],
    exampleTitle: "Un esempio",
    exampleWho: "Ana è product designer senior in Portogallo. Il suo CV cita Figma e design systems.",
    exampleJob: "Offerta: \"Senior Product Designer\", da remoto, aperta all'Europa; l'annuncio parla di Figma e design systems.",
    exampleSteps: [
      { label: "La sua professione è il titolo dell'offerta", pts: "+40" },
      { label: "La professione è scritta nel titolo", pts: "+25" },
      { label: "2 competenze del CV nell'annuncio (4 ciascuna, fino a 15)", pts: "+8" },
    ],
    exampleTotal: "73 punti → 50 + 73 × 0,6 = 94% (molto alta)",
    exampleOthers: ["Senza il CV le competenze non contano: 65 punti → 89%.", "Un'offerta \"UX Designer\", area vicina, con Figma: 44 punti → 76%."],
    bands: "85% o più: molto alta · da 70 a 84%: alta · sotto il 70%: media. Sotto i 18 punti l'offerta non è compatibile, e nessuna supera il 97%.",
    incompleteTitle: "Con il profilo incompleto",
    incomplete: [
      "Senza CV: contano solo l'area e i ruoli che scrivi. Le competenze non aggiungono nulla, quindi le percentuali sono più basse.",
      "Senza area né ruolo: nessuna percentuale. Vedi le offerte più recenti, non ordinate per compatibilità.",
      "Senza paese: non sappiamo se puoi candidarti, quindi le offerte limitate ad alcuni paesi valgono meno.",
      "Senza livello o modalità: nessuna offerta esce dalle compatibili per questo motivo.",
    ],
    never: "Le offerte non compatibili restano nell'elenco \"Tutte\", con il motivo. Niente viene nascosto.",
  },
  demo: {
    eyebrow: "Provalo senza account",
    title: "3 domande,",
    titleSerif: "3 offerte reali",
    lead: "Rispondi e vedi offerte aperte oggi, con la compatibilità calcolata come nell'App. Non salviamo le risposte e non usiamo l'IA.",
    area: "La tua area",
    areas: { ai: "Addestramento e valutazione dell'IA", software: "Software e IT", data: "Dati e analisi", design: "Design", writing: "Scrittura, contenuti e traduzione", support: "Assistenza clienti e amministrazione", marketing: "Vendite e marketing", operations: "Operations e HR" },
    country: "Paese in cui vivi",
    countryPick: "Scegli un paese",
    mode: "Come vuoi lavorare",
    modes: { remote: "Da remoto", hybrid: "Ibrido", onsite: "In sede" },
    button: "Mostra le mie 3 offerte",
    sending: "Ricerca in corso…",
    match: "{n}% compatibile",
    check: "Requisiti da verificare",
    bands: { top: "Molto alta", high: "Alta", mid: "Media" },
    sources: { ai: "Lavori IA", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} offerte compatibili",
    lockedBody: "Crea un account gratuito per vederle tutte, con il tuo CV nel calcolo.",
    lockedCta: "Crea un account gratuito",
    empty: "Non ci sono ancora offerte compatibili per queste risposte. Prova un'altra area o un'altra modalità.",
    error: "Non riusciamo a cercare ora. Riprova tra poco.",
    noteRemote: "Da remoto: lavori IA e offerte Tech & Startups aperte a chi vive nel paese scelto.",
    noteOffice: "Ibrido e in sede: offerte Worldwide con un ufficio nel paese scelto.",
    noCv: "Senza CV la percentuale usa solo la tua area. Nell'App il tuo CV, il livello e le lingue la affinano.",
  },
};

const hi: ExplainerCopy = {
  how: {
    eyebrow: "हम कैसे गिनते हैं",
    title: "मिलान,",
    titleSerif: "समझाया गया",
    lead: "हर नौकरी को 0 से 100 तक एक प्रतिशत मिलता है, जो हमारे सर्वर पर हर बार एक ही तरीके से, बिना AI के, निकाला जाता है। यह इंटरव्यू का वादा नहीं है: यह बताता है कि नौकरी आपकी बताई बातों के कितनी क़रीब है।",
    inputsTitle: "क्या गिना जाता है",
    inputs: [
      { name: "CV", body: "आपका पेशा, आपके पिछले पद और आपके कौशल। जो कौशल विज्ञापन में भी हैं, वे अंक जोड़ते हैं।" },
      { name: "क्षेत्र", body: "आपका मुख्य क्षेत्र, अन्य क्षेत्र और आपके चुने काम के प्रकार (जैसे AI ट्रेनिंग)। इसका वज़न सबसे ज़्यादा है: नौकरी का शीर्षक आपके क्षेत्र का होना चाहिए।" },
      { name: "देश", body: "आप कहाँ रहते हैं और कहाँ काम कर सकते हैं। जिस नौकरी का विज्ञापन आपके देश को बाहर रखता है, वह मेल खाती नहीं मानी जाती।" },
      { name: "स्तर", body: "जूनियर, सीनियर, लीड… आपके स्तर से दो या अधिक स्तर दूर की नौकरी मेल खाती नहीं मानी जाती।" },
      { name: "काम का तरीका", body: "रिमोट, हाइब्रिड या ऑफ़िस से। जिस तरीके को आप नहीं चाहते, उसकी नौकरियाँ मेल खाती सूची से हट जाती हैं।" },
    ],
    exampleTitle: "एक उदाहरण",
    exampleWho: "Ana पुर्तगाल में सीनियर प्रोडक्ट डिज़ाइनर हैं। उनके CV में Figma और design systems हैं।",
    exampleJob: "नौकरी: \"Senior Product Designer\", रिमोट, यूरोप के लिए खुली; विज्ञापन में Figma और design systems का ज़िक्र है।",
    exampleSteps: [
      { label: "उनका पेशा ही नौकरी का शीर्षक है", pts: "+40" },
      { label: "पेशा शीर्षक में लिखा है", pts: "+25" },
      { label: "विज्ञापन में CV के 2 कौशल (हर एक 4, अधिकतम 15)", pts: "+8" },
    ],
    exampleTotal: "73 अंक → 50 + 73 × 0.6 = 94% (बहुत ऊँचा)",
    exampleOthers: ["CV के बिना कौशल नहीं गिने जाते: 65 अंक → 89%।", "\"UX Designer\" नौकरी, पास का क्षेत्र, Figma के साथ: 44 अंक → 76%।"],
    bands: "85% या अधिक: बहुत ऊँचा · 70 से 84%: ऊँचा · 70% से कम: मध्यम। 18 अंकों से कम पर नौकरी मेल नहीं खाती, और कोई भी 97% से ऊपर नहीं जाती।",
    incompleteTitle: "अधूरी प्रोफ़ाइल के साथ",
    incomplete: [
      "CV नहीं: सिर्फ़ आपका लिखा क्षेत्र और पद गिने जाते हैं। कौशल कुछ नहीं जोड़ते, इसलिए प्रतिशत कम होते हैं।",
      "न क्षेत्र, न पद: कोई प्रतिशत नहीं। आप सबसे नई नौकरियाँ देखते हैं, मिलान के क्रम में नहीं।",
      "देश नहीं: हमें नहीं पता कि आप आवेदन कर सकते हैं, इसलिए कुछ देशों तक सीमित नौकरियों के अंक कम होते हैं।",
      "स्तर या काम का तरीका नहीं: इस वजह से कोई नौकरी मेल खाती सूची से नहीं हटती।",
    ],
    never: "जो नौकरियाँ मेल नहीं खातीं, वे कारण के साथ \"सभी\" सूची में रहती हैं। कुछ भी छिपाया नहीं जाता।",
  },
  demo: {
    eyebrow: "बिना अकाउंट आज़माएँ",
    title: "3 सवाल,",
    titleSerif: "3 असली नौकरियाँ",
    lead: "जवाब दें और आज खुली नौकरियाँ देखें, मिलान App की तरह ही निकाला गया। आपके जवाब सहेजे नहीं जाते और कोई AI इस्तेमाल नहीं होता।",
    area: "आपका क्षेत्र",
    areas: { ai: "AI ट्रेनिंग और मूल्यांकन", software: "सॉफ़्टवेयर और IT", data: "डेटा और विश्लेषण", design: "डिज़ाइन", writing: "लेखन, कंटेंट और अनुवाद", support: "कस्टमर सपोर्ट और एडमिन", marketing: "सेल्स और मार्केटिंग", operations: "ऑपरेशंस और HR" },
    country: "आप किस देश में रहते हैं",
    countryPick: "देश चुनें",
    mode: "आप कैसे काम करना चाहते हैं",
    modes: { remote: "रिमोट", hybrid: "हाइब्रिड", onsite: "ऑफ़िस से" },
    button: "मेरी 3 नौकरियाँ दिखाएँ",
    sending: "खोज रहे हैं…",
    match: "{n}% मेल",
    check: "पात्रता की पुष्टि करें",
    bands: { top: "बहुत ऊँचा", high: "ऊँचा", mid: "मध्यम" },
    sources: { ai: "AI नौकरियाँ", tech: "Tech & Startups", world: "Worldwide" },
    lockedTitle: "+{n} और मेल खाती नौकरियाँ",
    lockedBody: "सभी देखने के लिए मुफ़्त अकाउंट बनाएँ, गणना में आपके CV के साथ।",
    lockedCta: "मुफ़्त अकाउंट बनाएँ",
    empty: "इन जवाबों के लिए अभी कोई मेल खाती नौकरी नहीं है। कोई दूसरा क्षेत्र या काम का तरीका आज़माएँ।",
    error: "अभी खोज नहीं हो सकी। थोड़ी देर बाद फिर कोशिश करें।",
    noteRemote: "रिमोट: चुने गए देश में रहने वालों के लिए खुली AI और Tech & Startups नौकरियाँ।",
    noteOffice: "हाइब्रिड और ऑफ़िस से: चुने गए देश में ऑफ़िस वाली Worldwide नौकरियाँ।",
    noCv: "CV के बिना प्रतिशत सिर्फ़ आपके क्षेत्र से निकलता है। App में आपका CV, स्तर और भाषाएँ इसे बेहतर बनाते हैं।",
  },
};

export const EXPLAINER_COPY: Record<string, ExplainerCopy> = { en, pt, es, fr, de, it, hi };
export const explainerCopy = (locale: string): ExplainerCopy => EXPLAINER_COPY[locale] ?? en;
