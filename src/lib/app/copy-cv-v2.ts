/**
 * Perfil › Os teus CVs, v2 (APP-530). Only the text the v2 list adds or words differently; everything else comes from
 * `CV_COPY` (copy-cv.ts), shared with the v1 CVs page. "Market Match" is never shown in v2: versions prepared for one
 * job read "Preparado com IA" (test in cv-rows.test.ts).
 */
type Copy = {
  title: string;
  newVersion: string;
  source: { BASE: string; MANUAL: string; MM_WEEKLY: string; AI_REVIEW: string; AI_LANG: string; AI_JOB: string };
  forJob: string;
  updated: string;
  usedIn: { one: string; many: string };
  score: string;
  scoreSr: string;
  download: string;
  downloadFor: string;
  rowMenu: string;
  menu: { edit: string; improve: string; translate: string; changes: string; analyse: string; template: string; word: string; text: string; duplicate: string; remove: string; openJob: string };
  status: { pending: string; failed: string };
  block: { busy: string };
  remove: { title: string; none: string; one: string; many: string; confirm: string; done: string };
  discardAi: { title: string; body: string; confirm: string; done: string };
  leave: { title: string; body: string; confirm: string; cancel: string };
  translate: { title: string; field: string; submit: string };
  empty: { title: string; body: string; action: string };
  locked: { title: string; meta: string };
  seePlan: string;
  created: string;
  newVersionNote: string;
  draftBack: string;
  /** v2 CV editor (APP-532 D). Step names, buttons and hints come from CV_COPY.wizard / .editor / .templates. */
  editor: {
    steps: string;
    step: string;
    view: string;
    required: string;
    tooLong: string;
    tooMany: string;
    duplicate: string;
    fix: string;
    invalid: string;
    templateHint: string;
    moved: string;
    removed: string;
  };
};

export const CV_V2_COPY: Record<"en" | "pt" | "es", Copy> = {
  en: {
    title: "Your CVs",
    newVersion: "New version",
    source: { BASE: "From profile", MANUAL: "Copy", MM_WEEKLY: "Prepared with AI", AI_REVIEW: "AI review", AI_LANG: "Other language", AI_JOB: "For a job (AI)" },
    forJob: "For: {job}",
    updated: "updated {date}",
    usedIn: { one: "in 1 application", many: "in {n} applications" },
    score: "{n}/100",
    scoreSr: "Score {n} out of 100",
    download: "Download",
    downloadFor: "Download PDF: {name}",
    rowMenu: "More actions for {name}",
    menu: { edit: "Edit", improve: "Improve with AI", translate: "Translate with AI", changes: "What the AI changed", analyse: "Analyse this version", template: "Template: {name}", word: "Download Word", text: "Download plain text", duplicate: "Duplicate", remove: "Delete CV", openJob: "See in Jobs" },
    status: { pending: "Preparing with AI…", failed: "The AI failed this time · no request used" },
    block: { busy: "This version already has a request in progress." },
    remove: {
      title: "Delete “{name}”?",
      none: "This can't be undone.",
      one: "It's linked to 1 application, which will have no CV. This can't be undone.",
      many: "It's linked to {n} applications, which will have no CV. This can't be undone.",
      confirm: "Delete CV",
      done: "CV deleted",
    },
    discardAi: { title: "Discard the AI version?", body: "The original version stays as it is. This can't be undone.", confirm: "Discard", done: "AI version discarded" },
    leave: { title: "Leave without saving?", body: "Your changes to this version will be lost.", confirm: "Leave without saving", cancel: "Keep editing" },
    translate: { title: "Translate with AI", field: "Language of the new version", submit: "Create translated version" },
    empty: { title: "You don't have CV versions yet", body: "Create the first one from your profile and adapt it to each kind of role.", action: "Create the first version" },
    locked: { title: "One CV for each kind of role", meta: "Part of Pro: versions, templates and Word" },
    seePlan: "See plan",
    created: "Version created",
    newVersionNote: "Section titles, dates and language names come out in this language. Your text stays as you wrote it in your profile: edit it here or use “Translate with AI” with Pro.",
    draftBack: "Your unsaved changes are back.",
    editor: {
      steps: "Steps",
      step: "Step",
      view: "View",
      required: "Give the version a name.",
      tooLong: "No more than {n} characters.",
      tooMany: "No more than {n}.",
      duplicate: "That skill is already in the list.",
      fix: "Fix the marked fields.",
      invalid: "That change can't be saved: roles, employers, dates, schools and languages come from your profile.",
      templateHint: "Changes the fonts and headings of the PDF and Word file. The text stays the same.",
      moved: "Moved to position {n} of {total}.",
      removed: "Removed.",
    },
  },
  pt: {
    title: "Os teus CVs",
    newVersion: "Nova versão",
    source: { BASE: "Do perfil", MANUAL: "Cópia", MM_WEEKLY: "Preparado com IA", AI_REVIEW: "Revisão IA", AI_LANG: "Outra língua", AI_JOB: "Para uma vaga (IA)" },
    forJob: "Para: {job}",
    updated: "atualizado {date}",
    usedIn: { one: "em 1 candidatura", many: "em {n} candidaturas" },
    score: "{n}/100",
    scoreSr: "Pontuação {n} de 100",
    download: "Descarregar",
    downloadFor: "Descarregar PDF: {name}",
    rowMenu: "Mais ações para {name}",
    menu: { edit: "Editar", improve: "Melhorar com IA", translate: "Traduzir com IA", changes: "O que a IA mudou", analyse: "Analisar esta versão", template: "Modelo: {name}", word: "Descarregar Word", text: "Descarregar texto simples", duplicate: "Duplicar", remove: "Apagar CV", openJob: "Ver em Vagas" },
    status: { pending: "A preparar com IA…", failed: "A IA falhou desta vez · não gastou pedidos" },
    block: { busy: "Esta versão já tem um pedido em curso." },
    remove: {
      title: "Apagar “{name}”?",
      none: "Não dá para desfazer.",
      one: "Está ligado a 1 candidatura, que fica sem CV. Não dá para desfazer.",
      many: "Está ligado a {n} candidaturas, que ficam sem CV. Não dá para desfazer.",
      confirm: "Apagar CV",
      done: "CV apagado",
    },
    discardAi: { title: "Descartar a versão da IA?", body: "A versão original fica como está. Não dá para desfazer.", confirm: "Descartar", done: "Versão da IA descartada" },
    leave: { title: "Sair sem guardar?", body: "As alterações a esta versão perdem-se.", confirm: "Sair sem guardar", cancel: "Continuar a editar" },
    translate: { title: "Traduzir com IA", field: "Língua da nova versão", submit: "Criar versão traduzida" },
    empty: { title: "Ainda não tens versões do CV", body: "Cria a primeira a partir do perfil e adapta-a a cada tipo de função.", action: "Criar a primeira versão" },
    locked: { title: "Um CV para cada tipo de função", meta: "Faz parte do Pro: versões, modelos e Word" },
    seePlan: "Ver plano",
    created: "Versão criada",
    newVersionNote: "Os títulos das secções, as datas e os nomes das línguas saem nesta língua. O teu texto fica como o escreveste no perfil: edita-o aqui ou usa “Traduzir com IA” com o Pro.",
    draftBack: "Recuperámos as alterações por guardar.",
    editor: {
      steps: "Passos",
      step: "Passo",
      view: "Ver",
      required: "Dá um nome à versão.",
      tooLong: "No máximo {n} caracteres.",
      tooMany: "No máximo {n}.",
      duplicate: "Essa skill já está na lista.",
      fix: "Corrige os campos marcados.",
      invalid: "Essa alteração não se pode guardar: funções, empregadores, datas, escolas e línguas vêm do teu perfil.",
      templateHint: "Muda as letras e os títulos do PDF e do Word. O texto fica igual.",
      moved: "Movido para a posição {n} de {total}.",
      removed: "Removido.",
    },
  },
  es: {
    title: "Tus CV",
    newVersion: "Nueva versión",
    source: { BASE: "Del perfil", MANUAL: "Copia", MM_WEEKLY: "Preparado con IA", AI_REVIEW: "Revisión IA", AI_LANG: "Otro idioma", AI_JOB: "Para una vacante (IA)" },
    forJob: "Para: {job}",
    updated: "actualizado {date}",
    usedIn: { one: "en 1 candidatura", many: "en {n} candidaturas" },
    score: "{n}/100",
    scoreSr: "Puntuación {n} de 100",
    download: "Descargar",
    downloadFor: "Descargar PDF: {name}",
    rowMenu: "Más acciones para {name}",
    menu: { edit: "Editar", improve: "Mejorar con IA", translate: "Traducir con IA", changes: "Qué cambió la IA", analyse: "Analizar esta versión", template: "Plantilla: {name}", word: "Descargar Word", text: "Descargar texto simple", duplicate: "Duplicar", remove: "Borrar CV", openJob: "Ver en Vacantes" },
    status: { pending: "Preparando con IA…", failed: "La IA falló esta vez · no gastó solicitudes" },
    block: { busy: "Esta versión ya tiene una solicitud en curso." },
    remove: {
      title: "¿Borrar “{name}”?",
      none: "No se puede deshacer.",
      one: "Está vinculado a 1 candidatura, que se queda sin CV. No se puede deshacer.",
      many: "Está vinculado a {n} candidaturas, que se quedan sin CV. No se puede deshacer.",
      confirm: "Borrar CV",
      done: "CV borrado",
    },
    discardAi: { title: "¿Descartar la versión de la IA?", body: "La versión original se queda como está. No se puede deshacer.", confirm: "Descartar", done: "Versión de la IA descartada" },
    leave: { title: "¿Salir sin guardar?", body: "Los cambios en esta versión se pierden.", confirm: "Salir sin guardar", cancel: "Seguir editando" },
    translate: { title: "Traducir con IA", field: "Idioma de la nueva versión", submit: "Crear versión traducida" },
    empty: { title: "Aún no tienes versiones del CV", body: "Crea la primera a partir del perfil y adáptala a cada tipo de puesto.", action: "Crear la primera versión" },
    locked: { title: "Un CV para cada tipo de puesto", meta: "Parte del Pro: versiones, plantillas y Word" },
    seePlan: "Ver plan",
    created: "Versión creada",
    newVersionNote: "Los títulos de las secciones, las fechas y los nombres de los idiomas salen en este idioma. Tu texto queda como lo escribiste en el perfil: edítalo aquí o usa “Traducir con IA” con el Pro.",
    draftBack: "Recuperamos los cambios sin guardar.",
    editor: {
      steps: "Pasos",
      step: "Paso",
      view: "Ver",
      required: "Pon un nombre a la versión.",
      tooLong: "Como máximo {n} caracteres.",
      tooMany: "Como máximo {n}.",
      duplicate: "Esa skill ya está en la lista.",
      fix: "Corrige los campos marcados.",
      invalid: "Ese cambio no se puede guardar: puestos, empleadores, fechas, centros e idiomas vienen de tu perfil.",
      templateHint: "Cambia las letras y los títulos del PDF y del Word. El texto no cambia.",
      moved: "Movido a la posición {n} de {total}.",
      removed: "Eliminado.",
    },
  },
};

/** The delete dialog's consequence for a version used in `n` applications. */
export function removeConsequence(c: Copy["remove"], n: number): string {
  return n <= 0 ? c.none : n === 1 ? c.one : c.many.replace("{n}", String(n));
}
