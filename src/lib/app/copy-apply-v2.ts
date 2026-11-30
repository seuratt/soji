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
    step2: string;
    download: string;
    open: string;
    note: string;
    orListing: string;
  };
  ask: { question: string; yes: string; no: string; yesToast: string; undone: string; noToast: string };
  today: { title: string; meta: string; applied: string; drop: string; open: string; appliedToast: string; dropToast: string; undone: string };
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
      step2: "2. Open the e-mail, attach the PDF and send it",
      download: "Download CV (PDF)",
      open: "Prepare e-mail",
      note: "This ad asks for applications by e-mail. The e-mail opens in your mail app with the subject and the message; attach the PDF yourself. SOJI never sends anything.",
      orListing: "Or open the listing",
    },
    ask: {
      question: "Did you apply to {title}?",
      yes: "Yes, I applied",
      no: "Not yet",
      yesToast: "Marked as applied, with the CV you used",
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
      step2: "2. Abre o email, anexa o PDF e envia",
      download: "Descarregar CV (PDF)",
      open: "Preparar email",
      note: "Este anúncio pede candidaturas por email. O email abre na tua app de email com o assunto e a mensagem; o PDF anexas tu. A SOJI nunca envia nada.",
      orListing: "Ou abrir o anúncio",
    },
    ask: {
      question: "Já te candidataste a {title}?",
      yes: "Sim, candidatei-me",
      no: "Ainda não",
      yesToast: "Marcada como candidatada, com o CV que usaste",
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
      step2: "2. Abre el correo, adjunta el PDF y envíalo",
      download: "Descargar CV (PDF)",
      open: "Preparar correo",
      note: "Este anuncio pide candidaturas por correo. El correo se abre en tu app de correo con el asunto y el mensaje; el PDF lo adjuntas tú. SOJI nunca envía nada.",
      orListing: "O abrir el anuncio",
    },
    ask: {
      question: "¿Ya te postulaste a {title}?",
      yes: "Sí, me postulé",
      no: "Todavía no",
      yesToast: "Marcada como enviada, con el CV que usaste",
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
    error: "No se pudo guardar. Inténtalo de nuevo.",
  },
};
