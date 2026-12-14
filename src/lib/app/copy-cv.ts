import type { CvTemplate } from "@/lib/cv/cv-options";
import type { AppLocale } from "./copy";

/** CV versions copy (APP-063). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  create: string;
  baseLabel: string;
  present: string;
  native: string;
  source: { BASE: string; MANUAL: string; MM_WEEKLY: string; AI_REVIEW: string; AI_LANG: string; AI_JOB: string };
  updated: string;
  edit: string;
  duplicate: string;
  remove: string;
  removeConfirm: string;
  download: string;
  formats: { pdf: string; docx: string; txt: string };
  empty: { title: string; body: string };
  editor: { title: string; label: string; headline: string; summary: string; skills: string; skillsHint: string; bullets: string; bulletsHint: string; save: string; cancel: string; facts: string };
  sections: { experience: string; education: string; skills: string; languages: string; certifications: string; links: string };
  saved: string;
  errors: Record<"signed_out" | "forbidden" | "not_found" | "invalid" | "limit" | "damaged", string>;
  locked: { title: string; body: string };
  readOnly: string;
} & CvExtra;

/** CV page additions (spec CV IA 2026-11-12): models, score, links to the rest of the app, AI states. */
type CvExtra = {
  more: string;
  newVersion: { title: string; name: string; namePh: string; language: string; note: string; create: string; cancel: string };
  check: { open: string; title: string; upload: string; version: string; uploadHint: string; pick: string; run: string; running: string; fileCounts: string; errors: Record<"signed_out" | "limit" | "no_file" | "rate_limited" | "file_too_large" | "invalid_file_type" | "file_unreadable" | "file_encrypted" | "not_found" | "forbidden", string> };
  wizard: {
    steps: { intro: string; role: string; facts: string; skills: string; layout: string; review: string };
    stepOf: string;
    back: string;
    next: string;
    save: string;
    close: string;
    preview: string;
    edit: string;
    roleOf: string;
    moveUp: string;
    moveDown: string;
    remove: string;
    addBullet: string;
    bulletPh: string;
    addSkill: string;
    skillPh: string;
    noBullets: string;
    roleOrder: string;
    factsNote: string;
    sectionsTitle: string;
    sectionsHint: string;
    reviewBody: string;
    discard: string;
  };
  language: string;
  templates: { label: string; choose: string; preview: string; use: string; current: string; names: Record<CvTemplate, string>; hints: Record<CvTemplate, string>; note: string };
  score: { label: string; none: string; improve: string; analyze: string; title: string; empty: string; delta: string; categories: Record<"format" | "structure" | "contact" | "impact" | "language", string>; error: string; thin: string };
  filters: { label: string; all: string; sort: string; byDate: string; byScore: string; mm: string; limit: string };
  usedIn: { one: string; many: string };
  mm: { forJob: string; open: string };
  ai: {
    improve: string;
    translate: string;
    translateTo: string;
    pending: string;
    pendingBody: string;
    failed: string;
    readyTitle: string;
    labelSuffix: string;
    quota: string;
    quotaOut: string;
    trialBanner: string;
    trialButton: string;
    seePlan: string;
    freeLocked: string;
    soon: string;
    notReviewable: string;
    notice: string;
    languagesNote: string;
    consent: { title: string; body: string; ok: string; cancel: string };
    changes: { open: string; title: string; before: string; after: string; empty: string; notes: string; keep: string; discard: string; discardConfirm: string; edit: string };
    errors: Record<
      "signed_out" | "forbidden" | "forbidden_trial" | "rate_limited" | "disabled" | "paused" | "not_found" | "not_reviewable" | "already_pending" | "quota" | "limit" | "same_language" | "bad_language" | "contact_in_text" | "consent" | "answers_language",
      string
    >;
  };
};

export const CV_COPY: Record<AppLocale, C> = {
  en: {
    title: "CVs",
    intro: "Versions of your CV for different roles. Download them as PDF, Word or plain text for application forms.",
    create: "New version from my profile",
    baseLabel: "Base CV",
    present: "Present",
    native: "Native",
    source: { BASE: "From profile", MANUAL: "Copy", MM_WEEKLY: "Market Match", AI_REVIEW: "AI review", AI_LANG: "Other language", AI_JOB: "For a role (AI)" },
    updated: "Updated {date}",
    edit: "Edit",
    duplicate: "Duplicate",
    remove: "Delete",
    removeConfirm: "Delete this version?",
    download: "Download",
    formats: { pdf: "PDF", docx: "Word (.docx)", txt: "Plain text" },
    empty: { title: "No CV versions yet.", body: "Create the first one from your profile, then adapt it for each kind of role." },
    editor: { title: "Edit version", label: "Version name", headline: "Headline", summary: "Summary", skills: "Skills", skillsHint: "Separate with commas; order matters.", bullets: "{role} — points", bulletsHint: "One per line.", save: "Save", cancel: "Cancel", facts: "Roles, employers and dates come from your profile and cannot be changed here." },
    sections: { experience: "Experience", education: "Education", skills: "Skills", languages: "Languages", certifications: "Certificates", links: "Links" },
    saved: "Saved",
    errors: { signed_out: "Sign in again.", forbidden: "This needs SOJI Pro.", not_found: "That version no longer exists.", invalid: "Check the fields and try again.", limit: "You can keep up to 20 versions.", damaged: "This version can no longer be edited. Make a new one from your profile." },
    locked: { title: "A CV for every kind of role", body: "Keep versions of your CV and download them as PDF, Word or text." },
    newVersion: { title: "New CV version", name: "Version name", namePh: "For example: AI rater · EN", language: "Language of the CV", note: "Section titles, dates and language names come out in this language. Your own words stay as you wrote them in your profile: edit them here, or use “Other language” with Pro.", create: "Create version", cancel: "Cancel" },
    check: {
      open: "Check a CV",
      title: "Check a CV",
      upload: "Upload a file",
      version: "One of my versions",
      uploadHint: "PDF or Word, up to 5 MB.",
      pick: "Choose a version",
      run: "Check",
      running: "Checking…",
      fileCounts: "Checking your versions never uses your monthly checks.",
      errors: { signed_out: "Sign in again.", limit: "You have used this month's free checks.", no_file: "Choose a file first.", rate_limited: "Too many checks in a short time. Try again in a while.", file_too_large: "The file is larger than 5 MB.", invalid_file_type: "Use a PDF or Word file.", file_unreadable: "We could not read this file.", file_encrypted: "This file is password-protected.", not_found: "That version no longer exists.", forbidden: "This needs SOJI Pro." },
    },
    wizard: {
      steps: { intro: "Headline and summary", role: "Experience", facts: "Education and languages", skills: "Skills", layout: "Order and model", review: "Review" },
      stepOf: "Step {n} of {total}",
      back: "Back",
      next: "Next",
      save: "Save version",
      close: "Close",
      preview: "Preview",
      edit: "Edit",
      roleOf: "Experience {n} of {total}",
      moveUp: "Move up",
      moveDown: "Move down",
      remove: "Remove",
      addBullet: "Add a point",
      bulletPh: "What you did and the result",
      addSkill: "Add",
      skillPh: "A skill you have",
      noBullets: "No points yet.",
      roleOrder: "Position of this experience in the CV",
      factsNote: "Schools, languages and certificates come from your profile. Change them there.",
      sectionsTitle: "Order of the sections",
      sectionsHint: "Your name and contact details always stay at the top.",
      reviewBody: "Check the preview. When you save, the score is calculated again.",
      discard: "Close without saving your changes?",
    },
    more: "More actions",
    language: "Language",
    templates: {
      label: "Model",
      choose: "Choose the model",
      preview: "Preview",
      use: "Use this model",
      current: "In use",
      names: { classic: "Classic", compact: "Compact", modern: "Modern", executive: "Executive", minimal: "Minimal", elegant: "Elegant", bold: "Bold", banner: "Banner", sidebar: "Sidebar", split: "Side column" },
      hints: { classic: "Blue headings, balanced spacing.", compact: "Smaller text, fits more on a page.", modern: "Larger name, more air.", executive: "Spaced capital headings, thin rules.", minimal: "Black only, generous spacing.", elegant: "Serif type, centred name and headings.", bold: "Big name, headings marked with a colour block.", banner: "Name and contacts on a colour band at the top.", sidebar: "Dark side column with contacts, skills and languages.", split: "Light column on the right for contacts and skills." },
      note: "The one-column models are read the same way by application systems; Sidebar and Side column are more visual but some systems read two columns out of order.",
    },
    score: {
      label: "Score",
      none: "Not scored yet",
      improve: "What to improve",
      analyze: "Analyse this version",
      title: "Analysis of this version",
      empty: "Nothing to fix: this version passes every check.",
      delta: "{from} → {to}",
      categories: { format: "Format", structure: "Structure", contact: "Contact", impact: "Impact", language: "Language" },
      error: "We could not analyse this version. Try again.",
      thin: "Too little text for a score. Add your experience with at least 3 bullet points in your profile, then create a new version.",
    },
    filters: { label: "Show", all: "All versions", sort: "Sort by", byDate: "Most recent", byScore: "Highest score", mm: "Market Match", limit: "You have 20 versions, the limit. Delete one you no longer use to create another." },
    usedIn: { one: "Used in 1 application", many: "Used in {n} applications" },
    mm: { forJob: "For: {job}", open: "See in Market Match" },
    ai: {
      improve: "Improve with AI",
      translate: "Other language",
      translateTo: "Make a version in…",
      pending: "Preparing…",
      pendingBody: "Preparing your new version. It usually takes less than 30 minutes. You can leave this page; we will send you a notification.",
      failed: "We could not do this one this time. None of your requests was used. Try again.",
      readyTitle: "Your new CV version is ready",
      labelSuffix: "AI",
      quota: "{left} of {limit} AI credits left (shared by every AI feature)",
      quotaOut: "You have used your {limit} AI credits. See when they renew in Plan.",
      trialBanner: "In the 7 free days you can use the CV check, the editor and the models. The AI review and versions in other languages come with Pro (they use your AI credits).",
      trialButton: "The AI review comes with SOJI Pro. In the 7 free days you can use the CV check, the editor and the models.",
      seePlan: "See plan",
      freeLocked: "The AI review is part of SOJI Pro. Subscribe to use it.",
      soon: "The AI review is coming soon.",
      notReviewable: "This version is already tailored to a job. Improve the version it came from instead.",
      notice: "Made by AI. Check that everything is right before you send it. We do not invent numbers, titles or dates, and we show everything that changed.",
      languagesNote: "Available languages: English, Portuguese, Spanish, French, German and Italian.",
      consent: {
        title: "Send this CV to an AI service?",
        body: "To improve or translate it, we send the text of this CV, without your name or contact details, to an AI service. We ask only once. Automatic checks stop invented numbers, employers, titles and dates.",
        ok: "Agree and continue",
        cancel: "Cancel",
      },
      changes: {
        open: "What changed",
        title: "What the AI changed",
        before: "Before",
        after: "After",
        empty: "The AI kept the wording as it was.",
        notes: "Tips",
        keep: "Keep this version",
        discard: "Discard",
        discardConfirm: "Delete this AI version? The original stays as it is.",
        edit: "Edit",
      },
      errors: {
        signed_out: "Sign in again.",
        forbidden: "The AI review is part of SOJI Pro.",
        forbidden_trial: "The AI review comes with SOJI Pro, not with the 7 free days.",
        rate_limited: "Too many requests in a short time. Try again in a while.",
        disabled: "The AI review is coming soon.",
        not_found: "That version no longer exists.",
        not_reviewable: "This version is already tailored to a job. Improve the version it came from instead.",
        already_pending: "This version already has a request in progress.",
        paused: "The AI is paused until the start of next month (or until the limit is reviewed); it does not use your allowance.",
        quota: "You have used your AI credits. See when they renew in Plan.",
        limit: "You have 20 versions, the limit. Delete one first.",
        same_language: "This version is already in that language.",
        bad_language: "That language is not available.",
        answers_language: "Write your answers in English, Portuguese, Spanish, French, German or Italian so we can check every fact. Nothing was used.",
        contact_in_text: "Remove e-mails, phone numbers and addresses from the text of this version first: they never go to the AI.",
        consent: "We need your agreement first.",
      },
    },
    readOnly: "Read-only: you can still download your versions. Renew to edit them.",
  },
  pt: {
    title: "CVs",
    intro: "Versões do teu CV para funções diferentes. Descarrega em PDF, Word ou texto simples para formulários.",
    create: "Nova versão a partir do perfil",
    baseLabel: "CV base",
    present: "Atual",
    native: "Nativo",
    source: { BASE: "Do perfil", MANUAL: "Cópia", MM_WEEKLY: "Market Match", AI_REVIEW: "Revisão IA", AI_LANG: "Outra língua", AI_JOB: "Para uma vaga (IA)" },
    updated: "Atualizado a {date}",
    edit: "Editar",
    duplicate: "Duplicar",
    remove: "Apagar",
    removeConfirm: "Apagar esta versão?",
    download: "Descarregar",
    formats: { pdf: "PDF", docx: "Word (.docx)", txt: "Texto simples" },
    empty: { title: "Ainda não tens versões do CV.", body: "Cria a primeira a partir do perfil e adapta-a a cada tipo de função." },
    editor: { title: "Editar versão", label: "Nome da versão", headline: "Título", summary: "Resumo", skills: "Skills", skillsHint: "Separa com vírgulas; a ordem conta.", bullets: "{role} — pontos", bulletsHint: "Um por linha.", save: "Guardar", cancel: "Cancelar", facts: "Funções, empregadores e datas vêm do teu perfil e não se mudam aqui." },
    sections: { experience: "Experiência", education: "Educação", skills: "Skills", languages: "Línguas", certifications: "Certificados", links: "Links" },
    saved: "Guardado",
    errors: { signed_out: "Entra outra vez.", forbidden: "Isto precisa do SOJI Pro.", not_found: "Essa versão já não existe.", invalid: "Verifica os campos e tenta outra vez.", limit: "Podes guardar até 20 versões.", damaged: "Esta versão já não se pode editar. Cria uma nova a partir do teu perfil." },
    locked: { title: "Um CV para cada tipo de função", body: "Guarda versões do teu CV e descarrega-as em PDF, Word ou texto." },
    newVersion: { title: "Nova versão do CV", name: "Nome da versão", namePh: "Por exemplo: Avaliador de IA · EN", language: "Língua do CV", note: "Os títulos das secções, as datas e os nomes das línguas saem nesta língua. O teu texto fica como o escreveste no perfil: edita-o aqui ou usa “Outra língua” com o Pro.", create: "Criar versão", cancel: "Cancelar" },
    check: {
      open: "Verificar CV",
      title: "Verificar um CV",
      upload: "Enviar ficheiro",
      version: "Uma versão minha",
      uploadHint: "PDF ou Word, até 5 MB.",
      pick: "Escolhe uma versão",
      run: "Verificar",
      running: "A verificar…",
      fileCounts: "Verificar as tuas versões nunca gasta as verificações do mês.",
      errors: { signed_out: "Entra outra vez.", limit: "Já usaste as verificações grátis deste mês.", no_file: "Escolhe primeiro um ficheiro.", rate_limited: "Demasiadas verificações em pouco tempo. Tenta daqui a pouco.", file_too_large: "O ficheiro tem mais de 5 MB.", invalid_file_type: "Usa um ficheiro PDF ou Word.", file_unreadable: "Não conseguimos ler este ficheiro.", file_encrypted: "Este ficheiro está protegido por password.", not_found: "Essa versão já não existe.", forbidden: "Isto precisa do SOJI Pro." },
    },
    wizard: {
      steps: { intro: "Título e resumo", role: "Experiência", facts: "Educação e línguas", skills: "Skills", layout: "Ordem e modelo", review: "Rever" },
      stepOf: "Passo {n} de {total}",
      back: "Voltar",
      next: "Seguinte",
      save: "Guardar versão",
      close: "Fechar",
      preview: "Pré-visualização",
      edit: "Editar",
      roleOf: "Experiência {n} de {total}",
      moveUp: "Subir",
      moveDown: "Descer",
      remove: "Remover",
      addBullet: "Acrescentar um ponto",
      bulletPh: "O que fizeste e o resultado",
      addSkill: "Acrescentar",
      skillPh: "Uma skill que tens",
      noBullets: "Ainda sem pontos.",
      roleOrder: "Posição desta experiência no CV",
      factsNote: "Escolas, línguas e certificados vêm do teu perfil. Muda-os lá.",
      sectionsTitle: "Ordem das secções",
      sectionsHint: "O teu nome e contactos ficam sempre no topo.",
      reviewBody: "Confirma a pré-visualização. Ao guardar, a pontuação é calculada outra vez.",
      discard: "Fechar sem guardar as alterações?",
    },
    more: "Mais ações",
    language: "Língua",
    templates: {
      label: "Modelo",
      choose: "Escolher o modelo",
      preview: "Pré-visualizar",
      use: "Usar este modelo",
      current: "Em uso",
      names: { classic: "Clássico", compact: "Compacto", modern: "Moderno", executive: "Executivo", minimal: "Minimalista", elegant: "Elegante", bold: "Marcante", banner: "Faixa", sidebar: "Barra lateral", split: "Coluna lateral" },
      hints: { classic: "Títulos a azul, espaço equilibrado.", compact: "Letra mais pequena, cabe mais numa página.", modern: "Nome maior, mais espaço.", executive: "Títulos em maiúsculas espaçadas, linhas finas.", minimal: "Só preto, muito espaço.", elegant: "Letra serifada, nome e títulos ao centro.", bold: "Nome grande, títulos marcados com um bloco de cor.", banner: "Nome e contactos numa faixa de cor no topo.", sidebar: "Coluna escura com contactos, competências e línguas.", split: "Coluna clara à direita para contactos e competências." },
      note: "Os modelos de uma coluna leem-se da mesma forma nos sistemas de candidatura; Barra lateral e Coluna lateral são mais visuais, mas alguns sistemas leem duas colunas fora de ordem.",
    },
    score: {
      label: "Pontuação",
      none: "Ainda sem pontuação",
      improve: "O que melhorar",
      analyze: "Analisar esta versão",
      title: "Análise desta versão",
      empty: "Nada a corrigir: esta versão passa em todas as verificações.",
      delta: "{from} → {to}",
      categories: { format: "Formato", structure: "Estrutura", contact: "Contacto", impact: "Impacto", language: "Língua" },
      error: "Não conseguimos analisar esta versão. Tenta outra vez.",
      thin: "Pouco texto para dar uma pontuação. Acrescenta a tua experiência com pelo menos 3 pontos no perfil e cria uma nova versão.",
    },
    filters: { label: "Mostrar", all: "Todas as versões", sort: "Ordenar por", byDate: "Mais recentes", byScore: "Pontuação mais alta", mm: "Market Match", limit: "Tens 20 versões, o limite. Apaga uma que já não uses para criar outra." },
    usedIn: { one: "Usado em 1 candidatura", many: "Usado em {n} candidaturas" },
    mm: { forJob: "Para: {job}", open: "Ver no Market Match" },
    ai: {
      improve: "Melhorar com IA",
      translate: "Outra língua",
      translateTo: "Criar uma versão em…",
      pending: "A preparar…",
      pendingBody: "A preparar a tua nova versão. Costuma demorar menos de 30 minutos. Podes sair desta página; avisamos-te com uma notificação.",
      failed: "Desta vez não conseguimos. Não gastámos nenhum dos teus pedidos. Tenta outra vez.",
      readyTitle: "A tua nova versão do CV está pronta",
      labelSuffix: "IA",
      quota: "Restam {left} de {limit} créditos IA (partilhados por todas as funções de IA)",
      quotaOut: "Já usaste os {limit} créditos IA. Vê em Plano quando renovam.",
      trialBanner: "Nos 7 dias grátis podes usar o CV check, o editor e os modelos. A revisão com IA e as versões noutras línguas ficam disponíveis no Pro (usam os teus créditos IA).",
      trialButton: "A revisão com IA fica disponível quando subscreves o Pro. Nos 7 dias grátis podes usar o CV check, o editor e os modelos.",
      seePlan: "Ver plano",
      freeLocked: "A revisão com IA é do SOJI Pro. Subscreve para a usar.",
      soon: "A revisão com IA chega em breve.",
      notReviewable: "Esta versão já está ajustada a uma vaga. Melhora antes a versão de onde veio.",
      notice: "Feito por IA. Confirma que está tudo certo antes de enviar. Não inventamos números, cargos nem datas, e mostramos tudo o que mudou.",
      languagesNote: "Línguas disponíveis: inglês, português, espanhol, francês, alemão e italiano.",
      consent: {
        title: "Enviar este CV a um serviço de IA?",
        body: "Para o melhorar ou traduzir, enviamos o texto deste CV, sem o teu nome nem contactos, a um serviço de IA. Só perguntamos uma vez. Verificações automáticas impedem números, empregadores, cargos e datas inventados.",
        ok: "Aceitar e continuar",
        cancel: "Cancelar",
      },
      changes: {
        open: "O que mudou",
        title: "O que a IA mudou",
        before: "Antes",
        after: "Depois",
        empty: "A IA manteve o texto como estava.",
        notes: "Dicas",
        keep: "Guardar esta versão",
        discard: "Descartar",
        discardConfirm: "Apagar esta versão da IA? A original fica como está.",
        edit: "Editar",
      },
      errors: {
        signed_out: "Entra outra vez.",
        forbidden: "A revisão com IA é do SOJI Pro.",
        forbidden_trial: "A revisão com IA está incluída no SOJI Pro, não nos 7 dias grátis.",
        rate_limited: "Demasiados pedidos em pouco tempo. Tenta daqui a pouco.",
        disabled: "A revisão com IA chega em breve.",
        not_found: "Essa versão já não existe.",
        not_reviewable: "Esta versão já está ajustada a uma vaga. Melhora antes a versão de onde veio.",
        already_pending: "Esta versão já tem um pedido em curso.",
        paused: "A IA está em pausa até ao início do próximo mês (ou até o limite ser revisto); não gasta o teu limite.",
        quota: "Já usaste os teus créditos IA. Vê em Plano quando renovam.",
        limit: "Tens 20 versões, o limite. Apaga uma primeiro.",
        same_language: "Esta versão já está nessa língua.",
        bad_language: "Essa língua não está disponível.",
        answers_language: "Escreve as respostas em português, inglês, espanhol, francês, alemão ou italiano, para podermos verificar cada facto. Não gastou nada.",
        contact_in_text: "Tira primeiro e-mails, telefones e moradas do texto desta versão: nunca vão para a IA.",
        consent: "Precisamos primeiro da tua autorização.",
      },
    },
    readOnly: "Só leitura: continuas a poder descarregar as versões. Renova para as editar.",
  },
  es: {
    title: "CVs",
    intro: "Versiones de tu CV para distintos puestos. Descárgalas en PDF, Word o texto plano para formularios.",
    create: "Nueva versión desde mi perfil",
    baseLabel: "CV base",
    present: "Actualidad",
    native: "Nativo",
    source: { BASE: "Del perfil", MANUAL: "Copia", MM_WEEKLY: "Market Match", AI_REVIEW: "Revisión IA", AI_LANG: "Otro idioma", AI_JOB: "Para una oferta (IA)" },
    updated: "Actualizado el {date}",
    edit: "Editar",
    duplicate: "Duplicar",
    remove: "Eliminar",
    removeConfirm: "¿Eliminar esta versión?",
    download: "Descargar",
    formats: { pdf: "PDF", docx: "Word (.docx)", txt: "Texto plano" },
    empty: { title: "Aún no tienes versiones del CV.", body: "Crea la primera desde tu perfil y adáptala a cada tipo de puesto." },
    editor: { title: "Editar versión", label: "Nombre de la versión", headline: "Título", summary: "Resumen", skills: "Skills", skillsHint: "Separa con comas; el orden importa.", bullets: "{role} — puntos", bulletsHint: "Uno por línea.", save: "Guardar", cancel: "Cancelar", facts: "Puestos, empleadores y fechas vienen de tu perfil y no se cambian aquí." },
    sections: { experience: "Experiencia", education: "Formación", skills: "Skills", languages: "Idiomas", certifications: "Certificados", links: "Enlaces" },
    saved: "Guardado",
    errors: { signed_out: "Vuelve a entrar.", forbidden: "Esto necesita SOJI Pro.", not_found: "Esa versión ya no existe.", invalid: "Revisa los campos e inténtalo de nuevo.", limit: "Puedes guardar hasta 20 versiones.", damaged: "Esta versión ya no se puede editar. Crea una nueva desde tu perfil." },
    locked: { title: "Un CV para cada tipo de puesto", body: "Guarda versiones de tu CV y descárgalas en PDF, Word o texto." },
    newVersion: { title: "Nueva versión del CV", name: "Nombre de la versión", namePh: "Por ejemplo: Evaluador de IA · EN", language: "Idioma del CV", note: "Los títulos de las secciones, las fechas y los nombres de idiomas salen en este idioma. Tu texto queda como lo escribiste en el perfil: edítalo aquí o usa “Otro idioma” con Pro.", create: "Crear versión", cancel: "Cancelar" },
    check: {
      open: "Revisar CV",
      title: "Revisar un CV",
      upload: "Subir archivo",
      version: "Una de mis versiones",
      uploadHint: "PDF o Word, hasta 5 MB.",
      pick: "Elige una versión",
      run: "Revisar",
      running: "Revisando…",
      fileCounts: "Revisar tus versiones nunca gasta las revisiones del mes.",
      errors: { signed_out: "Vuelve a entrar.", limit: "Ya has usado las revisiones gratis de este mes.", no_file: "Elige primero un archivo.", rate_limited: "Demasiadas revisiones en poco tiempo. Inténtalo dentro de un rato.", file_too_large: "El archivo pesa más de 5 MB.", invalid_file_type: "Usa un archivo PDF o Word.", file_unreadable: "No pudimos leer este archivo.", file_encrypted: "Este archivo está protegido con contraseña.", not_found: "Esa versión ya no existe.", forbidden: "Esto necesita SOJI Pro." },
    },
    wizard: {
      steps: { intro: "Título y resumen", role: "Experiencia", facts: "Formación e idiomas", skills: "Skills", layout: "Orden y modelo", review: "Revisar" },
      stepOf: "Paso {n} de {total}",
      back: "Atrás",
      next: "Siguiente",
      save: "Guardar versión",
      close: "Cerrar",
      preview: "Vista previa",
      edit: "Editar",
      roleOf: "Experiencia {n} de {total}",
      moveUp: "Subir",
      moveDown: "Bajar",
      remove: "Quitar",
      addBullet: "Añadir un punto",
      bulletPh: "Qué hiciste y el resultado",
      addSkill: "Añadir",
      skillPh: "Una skill que tienes",
      noBullets: "Aún sin puntos.",
      roleOrder: "Posición de esta experiencia en el CV",
      factsNote: "Centros, idiomas y certificados vienen de tu perfil. Cámbialos allí.",
      sectionsTitle: "Orden de las secciones",
      sectionsHint: "Tu nombre y tus datos de contacto siempre quedan arriba.",
      reviewBody: "Revisa la vista previa. Al guardar, la puntuación se calcula de nuevo.",
      discard: "¿Cerrar sin guardar los cambios?",
    },
    more: "Más acciones",
    language: "Idioma",
    templates: {
      label: "Modelo",
      choose: "Elegir el modelo",
      preview: "Vista previa",
      use: "Usar este modelo",
      current: "En uso",
      names: { classic: "Clásico", compact: "Compacto", modern: "Moderno", executive: "Ejecutivo", minimal: "Minimalista", elegant: "Elegante", bold: "Marcado", banner: "Franja", sidebar: "Barra lateral", split: "Columna lateral" },
      hints: { classic: "Títulos en azul, espacio equilibrado.", compact: "Letra más pequeña, cabe más en una página.", modern: "Nombre más grande, más aire.", executive: "Títulos en mayúsculas espaciadas, líneas finas.", minimal: "Solo negro, mucho espacio.", elegant: "Letra con serifa, nombre y títulos centrados.", bold: "Nombre grande, títulos marcados con un bloque de color.", banner: "Nombre y contactos en una franja de color arriba.", sidebar: "Columna oscura con contactos, competencias e idiomas.", split: "Columna clara a la derecha para contactos y competencias." },
      note: "Los modelos de una columna se leen igual en los sistemas de selección; Barra lateral y Columna lateral son más visuales, pero algunos sistemas leen dos columnas fuera de orden.",
    },
    score: {
      label: "Puntuación",
      none: "Aún sin puntuación",
      improve: "Qué mejorar",
      analyze: "Analizar esta versión",
      title: "Análisis de esta versión",
      empty: "Nada que corregir: esta versión pasa todas las comprobaciones.",
      delta: "{from} → {to}",
      categories: { format: "Formato", structure: "Estructura", contact: "Contacto", impact: "Impacto", language: "Idioma" },
      error: "No pudimos analizar esta versión. Inténtalo de nuevo.",
      thin: "Poco texto para dar una puntuación. Añade tu experiencia con al menos 3 puntos en tu perfil y crea una nueva versión.",
    },
    filters: { label: "Mostrar", all: "Todas las versiones", sort: "Ordenar por", byDate: "Más recientes", byScore: "Mayor puntuación", mm: "Market Match", limit: "Tienes 20 versiones, el límite. Elimina una que ya no uses para crear otra." },
    usedIn: { one: "Usado en 1 candidatura", many: "Usado en {n} candidaturas" },
    mm: { forJob: "Para: {job}", open: "Ver en Market Match" },
    ai: {
      improve: "Mejorar con IA",
      translate: "Otro idioma",
      translateTo: "Crear una versión en…",
      pending: "Preparando…",
      pendingBody: "Preparando tu nueva versión. Suele tardar menos de 30 minutos. Puedes salir de esta página; te avisaremos con una notificación.",
      failed: "Esta vez no lo conseguimos. No hemos gastado ninguna de tus solicitudes. Inténtalo de nuevo.",
      readyTitle: "Tu nueva versión del CV está lista",
      labelSuffix: "IA",
      quota: "Te quedan {left} de {limit} créditos IA (compartidos por todas las funciones de IA)",
      quotaOut: "Ya has usado tus {limit} créditos IA. Mira en Plan cuándo se renuevan.",
      trialBanner: "En los 7 días gratis puedes usar el CV check, el editor y los modelos. La revisión con IA y las versiones en otros idiomas están en Pro (usan tus créditos IA).",
      trialButton: "La revisión con IA está disponible cuando te suscribes a Pro. En los 7 días gratis puedes usar el CV check, el editor y los modelos.",
      seePlan: "Ver plan",
      freeLocked: "La revisión con IA es de SOJI Pro. Suscríbete para usarla.",
      soon: "La revisión con IA llega pronto.",
      notReviewable: "Esta versión ya está ajustada a una oferta. Mejora antes la versión de la que salió.",
      notice: "Hecho por IA. Comprueba que todo está bien antes de enviarlo. No inventamos números, cargos ni fechas, y mostramos todo lo que cambió.",
      languagesNote: "Idiomas disponibles: inglés, portugués, español, francés, alemán e italiano.",
      consent: {
        title: "¿Enviar este CV a un servicio de IA?",
        body: "Para mejorarlo o traducirlo, enviamos el texto de este CV, sin tu nombre ni tus datos de contacto, a un servicio de IA. Solo lo preguntamos una vez. Comprobaciones automáticas impiden números, empleadores, cargos y fechas inventados.",
        ok: "Aceptar y continuar",
        cancel: "Cancelar",
      },
      changes: {
        open: "Qué cambió",
        title: "Qué cambió la IA",
        before: "Antes",
        after: "Después",
        empty: "La IA dejó el texto como estaba.",
        notes: "Consejos",
        keep: "Guardar esta versión",
        discard: "Descartar",
        discardConfirm: "¿Eliminar esta versión de la IA? La original se queda como está.",
        edit: "Editar",
      },
      errors: {
        signed_out: "Vuelve a entrar.",
        forbidden: "La revisión con IA es de SOJI Pro.",
        forbidden_trial: "La revisión con IA está incluida en SOJI Pro, no en los 7 días gratis.",
        rate_limited: "Demasiadas solicitudes en poco tiempo. Inténtalo dentro de un rato.",
        disabled: "La revisión con IA llega pronto.",
        not_found: "Esa versión ya no existe.",
        not_reviewable: "Esta versión ya está ajustada a una oferta. Mejora antes la versión de la que salió.",
        already_pending: "Esta versión ya tiene una solicitud en curso.",
        paused: "La IA está en pausa hasta el inicio del próximo mes (o hasta que se revise el límite); no gasta tu límite.",
        quota: "Ya has usado tus créditos IA. Mira en Plan cuándo se renuevan.",
        limit: "Tienes 20 versiones, el límite. Elimina una primero.",
        same_language: "Esta versión ya está en ese idioma.",
        bad_language: "Ese idioma no está disponible.",
        answers_language: "Escribe las respuestas en español, inglés, portugués, francés, alemán o italiano, para que podamos verificar cada dato. No se ha gastado nada.",
        contact_in_text: "Quita primero correos, teléfonos y direcciones del texto de esta versión: nunca van a la IA.",
        consent: "Primero necesitamos tu autorización.",
      },
    },
    readOnly: "Solo lectura: puedes seguir descargando tus versiones. Renueva para editarlas.",
  },
};

/**
 * Codex provider (Pedro, 2026-12-08, decision 1) · the CV review / other-language consent naming Anthropic AND OpenAI (CV-AI
 * consent "2026-12-08"). Shown only while the admin switch "ai_codex_consent" is on; off, CV_COPY above is exactly the
 * production text.
 */
const CODEX_CV_CONSENT: Record<AppLocale, Pick<C["ai"]["consent"], "title" | "body">> = {
  en: {
    title: "Send this CV to our AI providers?",
    body: "To improve or translate it, we send the text of this CV, without your name or contact details, to our AI providers (Anthropic and OpenAI). We ask only once. Automatic checks stop invented numbers, employers, titles and dates.",
  },
  pt: {
    title: "Enviar este CV aos nossos fornecedores de IA?",
    body: "Para o melhorar ou traduzir, enviamos o texto deste CV, sem o teu nome nem contactos, aos nossos fornecedores de IA (Anthropic e OpenAI). Só perguntamos uma vez. Verificações automáticas impedem números, empregadores, cargos e datas inventados.",
  },
  es: {
    title: "¿Enviar este CV a nuestros proveedores de IA?",
    body: "Para mejorarlo o traducirlo, enviamos el texto de este CV, sin tu nombre ni tus datos de contacto, a nuestros proveedores de IA (Anthropic y OpenAI). Solo lo preguntamos una vez. Comprobaciones automáticas impiden números, empleadores, cargos y fechas inventados.",
  },
};
/** The CV copy for the switch state: on → the CV-AI consent naming Anthropic and OpenAI; off → production. */
export function cvCopyFor(l: AppLocale, codexOn: boolean): C {
  const base = CV_COPY[l];
  return codexOn ? { ...base, ai: { ...base.ai, consent: { ...base.ai.consent, ...CODEX_CV_CONSENT[l] } } } : base;
}

/**
 * R4-M2 · Definições › "IA no CV" (review and other language): the CV-AI consent with its date, "Retirar" and Desfazer.
 * Off (or an older consent): the production text ("an AI service"); on with the "2026-12-08" text: Anthropic and OpenAI.
 */
export type CvConsentSettingsCopy = { title: string; given: string; none: string; withdraw: string; withdrawn: string; restored: string };
const CV_CONSENT_SETTINGS: Record<AppLocale, CvConsentSettingsCopy> = {
  en: {
    title: "AI on your CV",
    given: "On {date} you agreed that the text of your CV (without your name or contact details) goes to an AI service, only to improve or translate it.",
    none: "You have not agreed yet. We ask the first time you improve or translate a CV with AI.",
    withdraw: "Withdraw consent",
    withdrawn: "Consent withdrawn. We ask again the next time you improve or translate a CV with AI.",
    restored: "Consent restored",
  },
  pt: {
    title: "IA no CV",
    given: "A {date} aceitaste que o texto do teu CV (sem o teu nome nem contactos) vá para um serviço de IA, só para o melhorar ou traduzir.",
    none: "Ainda não aceitaste. Perguntamos da primeira vez que melhorares ou traduzires um CV com IA.",
    withdraw: "Retirar consentimento",
    withdrawn: "Consentimento retirado. Perguntamos outra vez da próxima vez que melhorares ou traduzires um CV com IA.",
    restored: "Consentimento reposto",
  },
  es: {
    title: "IA en tu CV",
    given: "El {date} aceptaste que el texto de tu CV (sin tu nombre ni tus datos de contacto) vaya a un servicio de IA, solo para mejorarlo o traducirlo.",
    none: "Aún no lo has aceptado. Te lo preguntamos la primera vez que mejores o traduzcas un CV con IA.",
    withdraw: "Retirar el consentimiento",
    withdrawn: "Consentimiento retirado. Te lo preguntamos de nuevo la próxima vez que mejores o traduzcas un CV con IA.",
    restored: "Consentimiento restablecido",
  },
};
const CODEX_CV_CONSENT_SETTINGS: Record<AppLocale, Pick<CvConsentSettingsCopy, "given">> = {
  en: { given: "On {date} you agreed that the text of your CV (without your name or contact details) goes to our AI providers (Anthropic and OpenAI), only to improve or translate it." },
  pt: { given: "A {date} aceitaste que o texto do teu CV (sem o teu nome nem contactos) vá para os nossos fornecedores de IA (Anthropic e OpenAI), só para o melhorar ou traduzir." },
  es: { given: "El {date} aceptaste que el texto de tu CV (sin tu nombre ni tus datos de contacto) vaya a nuestros proveedores de IA (Anthropic y OpenAI), solo para mejorarlo o traducirlo." },
};
export function cvConsentSettingsFor(l: AppLocale, codexOn: boolean): CvConsentSettingsCopy {
  return codexOn ? { ...CV_CONSENT_SETTINGS[l], ...CODEX_CV_CONSENT_SETTINGS[l] } : CV_CONSENT_SETTINGS[l];
}
