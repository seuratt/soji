import type { AppLocale } from "./copy";
import type { ProfileStepKey } from "./profile-v2";

/** Message words of the editor errors ("tooMany:6" uses `tooMany` with {n} = 6). */
export type ProfileErrorWord = "required" | "endBeforeStart" | "url" | "date" | "rate" | "hours" | "status" | "future" | "invalid" | "tooMany" | "tooLong";

/**
 * Perfil v2 (APP-529): page, completeness row, "O que procuras", CV check, Revisão humana and the editor sheet.
 * Field labels of the editor reuse PROFILE_COPY (same fields as v1); CV check texts reuse CVCHECK_COPY.
 * `{x}` placeholders are filled with already formatted values.
 */
export type ProfileV2Copy = {
  title: string;
  edit: string;
  importCv: string;
  more: string;
  /** Meta line when the profile has no title, role or country yet. */
  metaEmpty: string;
  complete: string;
  completeAction: string;
  /** Free plan: the missing step needs Pro. */
  lockedStep: string;
  steps: Record<ProfileStepKey, { missing: string; why: string }>;
  invite: { title: string; meta: string; trial: string; plan: string };
  wants: { title: string; edit: string; roles: string; field: string; rate: string; hours: string; where: string; unset: string; rateValue: string; hoursValue: string; timezones: string };
  check: { title: string; row: string; meta: string; left: string; none: string; unlimited: string };
  review: { row: string; meta: string };
  cvs: { title: string; row: string; meta: string };
  editor: {
    title: string;
    description: string;
    save: string;
    noChanges: string;
    kept: string;
    saved: string;
    saveFailed: string;
    locked: { title: string; body: string };
    add: { exp: string; edu: string; cert: string; lang: string; workAuth: string; link: string };
    item: { exp: string; edu: string; cert: string; lang: string; workAuth: string; link: string };
    remove: string;
    rolesFull: string;
    rolesCount: string;
    noAcademy: string;
    errors: Record<ProfileErrorWord, string>;
    fixFields: string;
    invalidSection: string;
    rateHint: string;
    atMax: string;
    discard: { title: string; body: string; confirm: string; cancel: string };
  };
  cvCheck: { fileLabel: string; fileHint: string; fileType: string; fileSize: string; noFile: string; again: string; plan: string; trial: string; announce: string };
  importDialog: { fileLabel: string; fileHint: string; noFile: string };
};

export const PROFILE_V2_COPY: Record<AppLocale, ProfileV2Copy> = {
  en: {
    title: "Profile",
    edit: "Edit profile",
    importCv: "Import from CV",
    more: "More profile actions",
    metaEmpty: "Add what you do and where you live to get better picks",
    complete: "Profile {n}% complete",
    completeAction: "Complete",
    lockedStep: "part of Pro",
    steps: {
      roles: { missing: "The roles you are looking for are missing", why: "they are the base of your picks" },
      experience: { missing: "No experience yet", why: "it goes into your CV and AI preparations" },
      country: { missing: "Your country is missing", why: "it tells us which jobs you can apply to" },
      languages: { missing: "Your languages are missing", why: "many jobs ask for a language" },
      skills: { missing: "Fewer than 3 skills", why: "they help match you with jobs" },
      headline: { missing: "Your headline is missing", why: "one line that says what you do" },
      payment: { missing: "How you get paid is missing", why: "some platforms only pay one way" },
      rate: { missing: "Your minimum hourly rate is missing", why: "jobs below it are shown last" },
      education: { missing: "No education yet", why: "some jobs ask for a degree" },
      links: { missing: "No links yet", why: "a LinkedIn or portfolio helps your CV" },
    },
    invite: { title: "The full profile is part of Pro", meta: "Experience, education, skills and links feed your picks and AI preparations.", trial: "7 days free", plan: "See Pro" },
    wants: { title: "What you're looking for", edit: "Edit", roles: "Roles", field: "Field", rate: "Minimum rate", hours: "Hours", where: "Where you can work", unset: "Not set", rateValue: "{n} US$/h", hoursValue: "{n} h a week", timezones: "time zones {tz}" },
    check: { title: "Check a CV", row: "CV check", meta: "Score and fixes in 30 seconds", left: "{n} of 3 left this month", none: "You used the 3 for this month", unlimited: "unlimited" },
    review: { row: "Human review", meta: "A person reads your CV and replies with fixes" },
    cvs: { title: "Your CVs", row: "Open your CVs", meta: "Versions, downloads and AI-made CVs" },
    editor: {
      title: "Edit profile",
      description: "Your picks, job alerts and AI preparations use these details.",
      save: "Save changes",
      noChanges: "No changes to save",
      kept: "You have unsaved changes.",
      saved: "Profile saved",
      saveFailed: "Couldn't save {sections}. Try again.",
      locked: { title: "Part of Pro", body: "On the free plan you edit what you're looking for, your country and languages." },
      add: { exp: "Add experience", edu: "Add education", cert: "Add certificate", lang: "Add language", workAuth: "Add country", link: "Add link" },
      item: { exp: "Experience {n}", edu: "Education {n}", cert: "Certificate {n}", lang: "Language {n}", workAuth: "Authorisation {n}", link: "Link {n}" },
      remove: "Remove {item}",
      rolesFull: "You picked 5. Untick one to swap.",
      rolesCount: "{n} of 5",
      noAcademy: "SOJI Academy certificates are added on their own.",
      errors: {
        required: "Fill this in or remove the row.",
        endBeforeStart: "The end must be after the start.",
        url: "Write an address that starts with https://",
        date: "Use the format YYYY-MM.",
        rate: "Write a whole number from 0 to 1000.",
        hours: "Write a whole number from 1 to 80.",
        status: "Write your status (e.g. citizen) or remove the row.",
        future: "Choose this month or earlier.",
        invalid: "This value wasn't accepted. Check it.",
        tooMany: "At most {n}.",
        tooLong: "At most {n} characters.",
      },
      fixFields: "Fix the marked fields.",
      invalidSection: "A value in {sections} wasn't accepted. Check it.",
      rateHint: "Whole number in USD. Jobs below it are shown last.",
      atMax: "At most {n}.",
      discard: { title: "Leave without saving?", body: "The changes you made will be lost.", confirm: "Leave without saving", cancel: "Keep editing" },
    },
    cvCheck: { fileLabel: "Choose a file", fileHint: "or drop it here · PDF or Word, up to 5 MB", fileType: "Use a PDF or a Word (.docx) file.", fileSize: "The file is larger than 5 MB.", noFile: "Choose a file or use the CV in your profile.", again: "Check another CV", plan: "See Pro", trial: "7 days free", announce: "CV readiness score: {n} out of 100." },
    importDialog: { fileLabel: "Choose your CV", fileHint: "or drop it here · PDF or Word, up to 5 MB", noFile: "Choose your CV first." },
  },
  pt: {
    title: "Perfil",
    edit: "Editar perfil",
    importCv: "Importar do CV",
    more: "Mais ações do perfil",
    metaEmpty: "Junta o que fazes e onde vives para teres melhores vagas para ti",
    complete: "Perfil {n}% completo",
    completeAction: "Completar",
    lockedStep: "faz parte do Pro",
    steps: {
      roles: { missing: "Faltam as funções que procuras", why: "são a base das vagas para ti" },
      experience: { missing: "Ainda sem experiência", why: "entra no CV e nas preparações com IA" },
      country: { missing: "Falta o teu país", why: "diz-nos a que vagas te podes candidatar" },
      languages: { missing: "Faltam as tuas línguas", why: "muitas vagas pedem uma língua" },
      skills: { missing: "Menos de 3 skills", why: "ajudam a encontrar vagas que te servem" },
      headline: { missing: "Falta o teu título", why: "uma linha que diz o que fazes" },
      payment: { missing: "Falta como recebes", why: "algumas plataformas só pagam de uma forma" },
      rate: { missing: "Falta a tarifa mínima por hora", why: "as vagas abaixo dela aparecem no fim" },
      education: { missing: "Ainda sem educação", why: "algumas vagas pedem um curso" },
      links: { missing: "Ainda sem links", why: "um LinkedIn ou portefólio ajuda o CV" },
    },
    invite: { title: "O perfil completo faz parte do Pro", meta: "Experiência, educação, skills e links entram nas vagas para ti e nas preparações com IA.", trial: "7 dias grátis", plan: "Ver o Pro" },
    wants: { title: "O que procuras", edit: "Editar", roles: "Funções", field: "Área", rate: "Tarifa mínima", hours: "Horas", where: "Onde podes trabalhar", unset: "Por definir", rateValue: "{n} US$/h", hoursValue: "{n} h por semana", timezones: "fusos {tz}" },
    check: { title: "Verificar um CV", row: "CV check", meta: "Pontuação e correções em 30 segundos", left: "{n} de 3 este mês", none: "Usaste as 3 deste mês", unlimited: "ilimitado" },
    review: { row: "Revisão humana", meta: "Uma pessoa lê o teu CV e responde com correções" },
    cvs: { title: "Os teus CVs", row: "Abrir os teus CVs", meta: "Versões, descarregar e CVs feitos com IA" },
    editor: {
      title: "Editar perfil",
      description: "As vagas para ti, os alertas e as preparações com IA usam estes dados.",
      save: "Guardar alterações",
      noChanges: "Sem alterações por guardar",
      kept: "Tens alterações por guardar.",
      saved: "Perfil guardado",
      saveFailed: "Não foi possível guardar {sections}. Tenta outra vez.",
      locked: { title: "Faz parte do Pro", body: "No plano grátis editas o que procuras, o teu país e as línguas." },
      add: { exp: "Adicionar experiência", edu: "Adicionar educação", cert: "Adicionar certificado", lang: "Adicionar língua", workAuth: "Adicionar país", link: "Adicionar link" },
      item: { exp: "Experiência {n}", edu: "Educação {n}", cert: "Certificado {n}", lang: "Língua {n}", workAuth: "Autorização {n}", link: "Link {n}" },
      remove: "Remover {item}",
      rolesFull: "Já escolheste 5. Tira uma para trocar.",
      rolesCount: "{n} de 5",
      noAcademy: "Os certificados da SOJI Academy entram sozinhos.",
      errors: {
        required: "Preenche isto ou remove a linha.",
        endBeforeStart: "O fim tem de ser depois do início.",
        url: "Escreve um endereço que comece por https://",
        date: "Usa o formato AAAA-MM.",
        rate: "Escreve um número inteiro de 0 a 1000.",
        hours: "Escreve um número inteiro de 1 a 80.",
        status: "Escreve a tua situação (por exemplo cidadão) ou remove a linha.",
        future: "Escolhe este mês ou um anterior.",
        invalid: "Este valor não foi aceite. Verifica-o.",
        tooMany: "No máximo {n}.",
        tooLong: "No máximo {n} caracteres.",
      },
      fixFields: "Corrige os campos marcados.",
      invalidSection: "Um valor em {sections} não foi aceite. Verifica-o.",
      rateHint: "Valor inteiro em USD. As vagas abaixo dele aparecem no fim.",
      atMax: "No máximo {n}.",
      discard: { title: "Sair sem guardar?", body: "As alterações que fizeste perdem-se.", confirm: "Sair sem guardar", cancel: "Continuar a editar" },
    },
    cvCheck: { fileLabel: "Escolher ficheiro", fileHint: "ou arrasta-o para aqui · PDF ou Word até 5 MB", fileType: "Usa um PDF ou um Word (.docx).", fileSize: "O ficheiro tem mais de 5 MB.", noFile: "Escolhe um ficheiro ou usa o CV do perfil.", again: "Verificar outro CV", plan: "Ver o Pro", trial: "7 dias grátis", announce: "Pontuação de prontidão do CV: {n} de 100." },
    importDialog: { fileLabel: "Escolher o teu CV", fileHint: "ou arrasta-o para aqui · PDF ou Word até 5 MB", noFile: "Escolhe primeiro o teu CV." },
  },
  es: {
    title: "Perfil",
    edit: "Editar perfil",
    importCv: "Importar del CV",
    more: "Más acciones del perfil",
    metaEmpty: "Añade a qué te dedicas y dónde vives para tener mejores ofertas para ti",
    complete: "Perfil {n}% completo",
    completeAction: "Completar",
    lockedStep: "es parte de Pro",
    steps: {
      roles: { missing: "Faltan los puestos que buscas", why: "son la base de tus ofertas para ti" },
      experience: { missing: "Aún sin experiencia", why: "entra en el CV y en las preparaciones con IA" },
      country: { missing: "Falta tu país", why: "nos dice a qué ofertas puedes postularte" },
      languages: { missing: "Faltan tus idiomas", why: "muchas ofertas piden un idioma" },
      skills: { missing: "Menos de 3 skills", why: "ayudan a encontrar ofertas que te sirven" },
      headline: { missing: "Falta tu título", why: "una línea que dice a qué te dedicas" },
      payment: { missing: "Falta cómo cobras", why: "algunas plataformas solo pagan de una forma" },
      rate: { missing: "Falta la tarifa mínima por hora", why: "las ofertas por debajo aparecen al final" },
      education: { missing: "Aún sin formación", why: "algunas ofertas piden un título" },
      links: { missing: "Aún sin enlaces", why: "un LinkedIn o portafolio ayuda al CV" },
    },
    invite: { title: "El perfil completo es parte de Pro", meta: "La experiencia, la formación, las skills y los enlaces entran en tus ofertas para ti y en las preparaciones con IA.", trial: "7 días gratis", plan: "Ver Pro" },
    wants: { title: "Lo que buscas", edit: "Editar", roles: "Puestos", field: "Área", rate: "Tarifa mínima", hours: "Horas", where: "Dónde puedes trabajar", unset: "Sin definir", rateValue: "{n} US$/h", hoursValue: "{n} h por semana", timezones: "zonas {tz}" },
    check: { title: "Revisar un CV", row: "CV check", meta: "Puntuación y correcciones en 30 segundos", left: "{n} de 3 este mes", none: "Usaste las 3 de este mes", unlimited: "ilimitado" },
    review: { row: "Revisión humana", meta: "Una persona lee tu CV y responde con correcciones" },
    cvs: { title: "Tus CV", row: "Abrir tus CV", meta: "Versiones, descargas y CV hechos con IA" },
    editor: {
      title: "Editar perfil",
      description: "Tus ofertas para ti, las alertas y las preparaciones con IA usan estos datos.",
      save: "Guardar cambios",
      noChanges: "Sin cambios por guardar",
      kept: "Tienes cambios sin guardar.",
      saved: "Perfil guardado",
      saveFailed: "No se pudo guardar {sections}. Inténtalo de nuevo.",
      locked: { title: "Es parte de Pro", body: "En el plan gratuito editas lo que buscas, tu país y los idiomas." },
      add: { exp: "Añadir experiencia", edu: "Añadir formación", cert: "Añadir certificado", lang: "Añadir idioma", workAuth: "Añadir país", link: "Añadir enlace" },
      item: { exp: "Experiencia {n}", edu: "Formación {n}", cert: "Certificado {n}", lang: "Idioma {n}", workAuth: "Autorización {n}", link: "Enlace {n}" },
      remove: "Quitar {item}",
      rolesFull: "Ya elegiste 5. Quita uno para cambiar.",
      rolesCount: "{n} de 5",
      noAcademy: "Los certificados de SOJI Academy se añaden solos.",
      errors: {
        required: "Rellena esto o quita la fila.",
        endBeforeStart: "El fin tiene que ser después del inicio.",
        url: "Escribe una dirección que empiece por https://",
        date: "Usa el formato AAAA-MM.",
        rate: "Escribe un número entero de 0 a 1000.",
        hours: "Escribe un número entero de 1 a 80.",
        status: "Escribe tu situación (por ejemplo ciudadano) o quita la fila.",
        future: "Elige este mes o uno anterior.",
        invalid: "Este valor no se aceptó. Revísalo.",
        tooMany: "Como máximo {n}.",
        tooLong: "Como máximo {n} caracteres.",
      },
      fixFields: "Corrige los campos marcados.",
      invalidSection: "Un valor en {sections} no se aceptó. Revísalo.",
      rateHint: "Número entero en USD. Las ofertas por debajo aparecen al final.",
      atMax: "Como máximo {n}.",
      discard: { title: "¿Salir sin guardar?", body: "Los cambios que hiciste se pierden.", confirm: "Salir sin guardar", cancel: "Seguir editando" },
    },
    cvCheck: { fileLabel: "Elegir archivo", fileHint: "o arrástralo aquí · PDF o Word, hasta 5 MB", fileType: "Usa un PDF o un Word (.docx).", fileSize: "El archivo tiene más de 5 MB.", noFile: "Elige un archivo o usa el CV del perfil.", again: "Revisar otro CV", plan: "Ver Pro", trial: "7 días gratis", announce: "Puntuación de preparación del CV: {n} de 100." },
    importDialog: { fileLabel: "Elegir tu CV", fileHint: "o arrástralo aquí · PDF o Word, hasta 5 MB", noFile: "Elige primero tu CV." },
  },
};
