/**
 * App v3 · level C shell (Pedro, 2026-12-13: "the App still does not look like OpenBot" → full shell: icon rail +
 * context column). Only the words the new column adds; destinations, tools, job views and stages reuse their copy.
 */
import type { AppLocale } from "./copy";

type Copy = {
  /** Group titles of the context column. */
  groups: { views: string; stages: string; tools: string; account: string; day: string };
  overview: string;
  allApplications: string;
  search: string;
  /** Collapse / expand the context column (the rail stays). */
  hide: string;
  show: string;
  /** Browser-like tabs in the top bar. */
  tabs: { label: string; add: string; close: string; pin: string; unpin: string };
  /** Floating dock (right edge) and the AI rings. */
  dock: {
    label: string;
    prep: string;
    cv: string;
    jobs: string;
    running: string;
    ready: string;
    idle: string;
    jobsNew: string;
    /** Screen-reader note on a rail icon while AI works for that destination. */
    working: string;
  };
  /** Dock mascot + activity list (Pedro, 2026-12-13): grouped AI work, mascot pose per group. */
  activity: {
    open: string;
    title: string;
    needs: string;
    working: string;
    ready: string;
    empty: string;
    failed: string;
  };
  /** AI credits: rail counter and the top of the account menu. */
  credits: { label: string; count: string; buy: string; get: string };
  /** Atalhos page (shortcuts). */
  keys: {
    title: string;
    intro: string;
    link: string;
    groups: { general: string; go: string; tabs: string };
    items: Record<"search" | "capture" | "shortcuts" | "panel" | "slash" | "goToday" | "goJobs" | "goApps" | "goMoney" | "goProfile" | "goCalendar" | "tabNew" | "tabClose" | "tabPin", string>;
    then: string;
    desktopNote: string;
  };
  /** Settings search (filters the sections while typing). */
  settingsSearch: { label: string; placeholder: string; empty: string };
};

export const SHELL_V3_COPY: Record<AppLocale, Copy> = {
  en: {
    groups: { views: "Views", stages: "Stages", tools: "Tools", account: "Account", day: "Your day" },
    overview: "Overview",
    allApplications: "All applications",
    search: "Search",
    hide: "Hide side panel",
    show: "Show side panel",
    tabs: { label: "Open tabs", add: "New tab", close: "Close tab", pin: "Pin tab", unpin: "Unpin tab" },
    dock: { label: "Activity", prep: "AI preparations", cv: "CV with AI", jobs: "New jobs for you", running: "{n} in progress", ready: "{n} ready today", idle: "Nothing running", jobsNew: "{n} new", working: "AI is working" },
    activity: { open: "Open activity", title: "Activity", needs: "Needs you", working: "Working", ready: "Ready", empty: "Nothing running. SOJI is resting.", failed: "{n} to try again" },
    credits: { label: "Your credits", count: "{n} AI credits left", buy: "Buy credits", get: "Get" },
    keys: {
      title: "Keyboard shortcuts",
      intro: "Move around SOJI without the mouse. Shortcuts never fire while you type in a field.",
      link: "Shortcuts",
      groups: { general: "General", go: "Go to", tabs: "Tabs" },
      items: { search: "Search anything", capture: "Log an application", shortcuts: "Open this page", panel: "Hide or show the side panel", slash: "Search", goToday: "Today", goJobs: "Jobs", goApps: "Applications", goMoney: "Money", goProfile: "Profile", goCalendar: "Calendar", tabNew: "New tab (the + button)", tabClose: "Close a tab (middle click)", tabPin: "Pin a tab (double click)" },
      then: "then",
      desktopNote: "Tabs and the side panel exist on a computer screen.",
    },
    settingsSearch: { label: "Search settings", placeholder: "Search settings…", empty: "No setting matches “{q}”." },
  },
  pt: {
    groups: { views: "Vistas", stages: "Fases", tools: "Ferramentas", account: "Conta", day: "O teu dia" },
    overview: "Resumo",
    allApplications: "Todas as candidaturas",
    search: "Procurar",
    hide: "Esconder painel lateral",
    show: "Mostrar painel lateral",
    tabs: { label: "Separadores abertos", add: "Novo separador", close: "Fechar separador", pin: "Fixar separador", unpin: "Desafixar separador" },
    dock: { label: "Atividade", prep: "Preparações IA", cv: "CV com IA", jobs: "Vagas novas para ti", running: "{n} a decorrer", ready: "{n} prontas hoje", idle: "Nada a decorrer", jobsNew: "{n} novas", working: "A IA está a trabalhar" },
    activity: { open: "Abrir atividade", title: "Atividade", needs: "Precisa de ti", working: "A trabalhar", ready: "Prontas", empty: "Nada a decorrer. A SOJI está a descansar.", failed: "{n} para repetir" },
    credits: { label: "Os teus créditos", count: "{n} créditos de IA disponíveis", buy: "Comprar créditos", get: "Obter" },
    keys: {
      title: "Atalhos de teclado",
      intro: "Anda pela SOJI sem rato. Os atalhos nunca disparam enquanto escreves num campo.",
      link: "Atalhos",
      groups: { general: "Geral", go: "Ir para", tabs: "Separadores" },
      items: { search: "Procurar tudo", capture: "Registar candidatura", shortcuts: "Abrir esta página", panel: "Esconder ou mostrar o painel lateral", slash: "Procurar", goToday: "Hoje", goJobs: "Vagas", goApps: "Candidaturas", goMoney: "Dinheiro", goProfile: "Perfil", goCalendar: "Calendário", tabNew: "Novo separador (botão +)", tabClose: "Fechar separador (clique do meio)", tabPin: "Fixar separador (duplo clique)" },
      then: "depois",
      desktopNote: "Os separadores e o painel lateral existem no ecrã de computador.",
    },
    settingsSearch: { label: "Procurar nas definições", placeholder: "Procurar nas definições…", empty: "Nenhuma definição corresponde a “{q}”." },
  },
  es: {
    groups: { views: "Vistas", stages: "Fases", tools: "Herramientas", account: "Cuenta", day: "Tu día" },
    overview: "Resumen",
    allApplications: "Todas las candidaturas",
    search: "Buscar",
    hide: "Ocultar panel lateral",
    show: "Mostrar panel lateral",
    tabs: { label: "Pestañas abiertas", add: "Nueva pestaña", close: "Cerrar pestaña", pin: "Fijar pestaña", unpin: "Desfijar pestaña" },
    dock: { label: "Actividad", prep: "Preparaciones IA", cv: "CV con IA", jobs: "Empleos nuevos para ti", running: "{n} en curso", ready: "{n} listas hoy", idle: "Nada en curso", jobsNew: "{n} nuevos", working: "La IA está trabajando" },
    activity: { open: "Abrir actividad", title: "Actividad", needs: "Te necesita", working: "Trabajando", ready: "Listas", empty: "Nada en curso. SOJI está descansando.", failed: "{n} para reintentar" },
    credits: { label: "Tus créditos", count: "{n} créditos de IA disponibles", buy: "Comprar créditos", get: "Obtener" },
    keys: {
      title: "Atajos de teclado",
      intro: "Muévete por SOJI sin ratón. Los atajos nunca se activan mientras escribes en un campo.",
      link: "Atajos",
      groups: { general: "General", go: "Ir a", tabs: "Pestañas" },
      items: { search: "Buscar todo", capture: "Registrar candidatura", shortcuts: "Abrir esta página", panel: "Ocultar o mostrar el panel lateral", slash: "Buscar", goToday: "Hoy", goJobs: "Empleos", goApps: "Candidaturas", goMoney: "Dinero", goProfile: "Perfil", goCalendar: "Calendario", tabNew: "Nueva pestaña (botón +)", tabClose: "Cerrar pestaña (clic central)", tabPin: "Fijar pestaña (doble clic)" },
      then: "luego",
      desktopNote: "Las pestañas y el panel lateral existen en pantalla de ordenador.",
    },
    settingsSearch: { label: "Buscar en ajustes", placeholder: "Buscar en ajustes…", empty: "Ningún ajuste coincide con «{q}»." },
  },
};
