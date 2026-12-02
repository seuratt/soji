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

/**
 * Round 5 · 20 more faithful results, rebuilt from the QA's round-5 list of people (different from round 4), including
 * the two that were wrongly rejected: "I manage email inboxes" → "Managed email inboxes", "podo árvores" → "Poda de árvores".
 */
export const CREATE_FAITHFUL_R5: Faithful[] = [
  make("pt-padeiro", "pt", "Padeiro", { company: "Padaria Central", title: "Padeiro", start: "2014-03", did: "Amasso e cozo o pão todas as madrugadas e preparo as encomendas dos cafés." },
    { headline: "Padeiro", summary: "Padeiro com produção diária de pão e preparação de encomendas.", bullets: ["Amassadura e cozedura do pão todas as madrugadas", "Preparação das encomendas dos cafés"] }),
  make("en-nanny", "en", "Nanny", { company: "Private family", title: "Nanny", start: "2019-09", did: "I look after two children, prepare their meals and help with homework." },
    { headline: "Nanny", summary: "Nanny who looks after two children.", bullets: ["Looked after two children", "Prepared their meals", "Helped with homework"] }),
  make("pt-eletricista", "pt", "Eletricista", { company: "Luz & Cabo Lda", title: "Eletricista", start: "2016-05", did: "Faço instalações elétricas em casas, reparo avarias e monto quadros elétricos." },
    { headline: "Eletricista", summary: "Eletricista com instalações elétricas em casas e reparação de avarias.", bullets: ["Instalações elétricas em casas", "Reparação de avarias", "Montagem de quadros elétricos"] }),
  make("es-traductora", "es", "Traductora", { company: "Freelance", title: "Traductora", start: "2018-01", did: "Traduzco contratos del inglés al español y reviso traducciones de otros colegas." },
    { headline: "Traductora", summary: "Traductora de contratos del inglés al español.", bullets: ["Traducción de contratos del inglés al español", "Revisión de traducciones de otros colegas"] }, { langs: [["Español", "Nativo"], ["Inglés", "C2"]] }),
  make("pt-seguranca", "pt", "Vigilante", { company: "Securitas Norte", title: "Vigilante", start: "2017-02", did: "Faço rondas no centro comercial, controlo os acessos e registo as ocorrências." },
    { headline: "Vigilante", summary: "Vigilante com rondas, controlo de acessos e registo de ocorrências.", bullets: ["Rondas no centro comercial", "Controlo dos acessos", "Registo das ocorrências"] }),
  make("es-peluquera", "es", "Peluquera", { company: "Salón Rosa", title: "Peluquera", start: "2015-06", did: "Corto y tiño el pelo, hago peinados para bodas y atiendo la caja." },
    { headline: "Peluquera", summary: "Peluquera con corte, tinte y peinados para bodas.", bullets: ["Corte y tinte de pelo", "Peinados para bodas", "Atención de la caja"] }),
  make("pt-rececionista", "pt", "Rececionista", { company: "Hotel Atlântico", title: "Rececionista", start: "2020-04", did: "Faço check-in e check-out, atendo o telefone e trato das reservas." },
    { headline: "Rececionista", summary: "Rececionista com check-in, check-out e tratamento de reservas.", bullets: ["Check-in e check-out de hóspedes", "Atendimento telefónico", "Tratamento das reservas"] }),
  make("pt-mecanico", "pt", "Mecânico", { company: "Oficina Rápida", title: "Mecânico", start: "2012-10", did: "Faço revisões, troco óleo e pastilhas e diagnostico avarias com a máquina." },
    { headline: "Mecânico", summary: "Mecânico com revisões e diagnóstico de avarias.", bullets: ["Revisões de automóveis", "Troca de óleo e pastilhas", "Diagnóstico de avarias com a máquina"] }),
  make("es-teleoperador", "es", "Teleoperador", { company: "Contacta Sur", title: "Teleoperador", start: "2021-03", did: "Atiendo llamadas de clientes de una eléctrica, resuelvo dudas de facturas y registro incidencias." },
    { headline: "Teleoperador", summary: "Teleoperador con atención de llamadas de clientes.", bullets: ["Atención de llamadas de clientes de una eléctrica", "Resolución de dudas de facturas", "Registro de incidencias"] }),
  make("pt-jardineiro", "pt", "Jardineiro", { company: "Verde Vivo", title: "Jardineiro", start: "2016-03", did: "Corto relva, podo árvores e trato da rega dos jardins dos clientes." },
    { headline: "Jardineiro", summary: "Jardineiro com corte de relva e poda de árvores.", bullets: ["Corte de relva", "Poda de árvores", "Tratamento da rega dos jardins dos clientes"] }),
  make("en-va", "en", "Virtual assistant", { company: "Self-employed", title: "Virtual Assistant", start: "2021-02", did: "I manage email inboxes, book meetings in Google Calendar and prepare invoices." },
    { headline: "Virtual assistant", summary: "Virtual assistant who manages email inboxes and books meetings.", bullets: ["Managed email inboxes", "Booked meetings in Google Calendar", "Prepared invoices"] }, { skills: ["Google Calendar"] }),
  make("pt-loja", "pt", "Empregada de loja", { company: "Moda Viva", title: "Empregada de loja", start: "2019-10", did: "Atendo clientes, reponho as prateleiras e faço a caixa." },
    { headline: "Empregada de loja", summary: "Empregada de loja com atendimento a clientes e reposição de prateleiras.", bullets: ["Atendimento a clientes", "Reposição das prateleiras", "Caixa"] }),
  make("pt-textil", "pt", "Operadora têxtil", { company: "Têxteis do Ave", title: "Operadora de costura", start: "2011-01", did: "Coso peças na máquina industrial e verifico a qualidade das costuras." },
    { headline: "Operadora de costura", summary: "Operadora de costura com máquina industrial.", bullets: ["Costura de peças na máquina industrial", "Verificação da qualidade das costuras"] }),
  make("es-redes", "es", "Community manager", { company: "Café Luna", title: "Responsable de redes sociales", start: "2022-05", did: "Publico en Instagram y respondo mensajes de clientes." },
    { headline: "Responsable de redes sociales", summary: "Publicaciones en Instagram y respuesta a mensajes de clientes.", bullets: ["Publicaciones en Instagram", "Respuesta a mensajes de clientes"] }),
  make("en-transcriber", "en", "Transcriber", { company: "Rev", title: "Transcriber", start: "2020-07", did: "I transcribe interviews and podcasts and check timestamps." },
    { headline: "Transcriber", summary: "Transcriber of interviews and podcasts.", bullets: ["Transcribed interviews and podcasts", "Checked timestamps"] }),
  make("pt-farmacia", "pt", "Técnica de farmácia", { company: "Farmácia Avenida", title: "Técnica de farmácia", start: "2018-06", did: "Atendo utentes ao balcão, preparo medicamentos manipulados e controlo os prazos de validade." },
    { headline: "Técnica de farmácia", summary: "Técnica de farmácia com atendimento ao balcão e preparação de manipulados.", bullets: ["Atendimento de utentes ao balcão", "Preparação de medicamentos manipulados", "Controlo dos prazos de validade"] }),
  make("es-profesor-particular", "es", "Profesor particular", { company: "Academia Nova", title: "Profesor de matemáticas", start: "2019-09", did: "Doy clases de matemáticas a alumnos de bachillerato y preparo ejercicios." },
    { headline: "Profesor de matemáticas", summary: "Profesor de matemáticas para alumnos de bachillerato.", bullets: ["Clases de matemáticas a alumnos de bachillerato", "Preparación de ejercicios"] }),
  make("pt-estafeta", "pt", "Estafeta", { company: "Entregas Já", title: "Estafeta", start: "2022-01", did: "Faço entregas de bicicleta no centro da cidade e confirmo as entregas na aplicação." },
    { headline: "Estafeta", summary: "Estafeta de bicicleta no centro da cidade.", bullets: ["Entregas de bicicleta no centro da cidade", "Confirmação das entregas na aplicação"] }),
  make("pt-avaliadora", "pt", "Avaliadora de IA", { company: "Example Labs", title: "Avaliadora de IA", start: "2024-03", did: "Avalio respostas de chatbots em português e assinalo erros de facto." },
    { headline: "Avaliadora de IA", summary: "Avaliadora de respostas de chatbots em português.", bullets: ["Avaliação de respostas de chatbots em português", "Assinalação de erros de facto"] }),
  make("en-bookkeeper", "en", "Bookkeeper", { company: "Small Books Ltd", title: "Bookkeeper", start: "2017-04", did: "I record invoices in Xero, reconcile bank accounts and prepare VAT returns." },
    { headline: "Bookkeeper", summary: "Bookkeeper who records invoices and reconciles bank accounts.", bullets: ["Recorded invoices in Xero", "Reconciled bank accounts", "Prepared VAT returns"] }, { skills: ["Xero"] }),
];
