import type { AppLocale } from "./copy";

/** v2 layers and feedback (APP-507): sheet, dialog, toast, undo. Parity tested in copy.test.ts. */
type C = {
  close: string;
  cancel: string;
  undo: string;
  undone: string;
  retry: string;
  failed: string;
  undoFailed: string;
  toasts: string;
  /** Default accessible name of the ⋯ of a PageHeader (APP-512). */
  moreActions: string;
  /** Suffix of a menu item while its action runs. */
  loading: string;
  /** Default message of a required text control left empty (Combobox, APP-513). */
  required: string;
  /** Live announcement of the number of results in a command list (CommandDialog, APP-514). */
  results: string;
  /** Same, with a single result. */
  resultsOne: string;
};

export const LAYERS_COPY: Record<AppLocale, C> = {
  en: {
    close: "Close",
    cancel: "Cancel",
    undo: "Undo",
    undone: "Restored",
    retry: "Try again",
    failed: "That didn't work. Try again.",
    undoFailed: "Couldn't undo that.",
    toasts: "Notifications",
    moreActions: "More actions",
    loading: "Loading…",
    required: "Fill in this field.",
    results: "{n} results",
    resultsOne: "1 result",
  },
  pt: {
    close: "Fechar",
    cancel: "Cancelar",
    undo: "Desfazer",
    undone: "Reposto",
    retry: "Tentar outra vez",
    failed: "Não foi possível concluir. Tenta outra vez.",
    undoFailed: "Não foi possível desfazer.",
    toasts: "Notificações",
    moreActions: "Mais ações",
    loading: "A carregar…",
    required: "Preenche este campo.",
    results: "{n} resultados",
    resultsOne: "1 resultado",
  },
  es: {
    close: "Cerrar",
    cancel: "Cancelar",
    undo: "Deshacer",
    undone: "Restaurado",
    retry: "Intentar de nuevo",
    failed: "No se ha podido completar. Inténtalo de nuevo.",
    undoFailed: "No se ha podido deshacer.",
    toasts: "Notificaciones",
    moreActions: "Más acciones",
    loading: "Cargando…",
    required: "Rellena este campo.",
    results: "{n} resultados",
    resultsOne: "1 resultado",
  },
};
