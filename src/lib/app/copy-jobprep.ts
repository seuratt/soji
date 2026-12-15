import type { AppLocale } from "./copy";

/** "Prepare CV and message with AI" (audit 2026-11-25 step 4). Bell, e-mail, job panel and dialog. */
type C = {
  cta: string;
  left: string;
  leftTrial: string;
  none: string;
  noneTrial: string;
  /** "Partir de: O meu perfil" with an incomplete profile (Pedro 14/12). {list} = the missing parts. */
  gaps: { title: string; body: string; cta: string; parts: Record<"experience" | "bullets" | "summary" | "skills" | "education", string> };
  locked: { title: string; body: string; cta: string };
  notEligible: string;
  checkFirst: string;
  dialog: { title: string; body: string; cv: string; cvBase: string; note: string; notePlaceholder: string; consent: string; consentNeeded: string; submit: string; cancel: string };
  queued: string;
  queuedBody: string;
  failed: string;
  retry: string;
  tab: { job: string; prep: string };
  cvTab: string;
  messageTab: string;
  copy: string;
  copied: string;
  pdf: string;
  word: string;
  edit: string;
  tips: string;
  markApplied: string;
  /** R3-M4 · shown with an AI result when contact details were removed from what was sent ({n} = how many). */
  redacted: { one: string; many: string };
  errors: Record<"disabled" | "paused" | "quota" | "not_found" | "not_eligible" | "contact_in_text" | "no_profile" | "invalid" | "signed_out" | "consent" | "no_cv", string>;
  ready: { bell: string; subject: string; heading: string; body: string; button: string };
  /** APP-552 · only the message (the person applies with their own CV). */
  readyMessage: { bell: string; subject: string; body: string };
  /** APP-556 (A4) · a full cover letter. */
  readyLetter: { bell: string; subject: string; body: string };
};

export const JOBPREP_COPY: Record<AppLocale, C> = {
  en: {
    cta: "Prepare CV and message with AI",
    left: "{n} of {limit} credits left ✦",
    leftTrial: "{n} of {limit} free credits left ✦",
    none: "You have used your {limit} credits. Buy more or wait for the renewal.",
    noneTrial: "You have used the AI preparation of your free week. With Pro you get 40 to 60 AI credits a month, depending on the plan.",
    gaps: { title: "Your profile is not complete yet.", body: "A CV made from it would miss {list}.", cta: "Complete my profile first", parts: { experience: "work experience", bullets: "what you did in each role", summary: "a headline or summary", skills: "at least 3 skills", education: "education" } },
    locked: { title: "A CV and a message for this role", body: "With Pro, the AI tailors your CV to the role and writes a short intro message, using only what your CV says. 40 to 60 AI credits a month, depending on the plan.", cta: "See Pro" },
    notEligible: "The ad rules you out, so we do not spend a preparation on it.",
    checkFirst: "Check the conditions above before you apply.",
    dialog: {
      title: "Prepare for this role",
      body: "The AI rewrites your headline, summary, skills and bullets for this role and writes a short message. It never adds employers, dates, numbers or skills you do not have. We let you know in the bell and by e-mail when it is ready.",
      cv: "Start from",
      cvBase: "My profile (new base CV)",
      note: "Anything to highlight? (optional)",
      notePlaceholder: "e.g. I used this tool daily in my last job",
      consent: "Your CV text and note (without your name or contact details) and the job ad are sent to our AI provider (Anthropic) only to prepare this.",
      consentNeeded: "Tick the box above to prepare.",
      submit: "Prepare",
      cancel: "Cancel",
    },
    queued: "Preparing your CV and message…",
    queuedBody: "You can close this; we let you know in the bell and by e-mail when it is ready.",
    failed: "We could not prepare this one. It did not count towards your limit.",
    retry: "Try again",
    tab: { job: "Role", prep: "Your preparation" },
    cvTab: "CV",
    messageTab: "Message",
    copy: "Copy",
    copied: "Copied",
    pdf: "PDF",
    word: "Word",
    edit: "Edit CV",
    tips: "Tips for this role",
    markApplied: "I applied",
    redacted: { one: "We removed 1 contact detail from the text sent to the AI.", many: "We removed {n} contact details from the text sent to the AI." },
    errors: {
      disabled: "AI preparation is not available yet.",
      quota: "No preparations left for now.",
      paused: "The AI is paused until the start of next month (or until the limit is reviewed); it does not use your allowance.",
      not_found: "This role is no longer open.",
      not_eligible: "The ad rules you out for this role.",
      contact_in_text: "Your CV or note has your name or contact details inside the text (e-mail, phone, link, address). Move them to the profile fields and try again.",
      no_profile: "Add your experience to your profile first.",
      no_cv: "Upload your CV or create it with us first: the AI only works from your own CV.",
      invalid: "Something is missing. Try again.",
      signed_out: "Sign in again.",
      consent: "Tick the box about the AI provider to prepare.",
    },
    ready: {
      bell: "Your CV and message are ready",
      subject: "Ready: your CV and message for {title}",
      heading: "Your application is ready",
      body: "We tailored your CV and wrote an intro message for {title} at {company}.\n\nOpen it, check it, and apply.",
      button: "Open my preparation",
    },
    readyMessage: { bell: "Your message is ready", subject: "Ready: your message for {title}", body: "We wrote an intro message for {title} at {company}, to send with your CV.\n\nOpen it, check it, and apply." },
    readyLetter: { bell: "Your cover letter is ready", subject: "Ready: your cover letter for {title}", body: "We wrote a full cover letter for {title} at {company}, using only what your CV says.\n\nOpen it, check it, and apply." },
  },
  pt: {
    cta: "Preparar CV e mensagem com IA",
    left: "Restam {n} de {limit} créditos ✦",
    leftTrial: "Restam {n} de {limit} créditos grátis ✦",
    none: "Já usaste os teus {limit} créditos. Compra mais ou espera pela renovação.",
    noneTrial: "Já usaste a preparação de IA da semana grátis. Com o Pro tens 40 a 60 créditos IA por mês, conforme o plano.",
    gaps: { title: "O teu perfil ainda não está completo.", body: "Um CV feito a partir dele ficava sem {list}.", cta: "Completar o perfil primeiro", parts: { experience: "experiência profissional", bullets: "o que fizeste em cada função", summary: "título ou resumo", skills: "pelo menos 3 competências", education: "formação" } },
    locked: { title: "Um CV e uma mensagem para esta vaga", body: "Com o Pro, a IA ajusta o teu CV à vaga e escreve uma mensagem de apresentação curta, só com o que o teu CV diz. 40 a 60 créditos IA por mês, conforme o plano.", cta: "Ver Pro" },
    notEligible: "O anúncio exclui-te, por isso não gastamos uma preparação nesta vaga.",
    checkFirst: "Confirma as condições acima antes de te candidatares.",
    dialog: {
      title: "Preparar para esta vaga",
      body: "A IA reescreve o título, o resumo, as competências e os pontos do teu CV para esta vaga e escreve uma mensagem curta. Nunca junta empresas, datas, números ou competências que não tens. Avisamos-te no sino e por email quando estiver pronto.",
      cv: "Partir de",
      cvBase: "O meu perfil (novo CV base)",
      note: "Queres destacar alguma coisa? (opcional)",
      notePlaceholder: "ex.: usei esta ferramenta todos os dias no último trabalho",
      consent: "O texto do teu CV e a nota (sem o teu nome nem contactos) e o anúncio vão para o nosso fornecedor de IA (Anthropic) só para preparar isto.",
      consentNeeded: "Marca a caixa acima para preparar.",
      submit: "Preparar",
      cancel: "Cancelar",
    },
    queued: "A preparar o teu CV e a mensagem…",
    queuedBody: "Podes fechar; avisamos-te no sino e por email quando estiver pronto.",
    failed: "Não conseguimos preparar esta. Não contou para o teu limite.",
    retry: "Tentar outra vez",
    tab: { job: "Vaga", prep: "A tua preparação" },
    cvTab: "CV",
    messageTab: "Mensagem",
    copy: "Copiar",
    copied: "Copiado",
    pdf: "PDF",
    word: "Word",
    edit: "Editar CV",
    tips: "Dicas para esta vaga",
    markApplied: "Já me candidatei",
    redacted: { one: "Removemos 1 contacto do texto enviado à IA.", many: "Removemos {n} contactos do texto enviado à IA." },
    errors: {
      disabled: "A preparação com IA ainda não está disponível.",
      quota: "Não tens preparações disponíveis agora.",
      paused: "A IA está em pausa até ao início do próximo mês (ou até o limite ser revisto); não gasta o teu limite.",
      not_found: "Esta vaga já não está aberta.",
      not_eligible: "O anúncio exclui-te desta vaga.",
      contact_in_text: "O teu CV ou a nota tem o teu nome ou contactos dentro do texto (email, telefone, link, morada). Passa-os para os campos do perfil e tenta outra vez.",
      no_profile: "Junta primeiro a tua experiência ao perfil.",
      no_cv: "Carrega o teu CV ou cria-o connosco primeiro: a IA só trabalha a partir do teu CV.",
      invalid: "Falta alguma coisa. Tenta outra vez.",
      signed_out: "Entra outra vez.",
      consent: "Marca a caixa sobre o fornecedor de IA para preparar.",
    },
    ready: {
      bell: "O teu CV e a mensagem estão prontos",
      subject: "Pronto: o teu CV e a mensagem para {title}",
      heading: "A tua candidatura está pronta",
      body: "Ajustámos o teu CV e escrevemos uma mensagem de apresentação para {title} na {company}.\n\nAbre, revê e candidata-te.",
      button: "Abrir a minha preparação",
    },
    readyMessage: { bell: "A tua mensagem está pronta", subject: "Pronta: a tua mensagem para {title}", body: "Escrevemos uma mensagem de apresentação para {title} na {company}, para enviares com o teu CV.\n\nAbre, revê e candidata-te." },
    readyLetter: { bell: "A tua carta de apresentação está pronta", subject: "Pronta: a tua carta para {title}", body: "Escrevemos uma carta de apresentação completa para {title} na {company}, só com o que o teu CV diz.\n\nAbre, revê e candidata-te." },
  },
  es: {
    cta: "Preparar CV y mensaje con IA",
    left: "Te quedan {n} de {limit} créditos ✦",
    leftTrial: "Te quedan {n} de {limit} créditos gratis ✦",
    none: "Ya usaste tus {limit} créditos. Compra más o espera a la renovación.",
    noneTrial: "Ya usaste la preparación de IA de la semana gratis. Con Pro tienes 40 a 60 créditos IA al mes, según el plan.",
    gaps: { title: "Tu perfil aún no está completo.", body: "Un CV hecho a partir de él quedaría sin {list}.", cta: "Completar el perfil primero", parts: { experience: "experiencia laboral", bullets: "lo que hiciste en cada puesto", summary: "titular o resumen", skills: "al menos 3 habilidades", education: "formación" } },
    locked: { title: "Un CV y un mensaje para esta oferta", body: "Con Pro, la IA adapta tu CV a la oferta y escribe un mensaje de presentación corto, solo con lo que dice tu CV. 40 a 60 créditos IA al mes, según el plan.", cta: "Ver Pro" },
    notEligible: "El anuncio te excluye, así que no gastamos una preparación en esta oferta.",
    checkFirst: "Revisa las condiciones de arriba antes de presentarte.",
    dialog: {
      title: "Preparar para esta oferta",
      body: "La IA reescribe el titular, el resumen, las habilidades y los puntos de tu CV para esta oferta y escribe un mensaje corto. Nunca añade empresas, fechas, números ni habilidades que no tienes. Te avisamos en la campana y por correo cuando esté listo.",
      cv: "Partir de",
      cvBase: "Mi perfil (nuevo CV base)",
      note: "¿Algo que destacar? (opcional)",
      notePlaceholder: "p. ej.: usé esta herramienta a diario en mi último trabajo",
      consent: "El texto de tu CV y la nota (sin tu nombre ni contactos) y el anuncio van a nuestro proveedor de IA (Anthropic) solo para prepararlo.",
      consentNeeded: "Marca la casilla de arriba para preparar.",
      submit: "Preparar",
      cancel: "Cancelar",
    },
    queued: "Preparando tu CV y el mensaje…",
    queuedBody: "Puedes cerrar; te avisamos en la campana y por correo cuando esté listo.",
    failed: "No pudimos preparar esta. No contó para tu límite.",
    retry: "Intentar de nuevo",
    tab: { job: "Oferta", prep: "Tu preparación" },
    cvTab: "CV",
    messageTab: "Mensaje",
    copy: "Copiar",
    copied: "Copiado",
    pdf: "PDF",
    word: "Word",
    edit: "Editar CV",
    tips: "Consejos para esta oferta",
    markApplied: "Ya me presenté",
    redacted: { one: "Quitamos 1 dato de contacto del texto enviado a la IA.", many: "Quitamos {n} datos de contacto del texto enviado a la IA." },
    errors: {
      disabled: "La preparación con IA aún no está disponible.",
      quota: "No te quedan preparaciones ahora.",
      paused: "La IA está en pausa hasta el inicio del próximo mes (o hasta que se revise el límite); no gasta tu límite.",
      not_found: "Esta oferta ya no está abierta.",
      not_eligible: "El anuncio te excluye de esta oferta.",
      contact_in_text: "Tu CV o la nota tiene tu nombre o contactos dentro del texto (correo, teléfono, enlace, dirección). Pásalos a los campos del perfil e inténtalo de nuevo.",
      no_profile: "Añade primero tu experiencia al perfil.",
      no_cv: "Sube tu CV o créalo con nosotros primero: la IA solo trabaja a partir de tu CV.",
      invalid: "Falta algo. Inténtalo de nuevo.",
      signed_out: "Vuelve a entrar.",
      consent: "Marca la casilla sobre el proveedor de IA para preparar.",
    },
    ready: {
      bell: "Tu CV y el mensaje están listos",
      subject: "Listo: tu CV y el mensaje para {title}",
      heading: "Tu candidatura está lista",
      body: "Adaptamos tu CV y escribimos un mensaje de presentación para {title} en {company}.\n\nÁbrelo, revísalo y preséntate.",
      button: "Abrir mi preparación",
    },
    readyMessage: { bell: "Tu mensaje está listo", subject: "Listo: tu mensaje para {title}", body: "Escribimos un mensaje de presentación para {title} en {company}, para enviarlo con tu CV.\n\nÁbrelo, revísalo y preséntate." },
    readyLetter: { bell: "Tu carta de presentación está lista", subject: "Lista: tu carta para {title}", body: "Escribimos una carta de presentación completa para {title} en {company}, solo con lo que dice tu CV.\n\nÁbrela, revísala y preséntate." },
  },
};

/** R3-M4 · "Removemos N contactos do texto enviado à IA." for an AI result (null when nothing was removed). */
export function redactedLine(l: AppLocale, n: number | null | undefined): string | null {
  if (!n || n < 1) return null;
  const c = JOBPREP_COPY[l].redacted;
  return n === 1 ? c.one : c.many.replace("{n}", String(n));
}

/**
 * Codex provider (Pedro, 2026-12-08) · the consent text naming Anthropic AND OpenAI (job-prep consent "2026-12-08"). Shown only
 * while the admin switch "ai_codex_consent" is on; off, JOBPREP_COPY above is exactly the production text.
 */
const CODEX_CONSENT: Record<AppLocale, { dialog: string; error: string }> = {
  en: {
    dialog: "Your CV text and note (without your name or contact details) and the job ad are sent to our AI providers (Anthropic and OpenAI) only to prepare this.",
    error: "Tick the box about the AI providers to prepare.",
  },
  pt: {
    dialog: "O texto do teu CV e a nota (sem o teu nome nem contactos) e o anúncio vão para os nossos fornecedores de IA (Anthropic e OpenAI) só para preparar isto.",
    error: "Marca a caixa sobre os fornecedores de IA para preparar.",
  },
  es: {
    dialog: "El texto de tu CV y la nota (sin tu nombre ni contactos) y el anuncio van a nuestros proveedores de IA (Anthropic y OpenAI) solo para prepararlo.",
    error: "Marca la casilla sobre los proveedores de IA para preparar.",
  },
};
/** The job-prep copy for the switch state: on → the consent naming Anthropic and OpenAI; off → production. */
export function jobPrepCopyFor(l: AppLocale, codexOn: boolean): C {
  const base = JOBPREP_COPY[l];
  if (!codexOn) return base;
  return { ...base, dialog: { ...base.dialog, consent: CODEX_CONSENT[l].dialog }, errors: { ...base.errors, consent: CODEX_CONSENT[l].error } };
}
