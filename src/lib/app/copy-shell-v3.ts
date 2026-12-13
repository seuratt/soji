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
};

export const SHELL_V3_COPY: Record<AppLocale, Copy> = {
  en: {
    groups: { views: "Views", stages: "Stages", tools: "Tools", account: "Account", day: "Your day" },
    overview: "Overview",
    allApplications: "All applications",
    search: "Search",
    hide: "Hide side panel",
    show: "Show side panel",
  },
  pt: {
    groups: { views: "Vistas", stages: "Fases", tools: "Ferramentas", account: "Conta", day: "O teu dia" },
    overview: "Resumo",
    allApplications: "Todas as candidaturas",
    search: "Procurar",
    hide: "Esconder painel lateral",
    show: "Mostrar painel lateral",
  },
  es: {
    groups: { views: "Vistas", stages: "Fases", tools: "Herramientas", account: "Cuenta", day: "Tu día" },
    overview: "Resumen",
    allApplications: "Todas las candidaturas",
    search: "Buscar",
    hide: "Ocultar panel lateral",
    show: "Mostrar panel lateral",
  },
};
