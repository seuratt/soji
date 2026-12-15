import type { AppLocale } from "./copy";
import type { AviWhy } from "./avi/flow";
import type { Goal } from "@/lib/cv/constants";

/**
 * Avi · fase 1 "Primeiro voo" (Pedro 2026-12-15). The mascot speaks in the first person, uses "tu", short lines, warm,
 * never guilt. European Portuguese. `{n}`, `{name}`, `{role}` are filled by the screen.
 */
type Copy = {
  docTitle: string;
  exit: string;
  progress: string;
  stepOf: string;
  back: string;
  continue: string;
  notNow: string;
  hello: { say: string; cta: string };
  promise: { say: string };
  goal: { say: string; options: Record<Goal, { label: string; description: string }> };
  roles: { say: string; max: string };
  country: { say: string; label: string; placeholder: string; empty: string };
  why: { say: string; options: Record<AviWhy, string> };
  weekly: { say: string; names: Record<3 | 5 | 10 | 15, string>; unit: string; cta: string };
  reactions: { goal: string; roles: string; country: string; why: Record<AviWhy, string>; weekly: string };
  count: { say: string; none: string; unit: string; note: string; cta: string };
  offer: { tag: string; title: string; points: [string, string, string]; cta: string; skip: string; note: string };
  mission: { say: string; of: string; yes: string; no: string; combo: string; good: [string, string, string]; empty: string; loading: string; remote: string };
  ceremony: { title: string; body: string; seen: string; saved: string; time: string; cta: string };
  ignite: { say: string; handle: string; button: string; done: string; dayOne: string; week: string };
  account: { say: string; sayOne: string; sayNone: string; cta: string; login: string; note: string };
  welcome: { docTitle: string; say: string; saved: string; savedOne: string; offerTitle: string; offerBody: string; offerCta: string; skip: string; go: string; wantsPro: string };
  import: { failed: string };
};

const en: Copy = {
  docTitle: "Your first flight",
  exit: "Leave",
  progress: "Questions",
  stepOf: "Question {n} of {total}",
  back: "Back",
  continue: "Continue",
  notNow: "Not now",
  hello: { say: "Hi there! I'm Avi.", cta: "Continue" },
  promise: { say: "Just 6 quick questions, then I'll show you real jobs that fit you." },
  goal: {
    say: "What kind of work are you looking for?",
    options: {
      ai_training: { label: "AI training", description: "Annotation, evaluating AI answers, expert reviews" },
      remote_general: { label: "Remote work", description: "Support, writing, design, IT, sales and more" },
      both: { label: "Both", description: "Show me everything" },
      unsure: { label: "Not sure yet", description: "I'll show you a bit of each" },
    },
  },
  roles: { say: "Which roles suit you? Pick all that apply.", max: "You can pick up to 5." },
  country: { say: "Where do you live?", label: "Country", placeholder: "Pick your country", empty: "No country with that name" },
  why: {
    say: "Why are you looking now?",
    options: { first_job: "My first job", change_area: "Change area", earn_more: "Earn more", remote: "Work from home", move_abroad: "Move abroad", extra_income: "Extra income" },
  },
  weekly: { say: "How many applications a week?", names: { 3: "Calm", 5: "Steady", 10: "Intense", 15: "Full throttle" }, unit: "a week", cta: "I'll do it" },
  reactions: {
    goal: "Good choice!",
    roles: "Nice, I know where to look.",
    country: "Got it.",
    why: { first_job: "Everyone starts somewhere. Let's make yours count.", change_area: "Changing area takes guts. I'm in.", earn_more: "Let's find roles that pay better.", remote: "Remote it is.", move_abroad: "Let's find roles open to where you want to go.", extra_income: "Flexible roles, coming up." },
    weekly: "Let's build a routine!",
  },
  count: { say: "Right now there are {n} open roles in {role}.", none: "No open roles in these areas today. I'll show you the newest ones.", unit: "open roles", note: "Live count from the SOJI job board.", cta: "Start my first mission" },
  offer: { tag: "SOJI Pro", title: "Apply faster with SOJI Pro", points: ["A CV adapted to each role", "A message for the recruiter, ready to send", "Your % match on every job"], cta: "I want to try it", skip: "Not now", note: "Nothing is charged here. You decide after creating your account." },
  mission: { say: "First mission: tell me which of these jobs interest you.", of: "{n} of {total}", yes: "Interested", no: "Not for me", combo: "Combo ×{n}", good: ["Great!", "Nice pick!", "Got it!"], empty: "No jobs to show right now. You can still create your account.", loading: "Finding jobs…", remote: "Remote" },
  ceremony: { title: "First mission done!", body: "You took the first step. That already counts.", seen: "jobs seen", saved: "you liked", time: "time", cta: "Collect" },
  ignite: { say: "Slide to take off and start day 1!", handle: "Slide to take off", button: "Take off", done: "Day 1!", dayOne: "day streak", week: "Come back tomorrow to keep it going." },
  account: { say: "Don't lose your {n} jobs and your day 1. Let's create your profile.", sayOne: "Don't lose your job and your day 1. Let's create your profile.", sayNone: "Don't lose your day 1. Let's create your profile.", cta: "Create profile", login: "I already have an account", note: "Free. Your answers come with you." },
  welcome: { docTitle: "Welcome", say: "Great to have you here, {name}! Your profile is ready.", saved: "{n} jobs saved in Applications.", savedOne: "1 job saved in Applications.", offerTitle: "Try SOJI Pro", offerBody: "A CV adapted to each job and a message for the recruiter, for the jobs you just picked.", offerCta: "See SOJI Pro", skip: "Maybe later", go: "Go to the App", wantsPro: "You asked to try SOJI Pro. Here it is." },
  import: { failed: "We couldn't bring in your first-flight answers. You can fill them in Profile." },
};

const pt: Copy = {
  docTitle: "O teu primeiro voo",
  exit: "Sair",
  progress: "Perguntas",
  stepOf: "Pergunta {n} de {total}",
  back: "Voltar",
  continue: "Continuar",
  notNow: "Agora não",
  hello: { say: "Olá! Eu sou o Avi.", cta: "Continuar" },
  promise: { say: "Só 6 perguntas rápidas e mostro-te vagas reais que combinam contigo." },
  goal: {
    say: "Que tipo de trabalho procuras?",
    options: {
      ai_training: { label: "Treino de IA", description: "Anotação, avaliar respostas de IA, revisões de especialista" },
      remote_general: { label: "Trabalho remoto", description: "Apoio ao cliente, escrita, design, TI, vendas e mais" },
      both: { label: "Os dois", description: "Mostra-me tudo" },
      unsure: { label: "Ainda não sei", description: "Mostro-te um pouco de cada" },
    },
  },
  roles: { say: "Que funções combinam contigo? Escolhe todas as que quiseres.", max: "Podes escolher até 5." },
  country: { say: "Onde vives?", label: "País", placeholder: "Escolhe o teu país", empty: "Nenhum país com esse nome" },
  why: {
    say: "Porque estás à procura agora?",
    options: { first_job: "O meu primeiro emprego", change_area: "Mudar de área", earn_more: "Ganhar mais", remote: "Trabalhar a partir de casa", move_abroad: "Ir viver para fora", extra_income: "Rendimento extra" },
  },
  weekly: { say: "Quantas candidaturas por semana?", names: { 3: "Calma", 5: "Regular", 10: "Intensa", 15: "A todo o gás" }, unit: "por semana", cta: "Vou cumprir" },
  reactions: {
    goal: "Boa escolha!",
    roles: "Boa, já sei onde procurar.",
    country: "Anotado.",
    why: { first_job: "Toda a gente começa algures. Vamos fazer o teu valer a pena.", change_area: "Mudar de área exige coragem. Conta comigo.", earn_more: "Vamos procurar funções que pagam melhor.", remote: "Remoto, então.", move_abroad: "Vamos procurar vagas abertas a quem quer ir para fora.", extra_income: "Funções flexíveis, a caminho." },
    weekly: "Vamos criar uma rotina!",
  },
  count: { say: "Agora mesmo há {n} vagas abertas de {role}.", none: "Hoje não há vagas abertas nestas áreas. Mostro-te as mais recentes.", unit: "vagas abertas", note: "Contagem em tempo real do quadro de vagas SOJI.", cta: "Começar a primeira missão" },
  offer: { tag: "SOJI Pro", title: "Candidata-te mais depressa com o SOJI Pro", points: ["Um CV adaptado a cada vaga", "Uma mensagem para o recrutador, pronta a enviar", "O teu % de match em cada vaga"], cta: "Quero experimentar", skip: "Agora não", note: "Aqui não se cobra nada. Decides depois de criares a conta." },
  mission: { say: "Primeira missão: diz-me quais destas vagas te interessam.", of: "{n} de {total}", yes: "Interessa", no: "Não é para mim", combo: "Combo ×{n}", good: ["Excelente!", "Boa escolha!", "Anotado!"], empty: "Não há vagas para mostrar agora. Podes criar a conta na mesma.", loading: "A procurar vagas…", remote: "Remoto" },
  ceremony: { title: "Primeira missão feita!", body: "Deste o primeiro passo. Isso já conta.", seen: "vagas vistas", saved: "gostaste", time: "tempo", cta: "Receber" },
  ignite: { say: "Arrasta para descolar e começar o dia 1!", handle: "Arrasta para descolar", button: "Descolar", done: "Dia 1!", dayOne: "dia de ofensiva", week: "Volta amanhã para a manter." },
  account: { say: "Não percas as tuas {n} vagas e o teu dia 1. Vamos criar o teu perfil.", sayOne: "Não percas a tua vaga e o teu dia 1. Vamos criar o teu perfil.", sayNone: "Não percas o teu dia 1. Vamos criar o teu perfil.", cta: "Criar perfil", login: "Já tenho conta", note: "Grátis. As tuas respostas vêm contigo." },
  welcome: { docTitle: "Bem-vindo", say: "Que bom que chegaste, {name}! O teu perfil já está pronto.", saved: "{n} vagas guardadas em Candidaturas.", savedOne: "1 vaga guardada em Candidaturas.", offerTitle: "Experimenta o SOJI Pro", offerBody: "Um CV adaptado a cada vaga e uma mensagem para o recrutador, para as vagas que acabaste de escolher.", offerCta: "Ver o SOJI Pro", skip: "Talvez depois", go: "Ir para a App", wantsPro: "Pediste para experimentar o SOJI Pro. Aqui está." },
  import: { failed: "Não conseguimos trazer as respostas do primeiro voo. Podes preenchê-las no Perfil." },
};

const es: Copy = {
  docTitle: "Tu primer vuelo",
  exit: "Salir",
  progress: "Preguntas",
  stepOf: "Pregunta {n} de {total}",
  back: "Atrás",
  continue: "Continuar",
  notNow: "Ahora no",
  hello: { say: "¡Hola! Soy Avi.", cta: "Continuar" },
  promise: { say: "Solo 6 preguntas rápidas y te enseño ofertas reales que encajan contigo." },
  goal: {
    say: "¿Qué tipo de trabajo buscas?",
    options: {
      ai_training: { label: "Entrenamiento de IA", description: "Anotación, evaluar respuestas de IA, revisiones de experto" },
      remote_general: { label: "Trabajo remoto", description: "Atención al cliente, redacción, diseño, TI, ventas y más" },
      both: { label: "Los dos", description: "Enséñame todo" },
      unsure: { label: "Aún no lo sé", description: "Te enseño un poco de cada" },
    },
  },
  roles: { say: "¿Qué funciones encajan contigo? Elige todas las que quieras.", max: "Puedes elegir hasta 5." },
  country: { say: "¿Dónde vives?", label: "País", placeholder: "Elige tu país", empty: "Ningún país con ese nombre" },
  why: {
    say: "¿Por qué buscas ahora?",
    options: { first_job: "Mi primer empleo", change_area: "Cambiar de área", earn_more: "Ganar más", remote: "Trabajar desde casa", move_abroad: "Irme a vivir fuera", extra_income: "Ingresos extra" },
  },
  weekly: { say: "¿Cuántas candidaturas por semana?", names: { 3: "Tranquila", 5: "Regular", 10: "Intensa", 15: "A tope" }, unit: "por semana", cta: "Lo voy a cumplir" },
  reactions: {
    goal: "¡Buena elección!",
    roles: "Genial, ya sé dónde buscar.",
    country: "Anotado.",
    why: { first_job: "Todo el mundo empieza en algún sitio. Hagamos que el tuyo cuente.", change_area: "Cambiar de área requiere valor. Cuenta conmigo.", earn_more: "Busquemos funciones que paguen mejor.", remote: "Remoto, entonces.", move_abroad: "Busquemos ofertas abiertas a quien quiere irse fuera.", extra_income: "Funciones flexibles, en camino." },
    weekly: "¡Vamos a crear una rutina!",
  },
  count: { say: "Ahora mismo hay {n} ofertas abiertas de {role}.", none: "Hoy no hay ofertas abiertas en estas áreas. Te enseño las más recientes.", unit: "ofertas abiertas", note: "Recuento en tiempo real del tablón de ofertas SOJI.", cta: "Empezar la primera misión" },
  offer: { tag: "SOJI Pro", title: "Postúlate más rápido con SOJI Pro", points: ["Un CV adaptado a cada oferta", "Un mensaje para el reclutador, listo para enviar", "Tu % de match en cada oferta"], cta: "Quiero probarlo", skip: "Ahora no", note: "Aquí no se cobra nada. Decides después de crear tu cuenta." },
  mission: { say: "Primera misión: dime cuáles de estas ofertas te interesan.", of: "{n} de {total}", yes: "Me interesa", no: "No es para mí", combo: "Combo ×{n}", good: ["¡Excelente!", "¡Buena elección!", "¡Anotado!"], empty: "No hay ofertas para mostrar ahora. Puedes crear la cuenta igualmente.", loading: "Buscando ofertas…", remote: "Remoto" },
  ceremony: { title: "¡Primera misión hecha!", body: "Has dado el primer paso. Eso ya cuenta.", seen: "ofertas vistas", saved: "te gustaron", time: "tiempo", cta: "Recoger" },
  ignite: { say: "¡Desliza para despegar y empezar el día 1!", handle: "Desliza para despegar", button: "Despegar", done: "¡Día 1!", dayOne: "día de racha", week: "Vuelve mañana para mantenerla." },
  account: { say: "No pierdas tus {n} ofertas ni tu día 1. Vamos a crear tu perfil.", sayOne: "No pierdas tu oferta ni tu día 1. Vamos a crear tu perfil.", sayNone: "No pierdas tu día 1. Vamos a crear tu perfil.", cta: "Crear perfil", login: "Ya tengo cuenta", note: "Gratis. Tus respuestas vienen contigo." },
  welcome: { docTitle: "Bienvenida", say: "¡Qué bien que hayas llegado, {name}! Tu perfil ya está listo.", saved: "{n} ofertas guardadas en Candidaturas.", savedOne: "1 oferta guardada en Candidaturas.", offerTitle: "Prueba SOJI Pro", offerBody: "Un CV adaptado a cada oferta y un mensaje para el reclutador, para las ofertas que acabas de elegir.", offerCta: "Ver SOJI Pro", skip: "Quizá después", go: "Ir a la App", wantsPro: "Pediste probar SOJI Pro. Aquí está." },
  import: { failed: "No pudimos traer las respuestas de tu primer vuelo. Puedes rellenarlas en Perfil." },
};

export const AVI_COPY: Record<AppLocale, Copy> = { en, pt, es };
export type AviCopy = Copy;
export const fillAvi = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
