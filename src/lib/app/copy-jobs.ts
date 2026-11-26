import type { AppLocale } from "./copy";

/** Jobs feed + eligibility + alerts copy (APP-080/081). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  search: string;
  filter: { all: string; ok: string; check: string; no: string; new: string; match: string; tech: string; prepared: string };
  source: { tech: string };
  prep: { ready: string; running: string };
  fitWord: { high: string; good: string; fair: string };
  hideNo: string;
  more: string;
  count: string;
  freeNote: string;
  freeCta: string;
  noProfile: string;
  empty: { title: string; body: string; cta: string };
  none: string;
  isNew: string;
  /** SOJI Pro early access badge; {date} = day the job goes public on the site. */
  early: string;
  fit: string;
  pay: string;
  applied: string;
  save: string;
  saved: string;
  open: string;
  onBoard: string;
  panel: { close: string; about: string; readMore: string; readLess: string; applyExternal: string; loading: string; gone: string; verified: string; notVerified: string; remote: string };
  proGate: { title: string; body: string; points: string[]; perDay: string; terms: string; primary: string; continue: string; hideToday: string };
  elig: {
    title: string;
    ok: string;
    check: string;
    no: string;
    worldwide: string;
    countryOk: string;
    countryNo: string;
    countryUnknown: string;
    languageOk: string;
    languageMissing: string;
    rulesExcluded: string;
    signupNo: string;
    payoutNo: string;
    notes: string;
    note: { authorization: string; signup: string; payment: string };
    excerpt: string;
    disclaimer: string;
    disclaimerEmployer: string;
  };
  alerts: { label: string; DAILY: string; WEEKLY: string; OFF: string; saved: string; hint: string };
  mail: { subject: string; heading: string; body: string; button: string; notify: string };
  locked: { title: string; body: string; cta: string; note: string };
};

export const JOBS_COPY: Record<AppLocale, C> = {
  en: {
    title: "Jobs",
    intro: "Remote roles on SOJI and at tech companies and startups. Open one to see it and prepare your CV and message with AI.",
    search: "Search title or company…",
    filter: { all: "All", ok: "You can apply", check: "Check first", no: "Not eligible", new: "New this week", match: "For you", tech: "Tech & Startups", prepared: "Prepared" },
    prep: { ready: "CV + message ready", running: "Preparing…" },
    fitWord: { high: "Strong fit", good: "Good fit", fair: "Partial fit" },
    source: { tech: "Tech & Startups" },
    hideNo: "Hide the ones I cannot apply to",
    more: "Show more ({n} left)",
    count: "{n} open roles",
    freeNote: "With Pro, the roles that fit your profile come first, with a score and whether you can apply.",
    freeCta: "See plan",
    noProfile: "Add your target roles in your profile to see which ones fit you.",
    empty: { title: "Your profile has no target roles yet.", body: "Pick the kinds of work you want and we show the roles that fit.", cta: "Complete my profile" },
    none: "No open role fits these filters right now.",
    isNew: "New",
    early: "Early · public on {date}",
    fit: "fit",
    pay: "{min}–{max} {cur}/h",
    applied: "I applied",
    save: "Save",
    saved: "On your board",
    open: "View job",
    onBoard: "On your board: {status}",
    panel: { close: "Close", about: "About the role", readMore: "Read all", readLess: "Show less", applyExternal: "Open the listing", loading: "Loading the role…", gone: "This role is no longer open.", verified: "Checked on {date}", notVerified: "Not checked yet", remote: "Remote" },
    proGate: { title: "Want SOJI to prepare this application?", body: "With SOJI Pro, SOJI tailors your CV and writes the cover message for “{job}”, using only what your CV says. You review it and send it.", points: ["CV and message prepared for each role you pick · 10 a week", "The 10 roles that fit you best, every Monday", "Reminders, interview practice and earnings"], perDay: "≈ {price} a day", terms: "7 days free, then {month}/month. Cancel any time.", primary: "Prepare this application", continue: "Continue to the application", hideToday: "Don’t show again today" },
    elig: {
      title: "Can I apply?",
      ok: "You can apply",
      check: "Check first",
      no: "Not eligible",
      worldwide: "Open to every country.",
      countryOk: "Your country ({country}) is accepted.",
      countryNo: "Only for: {countries}.",
      countryUnknown: "Add your country to your profile to know for sure.",
      languageOk: "You have the language this role asks for ({language}).",
      languageMissing: "The role asks for {language}, which is not in your profile.",
      rulesExcluded: "The platform's rules exclude {country}.",
      signupNo: "The platform only accepts sign-ups from {countries}.",
      payoutNo: "The platform only pays to {countries}.",
      notes: "Confirm on the platform",
      note: { authorization: "work permit", signup: "sign-up from your country", payment: "how you get paid" },
      excerpt: "From the ad",
      disclaimer: "Based on what the ad says. The platform makes the final decision.",
      disclaimerEmployer: "Based on what the ad says. The company makes the final decision.",
    },
    alerts: { label: "Job alerts", DAILY: "Daily", WEEKLY: "Weekly", OFF: "Off", saved: "Alerts updated", hint: "New matching roles by e-mail." },
    mail: { subject: "{n} new roles that fit your profile", heading: "New roles for you", body: "These roles were published since your last alert and fit your profile:\n\n{list}\n\nCheck “Can I apply?” on each one before applying.", button: "See all in SOJI", notify: "{n} new roles fit your profile" },
    locked: { title: "See the jobs that fit you", body: "Roles matched to your profile, with what each ad says about who can apply, and alerts by e-mail. The jobs stay open on the site; Pro picks the ones for you and tells you if you can apply.", cta: "Start 7 days free", note: "No card needed. Then €19/month." },
  },
  pt: {
    title: "Vagas",
    intro: "Vagas remotas da SOJI e de empresas tech e startups. Abre uma para a ver e preparar o CV e a mensagem com IA.",
    search: "Procurar título ou empresa…",
    filter: { all: "Todas", ok: "Podes candidatar-te", check: "Confirma primeiro", no: "Não elegível", new: "Novas esta semana", match: "Para ti", tech: "Tech & Startups", prepared: "Preparadas" },
    prep: { ready: "CV + mensagem prontos", running: "A preparar…" },
    fitWord: { high: "Muito compatível", good: "Compatível", fair: "Em parte" },
    source: { tech: "Tech & Startups" },
    hideNo: "Esconder as que não posso",
    more: "Ver mais (faltam {n})",
    count: "{n} vagas abertas",
    freeNote: "Com o Pro, as vagas que servem ao teu perfil aparecem primeiro, com pontuação e se te podes candidatar.",
    freeCta: "Ver plano",
    noProfile: "Acrescenta as funções que procuras no perfil para veres quais te servem.",
    empty: { title: "O teu perfil ainda não tem funções alvo.", body: "Escolhe os tipos de trabalho que queres e mostramos as vagas que servem.", cta: "Completar o perfil" },
    none: "Nenhuma vaga aberta serve a estes filtros neste momento.",
    isNew: "Nova",
    early: "Antecipada · pública a {date}",
    fit: "compatibilidade",
    pay: "{min}–{max} {cur}/h",
    applied: "Candidatei-me",
    save: "Guardar",
    saved: "No teu painel",
    open: "Ver vaga",
    onBoard: "No teu painel: {status}",
    panel: { close: "Fechar", about: "Sobre a vaga", readMore: "Ler tudo", readLess: "Mostrar menos", applyExternal: "Abrir anúncio", loading: "A carregar a vaga…", gone: "Esta vaga já não está aberta.", verified: "Verificada a {date}", notVerified: "Ainda não verificada", remote: "Remoto" },
    proGate: { title: "Queres que a SOJI prepare esta candidatura?", body: "Com o SOJI Pro, a SOJI ajusta o teu CV e escreve a mensagem de apresentação para «{job}», só com o que o teu CV diz. Tu revês e envias.", points: ["CV e mensagem preparados para cada vaga que escolhes · 10 por semana", "As 10 vagas que mais te servem, todas as segundas", "Lembretes, treino de entrevistas e ganhos"], perDay: "≈ {price} por dia", terms: "7 dias grátis, depois {month}/mês. Cancelas quando quiseres.", primary: "Preparar esta candidatura", continue: "Continuar para a candidatura", hideToday: "Não mostrar hoje" },
    elig: {
      title: "Posso candidatar-me?",
      ok: "Podes candidatar-te",
      check: "Confirma primeiro",
      no: "Não elegível",
      worldwide: "Aberta a todos os países.",
      countryOk: "O teu país ({country}) é aceite.",
      countryNo: "Só para: {countries}.",
      countryUnknown: "Junta o teu país ao perfil para saberes ao certo.",
      languageOk: "Tens a língua que a vaga pede ({language}).",
      languageMissing: "A vaga pede {language}, que não está no teu perfil.",
      rulesExcluded: "As regras da plataforma excluem {country}.",
      signupNo: "A plataforma só aceita inscrições de {countries}.",
      payoutNo: "A plataforma só paga para {countries}.",
      notes: "Confirma na plataforma",
      note: { authorization: "autorização de trabalho", signup: "inscrição a partir do teu país", payment: "como recebes" },
      excerpt: "Do anúncio",
      disclaimer: "Com base no que o anúncio diz. A decisão final é da plataforma.",
      disclaimerEmployer: "Com base no que o anúncio diz. A decisão final é da empresa.",
    },
    alerts: { label: "Alertas de vagas", DAILY: "Diários", WEEKLY: "Semanais", OFF: "Desligados", saved: "Alertas atualizados", hint: "Vagas novas que servem ao teu perfil, por e-mail." },
    mail: { subject: "{n} vagas novas que servem ao teu perfil", heading: "Vagas novas para ti", body: "Estas vagas foram publicadas desde o último alerta e servem ao teu perfil:\n\n{list}\n\nConfirma o “Posso candidatar-me?” de cada uma antes de te candidatares.", button: "Ver todas na SOJI", notify: "{n} vagas novas servem ao teu perfil" },
    locked: { title: "Vê as vagas que te servem", body: "Vagas escolhidas para o teu perfil, com o que cada anúncio diz sobre quem se pode candidatar, e alertas por e-mail. As vagas continuam abertas no site; o Pro escolhe as que servem a ti e diz-te se podes candidatar-te.", cta: "Experimentar 7 dias grátis", note: "Sem cartão. Depois 19 €/mês." },
  },
  es: {
    title: "Ofertas",
    intro: "Ofertas remotas de SOJI y de empresas tech y startups. Abre una para verla y preparar el CV y el mensaje con IA.",
    search: "Buscar título o empresa…",
    filter: { all: "Todas", ok: "Puedes presentarte", check: "Revisa primero", no: "No elegible", new: "Nuevas esta semana", match: "Para ti", tech: "Tech & Startups", prepared: "Preparadas" },
    prep: { ready: "CV + mensaje listos", running: "Preparando…" },
    fitWord: { high: "Muy compatible", good: "Compatible", fair: "En parte" },
    source: { tech: "Tech & Startups" },
    hideNo: "Ocultar las que no puedo",
    more: "Ver más (quedan {n})",
    count: "{n} ofertas abiertas",
    freeNote: "Con Pro, las ofertas que encajan con tu perfil salen primero, con puntuación y si puedes presentarte.",
    freeCta: "Ver plan",
    noProfile: "Añade en tu perfil los puestos que buscas para ver cuáles encajan.",
    empty: { title: "Tu perfil aún no tiene puestos objetivo.", body: "Elige los tipos de trabajo que quieres y te mostramos las ofertas que encajan.", cta: "Completar mi perfil" },
    none: "Ninguna oferta abierta encaja con estos filtros ahora.",
    isNew: "Nueva",
    early: "Anticipada · pública el {date}",
    fit: "encaje",
    pay: "{min}–{max} {cur}/h",
    applied: "Me presenté",
    save: "Guardar",
    saved: "En tu panel",
    open: "Ver oferta",
    onBoard: "En tu panel: {status}",
    panel: { close: "Cerrar", about: "Sobre la oferta", readMore: "Leer todo", readLess: "Mostrar menos", applyExternal: "Abrir el anuncio", loading: "Cargando la oferta…", gone: "Esta oferta ya no está abierta.", verified: "Verificada el {date}", notVerified: "Aún sin verificar", remote: "Remoto" },
    proGate: { title: "¿Quieres que SOJI prepare esta candidatura?", body: "Con SOJI Pro, SOJI adapta tu CV y escribe el mensaje de presentación para «{job}», solo con lo que dice tu CV. Tú lo revisas y lo envías.", points: ["CV y mensaje preparados para cada oferta que eliges · 10 por semana", "Las 10 ofertas que mejor encajan contigo, cada lunes", "Recordatorios, práctica de entrevistas e ingresos"], perDay: "≈ {price} al día", terms: "7 días gratis, después {month}/mes. Cancela cuando quieras.", primary: "Preparar esta candidatura", continue: "Continuar a la candidatura", hideToday: "No mostrar hoy" },
    elig: {
      title: "¿Puedo presentarme?",
      ok: "Puedes presentarte",
      check: "Revisa primero",
      no: "No elegible",
      worldwide: "Abierta a todos los países.",
      countryOk: "Tu país ({country}) está aceptado.",
      countryNo: "Solo para: {countries}.",
      countryUnknown: "Añade tu país al perfil para saberlo con certeza.",
      languageOk: "Tienes el idioma que pide la oferta ({language}).",
      languageMissing: "La oferta pide {language}, que no está en tu perfil.",
      rulesExcluded: "Las reglas de la plataforma excluyen {country}.",
      signupNo: "La plataforma solo acepta registros de {countries}.",
      payoutNo: "La plataforma solo paga a {countries}.",
      notes: "Confírmalo en la plataforma",
      note: { authorization: "permiso de trabajo", signup: "registro desde tu país", payment: "cómo cobras" },
      excerpt: "Del anuncio",
      disclaimer: "Según lo que dice el anuncio. La decisión final es de la plataforma.",
      disclaimerEmployer: "Según lo que dice el anuncio. La decisión final es de la empresa.",
    },
    alerts: { label: "Alertas de ofertas", DAILY: "Diarias", WEEKLY: "Semanales", OFF: "Desactivadas", saved: "Alertas actualizadas", hint: "Ofertas nuevas que encajan con tu perfil, por correo." },
    mail: { subject: "{n} ofertas nuevas que encajan con tu perfil", heading: "Ofertas nuevas para ti", body: "Estas ofertas se publicaron desde tu última alerta y encajan con tu perfil:\n\n{list}\n\nRevisa el “¿Puedo presentarme?” de cada una antes de presentarte.", button: "Ver todas en SOJI", notify: "{n} ofertas nuevas encajan con tu perfil" },
    locked: { title: "Mira las ofertas que encajan contigo", body: "Ofertas elegidas para tu perfil, con lo que dice cada anuncio sobre quién puede presentarse, y alertas por correo. Las ofertas siguen abiertas en el sitio; Pro elige las que encajan contigo y te dice si puedes presentarte.", cta: "Probar 7 días gratis", note: "Sin tarjeta. Después 19 €/mes." },
  },
};
