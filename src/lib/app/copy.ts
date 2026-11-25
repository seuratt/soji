import { cvLocale, type CvLocale } from "@/lib/cv/constants";

/**
 * SOJI App copy, EN/PT/ES (decision D19, APP-026: plain typed objects like src/lib/academy/copy-*.ts, not next-intl messages,
 * so a missing key is a type error). Other site languages fall back to English.
 * Rules: no promises of results, no invented numbers (spec R8).
 */
export type AppLocale = CvLocale;
export const appLocale = (l: string | null | undefined): AppLocale => cvLocale(l);
/** English has no prefix (as the rest of the site). */
export const appPath = (locale: string, p = "") => `${locale === "en" ? "" : `/${locale}`}/app${p}`;

type Copy = {
  nav: {
    home: string;
    groups: { search: string; profile: string; learn: string; money: string; account: string; work: string };
    /** Journey menu (council 2026-11-18). */
    today: string;
    agenda: string;
    jobsSection: string;
    allJobs: string;
    cv: string;
    versions: string;
    check: string;
    scamCheck: string;
    vault: string;
    report: string;
    year: string;
    interview: string;
    humanReview: string;
    payouts: string;
    matches: string;
    matchesShort: string;
    jobs: string;
    applications: string;
    profile: string;
    cvs: string;
    cvCheck: string;
    academy: string;
    calculator: string;
    finance: string;
    work: string;
    calendar: string;
    platforms: string;
    billing: string;
    settings: string;
    help: string;
    more: string;
    money: string;
  };
  bell: { title: string; empty: string; readAll: string };
  palette: { title: string; placeholder: string; empty: string; applications: string; pages: string; actions: string; newApplication: string; importCv: string; addReminder: string };
  top: { skip: string; search: string; notifications: string; theme: string; light: string; dark: string; system: string; collapse: string; account: string; signOut: string };
  side: {
    freeTitle: string;
    freeBody: string;
    freeCta: string;
    trialTitle: string;
    trialBody: string;
    trialCta: string;
    paidTitle: string;
    paidBody: string;
    readOnlyTitle: string;
    readOnlyBody: string;
    readOnlyCta: string;
  };
  locked: string;
  file: { pick: string; hint: string };
  example: string;
  soon: { title: string; body: string };
  plan: Record<"FREE" | "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED_UNTIL_END" | "GRANTED", string>;
};

export const APP_COPY: Record<AppLocale, Copy> = {
  en: {
    nav: {
      home: "Home",
      groups: { search: "Find work", profile: "Your CV", learn: "Learn", money: "Money", account: "Account", work: "Work" },
      today: "Today",
      agenda: "Agenda",
      jobsSection: "Jobs",
      allJobs: "Jobs",
      cv: "CV",
      versions: "Versions",
      check: "Check",
      scamCheck: "Check an offer",
      vault: "Tax vault",
      report: "Annual report",
      year: "Your year",
      interview: "Interview practice",
      humanReview: "Human review",
      payouts: "Ways to get paid",
      matches: "Market Match",
      matchesShort: "Match",
      jobs: "SOJI jobs",
      applications: "Applications",
      profile: "Profile",
      cvs: "CVs",
      cvCheck: "CV check",
      academy: "Academy",
      calculator: "Calculator",
      finance: "Finance",
      work: "My work",
      calendar: "Calendar",
      platforms: "Platforms",
      billing: "Plan",
      settings: "Settings",
      help: "Help",
      more: "More",
      money: "Money",
    },
    bell: { title: "Notifications", empty: "Nothing new.", readAll: "Mark all as read" },
    palette: { title: "Search", placeholder: "Search pages, actions and applications…", empty: "No results.", applications: "Application", pages: "Page", actions: "Action", newApplication: "Add application", importCv: "Import from CV", addReminder: "Compare jobs" },
    top: { skip: "Skip to content", search: "Search…", notifications: "Notifications", theme: "Theme", light: "Light", dark: "Dark", system: "System", collapse: "Toggle sidebar", account: "Account", signOut: "Sign out" },
    side: {
      freeTitle: "Try SOJI Pro",
      freeBody: "CV and message prepared with AI for the roles you pick, application tracker, alerts and the Academy. 7 days free.",
      freeCta: "Start 7 days free",
      trialTitle: "7 days free",
      trialBody: "{days} days left in your trial.",
      trialCta: "Choose a plan",
      paidTitle: "Next picks for you",
      paidBody: "Monday, 08:00 (Lisbon)",
      readOnlyTitle: "Read-only",
      readOnlyBody: "Your data is safe. Renew to edit it again.",
      readOnlyCta: "Renew",
    },
    file: { pick: "Drop your CV here or choose a file", hint: "PDF or Word, up to 5 MB" },
    example: "Example",
    locked: "Pro feature",
    soon: { title: "Coming soon", body: "This page is being built." },
    plan: { FREE: "Free", TRIAL: "7 days free", ACTIVE: "Pro", PAST_DUE: "Pro · payment due", CANCELED_UNTIL_END: "Pro · ends soon", GRANTED: "Pro · offered" },
  },
  pt: {
    nav: {
      home: "Início",
      groups: { search: "Procurar", profile: "O teu CV", learn: "Aprender", money: "Dinheiro", account: "Conta", work: "Trabalhar" },
      today: "Hoje",
      agenda: "Agenda",
      jobsSection: "Vagas",
      allJobs: "Vagas",
      cv: "CV",
      versions: "Versões",
      check: "Verificar",
      scamCheck: "Verificar proposta",
      vault: "Cofre de impostos",
      report: "Relatório anual",
      year: "O teu ano",
      interview: "Treino de entrevista",
      humanReview: "Revisão humana",
      payouts: "Formas de receber",
      matches: "Market Match",
      matchesShort: "Match",
      jobs: "Vagas SOJI",
      applications: "Candidaturas",
      profile: "Perfil",
      cvs: "CVs",
      cvCheck: "CV check",
      academy: "Academy",
      calculator: "Calculadora",
      finance: "Finanças",
      work: "Trabalhos",
      calendar: "Calendário",
      platforms: "Plataformas",
      billing: "Plano",
      settings: "Definições",
      help: "Ajuda",
      more: "Mais",
      money: "Dinheiro",
    },
    bell: { title: "Notificações", empty: "Nada de novo.", readAll: "Marcar tudo como lido" },
    palette: { title: "Pesquisa", placeholder: "Procurar páginas, ações e candidaturas…", empty: "Sem resultados.", applications: "Candidatura", pages: "Página", actions: "Ação", newApplication: "Adicionar candidatura", importCv: "Importar do CV", addReminder: "Comparar vagas" },
    top: { skip: "Saltar para o conteúdo", search: "Procurar…", notifications: "Notificações", theme: "Tema", light: "Claro", dark: "Escuro", system: "Sistema", collapse: "Mostrar ou esconder menu", account: "Conta", signOut: "Sair" },
    side: {
      freeTitle: "Experimenta o SOJI Pro",
      freeBody: "CV e mensagem preparados com IA para as vagas que escolhes, painel de candidaturas, alertas e a Academy. 7 dias grátis.",
      freeCta: "Experimentar 7 dias grátis",
      trialTitle: "7 dias grátis",
      trialBody: "Faltam {days} dias do teu período grátis.",
      trialCta: "Escolher plano",
      paidTitle: "Próximas vagas para ti",
      paidBody: "Segunda, 08:00 (Lisboa)",
      readOnlyTitle: "Só leitura",
      readOnlyBody: "Os teus dados estão guardados. Renova para voltar a editar.",
      readOnlyCta: "Renovar",
    },
    file: { pick: "Arrasta o teu CV ou escolhe um ficheiro", hint: "PDF ou Word, até 5 MB" },
    example: "Exemplo",
    locked: "Funcionalidade Pro",
    soon: { title: "Em construção", body: "Esta página está a ser feita." },
    plan: { FREE: "Grátis", TRIAL: "7 dias grátis", ACTIVE: "Pro", PAST_DUE: "Pro · pagamento pendente", CANCELED_UNTIL_END: "Pro · termina em breve", GRANTED: "Pro oferecido" },
  },
  es: {
    nav: {
      home: "Inicio",
      groups: { search: "Buscar", profile: "Tu CV", learn: "Aprender", money: "Dinero", account: "Cuenta", work: "Trabajar" },
      today: "Hoy",
      agenda: "Agenda",
      jobsSection: "Ofertas",
      allJobs: "Ofertas",
      cv: "CV",
      versions: "Versiones",
      check: "Revisar",
      scamCheck: "Revisar oferta",
      vault: "Hucha de impuestos",
      report: "Informe anual",
      year: "Tu año",
      interview: "Práctica de entrevista",
      humanReview: "Revisión humana",
      payouts: "Formas de cobrar",
      matches: "Market Match",
      matchesShort: "Match",
      jobs: "Ofertas SOJI",
      applications: "Candidaturas",
      profile: "Perfil",
      cvs: "CVs",
      cvCheck: "CV check",
      academy: "Academy",
      calculator: "Calculadora",
      finance: "Finanzas",
      work: "Trabajos",
      calendar: "Calendario",
      platforms: "Plataformas",
      billing: "Plan",
      settings: "Ajustes",
      help: "Ayuda",
      more: "Más",
      money: "Dinero",
    },
    bell: { title: "Notificaciones", empty: "Nada nuevo.", readAll: "Marcar todo como leído" },
    palette: { title: "Búsqueda", placeholder: "Buscar páginas, acciones y candidaturas…", empty: "Sin resultados.", applications: "Candidatura", pages: "Página", actions: "Acción", newApplication: "Añadir candidatura", importCv: "Importar del CV", addReminder: "Comparar ofertas" },
    top: { skip: "Saltar al contenido", search: "Buscar…", notifications: "Notificaciones", theme: "Tema", light: "Claro", dark: "Oscuro", system: "Sistema", collapse: "Mostrar u ocultar menú", account: "Cuenta", signOut: "Cerrar sesión" },
    side: {
      freeTitle: "Prueba SOJI Pro",
      freeBody: "CV y mensaje preparados con IA para las ofertas que eliges, panel de candidaturas, alertas y la Academy. 7 días gratis.",
      freeCta: "Probar 7 días gratis",
      trialTitle: "7 días gratis",
      trialBody: "Quedan {days} días de tu prueba.",
      trialCta: "Elegir plan",
      paidTitle: "Próximas ofertas para ti",
      paidBody: "Lunes, 08:00 (Lisboa)",
      readOnlyTitle: "Solo lectura",
      readOnlyBody: "Tus datos están guardados. Renueva para volver a editar.",
      readOnlyCta: "Renovar",
    },
    file: { pick: "Arrastra tu CV o elige un archivo", hint: "PDF o Word, hasta 5 MB" },
    example: "Ejemplo",
    locked: "Función Pro",
    soon: { title: "En construcción", body: "Esta página se está creando." },
    plan: { FREE: "Gratis", TRIAL: "7 días gratis", ACTIVE: "Pro", PAST_DUE: "Pro · pago pendiente", CANCELED_UNTIL_END: "Pro · termina pronto", GRANTED: "Pro regalado" },
  },
};
