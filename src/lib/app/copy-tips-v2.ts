import type { AppLocale } from "./copy";
import type { TipId } from "./ui-tips";

/** APP-536 · first-visit tips. At most 12 words each (tested). `{key}` = "⌘K" on Mac, "Ctrl K" elsewhere. */
export const TIPS_COPY: Record<AppLocale, { close: string; tips: Record<TipId, string> }> = {
  pt: {
    close: "Percebi",
    tips: {
      "capture-key": "Carrega em N para registar um ganho, horas ou candidatura.",
      "compare-jobs": "Marca até 3 vagas para as comparar lado a lado.",
      "status-menu": "Muda o estado aqui. Se te enganares, desfazes logo.",
      "paste-sheet": "No ⋯ podes colar linhas da tua folha de cálculo.",
      cmdk: "{key} abre a pesquisa: vai a qualquer lado mais depressa.",
    },
  },
  en: {
    close: "Got it",
    tips: {
      "capture-key": "Press N to log earnings, hours or an application.",
      "compare-jobs": "Tick up to 3 jobs to compare them side by side.",
      "status-menu": "Change the status here. Made a mistake? Undo it right away.",
      "paste-sheet": "Use ⋯ to paste rows from your spreadsheet.",
      cmdk: "{key} opens search: get anywhere faster.",
    },
  },
  es: {
    close: "Entendido",
    tips: {
      "capture-key": "Pulsa N para registrar un ingreso, horas o una candidatura.",
      "compare-jobs": "Marca hasta 3 vacantes para compararlas lado a lado.",
      "status-menu": "Cambia el estado aquí. Si te equivocas, lo deshaces enseguida.",
      "paste-sheet": "En ⋯ puedes pegar filas de tu hoja de cálculo.",
      cmdk: "{key} abre la búsqueda: llega a cualquier sitio más rápido.",
    },
  },
};

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere (client only; server renders the Mac form and the tip opens after paint). */
export function cmdkLabel(): string {
  if (typeof navigator === "undefined") return "⌘K";
  return /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K";
}
