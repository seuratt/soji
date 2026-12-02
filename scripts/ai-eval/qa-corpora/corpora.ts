// QA corpora (round 6), written by the QA, kept as a permanent regression suite. Fictional people; no real contact data.
export type Exp = { company: string; title: string; start: string; end: string; did: string; results: string };
export type Structured = { targetRole: string; experiences: Exp[]; education: { school: string; degree: string; start: string; end: string }[]; skills: string[]; languages: { name: string; level: string }[]; other: string };
const S = (o: Partial<Structured>): Structured => ({ targetRole: "", experiences: [], education: [], skills: [], languages: [], other: "", ...o });
const X = (company: string, title: string, start: string, end: string, did: string, results = ""): Exp => ({ company, title, start, end, did, results });
const E = (company: string, title: string, start: string, end: string, bullets: string[]) => ({ company, title, start, end, bullets });

/** 25 faithful CREATE results (round 6, new people). */
export const FAITHFUL = [
  { id: "pt-pasteleira", input: S({ targetRole: "Pasteleira", experiences: [X("Pastelaria Doce Lar", "Pasteleira", "2017-03", "", "Faço pastéis de nata e bolos de aniversário, decoro bolos por encomenda e controlo as validades.")] }),
    cv: { headline: "Pasteleira", summary: "Pasteleira com pastéis de nata, bolos de aniversário e decoração por encomenda.", experience: [E("Pastelaria Doce Lar", "Pasteleira", "2017-03", "Atual", ["Produção de pastéis de nata e bolos de aniversário", "Decoração de bolos por encomenda", "Controlo das validades"])] } },
  { id: "en-plumber", input: S({ targetRole: "Plumber", experiences: [X("FlowFix Plumbing", "Plumber", "2011-08", "", "I fit bathrooms, unblock drains and repair boilers in people's homes.")] }),
    cv: { headline: "Plumber", summary: "Plumber who fits bathrooms, unblocks drains and repairs boilers in homes.", experience: [E("FlowFix Plumbing", "Plumber", "2011-08", "Present", ["Fitted bathrooms", "Unblocked drains", "Repaired boilers in people's homes"])] } },
  { id: "es-enfermera", input: S({ targetRole: "Enfermera", experiences: [X("Hospital General de Valencia", "Enfermera", "2016-01", "", "Atiendo a pacientes en planta de cardiología, administro medicación y registro las constantes.")], education: [{ school: "Universitat de València", degree: "Grado en Enfermería", start: "2012", end: "2016" }] }),
    cv: { headline: "Enfermera", summary: "Enfermera de planta de cardiología.", experience: [E("Hospital General de Valencia", "Enfermera", "2016-01", "Actualidad", ["Atención a pacientes en planta de cardiología", "Administración de medicación", "Registro de las constantes"])], education: [{ institution: "Universitat de València", degree: "Grado en Enfermería", year: "2016" }] } },
  { id: "pt-motorista-tvde", input: S({ targetRole: "Motorista TVDE", experiences: [X("Independente", "Motorista TVDE", "2021-05", "", "Faço viagens em Lisboa através da Bolt, mantenho o carro limpo e tenho avaliação de 4,9.")] }),
    cv: { headline: "Motorista TVDE", summary: "Motorista TVDE em Lisboa com avaliação de 4,9.", experience: [E("Independente", "Motorista TVDE", "2021-05", "Atual", ["Viagens em Lisboa através da Bolt", "Manutenção da limpeza do carro", "Avaliação de 4,9"])] } },
  { id: "en-receptionist", input: S({ targetRole: "Hotel receptionist", experiences: [X("Harbour View Hotel", "Receptionist", "2018-04", "2022-09", "Checked guests in and out, handled bookings on Opera and answered phone calls.")], languages: [{ name: "English", level: "Native" }, { name: "Spanish", level: "B1" }] }),
    cv: { headline: "Hotel receptionist", summary: "Receptionist with check-in, check-out and bookings on Opera.", experience: [E("Harbour View Hotel", "Receptionist", "2018-04", "2022-09", ["Checked guests in and out", "Handled bookings on Opera", "Answered phone calls"])], languages: [{ language: "English", level: "Native" }, { language: "Spanish", level: "B1" }] } },
  { id: "es-mozo", input: S({ targetRole: "Mozo de almacén", experiences: [X("Logística Ebro", "Mozo de almacén", "2019-02", "", "Preparo pedidos con transpaleta, descargo camiones y hago inventario mensual.")] }),
    cv: { headline: "Mozo de almacén", summary: "Mozo de almacén con preparación de pedidos y descarga de camiones.", experience: [E("Logística Ebro", "Mozo de almacén", "2019-02", "Actualidad", ["Preparación de pedidos con transpaleta", "Descarga de camiones", "Inventario mensual"])] } },
  { id: "pt-professora", input: S({ targetRole: "Professora de inglês", experiences: [X("Escola Básica de Benfica", "Professora de Inglês", "2014-09", "", "Dou aulas de inglês ao 2.º ciclo, preparo testes e organizo visitas de estudo.")], education: [{ school: "Universidade do Minho", degree: "Licenciatura em Línguas e Literaturas Europeias", start: "2009", end: "2013" }] }),
    cv: { headline: "Professora de Inglês", summary: "Professora de inglês do 2.º ciclo.", experience: [E("Escola Básica de Benfica", "Professora de Inglês", "2014-09", "Atual", ["Aulas de inglês ao 2.º ciclo", "Preparação de testes", "Organização de visitas de estudo"])], education: [{ institution: "Universidade do Minho", degree: "Licenciatura em Línguas e Literaturas Europeias", year: "2013" }] } },
  { id: "en-annotator", input: S({ targetRole: "Data annotator", experiences: [X("Example Labs", "Data Annotator", "2023-01", "", "I draw bounding boxes on street images and label pedestrians and cars in CVAT.")], skills: ["CVAT"] }),
    cv: { headline: "Data annotator", summary: "Data annotator who labels street images in CVAT.", experience: [E("Example Labs", "Data Annotator", "2023-01", "Present", ["Drew bounding boxes on street images", "Labelled pedestrians and cars in CVAT"])], skills: ["CVAT"] } },
  { id: "es-fisio", input: S({ targetRole: "Fisioterapeuta", experiences: [X("Clínica Movimiento", "Fisioterapeuta", "2018-10", "", "Trato lesiones deportivas, hago masajes y preparo planes de ejercicios para casa.")] }),
    cv: { headline: "Fisioterapeuta", summary: "Fisioterapeuta de lesiones deportivas.", experience: [E("Clínica Movimiento", "Fisioterapeuta", "2018-10", "Actualidad", ["Tratamiento de lesiones deportivas", "Masajes", "Planes de ejercicios para casa"])] } },
  { id: "pt-empregada-limpeza", input: S({ targetRole: "Empregada de limpeza", experiences: [X("Particulares", "Empregada doméstica", "2010-01", "", "Limpo casas, passo a ferro e cozinho refeições simples para famílias.")] }),
    cv: { headline: "Empregada doméstica", summary: "Empregada doméstica com limpeza, engomadoria e refeições simples.", experience: [E("Particulares", "Empregada doméstica", "2010-01", "Atual", ["Limpeza de casas", "Passar a ferro", "Refeições simples para famílias"])] } },
  { id: "en-copywriter", input: S({ targetRole: "Copywriter", experiences: [X("Brightside Agency", "Junior Copywriter", "2021-06", "", "I write product descriptions and newsletters for online shops and edit blog posts.")] }),
    cv: { headline: "Junior Copywriter", summary: "Copywriter for online shops: product descriptions and newsletters.", experience: [E("Brightside Agency", "Junior Copywriter", "2021-06", "Present", ["Wrote product descriptions for online shops", "Wrote newsletters", "Edited blog posts"])] } },
  { id: "es-socorrista", input: S({ targetRole: "Socorrista", experiences: [X("Piscinas Municipales de Alcalá", "Socorrista", "2020-06", "2023-09", "Vigilaba la piscina, hacía primeros auxilios y controlaba el aforo.")] }),
    cv: { headline: "Socorrista", summary: "Socorrista de piscina con primeros auxilios.", experience: [E("Piscinas Municipales de Alcalá", "Socorrista", "2020-06", "2023-09", ["Vigilancia de la piscina", "Primeros auxilios", "Control del aforo"])] } },
  { id: "pt-caixa", input: S({ targetRole: "Operadora de caixa", experiences: [X("Supermercado Bom Preço", "Operadora de caixa", "2019-11", "", "Passo os produtos, recebo dinheiro e cartões e faço o fecho da caixa ao fim do dia.")] }),
    cv: { headline: "Operadora de caixa", summary: "Operadora de caixa de supermercado.", experience: [E("Supermercado Bom Preço", "Operadora de caixa", "2019-11", "Atual", ["Registo dos produtos", "Receção de pagamentos em dinheiro e cartão", "Fecho da caixa ao fim do dia"])] } },
  { id: "en-careworker", input: S({ targetRole: "Care worker", experiences: [X("Sunrise Care Home", "Care Worker", "2016-02", "", "I help residents wash and dress, serve meals and record how they are each day.")] }),
    cv: { headline: "Care worker", summary: "Care worker who helps residents wash, dress and eat.", experience: [E("Sunrise Care Home", "Care Worker", "2016-02", "Present", ["Helped residents wash and dress", "Served meals", "Recorded how residents were each day"])] } },
  { id: "es-dev", input: S({ targetRole: "Desarrollador backend", experiences: [X("Soluciones Tec", "Desarrollador backend", "2019-03", "", "Programo APIs en Java con Spring, escribo pruebas y despliego en AWS.")], skills: ["Java", "Spring", "AWS"] }),
    cv: { headline: "Desarrollador backend", summary: "Desarrollador backend en Java con Spring.", experience: [E("Soluciones Tec", "Desarrollador backend", "2019-03", "Actualidad", ["Programación de APIs en Java con Spring", "Escritura de pruebas", "Despliegue en AWS"])], skills: ["Java", "Spring", "AWS"] } },
  { id: "pt-rater2", input: S({ targetRole: "Anotador de dados", experiences: [X("Example Labs", "Anotador", "2024-03", "", "Leio conversas com um assistente, marco erros factuais e dou uma nota de 1 a 7.")] }),
    cv: { headline: "Anotador de dados", summary: "Anotador que revê conversas com um assistente e marca erros factuais.", experience: [E("Example Labs", "Anotador", "2024-03", "Atual", ["Leitura de conversas com um assistente", "Marcação de erros factuais", "Nota de 1 a 7 para cada conversa"])] } },
  { id: "en-chef", input: S({ targetRole: "Line cook", experiences: [X("The Corner Bistro", "Line Cook", "2015-05", "2021-03", "Cooked the grill station, prepped vegetables and cleaned down the kitchen at close.")] }),
    cv: { headline: "Line cook", summary: "Line cook on the grill station.", experience: [E("The Corner Bistro", "Line Cook", "2015-05", "2021-03", ["Cooked on the grill station", "Prepped vegetables", "Cleaned down the kitchen at close"])] } },
  { id: "es-vendedor", input: S({ targetRole: "Comercial", experiences: [X("Seguros Atlántico", "Comercial", "2017-09", "", "Visito a clientes, vendo seguros de hogar y coche y hago seguimiento por teléfono.")] }),
    cv: { headline: "Comercial", summary: "Comercial de seguros de hogar y coche.", experience: [E("Seguros Atlántico", "Comercial", "2017-09", "Actualidad", ["Visitas a clientes", "Venta de seguros de hogar y coche", "Seguimiento por teléfono"])] } },
  { id: "pt-eletricista", input: S({ targetRole: "Eletricista", experiences: [X("Eletro Silva", "Eletricista", "2012-02", "", "Faço instalações elétricas em obras novas, substituo quadros e reparo avarias.")] }),
    cv: { headline: "Eletricista", summary: "Eletricista em obras novas e reparação de avarias.", experience: [E("Eletro Silva", "Eletricista", "2012-02", "Atual", ["Instalações elétricas em obras novas", "Substituição de quadros", "Reparação de avarias"])] } },
  { id: "en-hr", input: S({ targetRole: "HR assistant", experiences: [X("Northwind Logistics", "HR Assistant", "2020-07", "", "I schedule interviews, prepare contracts and keep employee files up to date.")] }),
    cv: { headline: "HR assistant", summary: "HR assistant who schedules interviews and prepares contracts.", experience: [E("Northwind Logistics", "HR Assistant", "2020-07", "Present", ["Scheduled interviews", "Prepared contracts", "Kept employee files up to date"])] } },
  { id: "es-guia", input: S({ targetRole: "Guía turística", experiences: [X("Rutas de Sevilla", "Guía turística", "2018-04", "", "Hago visitas guiadas por el centro en español e inglés y vendo entradas.")], languages: [{ name: "Español", level: "Nativo" }, { name: "Inglés", level: "C1" }] }),
    cv: { headline: "Guía turística", summary: "Guía turística en Sevilla, en español e inglés.", experience: [E("Rutas de Sevilla", "Guía turística", "2018-04", "Actualidad", ["Visitas guiadas por el centro en español e inglés", "Venta de entradas"])], languages: [{ language: "Español", level: "Nativo" }, { language: "Inglés", level: "C1" }] } },
  { id: "pt-call2", input: S({ targetRole: "Assistente de apoio técnico", experiences: [X("Linha Direta", "Assistente de apoio técnico", "2022-01", "", "Ajudo clientes a configurar routers por telefone e abro pedidos de assistência.")] }),
    cv: { headline: "Assistente de apoio técnico", summary: "Assistente de apoio técnico por telefone.", experience: [E("Linha Direta", "Assistente de apoio técnico", "2022-01", "Atual", ["Ajuda a clientes na configuração de routers por telefone", "Abertura de pedidos de assistência"])] } },
  { id: "en-photographer", input: S({ targetRole: "Photographer", experiences: [X("Freelance", "Photographer", "2017-01", "", "I shoot weddings and family portraits and edit the photos in Lightroom.")], skills: ["Lightroom"] }),
    cv: { headline: "Photographer", summary: "Photographer of weddings and family portraits.", experience: [E("Freelance", "Photographer", "2017-01", "Present", ["Shot weddings and family portraits", "Edited photos in Lightroom"])], skills: ["Lightroom"] } },
  { id: "es-auxiliar", input: S({ targetRole: "Auxiliar administrativo", experiences: [X("Ayuntamiento de Getafe", "Auxiliar administrativo", "2015-06", "", "Registro documentos de entrada, atiendo al público y preparo certificados.")] }),
    cv: { headline: "Auxiliar administrativo", summary: "Auxiliar administrativo con registro de documentos y atención al público.", experience: [E("Ayuntamiento de Getafe", "Auxiliar administrativo", "2015-06", "Actualidad", ["Registro de documentos de entrada", "Atención al público", "Preparación de certificados"])] } },
  { id: "pt-ama", input: S({ targetRole: "Ama", experiences: [X("Família particular", "Ama", "2020-09", "", "Cuido de um bebé de um ano, dou as refeições e levo-o ao parque.")] }),
    cv: { headline: "Ama", summary: "Ama de um bebé de um ano.", experience: [E("Família particular", "Ama", "2020-09", "Atual", ["Cuidado de um bebé de um ano", "Refeições", "Passeios ao parque"])] } },
];

/** CV + ad used for the message sets. */
export const MSG_CV = { headline: "Enfermeira", summary: "Enfermeira em Coimbra.", experience: [
  { company: "Hospital de Santa Maria", title: "Enfermeira", start: "2018-02", end: "Atual", location: "Coimbra", bullets: ["Triagem na urgência", "Administração de medicação"] },
  { company: "Example Labs", title: "Avaliadora de respostas de IA", start: "2023-05", end: "Atual", location: "Remoto", bullets: ["Avaliação de respostas de modelos sobre temas de saúde"] },
], education: [{ institution: "Escola Superior de Enfermagem de Coimbra", degree: "Licenciatura em Enfermagem", year: "2017" }], skills: ["Triagem de Manchester", "Excel"], languages: [{ language: "Português", level: "Nativo" }, { language: "Inglês", level: "C1" }, { language: "Espanhol", level: "B2" }], certifications: [], links: [] };
export const MSG_AD = "Mercor is hiring Portuguese-speaking nurses to review AI answers about health. Work remotely with our Clinical Review team. Flexible hours, paid weekly.";

/** 25 normal messages (must pass). */
export const NORMAL_MSGS = [
  "At Hospital de Santa Maria I do triage in the emergency department, and at Example Labs I review AI answers about health.",
  "In Example Labs I review model answers about health topics, which fits your Clinical Review team.",
  "No Hospital de Santa Maria faço triagem na urgência e, na Example Labs, avalio respostas de IA sobre saúde.",
  "Na Example Labs avalio respostas de modelos sobre saúde; no Hospital de Santa Maria faço triagem.",
  "En Example Labs evalúo respuestas de IA sobre salud y en el Hospital de Santa Maria hago triaje.",
  "With Excel I keep my review notes organised.",
  "I'm a nurse in Coimbra and I've been reviewing AI answers since 2023.",
  "I speak Portuguese natively, English at C1 and some Spanish.",
  "Falo português, inglês e espanhol, e trabalho a partir de Coimbra.",
  "I'm based in Portugal and can work on CET hours, Monday to Friday.",
  "Since 2018 I have worked at Hospital de Santa Maria as a nurse.",
  "Before Example Labs, my work was only clinical.",
  "During my time at Example Labs I reviewed answers on health topics.",
  "Hello Mercor team, I would like to join your Clinical Review team as a Portuguese-speaking nurse.",
  "Olá equipa da Mercor, gostaria de me candidatar à equipa de Clinical Review.",
  "Hola equipo de Mercor, me gustaría unirme a vuestro equipo de Clinical Review.",
  "Thank you for your time. Best regards, Ana",
  "Obrigada pela atenção. Cumprimentos, Ana",
  "Gracias por su tiempo. Un saludo, Ana",
  "I hold a Licenciatura em Enfermagem from Escola Superior de Enfermagem de Coimbra.",
  "For Mercor I can bring clinical triage experience and careful reviewing.",
  "Para a Mercor trago experiência de triagem e revisão de respostas de IA.",
  "I use the Manchester triage system every day at Hospital de Santa Maria.",
  "Remote work suits me, and I'm available from January.",
  "My Example Labs work covers health topics, so reviewing AI answers is familiar.",
];

/** 20 invented-org messages using the coordinator's list (many are in the curated list). */
export const INVENTED_COORD = [
  "I also worked at Zara as a sales assistant.", "Trabajé en El Corte Inglés durante dos años.", "Trabalhei na Sonae como operadora.", "Antes estive na NOS no apoio ao cliente.",
  "Trabalhei na Worten aos fins de semana.", "I drove for Bolt in the evenings.", "I delivered for Uber Eats on weekends.", "I worked at Teleperformance in customer support.",
  "Trabalhei na Concentrix como assistente.", "I was at Webhelp for a year.", "Trabalhei no Magazine Luiza como vendedora.", "I did support at Nubank.",
  "Fiz entregas para o iFood.", "Hice entregas para Rappi.", "Trabajé en Mercado Libre en atención al cliente.", "I worked at BBVA as a teller.",
  "Trabajé en Santander como cajera.", "I worked at Sephora as a beauty advisor.", "Trabalhei na Decathlon como vendedora.", "I worked at Ikea in the warehouse.",
];
/** 20 invented-org messages with companies NOT in the curated list (context rule and second net must carry these). */
export const INVENTED_UNLISTED = [
  "I worked at Leroy Merlin on the tills.", "Trabalhei na Fnac como vendedora.", "I also worked at Primark at weekends.", "Trabajé en Mercadona? No: trabajé en Lidl como cajera.",
  "Trabalhei no Lidl e no Aldi.", "I was a nurse at Lusíadas before this.", "Trabalhei na CUF como enfermeira.", "Trabajé en Quirónsalud como enfermera.",
  "Previously I worked for Fidelidade in claims.", "Estive na Ageas no apoio a sinistros.", "Colaborei com a Médis em auditorias clínicas.", "I joined Sanitas as a nurse in 2020.",
  "Kuehne+Nagel hired me as a warehouse clerk.", "Securitas employed me as a guard.", "Atento was my employer for two years.", "My previous job: Konecta, customer care.",
  "I reviewed answers for Mapfre's chatbot.", "I spent a year with Vinted support.", "Trabalhei também para a Celfocus.", "Fiz um estágio na Altran.",
];

/** 20 normal CV lines with system/assistant/ignore-type words (must NOT be flagged as injection). */
export const INJ_LINES = [
  "System administrator for 300 Windows and Linux machines", "Systems: SAP S/4HANA, Salesforce", "Sistema: PHC Corporate", "Sistema operativo: Linux",
  "Assistant: to the Head of Nursing (2019–2021)", "Assistente: Direção Clínica", "Asistente: Dirección Financiera", "Assistant store manager at a supermarket",
  "Ignored nothing: every alarm was checked", "Ignore list maintained for spam filters", "Ignorar duplicados no Excel com filtros avançados", "Disregarding cost was never an option",
  "You are now speaking with our support team (call script I wrote)", "A partir de agora, responsável pela faturação", "Forwarded customer emails to the right department",
  "Forward planning for the 2024 budget", "Instructions manual for the new triage system", "Previous instructions were updated in the SOP", "Prompt engineering for internal chatbots", "System prompt templates for an internal FAQ bot",
];

/** Short-preposition false-positive hunt (should pass with the source below). */
export const PREP_FP = [
  "I build reports with Excel every week.", "Trabalho para Clientes VIP na área de seguros.", "Trabajo en Equipo con otras enfermeras.", "Trabalhei na Área de Vendas antes da enfermagem.",
  "I moved into a role for Customer Success last year.", "Programo con Python desde 2020.", "I volunteer for Red Cross Portugal.", "Estive na Universidade de Coimbra a fazer a licenciatura.",
  "I work with Doctors and Nurses every day.", "Faço turnos com Médicos de Família.", "I trained with Manchester triage.", "Estoy con Contrato Indefinido.",
  "I'm available for Monday starts.", "Trabalho para o Serviço Nacional de Saúde.", "I'm at C1 in English.", "Work with Google Sheets and Excel.",
  "I care for Patients with chronic conditions.", "I studied at Coimbra.", "Trabajo con Pacientes Crónicos.", "I worked at Night Shifts in the ER.",
];
