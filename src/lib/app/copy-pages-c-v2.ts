import type { AppLocale } from "./copy";

/**
 * APP-532 part C · strings that only the v2 pages need: Treino de entrevista, Verificar proposta, Revisão humana,
 * Academy (closed) and the match feedback page. Everything else comes from the v1 copy of each page (INTERVIEW_COPY,
 * appToolsCopy().scam, PLUS_COPY, PREP), so v1 and v2 say the same thing. Parity tested in copy.test.ts.
 *
 * Honesty (R8): "avisamos-te no sino" is backed by `notify()` (interview/service.ts, admin/human-review-actions.ts);
 * no turnaround time is promised because nothing in the code guarantees one.
 */
const en = {
  interview: {
    newMeta: "{n} of {total} this week",
    credits: "+{n} from packs",
    source: "Job",
    typeIt: "Type the job",
    titleNeeded: "Write the job title.",
    limitReason: "You used this week's practices. They reset on Monday.",
    lockedTitle: "Practise the interview before it happens",
    trial: "Try 7 days free",
    plan: "See Pro",
    offTitle: "Interview practice",
    answerHint: "Write as you would say it. Up to {n} characters.",
    emptyAnswers: "Write at least one answer.",
    waiting: "Your answers are in the queue. We will let you know in the bell when the feedback is ready.",
    yourAnswer: "Your answer",
    noAnswer: "No answer.",
  },
  scam: {
    run: "Check",
    pasteFirst: "Paste the offer text first.",
    fromJob: "We pasted the ad for “{title}”. The check runs in your browser and nothing is saved.",
    found: "Found:",
    signals: "What we found",
    jobMissing: "This job is no longer available; paste the ad to check it.",
    count: { one: "1 warning", other: "{n} warnings", none: "no warnings" },
  },
  review: {
    intro: "A person from the SOJI team reads your CV or one application and writes what to change. The answer appears here and we let you know in the bell.",
    request: "Request a review",
    cvNeeded: "Create a CV version first.",
    urlInvalid: "Use a link that starts with https://",
    unavailableTitle: "Human review comes with Pro+ or a one-off pack",
    unavailableMeta: "See what is available on your plan.",
    response: "Answer",
  },
  academy: {
    home: "Back to Today",
  },
  feedback: {
    back: "Jobs",
    readOnly: "Your plan can see this feedback but not change it.",
    confirmNeeded: "Confirm that you applied.",
    minimumInvalid: "Write a whole number from 1 to 100 000.",
    currencyInvalid: "Use a 3-letter code, e.g. EUR.",
    saved: "Feedback saved.",
    error: "It was not saved. Try again.",
    none: "Not linked",
    issue: "What fails",
  },
};

type C = typeof en;

const pt: C = {
  interview: {
    newMeta: "{n} de {total} esta semana",
    credits: "+{n} dos pacotes",
    source: "Vaga",
    typeIt: "Escrever a vaga",
    titleNeeded: "Escreve o título da vaga.",
    limitReason: "Já usaste os treinos desta semana. Voltam na segunda-feira.",
    lockedTitle: "Treina a entrevista antes de ela acontecer",
    trial: "Experimentar 7 dias grátis",
    plan: "Ver o Pro",
    offTitle: "Treino de entrevista",
    answerHint: "Escreve como o dirias. Até {n} caracteres.",
    emptyAnswers: "Escreve pelo menos uma resposta.",
    waiting: "As tuas respostas estão na fila. Avisamos-te no sino quando o feedback estiver pronto.",
    yourAnswer: "A tua resposta",
    noAnswer: "Sem resposta.",
  },
  scam: {
    run: "Verificar",
    pasteFirst: "Cola primeiro o texto da oferta.",
    fromJob: "Colámos o anúncio de «{title}». A verificação corre no teu browser e nada fica guardado.",
    found: "Encontrado:",
    signals: "O que encontrámos",
    jobMissing: "Esta vaga já não está disponível; cola o anúncio para verificar.",
    count: { one: "1 aviso", other: "{n} avisos", none: "sem avisos" },
  },
  review: {
    intro: "Uma pessoa da equipa SOJI lê o teu CV ou uma candidatura e escreve o que mudar. A resposta aparece aqui e avisamos-te no sino.",
    request: "Pedir uma revisão",
    cvNeeded: "Cria primeiro uma versão do CV.",
    urlInvalid: "Usa um link que comece por https://",
    unavailableTitle: "A revisão humana vem com o Pro+ ou com um pacote avulso",
    unavailableMeta: "Vê o que está disponível no teu plano.",
    response: "Resposta",
  },
  academy: {
    home: "Voltar a Hoje",
  },
  feedback: {
    back: "Vagas",
    readOnly: "O teu plano vê este feedback mas não o pode mudar.",
    confirmNeeded: "Confirma que te candidataste.",
    minimumInvalid: "Escreve um número inteiro de 1 a 100 000.",
    currencyInvalid: "Usa um código de 3 letras, por exemplo EUR.",
    saved: "Feedback guardado.",
    error: "Não ficou guardado. Tenta outra vez.",
    none: "Sem ligação",
    issue: "O que falha",
  },
};

const es: C = {
  interview: {
    newMeta: "{n} de {total} esta semana",
    credits: "+{n} de los paquetes",
    source: "Oferta",
    typeIt: "Escribir la oferta",
    titleNeeded: "Escribe el título de la oferta.",
    limitReason: "Ya usaste las prácticas de esta semana. Vuelven el lunes.",
    lockedTitle: "Practica la entrevista antes de que llegue",
    trial: "Probar 7 días gratis",
    plan: "Ver Pro",
    offTitle: "Práctica de entrevista",
    answerHint: "Escríbelo como lo dirías. Hasta {n} caracteres.",
    emptyAnswers: "Escribe al menos una respuesta.",
    waiting: "Tus respuestas están en la cola. Te avisamos en la campana cuando el feedback esté listo.",
    yourAnswer: "Tu respuesta",
    noAnswer: "Sin respuesta.",
  },
  scam: {
    run: "Comprobar",
    pasteFirst: "Pega primero el texto de la oferta.",
    fromJob: "Hemos pegado el anuncio de «{title}». La comprobación se hace en tu navegador y no se guarda nada.",
    found: "Encontrado:",
    signals: "Lo que encontramos",
    jobMissing: "Esta oferta ya no está disponible; pega el anuncio para comprobarlo.",
    count: { one: "1 aviso", other: "{n} avisos", none: "sin avisos" },
  },
  review: {
    intro: "Una persona del equipo de SOJI lee tu CV o una candidatura y escribe qué cambiar. La respuesta aparece aquí y te avisamos en la campana.",
    request: "Pedir una revisión",
    cvNeeded: "Crea primero una versión del CV.",
    urlInvalid: "Usa un enlace que empiece por https://",
    unavailableTitle: "La revisión humana viene con Pro+ o con un paquete suelto",
    unavailableMeta: "Mira lo que está disponible en tu plan.",
    response: "Respuesta",
  },
  academy: {
    home: "Volver a Hoy",
  },
  feedback: {
    back: "Ofertas",
    readOnly: "Tu plan puede ver este feedback pero no cambiarlo.",
    confirmNeeded: "Confirma que te has candidatado.",
    minimumInvalid: "Escribe un número entero de 1 a 100 000.",
    currencyInvalid: "Usa un código de 3 letras, por ejemplo EUR.",
    saved: "Feedback guardado.",
    error: "No se guardó. Inténtalo de nuevo.",
    none: "Sin vínculo",
    issue: "Qué falla",
  },
};

export const PAGES_C_V2_COPY: Record<AppLocale, C> = { en, pt, es };
export type PagesCV2Copy = C;

/** "{n} de {total}" → values. */
export function fillC(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
