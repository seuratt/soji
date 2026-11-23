import type { AppLocale } from "./copy";

/** Weekly Market Match copy (APP-206/207/208). Parity tested in copy.test.ts. No promises: "verified automatically", never "guaranteed". */
type C = {
  title: string;
  intro: string;
  week: string;
  noWeek: string;
  noWeekBody: string;
  improve: string;
  pending: string;
  pendingBody: string;
  late: string;
  jobs: string;
  all: string;
  top3: string;
  tailored: string;
  fit: string;
  verified: string;
  verifiedOn: string;
  checks: { title: string; open: string; officialDomain: string; noPaymentAsked: string; recent: string };
  why: string;
  tabs: { cv: string; message: string };
  copy: string;
  copied: string;
  pdf: string;
  word: string;
  generatedNote: string;
  applied: string;
  save: string;
  open: string;
  compare: string;
  report: string;
  reportConfirm: string;
  reported: string;
  noItem: string;
  gaps: { title: string; sub: string; module: string; noModule: string; seen: string; none: string };
  back: string;
  locked: { title: string; body: string };
  mail: { readySubject: string; readyHeading: string; readyBody: string; readyButton: string; lateSubject: string; lateHeading: string; lateBody: string; notify: string };
};

export const WEEKLY_COPY: Record<AppLocale, C> = {
  en: {
    title: "Market Match",
    intro: "Up to 10 jobs a week, depending on the matching opportunities available. Tailored CV and message available after validation.",
    week: "Week of {date}",
    noWeek: "Your first weekly Market Match is on its way",
    noWeekBody: "It arrives on Monday at 08:00 (Lisbon). Meanwhile, see the jobs that fit your profile now.",
    improve: "Improve my profile for better matches",
    pending: "This week's Market Match is being prepared",
    pendingBody: "It arrives on Monday at 08:00 (Lisbon).",
    late: "Your Market Match is late. It arrives today.",
    jobs: "{n} roles",
    all: "All",
    top3: "Top 3",
    tailored: "With CV and message",
    fit: "fit",
    verified: "Verified",
    verifiedOn: "Checked automatically on {date}",
    checks: { title: "Automatic checks", open: "Role open, link working", officialDomain: "Official platform address", noPaymentAsked: "No payment asked from you", recent: "Checked in the last 7 days" },
    why: "Why it fits",
    tabs: { cv: "Tailored CV", message: "Application message" },
    copy: "Copy",
    copied: "Copied",
    pdf: "PDF",
    word: "Word",
    generatedNote: "Written automatically from your profile only. Read it before sending.",
    applied: "I applied",
    save: "Save",
    open: "Open job",
    compare: "Compare",
    report: "Report",
    reportConfirm: "Report this role as wrong, closed or suspicious?",
    reported: "Thanks. We will look at it.",
    noItem: "No tailored CV for this role this week.",
    gaps: { title: "Skills missing this week", sub: "seen in your roles", module: "Module", noModule: "No SOJI module", seen: "Asked in {n} roles", none: "No gaps worth noting this week." },
    back: "Back to the list",
    locked: { title: "Your best roles every Monday", body: "Market Match · Up to 10 jobs a week, depending on the matching opportunities available. Tailored CV and message available after validation." },
    mail: {
      readySubject: "Your Market Match for this week",
      readyHeading: "Your Market Match is ready",
      readyBody: "{n} new roles that fit your profile. Tailored CV and message available after validation.\n\nEach role shows what the ad says about who can apply and the automatic checks we ran.",
      readyButton: "Open my Market Match",
      lateSubject: "Your Market Match is late",
      lateHeading: "A short delay this week",
      lateBody: "Your Market Match is taking longer than usual. It arrives later today. Sorry for the wait.",
      notify: "Your Market Match for this week is ready",
    },
  },
  pt: {
    title: "Market Match",
    intro: "Até 10 vagas por semana, conforme as oportunidades compatíveis disponíveis. CV e mensagem disponíveis após validação.",
    week: "Semana de {date}",
    noWeek: "O teu primeiro Market Match semanal vem a caminho",
    noWeekBody: "Chega à segunda às 08:00 (Lisboa). Entretanto, vê as vagas que servem ao teu perfil agora.",
    improve: "Melhorar o perfil para melhores resultados",
    pending: "O Market Match desta semana está a ser preparado",
    pendingBody: "Chega à segunda às 08:00 (Lisboa).",
    late: "O teu Market Match atrasou. Chega hoje.",
    jobs: "{n} vagas",
    all: "Todas",
    top3: "Top 3",
    tailored: "Com CV e mensagem",
    fit: "compatibilidade",
    verified: "Verificada",
    verifiedOn: "Verificada automaticamente a {date}",
    checks: { title: "Verificação automática", open: "Vaga aberta, link a funcionar", officialDomain: "Endereço oficial da plataforma", noPaymentAsked: "Sem pedido de pagamento", recent: "Verificada nos últimos 7 dias" },
    why: "Porque serve",
    tabs: { cv: "CV ajustado", message: "Mensagem de candidatura" },
    copy: "Copiar",
    copied: "Copiado",
    pdf: "PDF",
    word: "Word",
    generatedNote: "Feito automaticamente só com o que está no teu perfil. Confirma antes de enviar.",
    applied: "Candidatei-me",
    save: "Guardar",
    open: "Abrir vaga",
    compare: "Comparar",
    report: "Reportar",
    reportConfirm: "Reportar esta vaga como errada, fechada ou suspeita?",
    reported: "Obrigado. Vamos ver.",
    noItem: "Sem CV ajustado para esta vaga esta semana.",
    gaps: { title: "Skills em falta nesta semana", sub: "vistas nas tuas vagas", module: "Módulo", noModule: "Sem módulo SOJI", seen: "Pedida em {n} vagas", none: "Sem lacunas a assinalar esta semana." },
    back: "Voltar à lista",
    locked: { title: "As tuas melhores vagas todas as segundas", body: "Market Match · Até 10 vagas por semana, conforme as oportunidades compatíveis disponíveis. CV e mensagem disponíveis após validação." },
    mail: {
      readySubject: "O teu Market Match desta semana",
      readyHeading: "O teu Market Match está pronto",
      readyBody: "{n} vagas novas que servem ao teu perfil. CV e mensagem disponíveis após validação.\n\nCada vaga mostra o que o anúncio diz sobre quem se pode candidatar e as verificações automáticas que fizemos.",
      readyButton: "Abrir o meu Market Match",
      lateSubject: "O teu Market Match atrasou",
      lateHeading: "Um pequeno atraso esta semana",
      lateBody: "O teu Market Match está a demorar mais do que o normal. Chega ainda hoje. Desculpa a espera.",
      notify: "O teu Market Match desta semana está pronto",
    },
  },
  es: {
    title: "Market Match",
    intro: "Hasta 10 ofertas semanales, según las oportunidades compatibles disponibles. CV y mensaje adaptados disponibles tras su validación.",
    week: "Semana del {date}",
    noWeek: "Tu primer Market Match semanal está en camino",
    noWeekBody: "Llega el lunes a las 08:00 (Lisboa). Mientras tanto, mira las ofertas que encajan con tu perfil ahora.",
    improve: "Mejorar mi perfil para mejores resultados",
    pending: "El Market Match de esta semana se está preparando",
    pendingBody: "Llega el lunes a las 08:00 (Lisboa).",
    late: "Tu Market Match se ha retrasado. Llega hoy.",
    jobs: "{n} ofertas",
    all: "Todas",
    top3: "Top 3",
    tailored: "Con CV y mensaje",
    fit: "encaje",
    verified: "Verificada",
    verifiedOn: "Verificada automáticamente el {date}",
    checks: { title: "Verificación automática", open: "Oferta abierta, enlace activo", officialDomain: "Dirección oficial de la plataforma", noPaymentAsked: "Sin petición de pago", recent: "Verificada en los últimos 7 días" },
    why: "Por qué encaja",
    tabs: { cv: "CV ajustado", message: "Mensaje de candidatura" },
    copy: "Copiar",
    copied: "Copiado",
    pdf: "PDF",
    word: "Word",
    generatedNote: "Hecho automáticamente solo con lo que hay en tu perfil. Revísalo antes de enviarlo.",
    applied: "Me presenté",
    save: "Guardar",
    open: "Abrir oferta",
    compare: "Comparar",
    report: "Reportar",
    reportConfirm: "¿Reportar esta oferta como errónea, cerrada o sospechosa?",
    reported: "Gracias. La revisaremos.",
    noItem: "Sin CV ajustado para esta oferta esta semana.",
    gaps: { title: "Skills que faltan esta semana", sub: "vistas en tus ofertas", module: "Módulo", noModule: "Sin módulo SOJI", seen: "Pedida en {n} ofertas", none: "Sin carencias que señalar esta semana." },
    back: "Volver a la lista",
    locked: { title: "Tus mejores ofertas cada lunes", body: "Market Match · Hasta 10 ofertas semanales, según las oportunidades compatibles disponibles. CV y mensaje adaptados disponibles tras su validación." },
    mail: {
      readySubject: "Tu Market Match de esta semana",
      readyHeading: "Tu Market Match está listo",
      readyBody: "{n} ofertas nuevas que encajan con tu perfil. CV y mensaje adaptados disponibles tras su validación.\n\nCada oferta muestra lo que dice el anuncio sobre quién puede presentarse y las verificaciones automáticas que hicimos.",
      readyButton: "Abrir mi Market Match",
      lateSubject: "Tu Market Match se ha retrasado",
      lateHeading: "Un pequeño retraso esta semana",
      lateBody: "Tu Market Match está tardando más de lo normal. Llega hoy mismo. Perdona la espera.",
      notify: "Tu Market Match de esta semana está listo",
    },
  },
};
