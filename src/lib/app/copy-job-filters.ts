import type { AppLocale } from "./copy";
import type { FilterArea, JobMode, LevelOption } from "./job-filters";
import type { Sector, WorkType } from "./profile-wizard";
import type { VisaState } from "./visa-status";

/**
 * APP-553 · Texts of the Vagas filters and of the visa state (tag, panel). PT-PT, en, es. The visa texts never promise:
 * they say what the source says and where it comes from ("patrocinou no passado" is not a guarantee).
 */
export type JobFiltersCopy = {
  title: string;
  show: string;
  open: string;
  close: string;
  apply: string;
  clearAll: string;
  activeLabel: string;
  removeChip: string;
  results: string;
  sections: { country: string; city: string; mode: string; kind: string; area: string; sector: string; level: string; pay: string; visa: string };
  noVisaFree: string;
  needVisa: string;
  worldwide: string;
  countrySearch: string;
  countryEmpty: string;
  countryCount: string;
  countrySponsors: string;
  countrySponsorsOne: string;
  cityAny: string;
  cityHint: string;
  modes: Record<JobMode, string>;
  kinds: Record<WorkType, string>;
  areas: Record<FilterArea, string>;
  sectors: Record<Sector, string>;
  levels: Record<LevelOption, string>;
  payOnly: string;
  payMin: string;
  payPer: { year: string; hour: string };
  payCurrency: string;
  payNoConvert: string;
  payAny: string;
  noWorldCount: string;
  /** The end of the Worldwide pages with panel filters: only the most recent roles are searched (bounded read). */
  worldEndRecent: string;
  visaStates: Record<VisaState, string>;
  /** Row tag (short) and its screen-reader name. */
  visaTag: Record<VisaState, string>;
  visaTagLabel: string;
  visaInvite: string;
  visaInviteCta: string;
  visaRule: string;
  visaSourceAd: { yes: string; no: string };
  visaSourceNone: string;
  visaRegister: { us_h1b: string; uk_sponsors: string; nl_ind: string; ca_lmia: string };
  visaNoPromise: string;
  visaPanelTitle: string;
  moreLess: { more: string; less: string };
  chip: { city: string; payAny: string; payMin: string };
};

const en: JobFiltersCopy = {
  title: "Filters",
  show: "Show",
  open: "Filters",
  close: "Close filters",
  apply: "Show {n} jobs",
  clearAll: "Clear filters",
  activeLabel: "Active filters",
  removeChip: "Remove filter {f}",
  results: "{n} jobs",
  sections: { country: "Country", city: "City", mode: "Work mode", kind: "Type of work", area: "Area", sector: "Sector", level: "Level", pay: "Salary", visa: "Visa" },
  noVisaFree: "No visa for you",
  needVisa: "You need a visa",
  worldwide: "Remote, anywhere in the world",
  countrySearch: "Find a country",
  countryEmpty: "No country with that name has jobs.",
  countryCount: "{n} jobs",
  countrySponsors: "{n} sponsor",
  countrySponsorsOne: "1 sponsors",
  cityAny: "Any city",
  cityHint: "Choose a country to see its cities.",
  modes: { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" },
  kinds: { fulltime: "Full time", parttime: "Part time", contract: "Freelance or contract", hourly: "Paid by the hour" },
  areas: {
    product_management: "Product management", product_design: "Product / UX / UI design", graphic_design: "Graphic design and brand", frontend: "Front-end and web",
    backend: "Back-end", fullstack: "Software development", mobile: "Mobile", devops: "DevOps and cloud", security: "Security", qa: "QA and testing", data: "Data and analytics",
    ml_ai: "Machine learning and AI", ai_training: "AI training", project: "Project management", operations: "Operations", marketing: "Marketing", sales: "Sales",
    support: "Customer support", writing: "Writing and content", translation: "Translation", hr: "People and recruiting", finance: "Finance and accounting", admin: "Administration",
  },
  sectors: { ai: "AI", tech: "Technology", fintech: "Finance and fintech", health: "Health", education: "Education", ecommerce: "E-commerce and retail", media: "Media and marketing", gaming: "Games", travel: "Travel and hospitality", public: "Public sector", nonprofit: "Non-profit", crypto: "Crypto", gambling: "Gambling" },
  levels: { intern: "Internship", junior: "Junior", senior: "Senior", lead: "Lead or principal", director: "Head or director", none: "Not stated in the title" },
  payOnly: "Only jobs that state a salary",
  payMin: "Minimum",
  payPer: { year: "per year", hour: "per hour" },
  payCurrency: "Currency",
  payNoConvert: "Only jobs paid in {cur}: we do not convert currencies.",
  payAny: "No minimum",
  worldEndRecent: "No more recent worldwide jobs with these filters (we search the newest 50,000).",
  noWorldCount: "Without a count for worldwide jobs (search, city or minimum on).",
  visaStates: { free: "No visa for you", sponsors: "You need a visa · sponsors", no: "You need a visa · does not sponsor", unknown: "You need a visa · not stated" },
  visaTag: { free: "No visa", sponsors: "Visa · sponsors", no: "Visa · no sponsor", unknown: "Visa · not stated" },
  visaTagLabel: "Visa: {s}",
  visaInvite: "Add your nationality and where you can already work, and we will show which jobs need a visa.",
  visaInviteCta: "Fill in Profile › What you look for",
  visaRule: "From your nationalities and work authorisations. EU, EEA and Swiss citizens may work in all of those countries.",
  visaSourceAd: { yes: "The job ad says the company sponsors visas.", no: "The job ad says the company does not sponsor visas." },
  visaSourceNone: "The job ad does not say whether the company sponsors visas.",
  visaRegister: {
    us_h1b: "Sponsored {n} H-1B visas in {date} (USCIS).",
    uk_sponsors: "Licensed sponsor in the United Kingdom (register of {date}).",
    nl_ind: "Recognised sponsor in the Netherlands (IND, {date}).",
    ca_lmia: "Positive LMIA for {n} positions in {date} (Canada, ESDC).",
  },
  visaNoPromise: "Sponsoring in the past is not a guarantee. Confirm with the company before you apply.",
  visaPanelTitle: "Visa",
  moreLess: { more: "Show all ({n})", less: "Show fewer" },
  chip: { city: "{c}", payAny: "With salary", payMin: "≥ {v}" },
};

const pt: JobFiltersCopy = {
  title: "Filtros",
  show: "Mostrar",
  open: "Filtros",
  close: "Fechar filtros",
  apply: "Ver {n} vagas",
  clearAll: "Limpar filtros",
  activeLabel: "Filtros ativos",
  removeChip: "Tirar o filtro {f}",
  results: "{n} vagas",
  sections: { country: "País", city: "Cidade", mode: "Modalidade", kind: "Tipo de trabalho", area: "Área", sector: "Setor", level: "Nível", pay: "Salário", visa: "Visto" },
  noVisaFree: "Sem visto para ti",
  needVisa: "Precisas de visto",
  worldwide: "Remoto, em qualquer país",
  countrySearch: "Procurar um país",
  countryEmpty: "Nenhum país com esse nome tem vagas.",
  countryCount: "{n} vagas",
  countrySponsors: "{n} patrocinam",
  countrySponsorsOne: "1 patrocina",
  cityAny: "Qualquer cidade",
  cityHint: "Escolhe um país para veres as cidades.",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
  kinds: { fulltime: "Tempo inteiro", parttime: "Part-time", contract: "Freelance ou contrato", hourly: "À hora" },
  areas: {
    product_management: "Gestão de produto", product_design: "Design de produto / UX / UI", graphic_design: "Design gráfico e marca", frontend: "Front-end e web",
    backend: "Back-end", fullstack: "Desenvolvimento de software", mobile: "Mobile", devops: "DevOps e cloud", security: "Segurança", qa: "QA e testes", data: "Dados e análise",
    ml_ai: "Machine learning e IA", ai_training: "Treino de IA", project: "Gestão de projetos", operations: "Operações", marketing: "Marketing", sales: "Vendas",
    support: "Apoio ao cliente", writing: "Escrita e conteúdos", translation: "Tradução", hr: "Pessoas e recrutamento", finance: "Finanças e contabilidade", admin: "Administração",
  },
  sectors: { ai: "IA", tech: "Tecnologia", fintech: "Finanças e fintech", health: "Saúde", education: "Educação", ecommerce: "Comércio e retalho", media: "Media e marketing", gaming: "Jogos", travel: "Viagens e hotelaria", public: "Setor público", nonprofit: "Sem fins lucrativos", crypto: "Cripto", gambling: "Apostas" },
  levels: { intern: "Estágio", junior: "Júnior", senior: "Sénior", lead: "Lead ou principal", director: "Direção", none: "Sem nível no título" },
  payOnly: "Só vagas com salário indicado",
  payMin: "Mínimo",
  payPer: { year: "por ano", hour: "por hora" },
  payCurrency: "Moeda",
  payNoConvert: "Só vagas pagas em {cur}: não convertemos moedas.",
  payAny: "Sem mínimo",
  worldEndRecent: "Não há mais vagas recentes pelo mundo com estes filtros (procuramos nas 50 000 mais recentes).",
  noWorldCount: "Sem contagem das vagas pelo mundo (pesquisa, cidade ou mínimo ativos).",
  visaStates: { free: "Sem visto para ti", sponsors: "Precisas de visto · patrocina", no: "Precisas de visto · não patrocina", unknown: "Precisas de visto · não indicado" },
  visaTag: { free: "Sem visto", sponsors: "Visto · patrocina", no: "Visto · não patrocina", unknown: "Visto · não indicado" },
  visaTagLabel: "Visto: {s}",
  visaInvite: "Indica a tua nacionalidade e onde já podes trabalhar, e mostramos que vagas precisam de visto.",
  visaInviteCta: "Preencher Perfil › O que procuras",
  visaRule: "Pelas tuas nacionalidades e autorizações de trabalho. Quem é cidadão da UE, do EEE ou da Suíça pode trabalhar em todos esses países.",
  visaSourceAd: { yes: "O anúncio diz que a empresa patrocina vistos.", no: "O anúncio diz que a empresa não patrocina vistos." },
  visaSourceNone: "O anúncio não diz se a empresa patrocina vistos.",
  visaRegister: {
    us_h1b: "Patrocinou {n} vistos H-1B em {date} (USCIS).",
    uk_sponsors: "Patrocinadora licenciada no Reino Unido (registo de {date}).",
    nl_ind: "Patrocinadora reconhecida nos Países Baixos (IND, {date}).",
    ca_lmia: "LMIA positivo para {n} postos em {date} (Canadá, ESDC).",
  },
  visaNoPromise: "Ter patrocinado no passado não é garantia. Confirma com a empresa antes de te candidatares.",
  visaPanelTitle: "Visto",
  moreLess: { more: "Ver todos ({n})", less: "Ver menos" },
  chip: { city: "{c}", payAny: "Com salário", payMin: "≥ {v}" },
};

const es: JobFiltersCopy = {
  title: "Filtros",
  show: "Mostrar",
  open: "Filtros",
  close: "Cerrar filtros",
  apply: "Ver {n} empleos",
  clearAll: "Borrar filtros",
  activeLabel: "Filtros activos",
  removeChip: "Quitar el filtro {f}",
  results: "{n} empleos",
  sections: { country: "País", city: "Ciudad", mode: "Modalidad", kind: "Tipo de trabajo", area: "Área", sector: "Sector", level: "Nivel", pay: "Salario", visa: "Visado" },
  noVisaFree: "Sin visado para ti",
  needVisa: "Necesitas visado",
  worldwide: "Remoto, en cualquier país",
  countrySearch: "Buscar un país",
  countryEmpty: "Ningún país con ese nombre tiene empleos.",
  countryCount: "{n} empleos",
  countrySponsors: "{n} patrocinan",
  countrySponsorsOne: "1 patrocina",
  cityAny: "Cualquier ciudad",
  cityHint: "Elige un país para ver sus ciudades.",
  modes: { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" },
  kinds: { fulltime: "Jornada completa", parttime: "Media jornada", contract: "Freelance o contrato", hourly: "Por horas" },
  areas: {
    product_management: "Gestión de producto", product_design: "Diseño de producto / UX / UI", graphic_design: "Diseño gráfico y marca", frontend: "Front-end y web",
    backend: "Back-end", fullstack: "Desarrollo de software", mobile: "Móvil", devops: "DevOps y cloud", security: "Seguridad", qa: "QA y pruebas", data: "Datos y análisis",
    ml_ai: "Machine learning e IA", ai_training: "Entrenamiento de IA", project: "Gestión de proyectos", operations: "Operaciones", marketing: "Marketing", sales: "Ventas",
    support: "Atención al cliente", writing: "Redacción y contenidos", translation: "Traducción", hr: "Personas y selección", finance: "Finanzas y contabilidad", admin: "Administración",
  },
  sectors: { ai: "IA", tech: "Tecnología", fintech: "Finanzas y fintech", health: "Salud", education: "Educación", ecommerce: "Comercio y retail", media: "Medios y marketing", gaming: "Videojuegos", travel: "Viajes y hostelería", public: "Sector público", nonprofit: "Sin ánimo de lucro", crypto: "Cripto", gambling: "Apuestas" },
  levels: { intern: "Prácticas", junior: "Júnior", senior: "Sénior", lead: "Lead o principal", director: "Dirección", none: "Sin nivel en el título" },
  payOnly: "Solo empleos con salario indicado",
  payMin: "Mínimo",
  payPer: { year: "al año", hour: "por hora" },
  payCurrency: "Moneda",
  payNoConvert: "Solo empleos pagados en {cur}: no convertimos monedas.",
  payAny: "Sin mínimo",
  worldEndRecent: "No hay más empleos recientes por el mundo con estos filtros (buscamos en los 50 000 más recientes).",
  noWorldCount: "Sin recuento de los empleos por el mundo (búsqueda, ciudad o mínimo activos).",
  visaStates: { free: "Sin visado para ti", sponsors: "Necesitas visado · patrocina", no: "Necesitas visado · no patrocina", unknown: "Necesitas visado · no indicado" },
  visaTag: { free: "Sin visado", sponsors: "Visado · patrocina", no: "Visado · no patrocina", unknown: "Visado · no indicado" },
  visaTagLabel: "Visado: {s}",
  visaInvite: "Indica tu nacionalidad y dónde ya puedes trabajar, y te mostramos qué empleos necesitan visado.",
  visaInviteCta: "Completar Perfil › Lo que buscas",
  visaRule: "Según tus nacionalidades y autorizaciones de trabajo. Quien es ciudadano de la UE, del EEE o de Suiza puede trabajar en todos esos países.",
  visaSourceAd: { yes: "El anuncio dice que la empresa patrocina visados.", no: "El anuncio dice que la empresa no patrocina visados." },
  visaSourceNone: "El anuncio no dice si la empresa patrocina visados.",
  visaRegister: {
    us_h1b: "Patrocinó {n} visados H-1B en {date} (USCIS).",
    uk_sponsors: "Patrocinadora con licencia en el Reino Unido (registro de {date}).",
    nl_ind: "Patrocinadora reconocida en los Países Bajos (IND, {date}).",
    ca_lmia: "LMIA positivo para {n} puestos en {date} (Canadá, ESDC).",
  },
  visaNoPromise: "Haber patrocinado en el pasado no es una garantía. Confírmalo con la empresa antes de postularte.",
  visaPanelTitle: "Visado",
  moreLess: { more: "Ver todos ({n})", less: "Ver menos" },
  chip: { city: "{c}", payAny: "Con salario", payMin: "≥ {v}" },
};

export const JOB_FILTERS_COPY: Record<AppLocale, JobFiltersCopy> = { en, pt, es };
