/**
 * Shown when a Worldwide filter mix takes too long to read (the list query hit the database's statement limit or the App's
 * time budget). One text for /jobs/worldwide and the App (APP-553 QA I3), PT-PT / en / es.
 */
export const WORLD_BUSY: Record<string, string> = {
  en: "This combination of filters is taking too long to load right now. Try fewer filters, or one country or work mode.",
  pt: "Esta combinação de filtros está a demorar demasiado a carregar. Experimenta menos filtros, ou só um país ou modo de trabalho.",
  es: "Esta combinación de filtros tarda demasiado en cargar ahora mismo. Prueba con menos filtros, o solo un país o modalidad.",
};
export const worldBusyText = (locale: string) => WORLD_BUSY[locale] ?? WORLD_BUSY.en;
