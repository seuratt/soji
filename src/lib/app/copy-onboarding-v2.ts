import type { AppLocale } from "./copy";

/**
 * Onboarding v2 copy (APP-533), on top of ONBOARDING_COPY (the questions and step names stay the same).
 * Honest: no promise about emails or results; the paid offer repeats the existing plan facts (7 days, no card).
 */
type C = {
  docTitle: string;
  exit: string;
  exitTitle: string;
  exitBody: string;
  exitConfirm: string;
  exitCancel: string;
  progress: string;
  chooseFile: string;
  fileLabel: string;
  fileHint: string;
  fileType: string;
  fileSize: string;
  finishToday: string;
  rolesMax: string;
  rolesLabel: string;
  fieldNone: string;
  rateHint: string;
  hoursHint: string;
  errors: { rate: string; hours: string; integer: string };
  removeLanguage: string;
  langN: string;
  levelN: string;
  duplicateLanguage: string;
  allLanguages: string;
  noLanguages: string;
  loadingMatches: string;
  summaryTitle: string;
  summaryRoles: string;
  summaryCountry: string;
  summaryLanguages: string;
  summaryEmpty: string;
  inviteTitle: string;
  inviteMeta: string;
  inviteTrial: string;
  invitePro: string;
  lockedBodyNoTrial: string;
};

export const ONBOARDING_V2_COPY: Record<AppLocale, C> = {
  en: {
    docTitle: "Set-up",
    exit: "Exit",
    exitTitle: "Leave the set-up?",
    exitBody: "What you saved stays saved. Answers on this screen that you have not continued from are lost. You can come back from Today.",
    exitConfirm: "Leave",
    exitCancel: "Keep going",
    progress: "Set-up progress",
    chooseFile: "Choose your CV first.",
    fileLabel: "Drop your CV here or choose a file",
    fileHint: "PDF or Word (.docx), up to 5 MB",
    fileType: "Use a PDF or a Word (.docx) file.",
    fileSize: "The file is larger than 5 MB.",
    finishToday: "Go to Today",
    rolesMax: "You picked 5. Remove one to choose another.",
    rolesLabel: "Kinds of work",
    fieldNone: "No preference",
    rateHint: "Whole USD per hour. Jobs below it go to the end.",
    hoursHint: "Between 1 and 80.",
    errors: { rate: "Use a whole number from 0 to 1000.", hours: "Use a whole number from 1 to 80.", integer: "Use a whole number, without decimals." },
    removeLanguage: "Remove {lang}",
    langN: "Language {n}",
    levelN: "Level of language {n}",
    duplicateLanguage: "This language is already in the list.",
    allLanguages: "All languages are already in the list.",
    noLanguages: "No language added yet.",
    loadingMatches: "Looking for matches…",
    summaryTitle: "Your set-up",
    summaryRoles: "Looking for",
    summaryCountry: "Country",
    summaryLanguages: "Languages",
    summaryEmpty: "Not set",
    inviteTitle: "Fit scores, picks and CV + message with AI",
    inviteMeta: "With SOJI Pro you see how each job fits you and prepare your application in minutes.",
    inviteTrial: "7 days free",
    invitePro: "See Pro",
    lockedBodyNoTrial: "SOJI Pro · Up to 10 jobs a week, depending on the matching opportunities available. Tailored CV and message available after validation.",
  },
  pt: {
    docTitle: "Configuração",
    exit: "Sair",
    exitTitle: "Sair da configuração?",
    exitBody: "O que já guardaste fica guardado. As respostas deste ecrã, se ainda não carregaste em Continuar, perdem-se. Podes voltar a partir de Hoje.",
    exitConfirm: "Sair",
    exitCancel: "Continuar a configurar",
    progress: "Progresso da configuração",
    chooseFile: "Escolhe primeiro o teu CV.",
    fileLabel: "Larga aqui o teu CV ou escolhe um ficheiro",
    fileHint: "PDF ou Word (.docx), até 5 MB",
    fileType: "Usa um PDF ou um Word (.docx).",
    fileSize: "O ficheiro tem mais de 5 MB.",
    finishToday: "Ir para Hoje",
    rolesMax: "Escolheste 5. Tira uma para escolher outra.",
    rolesLabel: "Tipos de trabalho",
    fieldNone: "Sem preferência",
    rateHint: "Valor inteiro em USD por hora. As vagas abaixo dele aparecem no fim.",
    hoursHint: "Entre 1 e 80.",
    errors: { rate: "Usa um número inteiro de 0 a 1000.", hours: "Usa um número inteiro de 1 a 80.", integer: "Usa um número inteiro, sem casas decimais." },
    removeLanguage: "Remover {lang}",
    langN: "Língua {n}",
    levelN: "Nível da língua {n}",
    duplicateLanguage: "Esta língua já está na lista.",
    allLanguages: "Já estão todas as línguas na lista.",
    noLanguages: "Ainda não acrescentaste nenhuma língua.",
    loadingMatches: "A procurar vagas…",
    summaryTitle: "A tua configuração",
    summaryRoles: "Procuras",
    summaryCountry: "País",
    summaryLanguages: "Línguas",
    summaryEmpty: "Por definir",
    inviteTitle: "Compatibilidade, vagas para ti e CV + mensagem com IA",
    inviteMeta: "Com o SOJI Pro vês quanto cada vaga te serve e preparas a candidatura em minutos.",
    inviteTrial: "7 dias grátis",
    invitePro: "Ver o Pro",
    lockedBodyNoTrial: "SOJI Pro · Até 10 vagas por semana, conforme as oportunidades compatíveis disponíveis. CV e mensagem disponíveis após validação.",
  },
  es: {
    docTitle: "Configuración",
    exit: "Salir",
    exitTitle: "¿Salir de la configuración?",
    exitBody: "Lo que ya guardaste se queda guardado. Las respuestas de esta pantalla, si aún no pulsaste Continuar, se pierden. Puedes volver desde Hoy.",
    exitConfirm: "Salir",
    exitCancel: "Seguir configurando",
    progress: "Progreso de la configuración",
    chooseFile: "Elige primero tu CV.",
    fileLabel: "Suelta aquí tu CV o elige un archivo",
    fileHint: "PDF o Word (.docx), hasta 5 MB",
    fileType: "Usa un PDF o un Word (.docx).",
    fileSize: "El archivo tiene más de 5 MB.",
    finishToday: "Ir a Hoy",
    rolesMax: "Elegiste 5. Quita uno para elegir otro.",
    rolesLabel: "Tipos de trabajo",
    fieldNone: "Sin preferencia",
    rateHint: "Valor entero en USD por hora. Las ofertas por debajo aparecen al final.",
    hoursHint: "Entre 1 y 80.",
    errors: { rate: "Usa un número entero de 0 a 1000.", hours: "Usa un número entero de 1 a 80.", integer: "Usa un número entero, sin decimales." },
    removeLanguage: "Quitar {lang}",
    langN: "Idioma {n}",
    levelN: "Nivel del idioma {n}",
    duplicateLanguage: "Este idioma ya está en la lista.",
    allLanguages: "Ya están todos los idiomas en la lista.",
    noLanguages: "Aún no añadiste ningún idioma.",
    loadingMatches: "Buscando ofertas…",
    summaryTitle: "Tu configuración",
    summaryRoles: "Buscas",
    summaryCountry: "País",
    summaryLanguages: "Idiomas",
    summaryEmpty: "Sin definir",
    inviteTitle: "Encaje, ofertas para ti y CV + mensaje con IA",
    inviteMeta: "Con SOJI Pro ves cuánto encaja cada oferta y preparas la candidatura en minutos.",
    inviteTrial: "7 días gratis",
    invitePro: "Ver Pro",
    lockedBodyNoTrial: "SOJI Pro · Hasta 10 ofertas semanales, según las oportunidades compatibles disponibles. CV y mensaje adaptados disponibles tras su validación.",
  },
};
