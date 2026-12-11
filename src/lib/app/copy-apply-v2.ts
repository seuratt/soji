import type { AppLocale } from "./copy";

/**
 * "Candidatar" flow (APP-552): the panel's button, the dialog (choose a CV → preparing → review → listing or e-mail), the
 * "Já te candidataste?" question and the Hoje reminder. Honest copy (R8): SOJI never submits an application; the listing
 * (or the person's own e-mail app) is always the last step. Parity tested in copy.test.ts.
 */
type C = {
  cta: string;
  /** Under the button while a preparation runs / is ready. */
  preparingCaption: string;
  reviewCaption: string;
  reviewCaptionMessage: string;
  appliedView: string;
  dialog: { title: string; close: string; back: string };
  choose: {
    question: string;
    ai: string;
    aiDesc: string;
    existing: string;
    existingDesc: string;
    lockedTrial: string;
    lockedPro: string;
    trialCta: string;
    trialNote: string;
    proCta: string;
    retry: string;
    check: string;
    next: string;
  };
  existing: {
    label: string;
    best: string;
    file: string;
    meta: string;
    none: string;
    noneLink: string;
    aiMessage: string;
    aiMessageDesc: string;
    aiMessageFile: string;
    aiMessageTaken: string;
    continue: string;
    prepare: string;
  };
  progress: {
    title: string;
    queued: string;
    running: string;
    runningMessage: string;
    ready: string;
    done: string;
    active: string;
    todo: string;
    note: string;
    failed: string;
  };
  review: {
    title: string;
    using: string;
    noCv: string;
    download: string;
    openListing: string;
    listingNote: string;
    noLink: string;
    markApplied: string;
  };
  email: {
    to: string;
    subject: string;
    step1: string;
    step1Own: string;
    step2: string;
    download: string;
    open: string;
    note: string;
    noteLong: string;
    noteNoMessage: string;
    orEmail: string;
  };
  ask: { question: string; yes: string; no: string; yesToast: string; yesToastFile: string; yesToastPlain: string; undone: string; noToast: string };
  today: { title: string; meta: string; applied: string; drop: string; open: string; appliedToast: string; dropToast: string; undone: string };
  consent: { short: string; manage: string; title: string; given: string; none: string; withdraw: string; withdrawn: string; restored: string };
  error: string;
};

export const APPLY_V2_COPY: Record<AppLocale, C> = {
  en: {
    cta: "Apply",
    preparingCaption: "The AI is preparing it. You can close this and come back.",
    reviewCaption: "Your CV and message are ready to review",
    reviewCaptionMessage: "Your message is ready to review",
    appliedView: "View in Applications",
    dialog: { title: "Apply", close: "Close", back: "Choose another CV" },
    choose: {
      question: "Which CV do you apply with?",
      ai: "A CV tailored to this role",
      aiDesc: "The AI adjusts your CV and writes a message, using only what your CV says.",
      existing: "A CV you already have",
      existingDesc: "No AI. Pick the CV and go to the listing.",
      lockedTrial: "With Pro · 7 days free, no card",
      lockedPro: "With Pro",
      trialCta: "Start 7 days free",
      trialNote: "Uses your free week: 7 days, no card, 1 preparation included. It starts when you press the button.",
      proCta: "See Pro",
      retry: "The last attempt failed and did not count towards your limit.",
      check: "Check the conditions in the ad before you apply.",
      next: "Continue",
    },
    existing: {
      label: "Your CVs",
      best: "Suggested",
      file: "Imported",
      meta: "{source} · {date}",
      none: "You have no CV in the App yet. You can still apply with the CV on your device.",
      noneLink: "Import it in Profile",
      aiMessage: "Also write the message with AI",
      aiMessageDesc: "Uses 1 preparation",
      aiMessageFile: "For the AI message, pick a CV made in the App.",
      aiMessageTaken: "This role already has a preparation. Open it with “A CV tailored to this role”.",
      continue: "Continue",
      prepare: "Prepare the message",
    },
    progress: {
      title: "Preparing your application",
      queued: "Request received",
      running: "The AI reads the role and tailors your CV and message",
      runningMessage: "The AI reads the role and writes your message",
      ready: "Ready to review",
      done: "done",
      active: "in progress",
      todo: "next",
      note: "You can close this window. We let you know in the bell and by e-mail when it is ready.",
      failed: "We could not prepare it. It did not count towards your limit.",
    },
    review: {
      title: "Review and apply",
      using: "You apply with: {cv}",
      noCv: "The CV on your device",
      download: "Download",
      openListing: "Open the listing",
      listingNote: "The listing opens in a new tab. You apply there; SOJI only keeps the record.",
      noLink: "This listing has no link to apply. Look for the role on {company}'s website.",
      markApplied: "I applied",
    },
    email: {
      to: "To: {email}",
      subject: "Application: {title}",
      step1: "1. Download your CV as a PDF",
      step1Own: "1. Have your CV file ready to attach",
      step2: "2. Open the e-mail, attach your CV and send it",
      download: "Download CV (PDF)",
      open: "Prepare e-mail",
      note: "This ad also accepts applications by e-mail. The e-mail opens in your mail app with the subject and the message; attach the CV yourself. SOJI never sends anything.",
      noteLong: "This ad also accepts applications by e-mail. The e-mail opens with the subject; the message is too long for the link, so copy it above and paste it. Attach the CV yourself. SOJI never sends anything.",
      noteNoMessage: "This ad also accepts applications by e-mail. The e-mail opens in your mail app with the subject; write your message and attach the CV. SOJI never sends anything.",
      orEmail: "Or send by e-mail",
    },
    ask: {
      question: "Did you apply to {title}?",
      yes: "Yes, I applied",
      no: "Not yet",
      yesToast: "Marked as applied, with the CV you used",
      yesToastFile: "Marked as applied, with your imported CV",
      yesToastPlain: "Marked as applied",
      undone: "Back to Saved",
      noToast: "OK. It will be in Today in 2 days.",
    },
    today: {
      title: "Do you still want to apply to {title}?",
      meta: "{company} · you opened the listing {n} days ago",
      applied: "I applied",
      drop: "Not anymore",
      open: "Open",
      appliedToast: "Marked as applied",
      dropToast: "Marked as withdrawn",
      undone: "Back to Saved",
    },
    consent: {
      short: "Your data goes to our AI provider (Anthropic) only to prepare this ·",
      manage: "Manage in Settings",
      title: "AI in applications",
      given: "On {date} you agreed that your CV text (without contact details) and the job ad go to our AI provider (Anthropic), only to prepare your applications.",
      none: "You have not agreed yet. We ask the first time you prepare an application with AI.",
      withdraw: "Withdraw consent",
      withdrawn: "Consent withdrawn. We ask again the next time you use AI.",
      restored: "Consent restored",
    },
    error: "Could not save. Try again.",
  },
  pt: {
    cta: "Candidatar",
    preparingCaption: "A IA está a preparar. Podes fechar e voltar depois.",
    reviewCaption: "O teu CV e a mensagem estão prontos para rever",
    reviewCaptionMessage: "A tua mensagem está pronta para rever",
    appliedView: "Ver em Candidaturas",
    dialog: { title: "Candidatar", close: "Fechar", back: "Escolher outro CV" },
    choose: {
      question: "Com que CV te candidatas?",
      ai: "CV personalizado para esta vaga",
      aiDesc: "A IA ajusta o teu CV e escreve uma mensagem, só com o que o teu CV diz.",
      existing: "Um CV que já tens",
      existingDesc: "Sem IA. Escolhes o CV e vais ao anúncio.",
      lockedTrial: "Com o Pro · 7 dias grátis, sem cartão",
      lockedPro: "Com o Pro",
      trialCta: "Começar 7 dias grátis",
      trialNote: "Usa a tua semana grátis: 7 dias, sem cartão, 1 preparação incluída. Só começa quando carregares no botão.",
      proCta: "Ver o Pro",
      retry: "A última tentativa falhou e não contou para o teu limite.",
      check: "Confirma as condições do anúncio antes de te candidatares.",
      next: "Continuar",
    },
    existing: {
      label: "Os teus CVs",
      best: "Sugerido",
      file: "Importado",
      meta: "{source} · {date}",
      none: "Ainda não tens um CV na App. Podes candidatar-te na mesma com o CV que tens no teu dispositivo.",
      noneLink: "Importar no Perfil",
      aiMessage: "Escrever também a mensagem com IA",
      aiMessageDesc: "Gasta 1 preparação",
      aiMessageFile: "Para a mensagem com IA, escolhe um CV feito na App.",
      aiMessageTaken: "Esta vaga já tem uma preparação. Abre-a em “CV personalizado para esta vaga”.",
      continue: "Continuar",
      prepare: "Preparar a mensagem",
    },
    progress: {
      title: "A preparar a tua candidatura",
      queued: "Pedido recebido",
      running: "A IA lê a vaga e ajusta o teu CV e a mensagem",
      runningMessage: "A IA lê a vaga e escreve a tua mensagem",
      ready: "Pronto para rever",
      done: "feito",
      active: "em curso",
      todo: "a seguir",
      note: "Podes fechar esta janela. Avisamos-te no sino e por email quando estiver pronto.",
      failed: "Não foi possível preparar. Não contou para o teu limite.",
    },
    review: {
      title: "Rever e candidatar",
      using: "Candidatas-te com: {cv}",
      noCv: "O CV do teu dispositivo",
      download: "Descarregar",
      openListing: "Abrir anúncio",
      listingNote: "O anúncio abre noutro separador. A candidatura faz-se lá; a SOJI só guarda o registo.",
      noLink: "Este anúncio não tem uma ligação para te candidatares. Procura a vaga no site de {company}.",
      markApplied: "Já me candidatei",
    },
    email: {
      to: "Para: {email}",
      subject: "Candidatura: {title}",
      step1: "1. Descarrega o teu CV em PDF",
      step1Own: "1. Tem à mão o ficheiro do teu CV para anexar",
      step2: "2. Abre o email, anexa o teu CV e envia",
      download: "Descarregar CV (PDF)",
      open: "Preparar email",
      note: "Este anúncio também aceita candidaturas por email. O email abre na tua app de email com o assunto e a mensagem; o CV anexas tu. A SOJI nunca envia nada.",
      noteLong: "Este anúncio também aceita candidaturas por email. O email abre com o assunto; a mensagem é longa demais para a ligação, por isso copia-a acima e cola-a. O CV anexas tu. A SOJI nunca envia nada.",
      noteNoMessage: "Este anúncio também aceita candidaturas por email. O email abre na tua app de email com o assunto; escreves a mensagem e anexas o CV. A SOJI nunca envia nada.",
      orEmail: "Ou enviar por email",
    },
    ask: {
      question: "Já te candidataste a {title}?",
      yes: "Sim, candidatei-me",
      no: "Ainda não",
      yesToast: "Marcada como candidatada, com o CV que usaste",
      yesToastFile: "Marcada como candidatada, com o teu CV importado",
      yesToastPlain: "Marcada como candidatada",
      undone: "Voltou a Guardada",
      noToast: "Ok. Fica em Hoje daqui a 2 dias.",
    },
    today: {
      title: "Ainda te queres candidatar a {title}?",
      meta: "{company} · abriste o anúncio há {n} dias",
      applied: "Candidatei-me",
      drop: "Já não quero",
      open: "Abrir",
      appliedToast: "Marcada como candidatada",
      dropToast: "Marcada como Desisti",
      undone: "Voltou a Guardada",
    },
    consent: {
      short: "Os teus dados vão para o nosso fornecedor de IA (Anthropic) só para preparar isto ·",
      manage: "Gerir em Definições",
      title: "IA nas candidaturas",
      given: "A {date} aceitaste que o texto do teu CV (sem contactos) e o anúncio vão para o nosso fornecedor de IA (Anthropic), só para preparar as tuas candidaturas.",
      none: "Ainda não aceitaste. Perguntamos da primeira vez que preparares uma candidatura com IA.",
      withdraw: "Retirar consentimento",
      withdrawn: "Consentimento retirado. Perguntamos outra vez da próxima vez que usares a IA.",
      restored: "Consentimento reposto",
    },
    error: "Não foi possível guardar. Tenta outra vez.",
  },
  es: {
    cta: "Postularme",
    preparingCaption: "La IA lo está preparando. Puedes cerrar y volver después.",
    reviewCaption: "Tu CV y el mensaje están listos para revisar",
    reviewCaptionMessage: "Tu mensaje está listo para revisar",
    appliedView: "Ver en Candidaturas",
    dialog: { title: "Postularme", close: "Cerrar", back: "Elegir otro CV" },
    choose: {
      question: "¿Con qué CV te postulas?",
      ai: "CV personalizado para esta oferta",
      aiDesc: "La IA ajusta tu CV y escribe un mensaje, solo con lo que dice tu CV.",
      existing: "Un CV que ya tienes",
      existingDesc: "Sin IA. Eliges el CV y vas al anuncio.",
      lockedTrial: "Con Pro · 7 días gratis, sin tarjeta",
      lockedPro: "Con Pro",
      trialCta: "Empezar 7 días gratis",
      trialNote: "Usa tu semana gratis: 7 días, sin tarjeta, 1 preparación incluida. Empieza solo cuando pulses el botón.",
      proCta: "Ver Pro",
      retry: "El último intento falló y no contó para tu límite.",
      check: "Revisa las condiciones del anuncio antes de postularte.",
      next: "Continuar",
    },
    existing: {
      label: "Tus CV",
      best: "Sugerido",
      file: "Importado",
      meta: "{source} · {date}",
      none: "Aún no tienes un CV en la App. Puedes postularte igual con el CV de tu dispositivo.",
      noneLink: "Importarlo en Perfil",
      aiMessage: "Escribir también el mensaje con IA",
      aiMessageDesc: "Usa 1 preparación",
      aiMessageFile: "Para el mensaje con IA, elige un CV hecho en la App.",
      aiMessageTaken: "Esta oferta ya tiene una preparación. Ábrela en “CV personalizado para esta oferta”.",
      continue: "Continuar",
      prepare: "Preparar el mensaje",
    },
    progress: {
      title: "Preparando tu candidatura",
      queued: "Solicitud recibida",
      running: "La IA lee la oferta y ajusta tu CV y el mensaje",
      runningMessage: "La IA lee la oferta y escribe tu mensaje",
      ready: "Listo para revisar",
      done: "hecho",
      active: "en curso",
      todo: "siguiente",
      note: "Puedes cerrar esta ventana. Te avisamos en la campana y por correo cuando esté listo.",
      failed: "No pudimos prepararlo. No contó para tu límite.",
    },
    review: {
      title: "Revisar y postularme",
      using: "Te postulas con: {cv}",
      noCv: "El CV de tu dispositivo",
      download: "Descargar",
      openListing: "Abrir el anuncio",
      listingNote: "El anuncio se abre en otra pestaña. La candidatura se hace allí; SOJI solo guarda el registro.",
      noLink: "Este anuncio no tiene un enlace para postularte. Busca la oferta en la web de {company}.",
      markApplied: "Ya me postulé",
    },
    email: {
      to: "Para: {email}",
      subject: "Candidatura: {title}",
      step1: "1. Descarga tu CV en PDF",
      step1Own: "1. Ten a mano el archivo de tu CV para adjuntarlo",
      step2: "2. Abre el correo, adjunta tu CV y envíalo",
      download: "Descargar CV (PDF)",
      open: "Preparar correo",
      note: "Este anuncio también acepta candidaturas por correo. El correo se abre en tu app de correo con el asunto y el mensaje; el CV lo adjuntas tú. SOJI nunca envía nada.",
      noteLong: "Este anuncio también acepta candidaturas por correo. El correo se abre con el asunto; el mensaje es demasiado largo para el enlace, así que cópialo arriba y pégalo. El CV lo adjuntas tú. SOJI nunca envía nada.",
      noteNoMessage: "Este anuncio también acepta candidaturas por correo. El correo se abre en tu app de correo con el asunto; escribes el mensaje y adjuntas el CV. SOJI nunca envía nada.",
      orEmail: "O enviar por correo",
    },
    ask: {
      question: "¿Ya te postulaste a {title}?",
      yes: "Sí, me postulé",
      no: "Todavía no",
      yesToast: "Marcada como enviada, con el CV que usaste",
      yesToastFile: "Marcada como enviada, con tu CV importado",
      yesToastPlain: "Marcada como enviada",
      undone: "Volvió a Guardada",
      noToast: "Vale. Estará en Hoy dentro de 2 días.",
    },
    today: {
      title: "¿Aún quieres postularte a {title}?",
      meta: "{company} · abriste el anuncio hace {n} días",
      applied: "Me postulé",
      drop: "Ya no quiero",
      open: "Abrir",
      appliedToast: "Marcada como enviada",
      dropToast: "Marcada como retirada",
      undone: "Volvió a Guardada",
    },
    consent: {
      short: "Tus datos van a nuestro proveedor de IA (Anthropic) solo para preparar esto ·",
      manage: "Gestionar en Ajustes",
      title: "IA en las candidaturas",
      given: "El {date} aceptaste que el texto de tu CV (sin datos de contacto) y el anuncio vayan a nuestro proveedor de IA (Anthropic), solo para preparar tus candidaturas.",
      none: "Aún no lo has aceptado. Te lo preguntamos la primera vez que prepares una candidatura con IA.",
      withdraw: "Retirar el consentimiento",
      withdrawn: "Consentimiento retirado. Te lo preguntamos de nuevo la próxima vez que uses la IA.",
      restored: "Consentimiento restablecido",
    },
    error: "No se pudo guardar. Inténtalo de nuevo.",
  },
};

/**
 * Codex provider (Pedro, 2026-12-08) · the consent text naming Anthropic AND OpenAI (job-prep consent "2026-12-08"). Shown only
 * while the admin switch "ai_codex_consent" is on; off, APPLY_V2_COPY above is exactly the production text.
 */
const CODEX_CONSENT: Record<AppLocale, Pick<C["consent"], "short" | "given">> = {
  en: {
    short: "Your data goes to our AI providers (Anthropic and OpenAI) only to prepare this ·",
    given: "On {date} you agreed that your CV text (without contact details) and the job ad go to our AI providers (Anthropic and OpenAI), only to prepare your applications.",
  },
  pt: {
    short: "Os teus dados vão para os nossos fornecedores de IA (Anthropic e OpenAI) só para preparar isto ·",
    given: "A {date} aceitaste que o texto do teu CV (sem contactos) e o anúncio vão para os nossos fornecedores de IA (Anthropic e OpenAI), só para preparar as tuas candidaturas.",
  },
  es: {
    short: "Tus datos van a nuestros proveedores de IA (Anthropic y OpenAI) solo para preparar esto ·",
    given: "El {date} aceptaste que el texto de tu CV (sin datos de contacto) y el anuncio vayan a nuestros proveedores de IA (Anthropic y OpenAI), solo para preparar tus candidaturas.",
  },
};
/** The "Candidatar" copy for the switch state: on → the consent naming Anthropic and OpenAI; off → production. */
export function applyCopyFor(l: AppLocale, codexOn: boolean): C {
  const base = APPLY_V2_COPY[l];
  return codexOn ? { ...base, consent: { ...base.consent, ...CODEX_CONSENT[l] } } : base;
}
