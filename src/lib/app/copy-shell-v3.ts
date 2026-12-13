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
  },
};
