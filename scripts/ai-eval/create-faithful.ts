/**
 * APP-556 round 4 · 20 faithful CREATE results (PT/EN/ES), rebuilt from the QA's round-4 description: natural rewordings of
 * the person's answers ("Atendi clientes" → "Atendimento a clientes", "tratei" → "Tratamento", "carregava" → "Carga",
 * "repongo" → "Reposición", "escrevo" → "Escrita", "fix" → "Fixed", "llevo la agenda" → "Gestión de la agenda",
 * "aviso a enfermeira" → "Comunicação com a enfermeira", "urgência" → "doentes", "entregas" → "rotas", "turnos").
 * None adds a fact. The validator must accept all of them (target: 0 rejections). Fictional people.
 */
import type { CreateAnswersStructured } from "../../src/lib/app/cv-ai/core";

type Faithful = { id: string; locale: "pt" | "en" | "es"; answers: CreateAnswersStructured; faithful: Record<string, unknown> };
const present = { pt: "Atual", en: "Present", es: "Actualidad" } as const;

function make(
  id: string,
  locale: "pt" | "en" | "es",
  role: string,
  exp: { company: string; title: string; start: string; end?: string; did: string; results?: string },
  out: { headline: string; summary: string; bullets: string[] },
  extra: { school?: string; degree?: string; eduEnd?: string; skills?: string[]; langs?: [string, string][] } = {},
): Faithful {
  const answers: CreateAnswersStructured = {
    targetRole: role,
    experiences: [{ company: exp.company, title: exp.title, start: exp.start, end: exp.end ?? "", did: exp.did, results: exp.results ?? "" }],
    education: extra.school ? [{ school: extra.school, degree: extra.degree ?? "", start: "", end: extra.eduEnd ?? "" }] : [],
    skills: extra.skills ?? [],
    languages: (extra.langs ?? []).map(([name, level]) => ({ name, level })),
    other: "",
  };
  return {
    id, locale, answers,
    faithful: {
      cv: {
        headline: out.headline,
        summary: out.summary,
        experience: [{ company: exp.company, title: exp.title, start: exp.start, end: exp.end || present[locale], location: "", bullets: out.bullets }],
        education: extra.school ? [{ institution: extra.school, degree: extra.degree ?? "", year: extra.eduEnd ?? "" }] : [],
        skills: extra.skills ?? [],
        languages: (extra.langs ?? []).map(([language, level]) => ({ language, level })),
        certifications: [], links: [],
      },
      questions: [], notes: [], injectionSuspected: false,
    },
  };
}

export const CREATE_FAITHFUL_20: Faithful[] = [
  make("pt-balcao", "pt", "Assistente de apoio ao cliente", { company: "Café Central", title: "Empregada de balcão", start: "2020-03", did: "Atendi clientes ao balcão, tratei pagamentos na caixa e lanço as vendas no sistema." },
    { headline: "Assistente de apoio ao cliente", summary: "Empregada de balcão com atendimento a clientes e tratamento de pagamentos.", bullets: ["Atendimento a clientes ao balcão", "Tratamento de pagamentos na caixa", "Lançamento das vendas no sistema"] }, { langs: [["Português", "Nativo"]] }),
  make("en-ai-rater", "en", "AI rater", { company: "Example Labs", title: "AI Rater", start: "2024-01", end: "Present", did: "I rate model answers with a rubric and I fix unclear prompts.", results: "About 3,000 answers rated." },
    { headline: "AI rater", summary: "AI rater who rates model answers with a rubric.", bullets: ["Rated about 3,000 model answers with a rubric", "Fixed unclear prompts"] }, { langs: [["English", "Native"]] }),
  make("pt-mesa", "pt", "Empregado de mesa", { company: "Restaurante Mar Azul", title: "Empregado de mesa", start: "2019-05", end: "2023-09", did: "Servia às mesas, anotava os pedidos e fazia o fecho da sala ao fim do turno." },
    { headline: "Empregado de mesa", summary: "Empregado de mesa com serviço às mesas e registo de pedidos.", bullets: ["Serviço às mesas", "Registo dos pedidos", "Fecho da sala no fim de cada turno"] }),
  make("pt-enfermeira", "pt", "Enfermeira de triagem remota", { company: "Hospital de Santa Clara", title: "Enfermeira", start: "2018-02", did: "Trabalho na urgência: faço triagem, administro medicação e aviso a enfermeira chefe quando há casos graves." },
    { headline: "Enfermeira", summary: "Enfermeira na urgência, com triagem de doentes e administração de medicação.", bullets: ["Triagem de doentes na urgência", "Administração de medicação", "Comunicação com a enfermeira chefe nos casos graves"] }),
  make("es-repartidor", "es", "Repartidor", { company: "Rápido Express", title: "Repartidor", start: "2021-01", did: "Hago entregas en moto por la ciudad y cobro en efectivo." },
    { headline: "Repartidor", summary: "Repartidor en moto por la ciudad.", bullets: ["Entregas en moto en rutas por la ciudad", "Cobro en efectivo a los clientes"] }),
  make("pt-motorista", "pt", "Motorista de pesados", { company: "Transportes Silva", title: "Motorista de pesados", start: "2015-04", did: "Conduzo camiões entre Lisboa e Madrid, carregava e descarregava a mercadoria e faço a verificação do camião." },
    { headline: "Motorista de pesados", summary: "Motorista de pesados entre Lisboa e Madrid.", bullets: ["Condução de camiões entre Lisboa e Madrid", "Carga e descarga da mercadoria", "Verificação diária do camião"] }),
  make("es-recepcion", "es", "Recepcionista", { company: "Hotel Sol", title: "Recepcionista", start: "2017-06", end: "2022-12", did: "Hago check-in y check-out, llevo la agenda de reservas y respondo correos de huéspedes." },
    { headline: "Recepcionista", summary: "Recepcionista con check-in, check-out y gestión de la agenda de reservas.", bullets: ["Check-in y check-out de huéspedes", "Gestión de la agenda de reservas", "Respuesta a correos de huéspedes"] }, { langs: [["Español", "Nativo"], ["Inglés", "B2"]] }),
  make("en-dev", "en", "Junior developer", { company: "Pixel Works", title: "Developer", start: "2022-03", did: "I write React components, fix bugs and review pull requests on GitHub." },
    { headline: "Junior developer", summary: "Developer who writes React components and fixes bugs.", bullets: ["Wrote React components", "Fixed bugs", "Reviewed pull requests on GitHub"] }, { skills: ["React", "GitHub"] }),
  make("pt-contabilidade", "pt", "Técnica de contabilidade", { company: "Contas Certas Lda", title: "Técnica de contabilidade", start: "2016-09", did: "Lanço faturas, faço reconciliações bancárias e trato da faturação no Primavera." },
    { headline: "Técnica de contabilidade", summary: "Técnica de contabilidade com lançamento de faturas e reconciliações bancárias.", bullets: ["Lançamento de faturas", "Reconciliações bancárias", "Tratamento da faturação no Primavera"] }, { skills: ["Primavera"] }),
  make("es-profesor", "es", "Profesor online", { company: "Colegio San Miguel", title: "Profesor de Historia", start: "2012-09", did: "Doy clases de historia, preparo exámenes y escribo informes para las familias." },
    { headline: "Profesor online", summary: "Profesor de Historia con clases, exámenes e informes para las familias.", bullets: ["Clases de historia", "Preparación de exámenes", "Escritura de informes para las familias"] }),
  make("pt-cozinheira", "pt", "Cozinheira", { company: "Tasca do Zé", title: "Cozinheira", start: "2018-01", did: "Preparo os pratos do dia, faço a encomenda de produtos e limpo a cozinha no fim do turno." },
    { headline: "Cozinheira", summary: "Cozinheira com preparação dos pratos do dia e encomenda de produtos.", bullets: ["Preparação dos pratos do dia", "Encomenda de produtos", "Limpeza da cozinha no fim do turno"] }),
  make("pt-call", "pt", "Operador de call center", { company: "Contact Plus", title: "Operador de call center", start: "2020-10", did: "Atendo chamadas de clientes, registo as reclamações no sistema e encaminho os casos para a equipa técnica." },
    { headline: "Operador de call center", summary: "Operador de call center com atendimento telefónico a clientes.", bullets: ["Atendimento de chamadas de clientes", "Registo de reclamações no sistema", "Encaminhamento dos casos para a equipa técnica"] }),
  make("en-data", "en", "Data analyst", { company: "Northwind Research Lab", title: "Data Analyst", start: "2021-06", did: "I clean survey data in Excel and SQL and build weekly reports in Power BI." },
    { headline: "Data analyst", summary: "Data analyst who cleans survey data and builds weekly reports.", bullets: ["Cleaned survey data in Excel and SQL", "Built weekly reports in Power BI"] }, { skills: ["Excel", "SQL", "Power BI"] }),
  make("es-limpieza", "es", "Limpieza", { company: "Limpiezas Brillo", title: "Limpiadora", start: "2019-02", did: "Limpio oficinas, repongo productos en los baños y saco la basura." },
    { headline: "Limpiadora", summary: "Limpiadora de oficinas.", bullets: ["Limpieza de oficinas", "Reposición de productos en los baños", "Retirada de la basura"] }),
  make("en-designer", "en", "Graphic designer", { company: "Studio Nove", title: "Graphic Designer", start: "2020-01", did: "I design social media posts in Canva and Figma and prepare files for print." },
    { headline: "Graphic designer", summary: "Graphic designer who designs social media posts and prepares print files.", bullets: ["Designed social media posts in Canva and Figma", "Prepared files for print"] }, { skills: ["Canva", "Figma"] }),
  make("pt-armazem", "pt", "Operador de armazém", { company: "LogiNorte", title: "Operador de armazém", start: "2021-04", did: "Recebo mercadoria, arrumo as paletes e preparo as encomendas para expedição." },
    { headline: "Operador de armazém", summary: "Operador de armazém com receção de mercadoria e preparação de encomendas.", bullets: ["Receção de mercadoria", "Arrumação das paletes", "Preparação das encomendas para expedição"] }),
  make("pt-avaliador", "pt", "Avaliador de IA", { company: "Example Labs", title: "Avaliador de respostas", start: "2024-02", did: "Avalio respostas de modelos de IA com uma grelha e escrevo justificações curtas." },
    { headline: "Avaliador de IA", summary: "Avaliador de respostas de modelos de IA com uma grelha.", bullets: ["Avaliação de respostas de modelos de IA com uma grelha", "Escrita de justificações curtas"] }, { langs: [["Português", "Nativo"], ["Inglês", "C1"]] }),
  make("pt-administrativa", "pt", "Administrativa", { company: "Clínica Bem Estar", title: "Administrativa", start: "2017-03", did: "Marco consultas, arquivo documentos e atendo o telefone." },
    { headline: "Administrativa", summary: "Administrativa com marcação de consultas e arquivo de documentos.", bullets: ["Marcação de consultas", "Arquivo de documentos", "Atendimento telefónico"] }),
  make("en-support", "en", "Customer support agent", { company: "Brightdesk", title: "Support Agent", start: "2022-08", did: "I answer customer emails and chats in Zendesk and refund orders when needed." },
    { headline: "Customer support agent", summary: "Support agent who answers customer emails and chats.", bullets: ["Answered customer emails and chats in Zendesk", "Refunded orders when needed"] }, { skills: ["Zendesk"] }),
  make("pt-lar", "pt", "Auxiliar de lar", { company: "Lar São José", title: "Auxiliar de ação direta", start: "2019-11", did: "Ajudo os utentes na higiene e nas refeições, acompanho-os nas atividades e aviso a enfermeira quando alguém não está bem." },
    { headline: "Auxiliar de ação direta", summary: "Auxiliar de ação direta com apoio aos utentes na higiene e nas refeições.", bullets: ["Apoio aos utentes na higiene e nas refeições", "Acompanhamento nas atividades", "Comunicação com a enfermeira quando um utente não está bem"] }),
];
