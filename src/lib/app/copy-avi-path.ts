import type { AppLocale } from "@/lib/app/copy";
import type { PathUnitKey } from "@/lib/app/avi/path";

/**
 * Avi fase 2 · O Caminho (EN/PT/ES). Avi's voice: "tu", short, warm, serious about rejections, never guilt (APP-554 tone).
 * `{n}`, `{done}`, `{goal}`, `{left}` are filled with `fillAvi` (copy-avi.ts).
 */
type NodeCopy = {
  profile: string;
  cv: string;
  save5: string;
  apply: string;
  followup1: string;
  answer1: string;
  practice1: string;
  followup3: string;
  week: string;
  /** Fase 4 · a micro-lesson node; {title} is the lesson's title. */
  lesson: string;
};
export type AviPathCopy = {
  title: string;
  units: Record<PathUnitKey, { name: string; body: string }>;
  unitN: string;
  unitDone: string;
  unitSteps: string;
  nodes: NodeCopy;
  state: { done: string; current: string; todo: string };
  start: string;
  coach: NodeCopy & { allDone: string; chest: string; weekDone: string };
  chest: { name: string; locked: string; needsApply: string; ready: string; open: string; opened: string; old: string; credit: string; capped: string; failed: string; month: string };
  strip: { streak: string; streakOne: string; week: string; missions: string; progress: string; review: string; reviewDone: string };
};

export const AVI_PATH_COPY: Record<AppLocale, AviPathCopy> = {
  pt: {
    title: "O teu caminho",
    units: {
      takeoff: { name: "Pronto para descolar", body: "Perfil, CV e as primeiras vagas." },
      first: { name: "Primeiras candidaturas", body: "Cinco candidaturas, uma de cada vez." },
      follow: { name: "Seguimento", body: "Seguimentos, respostas e treino de entrevista." },
      interview: { name: "Entrevista", body: "Lições de 2 minutos para a próxima entrevista." },
      week: { name: "Esta semana", body: "A tua meta: {goal} candidaturas de qualidade." },
    },
    unitN: "Unidade {n}",
    unitDone: "Unidade feita",
    unitSteps: "{n} passos",
    nodes: {
      profile: "Completa o teu perfil",
      cv: "Junta o teu CV",
      save5: "Guarda 5 vagas",
      apply: "Candidatura {n}",
      followup1: "Faz o primeiro seguimento",
      answer1: "Regista uma resposta",
      practice1: "Treina uma entrevista",
      followup3: "Faz 3 seguimentos",
      week: "{done} de {goal} esta semana",
      lesson: "{title}",
    },
    state: { done: "feito", current: "próximo passo", todo: "por fazer" },
    start: "Começar",
    coach: {
      profile: "Vamos começar pelo teu perfil. São uns minutos e eu guio-te.",
      cv: "Agora o teu CV. Junta o que tens, depois afinamos juntos.",
      save5: "Guarda 5 vagas que te interessem. Já tens {done}.",
      apply: "Próximo passo: a candidatura {n}. Uma de cada vez.",
      followup1: "Passaram uns dias? Um seguimento curto faz diferença.",
      answer1: "Tiveste resposta? Regista-a, seja sim ou não. Tudo conta.",
      practice1: "Treina uma entrevista comigo antes da verdadeira.",
      followup3: "Mais seguimentos, mais respostas. Já fizeste {done} de 3.",
      week: "Esta semana: {done} de {goal}. Vamos à próxima?",
      lesson: "Lição de 2 minutos: {title}. Ajuda-te já na próxima entrevista.",
      allDone: "Fizeste o caminho todo. Que orgulho!",
      chest: "Tens um baú à tua espera!",
      weekDone: "Meta da semana cumprida. Que ritmo!",
    },
    chest: {
      name: "Baú",
      locked: "Baú fechado",
      needsApply: "Abre-se depois da tua primeira candidatura.",
      ready: "Baú pronto a abrir",
      open: "Abrir baú",
      opened: "Baú aberto",
      old: "Já conquistado",
      credit: "+1 crédito de IA. Usa-o num CV adaptado ou numa mensagem.",
      capped: "O baú abriu. Já recebeste os 5 créditos deste mês; para o mês há mais.",
      failed: "Não foi possível abrir o baú. Tenta outra vez.",
      month: "Créditos de IA dos baús este mês: {n} de 5",
    },
    strip: { streak: "{n} dias seguidos", streakOne: "1 dia seguido", week: "Semana {done}/{goal}", missions: "Missões de hoje", progress: "Ver progresso", review: "Lição do dia: {title}", reviewDone: "Lição do dia feita" },
  },
  en: {
    title: "Your path",
    units: {
      takeoff: { name: "Ready for take-off", body: "Profile, CV and your first jobs." },
      first: { name: "First applications", body: "Five applications, one at a time." },
      follow: { name: "Follow-up", body: "Follow-ups, answers and interview practice." },
      interview: { name: "Interview", body: "2-minute lessons so you arrive prepared." },
      week: { name: "This week", body: "Your goal: {goal} quality applications." },
    },
    unitN: "Unit {n}",
    unitDone: "Unit done",
    unitSteps: "{n} steps",
    nodes: {
      profile: "Complete your profile",
      cv: "Add your CV",
      save5: "Save 5 jobs",
      apply: "Application {n}",
      followup1: "Send your first follow-up",
      answer1: "Log an answer",
      practice1: "Practise an interview",
      followup3: "Send 3 follow-ups",
      week: "{done} of {goal} this week",
      lesson: "{title}",
    },
    state: { done: "done", current: "next step", todo: "to do" },
    start: "Start",
    coach: {
      profile: "Let's start with your profile. It takes a few minutes and I'll guide you.",
      cv: "Now your CV. Add what you have, we'll polish it together.",
      save5: "Save 5 jobs you like. You have {done} so far.",
      apply: "Next step: application {n}. One at a time.",
      followup1: "Been a few days? A short follow-up makes a difference.",
      answer1: "Heard back? Log it, yes or no. It all counts.",
      practice1: "Practise an interview with me before the real one.",
      followup3: "More follow-ups, more answers. You've done {done} of 3.",
      week: "This week: {done} of {goal}. Ready for the next one?",
      lesson: "A 2-minute lesson: {title}. It helps in your very next interview.",
      allDone: "You walked the whole path. So proud!",
      chest: "There's a chest waiting for you!",
      weekDone: "Weekly goal met. What a pace!",
    },
    chest: {
      name: "Chest",
      locked: "Chest closed",
      needsApply: "Opens after your first application.",
      ready: "Chest ready to open",
      open: "Open chest",
      opened: "Chest opened",
      old: "Already earned",
      credit: "+1 AI credit. Use it on a tailored CV or a message.",
      capped: "The chest opened. You already got this month's 5 credits; more next month.",
      failed: "Couldn't open the chest. Please try again.",
      month: "AI credits from chests this month: {n} of 5",
    },
    strip: { streak: "{n} days in a row", streakOne: "1 day in a row", week: "Week {done}/{goal}", missions: "Today's missions", progress: "See progress", review: "Today's lesson: {title}", reviewDone: "Today's lesson done" },
  },
  es: {
    title: "Tu camino",
    units: {
      takeoff: { name: "Listo para despegar", body: "Perfil, CV y tus primeras ofertas." },
      first: { name: "Primeras candidaturas", body: "Cinco candidaturas, una cada vez." },
      follow: { name: "Seguimiento", body: "Seguimientos, respuestas y práctica de entrevista." },
      interview: { name: "Entrevista", body: "Lecciones de 2 minutos para tu próxima entrevista." },
      week: { name: "Esta semana", body: "Tu meta: {goal} candidaturas de calidad." },
    },
    unitN: "Unidad {n}",
    unitDone: "Unidad hecha",
    unitSteps: "{n} pasos",
    nodes: {
      profile: "Completa tu perfil",
      cv: "Añade tu CV",
      save5: "Guarda 5 ofertas",
      apply: "Candidatura {n}",
      followup1: "Haz el primer seguimiento",
      answer1: "Registra una respuesta",
      practice1: "Practica una entrevista",
      followup3: "Haz 3 seguimientos",
      week: "{done} de {goal} esta semana",
      lesson: "{title}",
    },
    state: { done: "hecho", current: "siguiente paso", todo: "por hacer" },
    start: "Empezar",
    coach: {
      profile: "Empecemos por tu perfil. Son unos minutos y yo te guío.",
      cv: "Ahora tu CV. Añade lo que tengas, luego lo afinamos juntos.",
      save5: "Guarda 5 ofertas que te interesen. Ya tienes {done}.",
      apply: "Siguiente paso: la candidatura {n}. Una cada vez.",
      followup1: "¿Han pasado unos días? Un seguimiento corto marca la diferencia.",
      answer1: "¿Te respondieron? Regístralo, sea sí o no. Todo cuenta.",
      practice1: "Practica una entrevista conmigo antes de la de verdad.",
      followup3: "Más seguimientos, más respuestas. Llevas {done} de 3.",
      week: "Esta semana: {done} de {goal}. ¿Vamos a por la siguiente?",
      lesson: "Lección de 2 minutos: {title}. Te ayuda ya en la próxima entrevista.",
      allDone: "Has hecho todo el camino. ¡Qué orgullo!",
      chest: "¡Tienes un cofre esperándote!",
      weekDone: "Meta de la semana cumplida. ¡Qué ritmo!",
    },
    chest: {
      name: "Cofre",
      locked: "Cofre cerrado",
      needsApply: "Se abre después de tu primera candidatura.",
      ready: "Cofre listo para abrir",
      open: "Abrir cofre",
      opened: "Cofre abierto",
      old: "Ya conseguido",
      credit: "+1 crédito de IA. Úsalo en un CV adaptado o en un mensaje.",
      capped: "El cofre se abrió. Ya recibiste los 5 créditos de este mes; el mes que viene hay más.",
      failed: "No se pudo abrir el cofre. Inténtalo de nuevo.",
      month: "Créditos de IA de los cofres este mes: {n} de 5",
    },
    strip: { streak: "{n} días seguidos", streakOne: "1 día seguido", week: "Semana {done}/{goal}", missions: "Misiones de hoy", progress: "Ver progreso", review: "Lección del día: {title}", reviewDone: "Lección del día hecha" },
  },
};
