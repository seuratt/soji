import type { AppLocale } from "./copy";
import type { ImproveId, MatchLevel } from "./onda-a";

/** Onda A (2026-12-13): the 3-step wizard, the free match level and the alert offers. European Portuguese, plain words. */
type Copy = {
  docTitle: string;
  exit: string;
  progress: string;
  stepOf: string;
  stepNames: Record<"cv" | "basics" | "match", string>;
  back: string;
  continue: string;
  skip: string;
  cv: {
    title: string;
    body: string;
    tabs: { file: string; paste: string };
    fileLabel: string;
    fileHint: string;
    fileSize: string;
    fileType: string;
    pasteLabel: string;
    pasteHint: string;
    pastePlaceholder: string;
    pasteShort: string;
    read: string;
    reading: string;
    privacy: string;
    noCv: string;
    found: string;
    foundNothing: string;
    lowConfidence: string;
    save: string;
  };
  basics: {
    title: string;
    body: string;
    country: string;
    countryNone: string;
    needCountry: string;
    role: string;
    roleHint: string;
    rolePlaceholder: string;
    needRole: string;
    areas: string;
    areasHint: string;
    needAreas: string;
    workplace: string;
    needWorkplace: string;
    workplaces: Record<"REMOTE" | "HYBRID" | "ONSITE", string>;
    fromCv: string;
  };
  match: {
    loading: string;
    failed: string;
    retry: string;
    title: string;
    titleNone: string;
    countMany: string;
    countOne: string;
    bodyFree: string;
    bodyPaid: string;
    noRole: string;
    pickRole: string;
    seeAll: string;
    finish: string;
    lockTitle: string;
    lockBody: string;
    lockCta: string;
    alertsTitle: string;
    alertsBody: string;
    alertsWeekly: string;
    alertsDaily: string;
    alertsOff: string;
    alertsSaved: string;
    alertsError: string;
    alertsDailyPro: string;
    improveTitle: string;
    improveBody: string;
    improveDone: string;
    improve: Record<ImproveId, string>;
  };
  level: Record<MatchLevel, string>;
  levelShort: Record<MatchLevel, string>;
  /** Free plan: what the lock hides, said plainly. */
  lockedPct: string;
  lockedPctLabel: string;
  panel: {
    title: string;
    body: string;
    cta: string;
    levelTitle: string;
    ringEmpty: string;
    lockedStrong: string;
    lockedStrongOne: string;
    lockedStrongCta: string;
    lockedRowLabel: string;
    lockLine: string;
    lockCta: string;
    alertTitle: string;
    alertBody: string;
    alertCta: string;
    alertOn: string;
    alertError: string;
  };
  forYouCaption: string;
};

const en: Copy = {
  docTitle: "Your match in 3 steps",
  exit: "Exit",
  progress: "Setup progress",
  stepOf: "Step {n} of 3 · {name}",
  stepNames: { cv: "Your CV", basics: "The essentials", match: "Your match" },
  back: "Back",
  continue: "Continue",
  skip: "Skip",
  cv: {
    title: "Add your CV",
    body: "We read it and fill in your role, experience, skills and languages. You check everything before it is saved.",
    tabs: { file: "Upload a file", paste: "Paste text" },
    fileLabel: "Choose your CV",
    fileHint: "PDF or Word, up to 5 MB",
    fileSize: "The file is over 5 MB.",
    fileType: "Use a PDF or a Word file.",
    pasteLabel: "Your LinkedIn or a few lines about you",
    pasteHint: "Copy the About and Experience sections of your LinkedIn, or write your roles, skills and languages.",
    pastePlaceholder: "Customer support specialist, 4 years at… English C1, Portuguese native…",
    pasteShort: "Write a little more (at least {n} characters).",
    read: "Read",
    reading: "Reading…",
    privacy: "Your CV stays private. Only you see it.",
    noCv: "I don't have a CV now",
    found: "This is what we found",
    foundNothing: "We could not find roles, skills or languages. You can continue and add them later.",
    lowConfidence: "It was hard to read. Check your profile later.",
    save: "Looks right",
  },
  basics: {
    title: "Confirm the essentials",
    body: "Three answers and we show you the jobs that fit you best.",
    country: "Country where you live",
    countryNone: "No country with that name",
    needCountry: "Choose your country.",
    role: "Role you are looking for",
    roleHint: "In your words, e.g. \"Customer support\" or \"Product designer\".",
    rolePlaceholder: "Customer support",
    needRole: "Write the role you are looking for.",
    areas: "Areas",
    areasHint: "We picked them from your answer. Change them if they are not right.",
    needAreas: "Pick at least one area.",
    workplace: "Where do you want to work?",
    needWorkplace: "Pick at least one.",
    workplaces: { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" },
    fromCv: "From your CV",
  },
  match: {
    loading: "Finding your best jobs…",
    failed: "We could not load your match.",
    retry: "Try again",
    title: "Your match",
    titleNone: "No open job fits yet",
    countMany: "{n} open jobs fit your profile",
    countOne: "1 open job fits your profile",
    bodyFree: "Your 10 best, from strong to weak. Applying is always free.",
    bodyPaid: "Your 10 best, with the exact %.",
    noRole: "Tell us the role you are looking for and we show your match.",
    pickRole: "Choose a role",
    seeAll: "See all in Jobs",
    finish: "Go to my jobs",
    lockTitle: "See why you match and what you're missing",
    lockBody: "Pro shows the exact % of each job, why it fits you and what is missing (\"Missing: SQL, 2 years of B2B\").",
    lockCta: "See SOJI Pro",
    alertsTitle: "Get new matches by e-mail",
    alertsBody: "Once a week, only jobs that fit you. You can stop any time.",
    alertsWeekly: "Weekly",
    alertsDaily: "Daily",
    alertsOff: "No e-mails",
    alertsSaved: "Saved.",
    alertsError: "Could not save. Try again.",
    alertsDailyPro: "Daily alerts come with Pro.",
    improveTitle: "Improve your match",
    improveBody: "Optional. Each answer sharpens the order of your jobs.",
    improveDone: "Done",
    improve: { languages: "Languages and levels", skills: "Skills", seniority: "Level and years of experience", workAuth: "Nationality and where you may work", remote: "Remote: countries and time zones", pay: "Minimum pay", availability: "When you can start", sectors: "Sectors to seek or avoid" },
  },
  level: { strong: "Strong match", good: "Good match", weak: "Weak match" },
  levelShort: { strong: "Strong", good: "Good", weak: "Weak" },
  lockedPct: "% with Pro",
  lockedPctLabel: "The exact %, why and what is missing come with SOJI Pro",
  panel: {
    title: "See your match in every job",
    body: "1 minute: your CV, your country and the role you want. Then we sort every job by how well it fits you.",
    cta: "See my match",
    levelTitle: "Your match",
    ringEmpty: "Add your CV to see your match",
    lockedStrong: "+{n} more roles with a strong match",
    lockedStrongOne: "+1 more role with a strong match",
    lockedStrongCta: "See them with Pro",
    lockedRowLabel: "Role with a strong match, visible with SOJI Pro",
    lockLine: "See the exact %, why it fits you and what you're missing.",
    lockCta: "SOJI Pro",
    alertTitle: "Jobs like this by e-mail",
    alertBody: "Once a week, only jobs that fit your profile.",
    alertCta: "Turn on weekly alerts",
    alertOn: "Weekly alerts are on.",
    alertError: "Could not turn on alerts. Try again.",
  },
  forYouCaption: "Sorted by match. The exact % comes with Pro.",
};

const pt: Copy = {
  docTitle: "O teu match em 3 passos",
  exit: "Sair",
  progress: "Progresso da configuração",
  stepOf: "Passo {n} de 3 · {name}",
  stepNames: { cv: "O teu CV", basics: "O essencial", match: "O teu match" },
  back: "Voltar",
  continue: "Continuar",
  skip: "Saltar",
  cv: {
    title: "Carrega o teu CV",
    body: "Lemos o CV e preenchemos o cargo, a experiência, as skills e as línguas. Confirmas tudo antes de guardar.",
    tabs: { file: "Carregar ficheiro", paste: "Colar texto" },
    fileLabel: "Escolhe o teu CV",
    fileHint: "PDF ou Word, até 5 MB",
    fileSize: "O ficheiro tem mais de 5 MB.",
    fileType: "Usa um PDF ou um ficheiro Word.",
    pasteLabel: "O teu LinkedIn ou umas linhas sobre ti",
    pasteHint: "Copia as secções Sobre e Experiência do teu LinkedIn, ou escreve os teus cargos, skills e línguas.",
    pastePlaceholder: "Especialista de apoio ao cliente, 4 anos na… Inglês C1, português nativo…",
    pasteShort: "Escreve um pouco mais (pelo menos {n} caracteres).",
    read: "Ler",
    reading: "A ler…",
    privacy: "O teu CV fica privado. Só tu o vês.",
    noCv: "Não tenho CV agora",
    found: "Foi isto que encontrámos",
    foundNothing: "Não encontrámos cargos, skills nem línguas. Podes continuar e juntá-los depois.",
    lowConfidence: "Foi difícil de ler. Confirma o teu perfil mais tarde.",
    save: "Está certo",
  },
  basics: {
    title: "Confirma o essencial",
    body: "Três respostas e mostramos-te as vagas que mais te servem.",
    country: "País onde vives",
    countryNone: "Nenhum país com esse nome",
    needCountry: "Escolhe o teu país.",
    role: "Cargo que procuras",
    roleHint: "Por palavras tuas, por exemplo «Apoio ao cliente» ou «Product designer».",
    rolePlaceholder: "Apoio ao cliente",
    needRole: "Escreve o cargo que procuras.",
    areas: "Áreas",
    areasHint: "Escolhemos a partir da tua resposta. Muda se não estiverem certas.",
    needAreas: "Escolhe pelo menos uma área.",
    workplace: "Onde queres trabalhar?",
    needWorkplace: "Escolhe pelo menos uma opção.",
    workplaces: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Presencial" },
    fromCv: "Do teu CV",
  },
  match: {
    loading: "A procurar as tuas melhores vagas…",
    failed: "Não conseguimos carregar o teu match.",
    retry: "Tentar de novo",
    title: "O teu match",
    titleNone: "Ainda não há vagas abertas para ti",
    countMany: "{n} vagas abertas servem o teu perfil",
    countOne: "1 vaga aberta serve o teu perfil",
    bodyFree: "As tuas 10 melhores, de forte a fraco. Candidatar é sempre grátis.",
    bodyPaid: "As tuas 10 melhores, com o % exato.",
    noRole: "Diz-nos o cargo que procuras e mostramos o teu match.",
    pickRole: "Escolher cargo",
    seeAll: "Ver todas em Vagas",
    finish: "Ir para as minhas vagas",
    lockTitle: "Vê porque és match e o que te falta",
    lockBody: "No Pro vês o % exato de cada vaga, porque te serve e o que falta («Falta: SQL, 2 anos de B2B»).",
    lockCta: "Ver o SOJI Pro",
    alertsTitle: "Recebe novos matches por email",
    alertsBody: "Uma vez por semana, só vagas que te servem. Podes parar quando quiseres.",
    alertsWeekly: "Semanal",
    alertsDaily: "Diário",
    alertsOff: "Sem emails",
    alertsSaved: "Guardado.",
    alertsError: "Não foi possível guardar. Tenta de novo.",
    alertsDailyPro: "Os alertas diários vêm com o Pro.",
    improveTitle: "Melhora o teu match",
    improveBody: "Opcional. Cada resposta afina a ordem das tuas vagas.",
    improveDone: "Feito",
    improve: { languages: "Línguas e níveis", skills: "Skills", seniority: "Nível e anos de experiência", workAuth: "Nacionalidade e onde podes trabalhar", remote: "Remoto: países e fusos horários", pay: "Pagamento mínimo", availability: "Quando podes começar", sectors: "Setores a procurar ou evitar" },
  },
  level: { strong: "Match forte", good: "Match bom", weak: "Match fraco" },
  levelShort: { strong: "Forte", good: "Bom", weak: "Fraco" },
  lockedPct: "% no Pro",
  lockedPctLabel: "O % exato, o porquê e o que falta vêm com o SOJI Pro",
  panel: {
    title: "Vê o teu match em todas as vagas",
    body: "1 minuto: o teu CV, o teu país e o cargo que queres. Depois ordenamos todas as vagas pelo que mais te serve.",
    cta: "Ver o meu match",
    levelTitle: "O teu match",
    ringEmpty: "Adiciona o CV para veres o teu match",
    lockedStrong: "+{n} vagas com match forte",
    lockedStrongOne: "+1 vaga com match forte",
    lockedStrongCta: "Ver com o Pro",
    lockedRowLabel: "Vaga com match forte, visível com o SOJI Pro",
    lockLine: "Vê o % exato, porque te serve e o que te falta.",
    lockCta: "SOJI Pro",
    alertTitle: "Vagas como esta por email",
    alertBody: "Uma vez por semana, só vagas que servem o teu perfil.",
    alertCta: "Ligar alertas semanais",
    alertOn: "Os alertas semanais estão ligados.",
    alertError: "Não foi possível ligar os alertas. Tenta de novo.",
  },
  forYouCaption: "Ordenadas por match. O % exato vem com o Pro.",
};

const es: Copy = {
  docTitle: "Tu match en 3 pasos",
  exit: "Salir",
  progress: "Progreso de la configuración",
  stepOf: "Paso {n} de 3 · {name}",
  stepNames: { cv: "Tu CV", basics: "Lo esencial", match: "Tu match" },
  back: "Volver",
  continue: "Continuar",
  skip: "Saltar",
  cv: {
    title: "Sube tu CV",
    body: "Lo leemos y rellenamos tu puesto, experiencia, habilidades e idiomas. Lo revisas todo antes de guardar.",
    tabs: { file: "Subir archivo", paste: "Pegar texto" },
    fileLabel: "Elige tu CV",
    fileHint: "PDF o Word, hasta 5 MB",
    fileSize: "El archivo pesa más de 5 MB.",
    fileType: "Usa un PDF o un archivo Word.",
    pasteLabel: "Tu LinkedIn o unas líneas sobre ti",
    pasteHint: "Copia las secciones Acerca de y Experiencia de tu LinkedIn, o escribe tus puestos, habilidades e idiomas.",
    pastePlaceholder: "Especialista en atención al cliente, 4 años en… Inglés C1, español nativo…",
    pasteShort: "Escribe un poco más (al menos {n} caracteres).",
    read: "Leer",
    reading: "Leyendo…",
    privacy: "Tu CV es privado. Solo tú lo ves.",
    noCv: "Ahora no tengo CV",
    found: "Esto es lo que encontramos",
    foundNothing: "No encontramos puestos, habilidades ni idiomas. Puedes continuar y añadirlos después.",
    lowConfidence: "Fue difícil de leer. Revisa tu perfil más tarde.",
    save: "Está bien",
  },
  basics: {
    title: "Confirma lo esencial",
    body: "Tres respuestas y te mostramos las ofertas que mejor encajan contigo.",
    country: "País donde vives",
    countryNone: "Ningún país con ese nombre",
    needCountry: "Elige tu país.",
    role: "Puesto que buscas",
    roleHint: "Con tus palabras, por ejemplo «Atención al cliente» o «Product designer».",
    rolePlaceholder: "Atención al cliente",
    needRole: "Escribe el puesto que buscas.",
    areas: "Áreas",
    areasHint: "Las elegimos a partir de tu respuesta. Cámbialas si no son correctas.",
    needAreas: "Elige al menos un área.",
    workplace: "¿Dónde quieres trabajar?",
    needWorkplace: "Elige al menos una opción.",
    workplaces: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Presencial" },
    fromCv: "De tu CV",
  },
  match: {
    loading: "Buscando tus mejores ofertas…",
    failed: "No pudimos cargar tu match.",
    retry: "Intentar de nuevo",
    title: "Tu match",
    titleNone: "Todavía no hay ofertas abiertas para ti",
    countMany: "{n} ofertas abiertas encajan con tu perfil",
    countOne: "1 oferta abierta encaja con tu perfil",
    bodyFree: "Tus 10 mejores, de fuerte a débil. Postular es siempre gratis.",
    bodyPaid: "Tus 10 mejores, con el % exacto.",
    noRole: "Dinos el puesto que buscas y te mostramos tu match.",
    pickRole: "Elegir puesto",
    seeAll: "Ver todas en Ofertas",
    finish: "Ir a mis ofertas",
    lockTitle: "Mira por qué encajas y qué te falta",
    lockBody: "En Pro ves el % exacto de cada oferta, por qué encaja contigo y qué falta («Falta: SQL, 2 años de B2B»).",
    lockCta: "Ver SOJI Pro",
    alertsTitle: "Recibe nuevos matches por email",
    alertsBody: "Una vez por semana, solo ofertas que encajan contigo. Puedes pararlo cuando quieras.",
    alertsWeekly: "Semanal",
    alertsDaily: "Diario",
    alertsOff: "Sin emails",
    alertsSaved: "Guardado.",
    alertsError: "No se pudo guardar. Inténtalo de nuevo.",
    alertsDailyPro: "Las alertas diarias vienen con Pro.",
    improveTitle: "Mejora tu match",
    improveBody: "Opcional. Cada respuesta afina el orden de tus ofertas.",
    improveDone: "Hecho",
    improve: { languages: "Idiomas y niveles", skills: "Habilidades", seniority: "Nivel y años de experiencia", workAuth: "Nacionalidad y dónde puedes trabajar", remote: "Remoto: países y husos horarios", pay: "Pago mínimo", availability: "Cuándo puedes empezar", sectors: "Sectores a buscar o evitar" },
  },
  level: { strong: "Match fuerte", good: "Match bueno", weak: "Match débil" },
  levelShort: { strong: "Fuerte", good: "Bueno", weak: "Débil" },
  lockedPct: "% en Pro",
  lockedPctLabel: "El % exacto, el porqué y lo que falta vienen con SOJI Pro",
  panel: {
    title: "Mira tu match en todas las ofertas",
    body: "1 minuto: tu CV, tu país y el puesto que quieres. Después ordenamos todas las ofertas por cuánto encajan contigo.",
    cta: "Ver mi match",
    levelTitle: "Tu match",
    ringEmpty: "Añade tu CV para ver tu match",
    lockedStrong: "+{n} ofertas con match fuerte",
    lockedStrongOne: "+1 oferta con match fuerte",
    lockedStrongCta: "Verlas con Pro",
    lockedRowLabel: "Oferta con match fuerte, visible con SOJI Pro",
    lockLine: "Mira el % exacto, por qué encaja contigo y qué te falta.",
    lockCta: "SOJI Pro",
    alertTitle: "Ofertas como esta por email",
    alertBody: "Una vez por semana, solo ofertas que encajan con tu perfil.",
    alertCta: "Activar alertas semanales",
    alertOn: "Las alertas semanales están activas.",
    alertError: "No se pudieron activar las alertas. Inténtalo de nuevo.",
  },
  forYouCaption: "Ordenadas por match. El % exacto viene con Pro.",
};

export const ONDA_A_COPY: Record<AppLocale, Copy> = { en, pt, es };
export type OndaACopy = Copy;
