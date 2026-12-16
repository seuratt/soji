import type { AppLocale } from "./copy";

/** Profile + CV import copy (APP-060/061). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  complete: string;
  tabs: { about: string; experience: string; education: string; skills: string; preferences: string; eligibility: string; links: string };
  save: string;
  saved: string;
  add: string;
  remove: string;
  freeNote: string;
  upgrade: string;
  about: { headline: string; headlineHint: string; summary: string };
  exp: { title: string; company: string; start: string; end: string; current: string; bullets: string; bulletsHint: string; empty: string };
  edu: { school: string; degree: string; field: string; start: string; end: string; empty: string };
  skills: { skills: string; skillsHint: string; certificates: string; certName: string; issuer: string; date: string; url: string; academy: string; empty: string };
  prefs: { roles: string; rolesHint: string; field: string; minRate: string; minRateHint: string; hours: string; timezones: string; timezonesHint: string; excluded: string; excludedHint: string };
  elig: { country: string; countryNone: string; languages: string; addLanguage: string; level: string; native: string; workAuth: string; workAuthCountry: string; workAuthStatus: string; payment: string; methods: Record<"paypal" | "wise" | "payoneer" | "bank" | "other", string> };
  links: { type: string; url: string; note: string; types: Record<"linkedin" | "github" | "portfolio" | "other", string> };
  importCv: { button: string; title: string; intro: string; choose: string; read: string; reading: string; review: string; apply: string; cancel: string; replaces: string; found: string; lowConfidence: string; freeOnly: string; alsoRead: string; fromCv: string; alsoNote: string; profession: string; level: string; years: string; yearsValue: string; education: string; askTitle: string; askBody: string; askSave: string; askSkip: string };
  errors: Record<"signed_out" | "forbidden" | "invalid" | "rate_limited" | "file_too_large" | "invalid_file_type" | "file_unreadable" | "file_encrypted", string>;
};

export const PROFILE_COPY: Record<AppLocale, C> = {
  en: {
    title: "Profile",
    intro: "Your professional details. Your picks for you, job alerts and AI preparations use them.",
    complete: "Profile {n}% complete",
    tabs: { about: "About", experience: "Experience", education: "Education", skills: "Skills & certificates", preferences: "Preferences", eligibility: "Eligibility", links: "Links" },
    save: "Save",
    saved: "Saved",
    add: "Add",
    remove: "Remove",
    freeNote: "On the free plan you can edit your country and languages. The full profile is part of SOJI Pro.",
    upgrade: "Start 7 days free",
    about: { headline: "Headline", headlineHint: "One line, e.g. “AI response rater · Portuguese and English”.", summary: "Summary" },
    exp: { title: "Role", company: "Company or platform", start: "Start", end: "End", current: "I work here now", bullets: "What you did", bulletsHint: "One line per point.", empty: "No experience yet." },
    edu: { school: "School", degree: "Degree", field: "Field", start: "Start", end: "End", empty: "No education yet." },
    skills: { skills: "Skills", skillsHint: "Separate with commas.", certificates: "Certificates", certName: "Name", issuer: "Issuer", date: "Date", url: "Link", academy: "SOJI Academy certificate", empty: "No certificates yet." },
    prefs: { roles: "Target roles", rolesHint: "Up to 5.", field: "Professional field", minRate: "Minimum hourly rate (USD)", minRateHint: "Jobs below this are shown last.", hours: "Hours per week", timezones: "Time zones you can work in", timezonesHint: "Separate with commas, e.g. Europe/Lisbon, UTC.", excluded: "Platforms to leave out", excludedHint: "Separate with commas." },
    elig: { country: "Country of residence", countryNone: "Choose…", languages: "Languages", addLanguage: "Add language", level: "Level", native: "Native", workAuth: "Work authorisation", workAuthCountry: "Country", workAuthStatus: "Status (e.g. citizen, permit)", payment: "Ways you can get paid", methods: { paypal: "PayPal", wise: "Wise", payoneer: "Payoneer", bank: "Bank transfer", other: "Other" } },
    links: { type: "Type", url: "Address", note: "Links are only stored. SOJI never reads or collects data from them.", types: { linkedin: "LinkedIn", github: "GitHub", portfolio: "Portfolio", other: "Other" } },
    importCv: { button: "Import from CV", title: "Import from your CV", intro: "PDF or Word, up to 5 MB. We read it and show you what we found before saving.", choose: "Choose file", read: "Read the CV", reading: "Reading your CV…", review: "Check what we found", apply: "Save to my profile", cancel: "Cancel", replaces: "This replaces your current experience, education and skills. Title, summary, languages and links are only replaced when the CV has them.", found: "Roles: {exp} · Education: {edu} · Skills: {skills} · Languages: {langs}", lowConfidence: "The CV was hard to read. Check every field after saving.", freeOnly: "On the free plan only your languages are saved.", alsoRead: "Also read from your CV", fromCv: "From the CV", alsoNote: "Saved only where you have no answer yet. You can change them in your profile.", profession: "Profession", level: "Level", years: "Experience", yearsValue: "about {n} years", education: "Education", askTitle: "A few quick questions", askBody: "Your CV doesn't say this, and it weighs most when we match you with jobs.", askSave: "Save answers", askSkip: "Not now" },
    errors: { signed_out: "Sign in again.", forbidden: "This needs SOJI Pro.", invalid: "Check the fields and try again.", rate_limited: "Too many uploads. Try again later.", file_too_large: "The file is larger than 5 MB.", invalid_file_type: "Use a PDF or a Word (.docx) file.", file_unreadable: "We could not read this file.", file_encrypted: "The file is password-protected." },
  },
  pt: {
    title: "Perfil",
    intro: "Os teus dados profissionais. As vagas para ti, os alertas e as preparações com IA usam-nos.",
    complete: "Perfil {n}% completo",
    tabs: { about: "Dados", experience: "Experiência", education: "Educação", skills: "Skills e certificados", preferences: "Preferências", eligibility: "Elegibilidade", links: "Links" },
    save: "Guardar",
    saved: "Guardado",
    add: "Adicionar",
    remove: "Remover",
    freeNote: "No plano grátis podes editar o país e as línguas. O perfil completo faz parte do SOJI Pro.",
    upgrade: "Experimentar 7 dias grátis",
    about: { headline: "Título", headlineHint: "Uma linha, por exemplo “Avaliadora de respostas de IA · Português e Inglês”.", summary: "Resumo" },
    exp: { title: "Função", company: "Empresa ou plataforma", start: "Início", end: "Fim", current: "Trabalho aqui agora", bullets: "O que fizeste", bulletsHint: "Uma linha por ponto.", empty: "Ainda sem experiência." },
    edu: { school: "Escola", degree: "Grau", field: "Área", start: "Início", end: "Fim", empty: "Ainda sem educação." },
    skills: { skills: "Skills", skillsHint: "Separa com vírgulas.", certificates: "Certificados", certName: "Nome", issuer: "Entidade", date: "Data", url: "Link", academy: "Certificado SOJI Academy", empty: "Ainda sem certificados." },
    prefs: { roles: "Funções alvo", rolesHint: "Até 5.", field: "Área profissional", minRate: "Tarifa mínima por hora (USD)", minRateHint: "Vagas abaixo disto aparecem no fim.", hours: "Horas por semana", timezones: "Fusos horários em que podes trabalhar", timezonesHint: "Separa com vírgulas, por exemplo Europe/Lisbon, UTC.", excluded: "Plataformas a excluir", excludedHint: "Separa com vírgulas." },
    elig: { country: "País de residência", countryNone: "Escolhe…", languages: "Línguas", addLanguage: "Adicionar língua", level: "Nível", native: "Nativo", workAuth: "Autorização de trabalho", workAuthCountry: "País", workAuthStatus: "Situação (por exemplo cidadão, autorização)", payment: "Formas de receber pagamentos", methods: { paypal: "PayPal", wise: "Wise", payoneer: "Payoneer", bank: "Transferência bancária", other: "Outra" } },
    links: { type: "Tipo", url: "Endereço", note: "Os links só ficam guardados. A SOJI nunca lê nem recolhe dados deles.", types: { linkedin: "LinkedIn", github: "GitHub", portfolio: "Portefólio", other: "Outro" } },
    importCv: { button: "Importar do CV", title: "Importar do teu CV", intro: "PDF ou Word, até 5 MB. Lemos o CV e mostramos o que encontrámos antes de guardar.", choose: "Escolher ficheiro", read: "Ler o CV", reading: "A ler o teu CV…", review: "Confirma o que encontrámos", apply: "Guardar no meu perfil", cancel: "Cancelar", replaces: "Isto substitui a experiência, a educação e as skills que tens agora. Título, resumo, línguas e links só mudam se o CV os tiver.", found: "Funções: {exp} · Formações: {edu} · Skills: {skills} · Línguas: {langs}", lowConfidence: "O CV foi difícil de ler. Confirma cada campo depois de guardar.", freeOnly: "No plano grátis só as línguas ficam guardadas.", alsoRead: "Também lemos do teu CV", fromCv: "Lido do CV", alsoNote: "Só guardamos o que ainda não respondeste. Podes mudar no teu perfil.", profession: "Profissão", level: "Nível", years: "Experiência", yearsValue: "cerca de {n} anos", education: "Formação", askTitle: "Só mais umas perguntas rápidas", askBody: "O teu CV não diz isto, e é o que mais pesa quando te ligamos às vagas.", askSave: "Guardar respostas", askSkip: "Agora não" },
    errors: { signed_out: "Entra outra vez.", forbidden: "Isto precisa do SOJI Pro.", invalid: "Verifica os campos e tenta outra vez.", rate_limited: "Demasiados envios. Tenta mais tarde.", file_too_large: "O ficheiro tem mais de 5 MB.", invalid_file_type: "Usa um PDF ou um Word (.docx).", file_unreadable: "Não conseguimos ler este ficheiro.", file_encrypted: "O ficheiro está protegido com password." },
  },
  es: {
    title: "Perfil",
    intro: "Tus datos profesionales. Tus ofertas para ti, las alertas y las preparaciones con IA los usan.",
    complete: "Perfil {n}% completo",
    tabs: { about: "Datos", experience: "Experiencia", education: "Educación", skills: "Skills y certificados", preferences: "Preferencias", eligibility: "Elegibilidad", links: "Enlaces" },
    save: "Guardar",
    saved: "Guardado",
    add: "Añadir",
    remove: "Quitar",
    freeNote: "En el plan gratuito puedes editar el país y los idiomas. El perfil completo es parte de SOJI Pro.",
    upgrade: "Probar 7 días gratis",
    about: { headline: "Título", headlineHint: "Una línea, por ejemplo “Evaluadora de respuestas de IA · Español e inglés”.", summary: "Resumen" },
    exp: { title: "Puesto", company: "Empresa o plataforma", start: "Inicio", end: "Fin", current: "Trabajo aquí ahora", bullets: "Qué hiciste", bulletsHint: "Una línea por punto.", empty: "Aún sin experiencia." },
    edu: { school: "Centro", degree: "Título", field: "Área", start: "Inicio", end: "Fin", empty: "Aún sin formación." },
    skills: { skills: "Skills", skillsHint: "Separa con comas.", certificates: "Certificados", certName: "Nombre", issuer: "Entidad", date: "Fecha", url: "Enlace", academy: "Certificado SOJI Academy", empty: "Aún sin certificados." },
    prefs: { roles: "Puestos objetivo", rolesHint: "Hasta 5.", field: "Área profesional", minRate: "Tarifa mínima por hora (USD)", minRateHint: "Las ofertas por debajo aparecen al final.", hours: "Horas por semana", timezones: "Zonas horarias en las que puedes trabajar", timezonesHint: "Separa con comas, por ejemplo Europe/Madrid, UTC.", excluded: "Plataformas a excluir", excludedHint: "Separa con comas." },
    elig: { country: "País de residencia", countryNone: "Elige…", languages: "Idiomas", addLanguage: "Añadir idioma", level: "Nivel", native: "Nativo", workAuth: "Autorización de trabajo", workAuthCountry: "País", workAuthStatus: "Situación (por ejemplo ciudadano, permiso)", payment: "Formas de cobrar", methods: { paypal: "PayPal", wise: "Wise", payoneer: "Payoneer", bank: "Transferencia bancaria", other: "Otra" } },
    links: { type: "Tipo", url: "Dirección", note: "Los enlaces solo se guardan. SOJI nunca lee ni recoge datos de ellos.", types: { linkedin: "LinkedIn", github: "GitHub", portfolio: "Portafolio", other: "Otro" } },
    importCv: { button: "Importar del CV", title: "Importar de tu CV", intro: "PDF o Word, hasta 5 MB. Leemos el CV y te mostramos lo que encontramos antes de guardar.", choose: "Elegir archivo", read: "Leer el CV", reading: "Leyendo tu CV…", review: "Revisa lo que encontramos", apply: "Guardar en mi perfil", cancel: "Cancelar", replaces: "Esto sustituye tu experiencia, formación y skills actuales. El título, el resumen, los idiomas y los enlaces solo cambian si el CV los tiene.", found: "Puestos: {exp} · Formación: {edu} · Skills: {skills} · Idiomas: {langs}", lowConfidence: "El CV fue difícil de leer. Revisa cada campo después de guardar.", freeOnly: "En el plan gratuito solo se guardan los idiomas.", alsoRead: "También leímos de tu CV", fromCv: "Leído del CV", alsoNote: "Solo guardamos lo que aún no has respondido. Puedes cambiarlo en tu perfil.", profession: "Profesión", level: "Nivel", years: "Experiencia", yearsValue: "unos {n} años", education: "Formación", askTitle: "Unas preguntas rápidas más", askBody: "Tu CV no lo dice, y es lo que más pesa al conectarte con las ofertas.", askSave: "Guardar respuestas", askSkip: "Ahora no" },
    errors: { signed_out: "Vuelve a entrar.", forbidden: "Esto necesita SOJI Pro.", invalid: "Revisa los campos e inténtalo de nuevo.", rate_limited: "Demasiadas subidas. Inténtalo más tarde.", file_too_large: "El archivo tiene más de 5 MB.", invalid_file_type: "Usa un PDF o un Word (.docx).", file_unreadable: "No pudimos leer este archivo.", file_encrypted: "El archivo está protegido con contraseña." },
  },
};
