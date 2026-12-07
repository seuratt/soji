import type { AppLocale } from "./copy";

/** v2 shell (APP-511): navigation, plan label, sidebar note, account menu, Registar placeholder. Parity tested in copy.test.ts. */
type C = {
  nav: { label: string; today: string; jobs: string; applications: string; applicationsShort: string; calendar: string; money: string; profile: string };
  counts: { applications: string; jobsNew: [string, string] };
  plan: { free: string; trial: string; trialOne: string; pro: string; proNoDate: string; granted: string; readOnly: string };
  side: { freeTitle: string; freeLink: string; quotaWeek: string; quotaTrial: string; quotaValue: string; readOnlyTitle: string; readOnlyLink: string };
  me: { open: string; sub: string; academy: string; invites: string; billing: string; settings: string; help: string; theme: string; light: string; dark: string; system: string; signOut: string };
  top: { skip: string; loading: string; loadingTo: string; search: string; searchShort: string; notifications: string; collapse: string; expand: string };
  capture: { register: string; registerShort: string; title: string };
  /** ⌘K (APP-514). */
  palette: {
    title: string;
    placeholder: string;
    /** Meta of a paid tool on the free plan (APP-523): it opens the trial dialog. */
    locked: string;
    /** Same, once the free week is used or expired: the plan page. */
    lockedPro: string;
    empty: string;
    searching: string;
    groups: { destinations: string; tools: string; actions: string; jobs: string; applications: string };
    tools: { platforms: string; work: string; vault: string; report: string; year: string; calculator: string; compare: string; compareJobs: string; payouts: string; statement: string; calendar: string; interview: string; scamCheck: string; cvVersions: string; cvCheck: string; humanReview: string; academy: string; billing: string; settings: string; help: string };
    actions: { earning: string; hours: string; application: string; reminder: string };
  };
  /** Notifications bell (APP-514). */
  bell: { open: string; openUnread: string; title: string; empty: string; readAll: string; allRead: string };
};

export const SHELL_COPY: Record<AppLocale, C> = {
  en: {
    nav: { label: "Main navigation", today: "Today", jobs: "Jobs", applications: "Applications", applicationsShort: "Applic.", calendar: "Calendar", money: "Money", profile: "Profile" },
    counts: { applications: "{n} active applications", jobsNew: ["{n} new job for you", "{n} new jobs for you"] },
    plan: { free: "Free", trial: "Trial · {days} days left", trialOne: "Trial · 1 day left", pro: "Pro · until {date}", proNoDate: "Pro", granted: "Pro (gift) · until {date}", readOnly: "Read only" },
    side: {
      freeTitle: "7 days of Pro for free",
      freeLink: "See what you get →",
      quotaWeek: "AI preparations this week",
      quotaTrial: "AI preparations in your trial",
      quotaValue: "{left} of {limit} left",
      readOnlyTitle: "Your data is kept",
      readOnlyLink: "Renew to edit again →",
    },
    me: { open: "Account menu", sub: "Academy · Plan · Help", academy: "Academy", invites: "Invite friends", billing: "Plan", settings: "Settings", help: "Help", theme: "Theme", light: "Light", dark: "Dark", system: "System", signOut: "Sign out" },
    top: { skip: "Skip to content", loading: "Loading…", loadingTo: "Loading {d}…", search: "Search jobs, applications…", searchShort: "Search", notifications: "Notifications", collapse: "Collapse menu", expand: "Expand menu" },
    capture: { register: "Log", registerShort: "Log (N)", title: "Log" },
    palette: {
      title: "Search",
      placeholder: "Search pages, actions, jobs…",
      locked: "Pro · 7 days free",
      lockedPro: "Pro",
      empty: "No results.",
      searching: "Searching…",
      groups: { destinations: "Go to", tools: "Tools", actions: "Actions", jobs: "Jobs", applications: "Applications" },
      tools: { platforms: "Platforms", work: "Work", vault: "Tax vault", report: "Annual report", year: "Your year", calculator: "Rate calculator", compare: "Compare offers", compareJobs: "Compare jobs", payouts: "Ways to get paid", statement: "Monthly check", calendar: "Calendar", interview: "Interview practice", scamCheck: "Is this offer safe?", cvVersions: "CV versions", cvCheck: "CV check", humanReview: "Human review", academy: "Academy", billing: "Plan", settings: "Settings", help: "Help" },
      actions: { earning: "Log earnings", hours: "Log hours", application: "New application", reminder: "New reminder" },
    },
    bell: { open: "Notifications", openUnread: "Notifications ({n} new)", title: "Notifications", empty: "Nothing new.", readAll: "Mark all as read", allRead: "All read" },
  },
  pt: {
    nav: { label: "Navegação principal", today: "Hoje", jobs: "Vagas", applications: "Candidaturas", applicationsShort: "Candidat.", calendar: "Calendário", money: "Dinheiro", profile: "Perfil" },
    counts: { applications: "{n} candidaturas ativas", jobsNew: ["{n} vaga nova para ti", "{n} vagas novas para ti"] },
    plan: { free: "Grátis", trial: "Trial · faltam {days} dias", trialOne: "Trial · falta 1 dia", pro: "Pro · até {date}", proNoDate: "Pro", granted: "Pro oferecido · até {date}", readOnly: "Só leitura" },
    side: {
      freeTitle: "7 dias de Pro grátis",
      freeLink: "Ver o que ganhas →",
      quotaWeek: "Preparações IA esta semana",
      quotaTrial: "Preparações IA do teste",
      quotaValue: "{left} de {limit} disponíveis",
      readOnlyTitle: "Os teus dados estão guardados",
      readOnlyLink: "Renova para voltar a editar →",
    },
    me: { open: "Menu da conta", sub: "Academy · Plano · Ajuda", academy: "Academy", invites: "Convidar amigos", billing: "Plano", settings: "Definições", help: "Ajuda", theme: "Tema", light: "Claro", dark: "Escuro", system: "Sistema", signOut: "Sair" },
    top: { skip: "Saltar para o conteúdo", loading: "A carregar…", loadingTo: "A carregar {d}…", search: "Procurar vagas, candidaturas…", searchShort: "Procurar", notifications: "Notificações", collapse: "Recolher menu", expand: "Expandir menu" },
    capture: { register: "Registar", registerShort: "Registar (N)", title: "Registar" },
    palette: {
      title: "Pesquisa",
      placeholder: "Procurar páginas, ações, vagas…",
      locked: "Pro · 7 dias grátis",
      lockedPro: "Pro",
      empty: "Sem resultados.",
      searching: "A procurar…",
      groups: { destinations: "Ir para", tools: "Ferramentas", actions: "Ações", jobs: "Vagas", applications: "Candidaturas" },
      tools: { platforms: "Plataformas", work: "Trabalhos", vault: "Cofre de impostos", report: "Relatório anual", year: "O teu ano", calculator: "Calculadora de tarifa", compare: "Comparar propostas", compareJobs: "Comparar vagas", payouts: "Formas de receber", statement: "Conferência mensal", calendar: "Calendário", interview: "Treino de entrevista", scamCheck: "Esta proposta é segura?", cvVersions: "Versões do CV", cvCheck: "CV check", humanReview: "Revisão humana", academy: "Academy", billing: "Plano", settings: "Definições", help: "Ajuda" },
      actions: { earning: "Registar ganho", hours: "Registar horas", application: "Nova candidatura", reminder: "Novo lembrete" },
    },
    bell: { open: "Notificações", openUnread: "Notificações ({n} novas)", title: "Notificações", empty: "Nada de novo.", readAll: "Marcar tudo como lido", allRead: "Tudo lido" },
  },
  es: {
    nav: { label: "Navegación principal", today: "Hoy", jobs: "Ofertas", applications: "Candidaturas", applicationsShort: "Candidat.", calendar: "Calendario", money: "Dinero", profile: "Perfil" },
    counts: { applications: "{n} candidaturas activas", jobsNew: ["{n} oferta nueva para ti", "{n} ofertas nuevas para ti"] },
    plan: { free: "Gratis", trial: "Prueba · quedan {days} días", trialOne: "Prueba · queda 1 día", pro: "Pro · hasta {date}", proNoDate: "Pro", granted: "Pro de regalo · hasta {date}", readOnly: "Solo lectura" },
    side: {
      freeTitle: "7 días de Pro gratis",
      freeLink: "Ver qué ganas →",
      quotaWeek: "Preparaciones IA esta semana",
      quotaTrial: "Preparaciones IA de la prueba",
      quotaValue: "{left} de {limit} disponibles",
      readOnlyTitle: "Tus datos están guardados",
      readOnlyLink: "Renueva para volver a editar →",
    },
    me: { open: "Menú de la cuenta", sub: "Academy · Plan · Ayuda", academy: "Academy", invites: "Invitar amigos", billing: "Plan", settings: "Ajustes", help: "Ayuda", theme: "Tema", light: "Claro", dark: "Oscuro", system: "Sistema", signOut: "Salir" },
    top: { skip: "Saltar al contenido", loading: "Cargando…", loadingTo: "Cargando {d}…", search: "Buscar ofertas, candidaturas…", searchShort: "Buscar", notifications: "Notificaciones", collapse: "Contraer menú", expand: "Expandir menú" },
    capture: { register: "Registrar", registerShort: "Registrar (N)", title: "Registrar" },
    palette: {
      title: "Búsqueda",
      placeholder: "Buscar páginas, acciones, ofertas…",
      locked: "Pro · 7 días gratis",
      lockedPro: "Pro",
      empty: "Sin resultados.",
      searching: "Buscando…",
      groups: { destinations: "Ir a", tools: "Herramientas", actions: "Acciones", jobs: "Ofertas", applications: "Candidaturas" },
      tools: { platforms: "Plataformas", work: "Trabajos", vault: "Hucha de impuestos", report: "Informe anual", year: "Tu año", calculator: "Calculadora de tarifa", compare: "Comparar ofertas", compareJobs: "Comparar vacantes", payouts: "Formas de cobrar", statement: "Revisión mensual", calendar: "Calendario", interview: "Práctica de entrevista", scamCheck: "¿Es segura esta oferta?", cvVersions: "Versiones del CV", cvCheck: "CV check", humanReview: "Revisión humana", academy: "Academy", billing: "Plan", settings: "Ajustes", help: "Ayuda" },
      actions: { earning: "Registrar ingreso", hours: "Registrar horas", application: "Nueva candidatura", reminder: "Nuevo recordatorio" },
    },
    bell: { open: "Notificaciones", openUnread: "Notificaciones ({n} nuevas)", title: "Notificaciones", empty: "Nada nuevo.", readAll: "Marcar todo como leído", allRead: "Todo leído" },
  },
};
