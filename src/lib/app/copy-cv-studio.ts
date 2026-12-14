/**
 * CV Studio copy (Pedro 2026-12-14): the JobLime-style editor with Escrever / Design / Verificar and the live page.
 * en / pt / es like the rest of the CV copy; other app languages read English.
 */
export type StudioCopy = {
  title: string;
  tabs: { write: string; design: string; check: string; checkCount: string };
  page: { person: string; parser: string; parserNote: string; show: string };
  sections: Record<"personal" | "summary" | "experience" | "education" | "skills" | "languages" | "certifications" | "links", string>;
  sectionHints: Record<"personal" | "summary" | "experience" | "education" | "skills" | "languages" | "certifications" | "links", string>;
  fields: {
    label: string;
    labelHint: string;
    name: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    summary: string;
    company: string;
    role: string;
    start: string;
    end: string;
    place: string;
    point: string;
    pointPh: string;
    institution: string;
    degree: string;
    year: string;
    skill: string;
    skillPh: string;
    language: string;
    level: string;
    certification: string;
    link: string;
    linkPh: string;
  };
  add: { role: string; point: string; education: string; skill: string; language: string; certification: string; link: string };
  roleN: string;
  newRole: string;
  moveUp: string;
  moveDown: string;
  remove: string;
  design: { template: string; order: string; orderHint: string; colour: string; colourOwn: string; colours: Record<"indigo" | "blue" | "teal" | "green" | "bordeaux" | "plum" | "ochre" | "graphite", string>; oneCol: string; twoCol: string; twoColNote: string; contact: string };
  check: {
    intro: string;
    checking: string;
    scoreOf: string;
    thin: string;
    none: string;
    issues: string;
    fix: string;
    severity: Record<"critical" | "warning" | "info", string>;
    failed: string;
    invalid: string;
  };
  errors: { required: string; tooLong: string; tooMany: string; email: string; fix: string; invalid: string };
  save: string;
  saved: string;
  close: string;
  pdf: string;
  pdfSaveFirst: string;
  /** "Melhorar com IA" (2026-12-14): the App's AI review (credits, consent, checks), started from the editor. */
  ai: { button: string; saveFirst: string; checkHint: string };
  moved: string;
  removed: string;
};

const en: StudioCopy = {
  title: "Edit CV",
  tabs: { write: "Write", design: "Design", check: "Check", checkCount: "Check · {n}" },
  page: { person: "What a person sees", parser: "What a parser reads", parserNote: "The plain text an applicant tracking system pulls from your PDF.", show: "Page" },
  sections: { personal: "Personal details", summary: "Headline and summary", experience: "Experience", education: "Education", skills: "Skills", languages: "Languages", certifications: "Certificates", links: "Links" },
  sectionHints: {
    personal: "Only on this CV. The rest of your CVs keep their own.",
    summary: "One line that says what you do, then two or three sentences.",
    experience: "Newest first. Start each point with what you did and add a number when you have one.",
    education: "Degree, school and year.",
    skills: "The tools and skills the roles you want ask for.",
    languages: "Say your English level: most remote roles ask.",
    certifications: "Courses and certificates worth showing.",
    links: "Portfolio, LinkedIn, GitHub or work samples.",
  },
  fields: {
    label: "Name of this CV",
    labelHint: "Only you see it, in your list.",
    name: "Full name",
    email: "E-mail",
    phone: "Phone",
    location: "City, country",
    headline: "Headline",
    summary: "Summary",
    company: "Company",
    role: "Role",
    start: "Start",
    end: "End",
    place: "Place",
    point: "Point {n}",
    pointPh: "What you did and the result",
    institution: "School",
    degree: "Degree",
    year: "Year",
    skill: "New skill",
    skillPh: "e.g. Python",
    language: "Language",
    level: "Level",
    certification: "Certificate {n}",
    link: "Link {n}",
    linkPh: "https://",
  },
  add: { role: "Add role", point: "Add point", education: "Add education", skill: "Add", language: "Add language", certification: "Add certificate", link: "Add link" },
  roleN: "Role {n}",
  newRole: "New role",
  moveUp: "Move up",
  moveDown: "Move down",
  remove: "Remove",
  design: { template: "Model", order: "Order of the sections", orderHint: "Name, contacts and headline always stay at the top.", colour: "Colour", colourOwn: "Model's own", colours: { indigo: "Indigo", blue: "Blue", teal: "Teal", green: "Green", bordeaux: "Bordeaux", plum: "Plum", ochre: "Ochre", graphite: "Graphite" }, oneCol: "1 column", twoCol: "2 columns", twoColNote: "Two columns look good to people, but some application systems read them out of order. For online forms, a one-column model is safer.", contact: "Contact" },
  check: {
    intro: "The same checks as the CV Review, on what you are writing now. Nothing is sent to an AI.",
    checking: "Checking…",
    scoreOf: "{n} out of 100",
    thin: "Too little text to give a score yet: write at least 3 points.",
    none: "Nothing to fix. Good work.",
    issues: "{n} things to review",
    fix: "Fix",
    severity: { critical: "Fix first", warning: "Worth fixing", info: "Nice to have" },
    failed: "Could not check right now. Your text is safe.",
    invalid: "Fix the fields marked in Write to check again.",
  },
  errors: { required: "Required.", tooLong: "Up to {n} characters.", tooMany: "Up to {n}.", email: "Check the e-mail.", fix: "Some fields need a look.", invalid: "This CV could not be saved. Check the fields." },
  save: "Save",
  saved: "CV saved",
  close: "Close",
  pdf: "Download PDF",
  pdfSaveFirst: "Save first to download the new version.",
  ai: { button: "Improve with AI", saveFirst: "Save first: the AI works on the saved CV.", checkHint: "The AI can rewrite these lines for you, using only what your CV says. You accept or decline each change." },
  moved: "Moved to position {n} of {total}.",
  removed: "Removed.",
};

const pt: StudioCopy = {
  title: "Editar CV",
  tabs: { write: "Escrever", design: "Design", check: "Verificar", checkCount: "Verificar · {n}" },
  page: { person: "O que uma pessoa vê", parser: "O que um sistema lê", parserNote: "O texto simples que um sistema de recrutamento tira do teu PDF.", show: "Página" },
  sections: { personal: "Dados pessoais", summary: "Título e resumo", experience: "Experiência", education: "Formação", skills: "Competências", languages: "Línguas", certifications: "Certificados", links: "Links" },
  sectionHints: {
    personal: "Só neste CV. Os outros CVs guardam os seus.",
    summary: "Uma linha que diz o que fazes e depois duas ou três frases.",
    experience: "Mais recente primeiro. Começa cada ponto pelo que fizeste e junta um número quando o tiveres.",
    education: "Curso, escola e ano.",
    skills: "As ferramentas e competências que as vagas que queres pedem.",
    languages: "Diz o teu nível de inglês: a maioria das vagas remotas pede.",
    certifications: "Cursos e certificados que valem a pena mostrar.",
    links: "Portefólio, LinkedIn, GitHub ou amostras de trabalho.",
  },
  fields: {
    label: "Nome deste CV",
    labelHint: "Só tu vês, na tua lista.",
    name: "Nome completo",
    email: "E-mail",
    phone: "Telefone",
    location: "Cidade, país",
    headline: "Título",
    summary: "Resumo",
    company: "Empresa",
    role: "Cargo",
    start: "Início",
    end: "Fim",
    place: "Local",
    point: "Ponto {n}",
    pointPh: "O que fizeste e o resultado",
    institution: "Escola",
    degree: "Curso",
    year: "Ano",
    skill: "Nova competência",
    skillPh: "ex.: Python",
    language: "Língua",
    level: "Nível",
    certification: "Certificado {n}",
    link: "Link {n}",
    linkPh: "https://",
  },
  add: { role: "Juntar função", point: "Juntar ponto", education: "Juntar formação", skill: "Juntar", language: "Juntar língua", certification: "Juntar certificado", link: "Juntar link" },
  roleN: "Função {n}",
  newRole: "Nova função",
  moveUp: "Subir",
  moveDown: "Descer",
  remove: "Remover",
  design: { template: "Modelo", order: "Ordem das secções", orderHint: "Nome, contactos e título ficam sempre no topo.", colour: "Cor", colourOwn: "Do modelo", colours: { indigo: "Índigo", blue: "Azul", teal: "Verde-azulado", green: "Verde", bordeaux: "Bordeaux", plum: "Ameixa", ochre: "Ocre", graphite: "Grafite" }, oneCol: "1 coluna", twoCol: "2 colunas", twoColNote: "Duas colunas ficam bem para pessoas, mas alguns sistemas de candidatura leem-nas fora de ordem. Para formulários online, um modelo de uma coluna é mais seguro.", contact: "Contacto" },
  check: {
    intro: "As mesmas verificações do CV Review, sobre o que estás a escrever agora. Nada vai para uma IA.",
    checking: "A verificar…",
    scoreOf: "{n} em 100",
    thin: "Ainda há pouco texto para dar uma pontuação: escreve pelo menos 3 pontos.",
    none: "Nada a corrigir. Bom trabalho.",
    issues: "{n} pontos a rever",
    fix: "Corrigir",
    severity: { critical: "Corrige primeiro", warning: "Vale a pena corrigir", info: "Bom ter" },
    failed: "Não deu para verificar agora. O teu texto está guardado aqui.",
    invalid: "Corrige os campos assinalados em Escrever para verificar de novo.",
  },
  errors: { required: "Obrigatório.", tooLong: "Até {n} caracteres.", tooMany: "Até {n}.", email: "Confirma o e-mail.", fix: "Há campos a rever.", invalid: "Não deu para guardar este CV. Confirma os campos." },
  save: "Guardar",
  saved: "CV guardado",
  close: "Fechar",
  pdf: "Descarregar PDF",
  pdfSaveFirst: "Guarda primeiro para descarregar a versão nova.",
  ai: { button: "Melhorar com IA", saveFirst: "Guarda primeiro: a IA trabalha sobre o CV guardado.", checkHint: "A IA pode reescrever estas linhas por ti, só com o que o teu CV diz. Aceitas ou recusas cada mudança." },
  moved: "Passou para a posição {n} de {total}.",
  removed: "Removido.",
};

const es: StudioCopy = {
  title: "Editar CV",
  tabs: { write: "Escribir", design: "Diseño", check: "Revisar", checkCount: "Revisar · {n}" },
  page: { person: "Lo que ve una persona", parser: "Lo que lee un sistema", parserNote: "El texto simple que un sistema de selección saca de tu PDF.", show: "Página" },
  sections: { personal: "Datos personales", summary: "Título y resumen", experience: "Experiencia", education: "Formación", skills: "Competencias", languages: "Idiomas", certifications: "Certificados", links: "Enlaces" },
  sectionHints: {
    personal: "Solo en este CV. Los otros CV guardan los suyos.",
    summary: "Una línea que dice lo que haces y luego dos o tres frases.",
    experience: "Lo más reciente primero. Empieza cada punto por lo que hiciste y añade un número cuando lo tengas.",
    education: "Título, centro y año.",
    skills: "Las herramientas y competencias que piden las ofertas que quieres.",
    languages: "Indica tu nivel de inglés: la mayoría de ofertas remotas lo piden.",
    certifications: "Cursos y certificados que vale la pena mostrar.",
    links: "Portafolio, LinkedIn, GitHub o muestras de trabajo.",
  },
  fields: {
    label: "Nombre de este CV",
    labelHint: "Solo lo ves tú, en tu lista.",
    name: "Nombre completo",
    email: "E-mail",
    phone: "Teléfono",
    location: "Ciudad, país",
    headline: "Título",
    summary: "Resumen",
    company: "Empresa",
    role: "Puesto",
    start: "Inicio",
    end: "Fin",
    place: "Lugar",
    point: "Punto {n}",
    pointPh: "Lo que hiciste y el resultado",
    institution: "Centro",
    degree: "Título",
    year: "Año",
    skill: "Nueva competencia",
    skillPh: "p. ej. Python",
    language: "Idioma",
    level: "Nivel",
    certification: "Certificado {n}",
    link: "Enlace {n}",
    linkPh: "https://",
  },
  add: { role: "Añadir puesto", point: "Añadir punto", education: "Añadir formación", skill: "Añadir", language: "Añadir idioma", certification: "Añadir certificado", link: "Añadir enlace" },
  roleN: "Puesto {n}",
  newRole: "Nuevo puesto",
  moveUp: "Subir",
  moveDown: "Bajar",
  remove: "Quitar",
  design: { template: "Modelo", order: "Orden de las secciones", orderHint: "Nombre, contactos y título siempre quedan arriba.", colour: "Color", colourOwn: "Del modelo", colours: { indigo: "Índigo", blue: "Azul", teal: "Verde azulado", green: "Verde", bordeaux: "Burdeos", plum: "Ciruela", ochre: "Ocre", graphite: "Grafito" }, oneCol: "1 columna", twoCol: "2 columnas", twoColNote: "Dos columnas quedan bien para personas, pero algunos sistemas de selección las leen fuera de orden. Para formularios online, un modelo de una columna es más seguro.", contact: "Contacto" },
  check: {
    intro: "Las mismas revisiones del CV Review, sobre lo que estás escribiendo ahora. Nada va a una IA.",
    checking: "Revisando…",
    scoreOf: "{n} de 100",
    thin: "Aún hay poco texto para dar una puntuación: escribe al menos 3 puntos.",
    none: "Nada que corregir. Buen trabajo.",
    issues: "{n} puntos a revisar",
    fix: "Corregir",
    severity: { critical: "Corrige primero", warning: "Vale la pena", info: "Mejor tenerlo" },
    failed: "No se pudo revisar ahora. Tu texto sigue aquí.",
    invalid: "Corrige los campos marcados en Escribir para revisar de nuevo.",
  },
  errors: { required: "Obligatorio.", tooLong: "Hasta {n} caracteres.", tooMany: "Hasta {n}.", email: "Revisa el e-mail.", fix: "Hay campos que revisar.", invalid: "No se pudo guardar este CV. Revisa los campos." },
  save: "Guardar",
  saved: "CV guardado",
  close: "Cerrar",
  pdf: "Descargar PDF",
  pdfSaveFirst: "Guarda primero para descargar la versión nueva.",
  ai: { button: "Mejorar con IA", saveFirst: "Guarda primero: la IA trabaja sobre el CV guardado.", checkHint: "La IA puede reescribir estas líneas por ti, solo con lo que dice tu CV. Aceptas o rechazas cada cambio." },
  moved: "Pasó a la posición {n} de {total}.",
  removed: "Quitado.",
};

export const CV_STUDIO_COPY: Record<"en" | "pt" | "es", StudioCopy> = { en, pt, es };
export const studioCopy = (locale: string): StudioCopy => CV_STUDIO_COPY[(locale in CV_STUDIO_COPY ? locale : "en") as "en" | "pt" | "es"];
