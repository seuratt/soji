import type { AppLocale } from "./copy";

/** v2 shell (APP-511): navigation, plan label, sidebar note, account menu, Registar placeholder. Parity tested in copy.test.ts. */
type C = {
  nav: { label: string; today: string; jobs: string; applications: string; applicationsShort: string; money: string; profile: string };
  counts: { applications: string };
  plan: { free: string; trial: string; trialOne: string; pro: string; proNoDate: string; granted: string; readOnly: string };
  side: { freeTitle: string; freeLink: string; quotaWeek: string; quotaTrial: string; quotaValue: string; readOnlyTitle: string; readOnlyLink: string };
  me: { open: string; sub: string; academy: string; billing: string; settings: string; help: string; theme: string; light: string; dark: string; system: string; signOut: string };
  top: { skip: string; search: string; searchShort: string; notifications: string; collapse: string; expand: string };
  capture: { register: string; registerShort: string; title: string; soon: string; body: string };
};

export const SHELL_COPY: Record<AppLocale, C> = {
  en: {
    nav: { label: "Main navigation", today: "Today", jobs: "Jobs", applications: "Applications", applicationsShort: "Applic.", money: "Money", profile: "Profile" },
    counts: { applications: "{n} active applications" },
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
    me: { open: "Account menu", sub: "Academy · Plan · Help", academy: "Academy", billing: "Plan", settings: "Settings", help: "Help", theme: "Theme", light: "Light", dark: "Dark", system: "System", signOut: "Sign out" },
    top: { skip: "Skip to content", search: "Search jobs, applications…", searchShort: "Search", notifications: "Notifications", collapse: "Collapse menu", expand: "Expand menu" },
    capture: { register: "Log", registerShort: "Log (N)", title: "Log", soon: "Coming soon", body: "Log earnings, hours, an application or a reminder from any screen. This form arrives in the next step." },
  },
  pt: {
    nav: { label: "Navegação principal", today: "Hoje", jobs: "Vagas", applications: "Candidaturas", applicationsShort: "Candidat.", money: "Dinheiro", profile: "Perfil" },
    counts: { applications: "{n} candidaturas ativas" },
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
    me: { open: "Menu da conta", sub: "Academy · Plano · Ajuda", academy: "Academy", billing: "Plano", settings: "Definições", help: "Ajuda", theme: "Tema", light: "Claro", dark: "Escuro", system: "Sistema", signOut: "Sair" },
    top: { skip: "Saltar para o conteúdo", search: "Procurar vagas, candidaturas…", searchShort: "Procurar", notifications: "Notificações", collapse: "Recolher menu", expand: "Expandir menu" },
    capture: { register: "Registar", registerShort: "Registar (N)", title: "Registar", soon: "Em breve", body: "Regista ganhos, horas, uma candidatura ou um lembrete a partir de qualquer ecrã. O formulário chega no próximo passo." },
  },
  es: {
    nav: { label: "Navegación principal", today: "Hoy", jobs: "Ofertas", applications: "Candidaturas", applicationsShort: "Candidat.", money: "Dinero", profile: "Perfil" },
    counts: { applications: "{n} candidaturas activas" },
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
    me: { open: "Menú de la cuenta", sub: "Academy · Plan · Ayuda", academy: "Academy", billing: "Plan", settings: "Ajustes", help: "Ayuda", theme: "Tema", light: "Claro", dark: "Oscuro", system: "Sistema", signOut: "Salir" },
    top: { skip: "Saltar al contenido", search: "Buscar ofertas, candidaturas…", searchShort: "Buscar", notifications: "Notificaciones", collapse: "Contraer menú", expand: "Expandir menú" },
    capture: { register: "Registrar", registerShort: "Registrar (N)", title: "Registrar", soon: "Próximamente", body: "Registra ingresos, horas, una candidatura o un recordatorio desde cualquier pantalla. El formulario llega en el siguiente paso." },
  },
};
