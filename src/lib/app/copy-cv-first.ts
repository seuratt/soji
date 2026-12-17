/**
 * Public CV-first wizard (SPEC_WIZARD_CV_PRIMEIRO_2026-12-16): the 7 site languages (decision 16). Hindi is a first draft
 * and needs a human review before the switch goes on. The account step reuses the App's sign-in copy (en/pt/es).
 */
export type CvFirstCopy = {
  metaTitle: string;
  metaDesc: string;
  exit: string;
  progress: string;
  stepOf: string;
  stepNames: [string, string, string, string];
  cv: {
    title: string; body: string; file: string; paste: string; fileLabel: string; fileHint: string; fileType: string; fileSize: string;
    pasteLabel: string; pasteHint: string; pastePlaceholder: string; privacy: string; read: string; reading: string; noCv: string; studio: string;
    errors: Record<"file_too_large" | "file_unreadable" | "unsupported" | "invalid" | "rate_limited" | "generic", string>;
  };
  weak: { title: string; body: string; paste: string; quiz: string };
  quiz: { title: string; body: string; role: string; rolePlaceholder: string; years: string; yearsOptions: Record<"lt1" | "y1_3" | "y3_5" | "y5p", string>; skills: string; skillsPlaceholder: string; add: string; remove: string; next: string; needRole: string };
  q: {
    title: string; titleQuiz: string; reading: string; readingDone: string; area: string; mode: string; modes: Record<"REMOTE" | "HYBRID" | "ONSITE" | "ANY", string>; countries: string; anyRemote: string;
    search: string; searchNone: string; suggested: string; optional: string; next: string; skip: string; more: string;
  };
  search: {
    title: string; summaryLabel: string; readMore: string; readLess: string; timer: string;
    highlight: string; highlightEmpty: string; searching: string; seen: string; message: string; messageAsk: string; messageConsent: string; messageWriting: string;
    messageLater: string; messageFailed: string; next: string; done: string; pending: string; running: string;
  };
  result: {
    title: string; titleNoName: string; none: string; noneBody: string; why: string; origin: string; match: string; messageTitle: string; inApp: string; copy: string; copied: string;
    others: string; cta: string; editAnswers: string; level: string;
  };
  /** `bodyPw`: the same line for the password sign-up (one confirmation link, Pedro 17/12). */
  account: { title: string; body: string; bodyPw: string; name: string; back: string };
  finish: { title: string; body: string; failed: string; open: string };
  areas: Record<string, string>;
  words: { about: string; years: string; year: string; lessYear: string };
};

const en: CvFirstCopy = {
  metaTitle: "Start with your CV · SOJI",
  metaDesc: "Upload your CV and see real jobs that fit you, with a message ready for the best one. No account until the end.",
  exit: "Leave",
  progress: "Progress",
  stepOf: "Step {n} of 4 · {name}",
  stepNames: ["Your CV", "3 quick questions", "Looking for jobs", "Your jobs"],
  cv: {
    title: "Start with your CV",
    body: "We read your CV and show you real jobs that fit, with a message for the best one. No account until the end.",
    file: "Upload", paste: "Paste text", fileLabel: "Your CV", fileHint: "PDF or Word, up to 10 MB", fileType: "Use a PDF or a Word file (.docx).", fileSize: "This file is over 10 MB.",
    pasteLabel: "Your CV or LinkedIn, as text", pasteHint: "Copy everything from your CV or your LinkedIn profile.", pastePlaceholder: "Paste here…",
    privacy: "The file is not stored. What we read stays only in this browser for 30 days.",
    read: "Read my CV", reading: "Reading…", noCv: "I don't have a CV", studio: "Make one in CV Studio",
    errors: { file_too_large: "This file is over 10 MB.", file_unreadable: "We could not open this file. Try a PDF, or paste the text.", unsupported: "Use a PDF or a Word file (.docx).", invalid: "Paste a bit more of your CV (at least a few lines).", rate_limited: "Too many tries. Wait a few minutes.", generic: "Something went wrong. Try again." },
  },
  weak: { title: "I could not read your CV well", body: "Paste the text of your CV, or answer 3 questions instead. It takes a minute.", paste: "Paste the text", quiz: "Answer 3 questions" },
  quiz: {
    title: "Tell us the essentials", body: "No CV? No problem. Three answers are enough to find jobs for you.",
    role: "What do you do (or want to do)?", rolePlaceholder: "e.g. Nurse, Customer support, Data analyst", years: "Years of experience",
    yearsOptions: { lt1: "Less than 1", y1_3: "1 to 3", y3_5: "3 to 5", y5p: "More than 5" },
    skills: "Up to 5 skills", skillsPlaceholder: "e.g. Excel", add: "Add", remove: "Remove {x}", next: "Next", needRole: "Write what you do.",
  },
  q: {
    title: "While we read your CV, 3 quick questions", titleQuiz: "3 quick questions", reading: "Reading your CV in the background", readingDone: "CV read", area: "Which area?", mode: "How do you want to work?",
    modes: { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "Office", ANY: "Any" }, countries: "Where?", anyRemote: "Any country, remote",
    search: "Search a country", searchNone: "No country found", suggested: "Suggested: {x}", optional: "All optional. You can change them later.", next: "Next", skip: "Skip", more: "More areas",
  },
  search: {
    title: "Looking for jobs for you", summaryLabel: "Your CV in one line", readMore: "Read more", readLess: "Read less", timer: "{s} s",
    highlight: "What stands out", highlightEmpty: "We'll show it with your message.", searching: "Looking for jobs", seen: "{n} seen · now {company}",
    message: "Your best message", messageAsk: "Write my message with AI", messageConsent: "Your CV goes without your name or contacts to {providers} to write it. Free, once.",
    messageWriting: "Writing the message for {job}…", messageLater: "The message comes after you create your account.", messageFailed: "The message could not be written now. You can ask for it in the App.",
    next: "See my jobs", done: "Done", pending: "Waiting", running: "In progress",
  },
  result: {
    title: "{name}, {n} jobs fit you", titleNoName: "{n} jobs fit you", none: "No jobs fit yet", noneBody: "Change your answers or come back tomorrow: new jobs come in every day.",
    why: "Why you", origin: "The job you came from", match: "{p}% match", messageTitle: "Your message for {job}", inApp: "In the App you can write the message for this job too.", copy: "Copy", copied: "Copied",
    others: "{n} more jobs with their message when you save", cta: "Save and see all", editAnswers: "Change answers", level: "{p}%",
  },
  account: { title: "Save your progress", body: "We send a code to your e-mail. Your account keeps your CV, your answers and the message.", bodyPw: "Choose a password and confirm your e-mail with the link we send. Your account keeps your CV, your answers and the message.", name: "Name", back: "Back" },
  finish: { title: "Setting up your account…", body: "Bringing your CV, answers and message into the App.", failed: "We could not bring everything in. Your account is ready.", open: "Open the App" },
  areas: { annotation: "Data annotation", rlhf: "AI evaluation (RLHF)", domain_expert: "Expert for AI", language: "Languages & translation", writing_review: "Writing review", data_qa: "Data QA", support: "Customer support", writing: "Writing & content", software_it: "Software & IT", design: "Design", admin_va: "Admin & assistant", sales_marketing: "Sales & marketing", operations: "Operations" },
  words: { about: "about", years: "years", year: "year", lessYear: "less than a year" },
};

const pt: CvFirstCopy = {
  metaTitle: "Começa pelo teu CV · SOJI",
  metaDesc: "Carrega o teu CV e vê vagas reais que encaixam contigo, com uma mensagem pronta para a melhor. Sem conta até ao fim.",
  exit: "Sair",
  progress: "Progresso",
  stepOf: "Passo {n} de 4 · {name}",
  stepNames: ["O teu CV", "3 perguntas rápidas", "À procura de vagas", "As tuas vagas"],
  cv: {
    title: "Começa pelo teu CV",
    body: "Lemos o teu CV e mostramos-te vagas reais que encaixam, com uma mensagem para a melhor. Sem conta até ao fim.",
    file: "Carregar", paste: "Colar texto", fileLabel: "O teu CV", fileHint: "PDF ou Word, até 10 MB", fileType: "Usa um PDF ou um ficheiro Word (.docx).", fileSize: "Este ficheiro tem mais de 10 MB.",
    pasteLabel: "O teu CV ou LinkedIn, em texto", pasteHint: "Copia tudo do teu CV ou do teu perfil LinkedIn.", pastePlaceholder: "Cola aqui…",
    privacy: "O ficheiro não fica guardado. O que lemos fica só neste navegador durante 30 dias.",
    read: "Ler o meu CV", reading: "A ler…", noCv: "Não tenho CV", studio: "Criar no CV Studio",
    errors: { file_too_large: "Este ficheiro tem mais de 10 MB.", file_unreadable: "Não conseguimos abrir este ficheiro. Experimenta um PDF ou cola o texto.", unsupported: "Usa um PDF ou um ficheiro Word (.docx).", invalid: "Cola um pouco mais do teu CV (pelo menos algumas linhas).", rate_limited: "Demasiadas tentativas. Espera uns minutos.", generic: "Algo correu mal. Tenta outra vez." },
  },
  weak: { title: "Não consegui ler bem o teu CV", body: "Cola o texto do teu CV, ou responde a 3 perguntas. Demora um minuto.", paste: "Colar o texto", quiz: "Responder a 3 perguntas" },
  quiz: {
    title: "Conta-nos o essencial", body: "Sem CV? Não faz mal. Três respostas chegam para encontrar vagas para ti.",
    role: "O que fazes (ou queres fazer)?", rolePlaceholder: "ex.: Enfermeira, Apoio ao cliente, Analista de dados", years: "Anos de experiência",
    yearsOptions: { lt1: "Menos de 1", y1_3: "1 a 3", y3_5: "3 a 5", y5p: "Mais de 5" },
    skills: "Até 5 competências", skillsPlaceholder: "ex.: Excel", add: "Adicionar", remove: "Tirar {x}", next: "Seguinte", needRole: "Escreve o que fazes.",
  },
  q: {
    title: "Enquanto lemos o teu CV, 3 perguntas rápidas", titleQuiz: "3 perguntas rápidas", reading: "A ler o teu CV em segundo plano", readingDone: "CV lido", area: "Em que área?", mode: "Como queres trabalhar?",
    modes: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Escritório", ANY: "Tanto faz" }, countries: "Onde?", anyRemote: "Qualquer país em remoto",
    search: "Procurar um país", searchNone: "Nenhum país encontrado", suggested: "Sugerido: {x}", optional: "Tudo opcional. Podes mudar depois.", next: "Seguinte", skip: "Saltar", more: "Mais áreas",
  },
  search: {
    title: "À procura de vagas para ti", summaryLabel: "O teu CV numa linha", readMore: "Ler mais", readLess: "Ler menos", timer: "{s} s",
    highlight: "O que se destaca", highlightEmpty: "Mostramos com a tua mensagem.", searching: "A procurar vagas", seen: "{n} vistas · agora {company}",
    message: "A tua melhor mensagem", messageAsk: "Escrever a minha mensagem com IA", messageConsent: "O teu CV vai sem nome nem contactos para {providers} para a escrever. Grátis, uma vez.",
    messageWriting: "A escrever a mensagem para {job}…", messageLater: "A mensagem fica para depois de criares a conta.", messageFailed: "Não foi possível escrever a mensagem agora. Podes pedi-la na App.",
    next: "Ver as minhas vagas", done: "Feito", pending: "Em espera", running: "Em curso",
  },
  result: {
    title: "{name}, {n} vagas encaixam contigo", titleNoName: "{n} vagas encaixam contigo", none: "Ainda não há vagas que encaixem", noneBody: "Muda as respostas ou volta amanhã: entram vagas novas todos os dias.",
    why: "Porque tu", origin: "A vaga de onde vieste", match: "{p}% de match", messageTitle: "A tua mensagem para {job}", inApp: "Na App também vais conseguir gerar a mensagem para esta vaga.", copy: "Copiar", copied: "Copiado",
    others: "Mais {n} vagas com a sua mensagem quando guardares", cta: "Guardar e ver todas", editAnswers: "Mudar respostas", level: "{p}%",
  },
  account: { title: "Guarda o teu progresso", body: "Enviamos um código para o teu email. A tua conta fica com o CV, as respostas e a mensagem.", bodyPw: "Escolhe uma password e confirma o teu email no link que enviamos. A tua conta fica com o CV, as respostas e a mensagem.", name: "Nome", back: "Voltar" },
  finish: { title: "A preparar a tua conta…", body: "A trazer o teu CV, as respostas e a mensagem para a App.", failed: "Não conseguimos trazer tudo. A tua conta está pronta.", open: "Abrir a App" },
  areas: { annotation: "Anotação de dados", rlhf: "Avaliação de IA (RLHF)", domain_expert: "Especialista para IA", language: "Línguas e tradução", writing_review: "Revisão de texto", data_qa: "QA de dados", support: "Apoio ao cliente", writing: "Escrita e conteúdo", software_it: "Software e TI", design: "Design", admin_va: "Administração e assistência", sales_marketing: "Vendas e marketing", operations: "Operações" },
  words: { about: "cerca de", years: "anos", year: "ano", lessYear: "menos de um ano" },
};

const es: CvFirstCopy = {
  metaTitle: "Empieza por tu CV · SOJI",
  metaDesc: "Sube tu CV y ve ofertas reales que encajan contigo, con un mensaje listo para la mejor. Sin cuenta hasta el final.",
  exit: "Salir",
  progress: "Progreso",
  stepOf: "Paso {n} de 4 · {name}",
  stepNames: ["Tu CV", "3 preguntas rápidas", "Buscando ofertas", "Tus ofertas"],
  cv: {
    title: "Empieza por tu CV",
    body: "Leemos tu CV y te mostramos ofertas reales que encajan, con un mensaje para la mejor. Sin cuenta hasta el final.",
    file: "Subir", paste: "Pegar texto", fileLabel: "Tu CV", fileHint: "PDF o Word, hasta 10 MB", fileType: "Usa un PDF o un archivo Word (.docx).", fileSize: "Este archivo tiene más de 10 MB.",
    pasteLabel: "Tu CV o LinkedIn, en texto", pasteHint: "Copia todo de tu CV o de tu perfil de LinkedIn.", pastePlaceholder: "Pega aquí…",
    privacy: "El archivo no se guarda. Lo que leemos se queda solo en este navegador durante 30 días.",
    read: "Leer mi CV", reading: "Leyendo…", noCv: "No tengo CV", studio: "Crear en CV Studio",
    errors: { file_too_large: "Este archivo tiene más de 10 MB.", file_unreadable: "No pudimos abrir este archivo. Prueba con un PDF o pega el texto.", unsupported: "Usa un PDF o un archivo Word (.docx).", invalid: "Pega un poco más de tu CV (al menos unas líneas).", rate_limited: "Demasiados intentos. Espera unos minutos.", generic: "Algo salió mal. Inténtalo de nuevo." },
  },
  weak: { title: "No pude leer bien tu CV", body: "Pega el texto de tu CV o responde a 3 preguntas. Lleva un minuto.", paste: "Pegar el texto", quiz: "Responder a 3 preguntas" },
  quiz: {
    title: "Cuéntanos lo esencial", body: "¿Sin CV? No pasa nada. Tres respuestas bastan para encontrar ofertas para ti.",
    role: "¿A qué te dedicas (o quieres dedicarte)?", rolePlaceholder: "p. ej.: Enfermera, Atención al cliente, Analista de datos", years: "Años de experiencia",
    yearsOptions: { lt1: "Menos de 1", y1_3: "1 a 3", y3_5: "3 a 5", y5p: "Más de 5" },
    skills: "Hasta 5 habilidades", skillsPlaceholder: "p. ej.: Excel", add: "Añadir", remove: "Quitar {x}", next: "Siguiente", needRole: "Escribe a qué te dedicas.",
  },
  q: {
    title: "Mientras leemos tu CV, 3 preguntas rápidas", titleQuiz: "3 preguntas rápidas", reading: "Leyendo tu CV en segundo plano", readingDone: "CV leído", area: "¿En qué área?", mode: "¿Cómo quieres trabajar?",
    modes: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Oficina", ANY: "Me da igual" }, countries: "¿Dónde?", anyRemote: "Cualquier país en remoto",
    search: "Buscar un país", searchNone: "Ningún país encontrado", suggested: "Sugerido: {x}", optional: "Todo opcional. Puedes cambiarlo después.", next: "Siguiente", skip: "Saltar", more: "Más áreas",
  },
  search: {
    title: "Buscando ofertas para ti", summaryLabel: "Tu CV en una línea", readMore: "Leer más", readLess: "Leer menos", timer: "{s} s",
    highlight: "Lo que destaca", highlightEmpty: "Lo mostramos con tu mensaje.", searching: "Buscando ofertas", seen: "{n} vistas · ahora {company}",
    message: "Tu mejor mensaje", messageAsk: "Escribir mi mensaje con IA", messageConsent: "Tu CV va sin tu nombre ni tus contactos a {providers} para escribirlo. Gratis, una vez.",
    messageWriting: "Escribiendo el mensaje para {job}…", messageLater: "El mensaje queda para cuando crees tu cuenta.", messageFailed: "No se pudo escribir el mensaje ahora. Puedes pedirlo en la App.",
    next: "Ver mis ofertas", done: "Hecho", pending: "En espera", running: "En curso",
  },
  result: {
    title: "{name}, {n} ofertas encajan contigo", titleNoName: "{n} ofertas encajan contigo", none: "Aún no hay ofertas que encajen", noneBody: "Cambia tus respuestas o vuelve mañana: entran ofertas nuevas cada día.",
    why: "Por qué tú", origin: "La oferta de la que vienes", match: "{p}% de match", messageTitle: "Tu mensaje para {job}", inApp: "En la App también podrás generar el mensaje para esta oferta.", copy: "Copiar", copied: "Copiado",
    others: "{n} ofertas más con su mensaje cuando guardes", cta: "Guardar y ver todas", editAnswers: "Cambiar respuestas", level: "{p}%",
  },
  account: { title: "Guarda tu progreso", body: "Te enviamos un código a tu email. Tu cuenta guarda tu CV, tus respuestas y el mensaje.", bodyPw: "Elige una contraseña y confirma tu email con el enlace que te enviamos. Tu cuenta guarda tu CV, tus respuestas y el mensaje.", name: "Nombre", back: "Volver" },
  finish: { title: "Preparando tu cuenta…", body: "Llevando tu CV, tus respuestas y el mensaje a la App.", failed: "No pudimos llevarlo todo. Tu cuenta está lista.", open: "Abrir la App" },
  areas: { annotation: "Anotación de datos", rlhf: "Evaluación de IA (RLHF)", domain_expert: "Experto para IA", language: "Idiomas y traducción", writing_review: "Revisión de textos", data_qa: "QA de datos", support: "Atención al cliente", writing: "Redacción y contenido", software_it: "Software y TI", design: "Diseño", admin_va: "Administración y asistencia", sales_marketing: "Ventas y marketing", operations: "Operaciones" },
  words: { about: "unos", years: "años", year: "año", lessYear: "menos de un año" },
};

const fr: CvFirstCopy = {
  metaTitle: "Commencez par votre CV · SOJI",
  metaDesc: "Importez votre CV et voyez de vraies offres qui vous correspondent, avec un message prêt pour la meilleure. Sans compte jusqu'à la fin.",
  exit: "Quitter",
  progress: "Progression",
  stepOf: "Étape {n} sur 4 · {name}",
  stepNames: ["Votre CV", "3 questions rapides", "Recherche d'offres", "Vos offres"],
  cv: {
    title: "Commencez par votre CV",
    body: "Nous lisons votre CV et vous montrons de vraies offres qui vous correspondent, avec un message pour la meilleure. Sans compte jusqu'à la fin.",
    file: "Importer", paste: "Coller le texte", fileLabel: "Votre CV", fileHint: "PDF ou Word, 10 Mo max.", fileType: "Utilisez un PDF ou un fichier Word (.docx).", fileSize: "Ce fichier dépasse 10 Mo.",
    pasteLabel: "Votre CV ou LinkedIn, en texte", pasteHint: "Copiez tout votre CV ou votre profil LinkedIn.", pastePlaceholder: "Collez ici…",
    privacy: "Le fichier n'est pas conservé. Ce que nous lisons reste seulement dans ce navigateur pendant 30 jours.",
    read: "Lire mon CV", reading: "Lecture…", noCv: "Je n'ai pas de CV", studio: "En créer un dans CV Studio",
    errors: { file_too_large: "Ce fichier dépasse 10 Mo.", file_unreadable: "Impossible d'ouvrir ce fichier. Essayez un PDF ou collez le texte.", unsupported: "Utilisez un PDF ou un fichier Word (.docx).", invalid: "Collez un peu plus de votre CV (quelques lignes au moins).", rate_limited: "Trop d'essais. Attendez quelques minutes.", generic: "Un problème est survenu. Réessayez." },
  },
  weak: { title: "Je n'ai pas bien pu lire votre CV", body: "Collez le texte de votre CV, ou répondez à 3 questions. Cela prend une minute.", paste: "Coller le texte", quiz: "Répondre à 3 questions" },
  quiz: {
    title: "Dites-nous l'essentiel", body: "Pas de CV ? Aucun souci. Trois réponses suffisent pour trouver des offres.",
    role: "Que faites-vous (ou voulez-vous faire) ?", rolePlaceholder: "ex. : Infirmière, Support client, Analyste de données", years: "Années d'expérience",
    yearsOptions: { lt1: "Moins d'1", y1_3: "1 à 3", y3_5: "3 à 5", y5p: "Plus de 5" },
    skills: "Jusqu'à 5 compétences", skillsPlaceholder: "ex. : Excel", add: "Ajouter", remove: "Retirer {x}", next: "Suivant", needRole: "Indiquez ce que vous faites.",
  },
  q: {
    title: "Pendant que nous lisons votre CV, 3 questions rapides", titleQuiz: "3 questions rapides", reading: "Lecture de votre CV en arrière-plan", readingDone: "CV lu", area: "Quel domaine ?", mode: "Comment voulez-vous travailler ?",
    modes: { REMOTE: "À distance", HYBRID: "Hybride", ONSITE: "Au bureau", ANY: "Peu importe" }, countries: "Où ?", anyRemote: "N'importe quel pays, à distance",
    search: "Chercher un pays", searchNone: "Aucun pays trouvé", suggested: "Suggéré : {x}", optional: "Tout est facultatif. Vous pourrez changer plus tard.", next: "Suivant", skip: "Passer", more: "Plus de domaines",
  },
  search: {
    title: "Recherche d'offres pour vous", summaryLabel: "Votre CV en une ligne", readMore: "Lire plus", readLess: "Lire moins", timer: "{s} s",
    highlight: "Ce qui ressort", highlightEmpty: "Nous l'affichons avec votre message.", searching: "Recherche d'offres", seen: "{n} vues · maintenant {company}",
    message: "Votre meilleur message", messageAsk: "Écrire mon message avec l'IA", messageConsent: "Votre CV part sans nom ni coordonnées vers {providers} pour l'écrire. Gratuit, une fois.",
    messageWriting: "Rédaction du message pour {job}…", messageLater: "Le message viendra après la création de votre compte.", messageFailed: "Le message n'a pas pu être écrit. Vous pourrez le demander dans l'App.",
    next: "Voir mes offres", done: "Fait", pending: "En attente", running: "En cours",
  },
  result: {
    title: "{name}, {n} offres vous correspondent", titleNoName: "{n} offres vous correspondent", none: "Aucune offre ne correspond encore", noneBody: "Changez vos réponses ou revenez demain : de nouvelles offres arrivent chaque jour.",
    why: "Pourquoi vous", origin: "L'offre d'où vous venez", match: "{p} % de match", messageTitle: "Votre message pour {job}", inApp: "Dans l'App, vous pourrez aussi générer le message pour cette offre.", copy: "Copier", copied: "Copié",
    others: "{n} autres offres avec leur message en enregistrant", cta: "Enregistrer et tout voir", editAnswers: "Changer les réponses", level: "{p} %",
  },
  account: { title: "Enregistrez votre progression", body: "Nous envoyons un code à votre e-mail. Votre compte garde votre CV, vos réponses et le message.", bodyPw: "Choisissez un mot de passe et confirmez votre e-mail avec le lien envoyé. Votre compte garde votre CV, vos réponses et le message.", name: "Nom", back: "Retour" },
  finish: { title: "Préparation de votre compte…", body: "Nous apportons votre CV, vos réponses et le message dans l'App.", failed: "Nous n'avons pas pu tout importer. Votre compte est prêt.", open: "Ouvrir l'App" },
  areas: { annotation: "Annotation de données", rlhf: "Évaluation d'IA (RLHF)", domain_expert: "Expert pour l'IA", language: "Langues et traduction", writing_review: "Relecture", data_qa: "QA de données", support: "Support client", writing: "Rédaction et contenu", software_it: "Logiciel et IT", design: "Design", admin_va: "Administration et assistance", sales_marketing: "Ventes et marketing", operations: "Opérations" },
  words: { about: "environ", years: "ans", year: "an", lessYear: "moins d'un an" },
};

const de: CvFirstCopy = {
  metaTitle: "Starte mit deinem Lebenslauf · SOJI",
  metaDesc: "Lade deinen Lebenslauf hoch und sieh echte Stellen, die passen, mit einer fertigen Nachricht für die beste. Ohne Konto bis zum Ende.",
  exit: "Verlassen",
  progress: "Fortschritt",
  stepOf: "Schritt {n} von 4 · {name}",
  stepNames: ["Dein Lebenslauf", "3 kurze Fragen", "Suche nach Stellen", "Deine Stellen"],
  cv: {
    title: "Starte mit deinem Lebenslauf",
    body: "Wir lesen deinen Lebenslauf und zeigen dir echte Stellen, die passen, mit einer Nachricht für die beste. Ohne Konto bis zum Ende.",
    file: "Hochladen", paste: "Text einfügen", fileLabel: "Dein Lebenslauf", fileHint: "PDF oder Word, bis 10 MB", fileType: "Nutze eine PDF- oder Word-Datei (.docx).", fileSize: "Diese Datei ist größer als 10 MB.",
    pasteLabel: "Dein Lebenslauf oder LinkedIn als Text", pasteHint: "Kopiere alles aus deinem Lebenslauf oder LinkedIn-Profil.", pastePlaceholder: "Hier einfügen…",
    privacy: "Die Datei wird nicht gespeichert. Was wir lesen, bleibt nur 30 Tage in diesem Browser.",
    read: "Lebenslauf lesen", reading: "Wird gelesen…", noCv: "Ich habe keinen Lebenslauf", studio: "Im CV Studio erstellen",
    errors: { file_too_large: "Diese Datei ist größer als 10 MB.", file_unreadable: "Diese Datei ließ sich nicht öffnen. Versuche ein PDF oder füge den Text ein.", unsupported: "Nutze eine PDF- oder Word-Datei (.docx).", invalid: "Füge etwas mehr aus deinem Lebenslauf ein (mindestens ein paar Zeilen).", rate_limited: "Zu viele Versuche. Warte ein paar Minuten.", generic: "Etwas ist schiefgelaufen. Versuche es erneut." },
  },
  weak: { title: "Ich konnte deinen Lebenslauf nicht gut lesen", body: "Füge den Text deines Lebenslaufs ein oder beantworte 3 Fragen. Das dauert eine Minute.", paste: "Text einfügen", quiz: "3 Fragen beantworten" },
  quiz: {
    title: "Erzähl uns das Wichtigste", body: "Kein Lebenslauf? Kein Problem. Drei Antworten reichen, um Stellen für dich zu finden.",
    role: "Was machst du (oder willst du machen)?", rolePlaceholder: "z. B. Pflegekraft, Kundensupport, Datenanalyst", years: "Jahre Erfahrung",
    yearsOptions: { lt1: "Weniger als 1", y1_3: "1 bis 3", y3_5: "3 bis 5", y5p: "Mehr als 5" },
    skills: "Bis zu 5 Fähigkeiten", skillsPlaceholder: "z. B. Excel", add: "Hinzufügen", remove: "{x} entfernen", next: "Weiter", needRole: "Schreib, was du machst.",
  },
  q: {
    title: "Während wir deinen Lebenslauf lesen: 3 kurze Fragen", titleQuiz: "3 kurze Fragen", reading: "Dein Lebenslauf wird im Hintergrund gelesen", readingDone: "Lebenslauf gelesen", area: "Welcher Bereich?", mode: "Wie willst du arbeiten?",
    modes: { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "Im Büro", ANY: "Egal" }, countries: "Wo?", anyRemote: "Jedes Land, remote",
    search: "Land suchen", searchNone: "Kein Land gefunden", suggested: "Vorschlag: {x}", optional: "Alles optional. Du kannst es später ändern.", next: "Weiter", skip: "Überspringen", more: "Mehr Bereiche",
  },
  search: {
    title: "Wir suchen Stellen für dich", summaryLabel: "Dein Lebenslauf in einer Zeile", readMore: "Mehr lesen", readLess: "Weniger lesen", timer: "{s} s",
    highlight: "Was heraussticht", highlightEmpty: "Wir zeigen es mit deiner Nachricht.", searching: "Suche nach Stellen", seen: "{n} gesehen · jetzt {company}",
    message: "Deine beste Nachricht", messageAsk: "Meine Nachricht mit KI schreiben", messageConsent: "Dein Lebenslauf geht ohne Namen und Kontaktdaten an {providers}, um sie zu schreiben. Kostenlos, einmal.",
    messageWriting: "Nachricht für {job} wird geschrieben…", messageLater: "Die Nachricht kommt, wenn du dein Konto erstellt hast.", messageFailed: "Die Nachricht konnte gerade nicht geschrieben werden. Du kannst sie in der App anfordern.",
    next: "Meine Stellen ansehen", done: "Fertig", pending: "Wartet", running: "Läuft",
  },
  result: {
    title: "{name}, {n} Stellen passen zu dir", titleNoName: "{n} Stellen passen zu dir", none: "Noch keine passenden Stellen", noneBody: "Ändere deine Antworten oder komm morgen wieder: Jeden Tag kommen neue Stellen dazu.",
    why: "Warum du", origin: "Die Stelle, von der du kommst", match: "{p} % Match", messageTitle: "Deine Nachricht für {job}", inApp: "In der App kannst du auch die Nachricht für diese Stelle erstellen.", copy: "Kopieren", copied: "Kopiert",
    others: "{n} weitere Stellen mit Nachricht, wenn du speicherst", cta: "Speichern und alle ansehen", editAnswers: "Antworten ändern", level: "{p} %",
  },
  account: { title: "Speichere deinen Fortschritt", body: "Wir schicken dir einen Code per E-Mail. Dein Konto behält Lebenslauf, Antworten und Nachricht.", bodyPw: "Wähle ein Passwort und bestätige deine E-Mail über den Link, den wir schicken. Dein Konto behält Lebenslauf, Antworten und Nachricht.", name: "Name", back: "Zurück" },
  finish: { title: "Dein Konto wird eingerichtet…", body: "Lebenslauf, Antworten und Nachricht kommen in die App.", failed: "Wir konnten nicht alles übernehmen. Dein Konto ist bereit.", open: "App öffnen" },
  areas: { annotation: "Datenannotation", rlhf: "KI-Bewertung (RLHF)", domain_expert: "Fachexperte für KI", language: "Sprachen & Übersetzung", writing_review: "Textprüfung", data_qa: "Daten-QA", support: "Kundensupport", writing: "Texten & Content", software_it: "Software & IT", design: "Design", admin_va: "Verwaltung & Assistenz", sales_marketing: "Vertrieb & Marketing", operations: "Operations" },
  words: { about: "etwa", years: "Jahre", year: "Jahr", lessYear: "unter einem Jahr" },
};

const it: CvFirstCopy = {
  metaTitle: "Inizia dal tuo CV · SOJI",
  metaDesc: "Carica il tuo CV e vedi offerte reali adatte a te, con un messaggio pronto per la migliore. Senza account fino alla fine.",
  exit: "Esci",
  progress: "Avanzamento",
  stepOf: "Passo {n} di 4 · {name}",
  stepNames: ["Il tuo CV", "3 domande veloci", "Cerchiamo offerte", "Le tue offerte"],
  cv: {
    title: "Inizia dal tuo CV",
    body: "Leggiamo il tuo CV e ti mostriamo offerte reali adatte a te, con un messaggio per la migliore. Senza account fino alla fine.",
    file: "Carica", paste: "Incolla testo", fileLabel: "Il tuo CV", fileHint: "PDF o Word, fino a 10 MB", fileType: "Usa un PDF o un file Word (.docx).", fileSize: "Questo file supera i 10 MB.",
    pasteLabel: "Il tuo CV o LinkedIn, come testo", pasteHint: "Copia tutto dal tuo CV o dal profilo LinkedIn.", pastePlaceholder: "Incolla qui…",
    privacy: "Il file non viene salvato. Ciò che leggiamo resta solo in questo browser per 30 giorni.",
    read: "Leggi il mio CV", reading: "Lettura…", noCv: "Non ho un CV", studio: "Crealo in CV Studio",
    errors: { file_too_large: "Questo file supera i 10 MB.", file_unreadable: "Impossibile aprire il file. Prova un PDF o incolla il testo.", unsupported: "Usa un PDF o un file Word (.docx).", invalid: "Incolla un po' di più del tuo CV (almeno qualche riga).", rate_limited: "Troppi tentativi. Aspetta qualche minuto.", generic: "Qualcosa è andato storto. Riprova." },
  },
  weak: { title: "Non sono riuscito a leggere bene il tuo CV", body: "Incolla il testo del CV, oppure rispondi a 3 domande. Ci vuole un minuto.", paste: "Incolla il testo", quiz: "Rispondi a 3 domande" },
  quiz: {
    title: "Raccontaci l'essenziale", body: "Niente CV? Nessun problema. Tre risposte bastano per trovare offerte per te.",
    role: "Che lavoro fai (o vuoi fare)?", rolePlaceholder: "es. Infermiera, Assistenza clienti, Analista dati", years: "Anni di esperienza",
    yearsOptions: { lt1: "Meno di 1", y1_3: "Da 1 a 3", y3_5: "Da 3 a 5", y5p: "Più di 5" },
    skills: "Fino a 5 competenze", skillsPlaceholder: "es. Excel", add: "Aggiungi", remove: "Togli {x}", next: "Avanti", needRole: "Scrivi che lavoro fai.",
  },
  q: {
    title: "Mentre leggiamo il tuo CV, 3 domande veloci", titleQuiz: "3 domande veloci", reading: "Lettura del CV in corso", readingDone: "CV letto", area: "Quale area?", mode: "Come vuoi lavorare?",
    modes: { REMOTE: "Da remoto", HYBRID: "Ibrido", ONSITE: "In ufficio", ANY: "Indifferente" }, countries: "Dove?", anyRemote: "Qualsiasi paese, da remoto",
    search: "Cerca un paese", searchNone: "Nessun paese trovato", suggested: "Suggerito: {x}", optional: "Tutto facoltativo. Puoi cambiare dopo.", next: "Avanti", skip: "Salta", more: "Altre aree",
  },
  search: {
    title: "Cerchiamo offerte per te", summaryLabel: "Il tuo CV in una riga", readMore: "Leggi di più", readLess: "Leggi meno", timer: "{s} s",
    highlight: "Cosa risalta", highlightEmpty: "Lo mostriamo con il tuo messaggio.", searching: "Cerchiamo offerte", seen: "{n} viste · ora {company}",
    message: "Il tuo messaggio migliore", messageAsk: "Scrivi il mio messaggio con l'IA", messageConsent: "Il tuo CV va senza nome né contatti a {providers} per scriverlo. Gratis, una volta.",
    messageWriting: "Scriviamo il messaggio per {job}…", messageLater: "Il messaggio arriva dopo che crei l'account.", messageFailed: "Non è stato possibile scrivere il messaggio ora. Puoi chiederlo nell'App.",
    next: "Vedi le mie offerte", done: "Fatto", pending: "In attesa", running: "In corso",
  },
  result: {
    title: "{name}, {n} offerte fanno per te", titleNoName: "{n} offerte fanno per te", none: "Ancora nessuna offerta adatta", noneBody: "Cambia le risposte o torna domani: ogni giorno arrivano nuove offerte.",
    why: "Perché tu", origin: "L'offerta da cui arrivi", match: "{p}% di match", messageTitle: "Il tuo messaggio per {job}", inApp: "Nell'App potrai generare anche il messaggio per questa offerta.", copy: "Copia", copied: "Copiato",
    others: "Altre {n} offerte con il loro messaggio quando salvi", cta: "Salva e vedi tutte", editAnswers: "Cambia risposte", level: "{p}%",
  },
  account: { title: "Salva i tuoi progressi", body: "Ti mandiamo un codice via email. Il tuo account tiene CV, risposte e messaggio.", bodyPw: "Scegli una password e conferma la tua email con il link che ti mandiamo. Il tuo account tiene CV, risposte e messaggio.", name: "Nome", back: "Indietro" },
  finish: { title: "Prepariamo il tuo account…", body: "Portiamo CV, risposte e messaggio nell'App.", failed: "Non siamo riusciti a portare tutto. Il tuo account è pronto.", open: "Apri l'App" },
  areas: { annotation: "Annotazione dati", rlhf: "Valutazione IA (RLHF)", domain_expert: "Esperto per l'IA", language: "Lingue e traduzione", writing_review: "Revisione testi", data_qa: "QA dati", support: "Assistenza clienti", writing: "Scrittura e contenuti", software_it: "Software e IT", design: "Design", admin_va: "Amministrazione e assistenza", sales_marketing: "Vendite e marketing", operations: "Operazioni" },
  words: { about: "circa", years: "anni", year: "anno", lessYear: "meno di un anno" },
};

const hi: CvFirstCopy = {
  metaTitle: "अपने CV से शुरू करें · SOJI",
  metaDesc: "अपना CV अपलोड करें और आपके लिए सही असली नौकरियाँ देखें, सबसे अच्छी के लिए तैयार संदेश के साथ। अंत तक कोई खाता नहीं।",
  exit: "बाहर निकलें",
  progress: "प्रगति",
  stepOf: "चरण {n} / 4 · {name}",
  stepNames: ["आपका CV", "3 छोटे सवाल", "नौकरियाँ खोज रहे हैं", "आपकी नौकरियाँ"],
  cv: {
    title: "अपने CV से शुरू करें",
    body: "हम आपका CV पढ़कर आपके लिए सही असली नौकरियाँ दिखाते हैं, सबसे अच्छी के लिए एक संदेश के साथ। अंत तक कोई खाता नहीं।",
    file: "अपलोड करें", paste: "टेक्स्ट पेस्ट करें", fileLabel: "आपका CV", fileHint: "PDF या Word, 10 MB तक", fileType: "PDF या Word फ़ाइल (.docx) इस्तेमाल करें।", fileSize: "यह फ़ाइल 10 MB से बड़ी है।",
    pasteLabel: "आपका CV या LinkedIn, टेक्स्ट में", pasteHint: "अपने CV या LinkedIn प्रोफ़ाइल से सब कुछ कॉपी करें।", pastePlaceholder: "यहाँ पेस्ट करें…",
    privacy: "फ़ाइल सहेजी नहीं जाती। जो हम पढ़ते हैं वह 30 दिनों तक केवल इसी ब्राउज़र में रहता है।",
    read: "मेरा CV पढ़ें", reading: "पढ़ रहे हैं…", noCv: "मेरे पास CV नहीं है", studio: "CV Studio में बनाएँ",
    errors: { file_too_large: "यह फ़ाइल 10 MB से बड़ी है।", file_unreadable: "यह फ़ाइल नहीं खुली। PDF आज़माएँ या टेक्स्ट पेस्ट करें।", unsupported: "PDF या Word फ़ाइल (.docx) इस्तेमाल करें।", invalid: "अपने CV का थोड़ा और हिस्सा पेस्ट करें (कम से कम कुछ पंक्तियाँ)।", rate_limited: "बहुत ज़्यादा कोशिशें। कुछ मिनट रुकें।", generic: "कुछ गलत हुआ। फिर से कोशिश करें।" },
  },
  weak: { title: "मैं आपका CV ठीक से नहीं पढ़ पाया", body: "अपने CV का टेक्स्ट पेस्ट करें, या 3 सवालों के जवाब दें। एक मिनट लगता है।", paste: "टेक्स्ट पेस्ट करें", quiz: "3 सवालों के जवाब दें" },
  quiz: {
    title: "हमें ज़रूरी बातें बताएँ", body: "CV नहीं है? कोई बात नहीं। आपके लिए नौकरियाँ खोजने के लिए तीन जवाब काफ़ी हैं।",
    role: "आप क्या काम करते हैं (या करना चाहते हैं)?", rolePlaceholder: "जैसे: नर्स, ग्राहक सहायता, डेटा विश्लेषक", years: "अनुभव के साल",
    yearsOptions: { lt1: "1 से कम", y1_3: "1 से 3", y3_5: "3 से 5", y5p: "5 से ज़्यादा" },
    skills: "5 तक कौशल", skillsPlaceholder: "जैसे: Excel", add: "जोड़ें", remove: "{x} हटाएँ", next: "आगे", needRole: "लिखें कि आप क्या करते हैं।",
  },
  q: {
    title: "जब तक हम आपका CV पढ़ते हैं, 3 छोटे सवाल", titleQuiz: "3 छोटे सवाल", reading: "आपका CV पीछे पढ़ा जा रहा है", readingDone: "CV पढ़ लिया", area: "कौन सा क्षेत्र?", mode: "आप कैसे काम करना चाहते हैं?",
    modes: { REMOTE: "रिमोट", HYBRID: "हाइब्रिड", ONSITE: "ऑफ़िस", ANY: "कोई भी" }, countries: "कहाँ?", anyRemote: "कोई भी देश, रिमोट",
    search: "देश खोजें", searchNone: "कोई देश नहीं मिला", suggested: "सुझाव: {x}", optional: "सब वैकल्पिक है। बाद में बदल सकते हैं।", next: "आगे", skip: "छोड़ें", more: "और क्षेत्र",
  },
  search: {
    title: "आपके लिए नौकरियाँ खोज रहे हैं", summaryLabel: "एक पंक्ति में आपका CV", readMore: "और पढ़ें", readLess: "कम पढ़ें", timer: "{s} s",
    highlight: "क्या खास है", highlightEmpty: "हम इसे आपके संदेश के साथ दिखाएँगे।", searching: "नौकरियाँ खोज रहे हैं", seen: "{n} देखीं · अभी {company}",
    message: "आपका सबसे अच्छा संदेश", messageAsk: "AI से मेरा संदेश लिखें", messageConsent: "आपका CV बिना नाम और संपर्क के {providers} को भेजा जाता है ताकि संदेश लिखा जा सके। मुफ़्त, एक बार।",
    messageWriting: "{job} के लिए संदेश लिखा जा रहा है…", messageLater: "खाता बनाने के बाद संदेश मिलेगा।", messageFailed: "अभी संदेश नहीं लिखा जा सका। आप App में इसे माँग सकते हैं।",
    next: "मेरी नौकरियाँ देखें", done: "हो गया", pending: "प्रतीक्षा में", running: "चल रहा है",
  },
  result: {
    title: "{name}, {n} नौकरियाँ आपके लिए सही हैं", titleNoName: "{n} नौकरियाँ आपके लिए सही हैं", none: "अभी कोई सही नौकरी नहीं", noneBody: "अपने जवाब बदलें या कल फिर आएँ: हर दिन नई नौकरियाँ आती हैं।",
    why: "आप क्यों", origin: "जिस नौकरी से आप आए", match: "{p}% मैच", messageTitle: "{job} के लिए आपका संदेश", inApp: "ऐप में आप इस नौकरी के लिए भी संदेश बना सकेंगे।", copy: "कॉपी करें", copied: "कॉपी हो गया",
    others: "सहेजने पर {n} और नौकरियाँ उनके संदेश के साथ", cta: "सहेजें और सब देखें", editAnswers: "जवाब बदलें", level: "{p}%",
  },
  account: { title: "अपनी प्रगति सहेजें", body: "हम आपके ईमेल पर एक कोड भेजते हैं। आपके खाते में आपका CV, जवाब और संदेश रहते हैं।", bodyPw: "एक पासवर्ड चुनें और हमारे भेजे लिंक से अपना ईमेल पुष्टि करें। आपके खाते में आपका CV, आपके जवाब और संदेश रहेंगे।", name: "नाम", back: "वापस" },
  finish: { title: "आपका खाता तैयार हो रहा है…", body: "आपका CV, जवाब और संदेश App में ला रहे हैं।", failed: "हम सब कुछ नहीं ला सके। आपका खाता तैयार है।", open: "App खोलें" },
  areas: { annotation: "डेटा एनोटेशन", rlhf: "AI मूल्यांकन (RLHF)", domain_expert: "AI के लिए विशेषज्ञ", language: "भाषाएँ और अनुवाद", writing_review: "लेखन समीक्षा", data_qa: "डेटा QA", support: "ग्राहक सहायता", writing: "लेखन और कंटेंट", software_it: "सॉफ़्टवेयर और IT", design: "डिज़ाइन", admin_va: "प्रशासन और सहायक", sales_marketing: "बिक्री और मार्केटिंग", operations: "संचालन" },
  words: { about: "लगभग", years: "साल", year: "साल", lessYear: "एक साल से कम" },
};

export const CV_FIRST_COPY: Record<string, CvFirstCopy> = { en, pt, es, fr, de, it, hi };
export const cvFirstCopy = (locale: string): CvFirstCopy => CV_FIRST_COPY[locale] ?? en;
export const fillCf = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? String(v[k]) : `{${k}}`));
