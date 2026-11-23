/**
 * Platform entry kit, the free gift (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §12). Every point carries its
 * source; what the sources do not say is written as "not stated" instead of being guessed. Facts read on 2026-11-18 from
 * Outlier's site and FAQ, Mercor's and micro1's listings and SOJI's own guides (which cite them).
 * EN/PT/ES; the other site languages show English.
 */
export const KIT_CHECKED = "2026-11-18";

type Src = { label: string; url: string };
type Point = { text: string; src: Src };
type Platform = { name: string; site: string; who: Point[]; apply: Point[]; docs: Point[]; pay: Point[]; unknown: string[] };
export type Kit = {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  intro: string;
  checked: string;
  sections: { who: string; apply: string; docs: string; pay: string; unknown: string; source: string };
  platforms: Platform[];
  everywhere: { title: string; items: string[] };
  formTitle: string;
  formBody: string;
  pdf: string;
  disclosure: string;
};

const S = {
  outlier: { label: "outlier.ai", url: "https://outlier.ai" },
  outlierFaq: { label: "Outlier FAQ", url: "https://outlier.ai/faq" },
  mercor: { label: "work.mercor.com", url: "https://work.mercor.com" },
  mercorGuide: { label: "SOJI: Is Mercor legit?", url: "https://hiring.sojistudio.com/blog/is-mercor-legit-what-to-check-before-you-apply" },
  micro1: { label: "jobs.micro1.ai", url: "https://jobs.micro1.ai" },
  micro1Guide: { label: "SOJI: Is micro1 legit?", url: "https://hiring.sojistudio.com/blog/is-micro1-legit-what-to-check-before-you-apply" },
};

const en: Kit = {
  metaTitle: "Platform entry kit: Outlier, Mercor and micro1 before you apply",
  metaDescription: "What Outlier, Mercor and micro1 ask for, how they screen, how they pay and the scam signs to watch, with a source for every point. Free.",
  eyebrow: "Free kit",
  title: "Getting into Outlier, Mercor and micro1",
  intro: "What each platform asks for, how screening works and how you get paid, with the source of every point. Where the sources say nothing, we say so.",
  checked: "Facts checked on {date}. Platforms change their steps; confirm on the official site before you start.",
  sections: { who: "Who runs it", apply: "How you get in", docs: "What you need", pay: "How you get paid", unknown: "Not stated in the sources", source: "Source" },
  platforms: [
    {
      name: "Outlier",
      site: "https://outlier.ai",
      who: [{ text: "Run by Scale AI: the site footer says it is \"powered by Scale AI\".", src: S.outlier }],
      apply: [
        { text: "Steps: create a profile, import and review your skills, verify your identity, verify your skills, start working.", src: S.outlier },
        { text: "Onboarding takes about 30–90 minutes, then each project has its own onboarding.", src: S.outlier },
        { text: "Qualification includes assessment tasks.", src: S.outlierFaq },
      ],
      docs: [
        { text: "A valid ID, a mobile phone from your country of residence, a resume and a LinkedIn profile.", src: S.outlier },
        { text: "At least an associate degree for general screening; some projects ask for a bachelor's, master's or PhD.", src: S.outlierFaq },
        { text: "A work-permitting visa where relevant: Outlier does not sponsor visas.", src: S.outlierFaq },
      ],
      pay: [
        { text: "Paid weekly on Tuesdays, for work from the previous Tuesday to Monday at midnight UTC.", src: S.outlierFaq },
        { text: "By PayPal, Airtm or ACH bank transfer (some projects list only some of these).", src: S.outlierFaq },
        { text: "Independent contractors, not employees; no minimum hours; you can decline projects. You see the rate before you start.", src: S.outlierFaq },
      ],
      unknown: ["Whether assessments are paid.", "The full list of eligible countries."],
    },
    {
      name: "Mercor",
      site: "https://work.mercor.com",
      who: [{ text: "A marketplace at work.mercor.com that connects subject-matter experts with AI labs for training and evaluation projects.", src: S.mercorGuide }],
      apply: [
        { text: "Create a profile and upload a resume (reused across listings).", src: S.mercorGuide },
        { text: "An interview about your field (not about AI), then a work-authorization and location check; some listings exclude countries or US visa types.", src: S.mercorGuide },
        { text: "Matching to a project is not guaranteed; some people wait days, others weeks.", src: S.mercorGuide },
        { text: "No fee to apply on the listings SOJI publishes.", src: S.mercorGuide },
      ],
      docs: [{ text: "Your resume and the checks each listing names (field, location, work authorization).", src: S.mercorGuide }],
      pay: [
        { text: "Listings often say weekly payments via Stripe or Wise; pay is hourly or per task, so check the unit.", src: S.mercorGuide },
        { text: "Independent-contractor work: you handle your own taxes.", src: S.mercorGuide },
      ],
      unknown: ["An identity-document check (not described in the sources)."],
    },
    {
      name: "micro1",
      site: "https://jobs.micro1.ai",
      who: [{ text: "Matches skilled professionals with AI labs and companies for training, evaluation and data-collection work; listings at jobs.micro1.ai.", src: S.micro1Guide }],
      apply: [
        { text: "No fee to apply on the listings reviewed.", src: S.micro1Guide },
        { text: "Each listing names its field, task type, pay unit and any location or work-authorization limits.", src: S.micro1Guide },
      ],
      docs: [{ text: "Data-collection tasks (voice, video, selfies): check what is recorded, who can access it and what it is used for before you accept.", src: S.micro1Guide }],
      pay: [
        { text: "Hourly or per task, depending on the listing.", src: S.micro1Guide },
        { text: "Independent work: contractor status and taxes are your responsibility.", src: S.micro1Guide },
      ],
      unknown: ["Payment method and how often payments are made.", "The interview and assessment steps."],
    },
  ],
  everywhere: {
    title: "On any platform",
    items: [
      "Type the official address yourself; do not follow links in unsolicited messages.",
      "Never pay to get work, training or equipment, and never share bank logins, card numbers or one-time codes.",
      "Recruiters on Telegram, WhatsApp or a free e-mail address claiming to hire for a platform are a warning sign.",
      "Keep a copy of the listing, the terms you accepted and the messages.",
      "Payment details always in your own name.",
    ],
  },
  formTitle: "Get the printable kit and the weekly jobs",
  formBody: "We e-mail you the PDF of this kit and, every Tuesday, the new remote AI jobs. Unsubscribe with one click.",
  pdf: "Download the PDF",
  disclosure: "SOJI is not affiliated with these platforms. Some job links on SOJI are referral links; that never changes these facts.",
};

const pt: Kit = {
  metaTitle: "Kit de entrada: Outlier, Mercor e micro1 antes de te candidatares",
  metaDescription: "O que a Outlier, a Mercor e a micro1 pedem, como fazem a triagem, como pagam e os sinais de golpe, com fonte em cada ponto. Grátis.",
  eyebrow: "Kit grátis",
  title: "Entrar na Outlier, na Mercor e na micro1",
  intro: "O que cada plataforma pede, como funciona a triagem e como recebes, com a fonte de cada ponto. Onde as fontes não dizem nada, dizemo-lo.",
  checked: "Factos verificados a {date}. As plataformas mudam os passos; confirma no site oficial antes de começar.",
  sections: { who: "Quem a gere", apply: "Como se entra", docs: "O que precisas", pay: "Como recebes", unknown: "O que as fontes não dizem", source: "Fonte" },
  platforms: [
    {
      name: "Outlier",
      site: "https://outlier.ai",
      who: [{ text: "Gerida pela Scale AI: o rodapé do site diz \"powered by Scale AI\".", src: S.outlier }],
      apply: [
        { text: "Passos: criar perfil, importar e rever competências, verificar identidade, verificar competências, começar a trabalhar.", src: S.outlier },
        { text: "A integração demora cerca de 30 a 90 minutos; depois cada projeto tem a sua.", src: S.outlier },
        { text: "A qualificação inclui tarefas de avaliação.", src: S.outlierFaq },
      ],
      docs: [
        { text: "Documento de identificação válido, telemóvel do teu país de residência, currículo e perfil de LinkedIn.", src: S.outlier },
        { text: "Pelo menos um grau de associado para a triagem geral; alguns projetos pedem licenciatura, mestrado ou doutoramento.", src: S.outlierFaq },
        { text: "Visto que permita trabalhar, quando aplicável: a Outlier não patrocina vistos.", src: S.outlierFaq },
      ],
      pay: [
        { text: "Pagamento semanal às terças, pelo trabalho de terça anterior a segunda à meia-noite UTC.", src: S.outlierFaq },
        { text: "Por PayPal, Airtm ou transferência ACH (alguns projetos indicam só alguns).", src: S.outlierFaq },
        { text: "Trabalhadores independentes, não funcionários; sem horas mínimas; podes recusar projetos. Vês a tarifa antes de começar.", src: S.outlierFaq },
      ],
      unknown: ["Se as avaliações são pagas.", "A lista completa de países aceites."],
    },
    {
      name: "Mercor",
      site: "https://work.mercor.com",
      who: [{ text: "Um marketplace em work.mercor.com que liga especialistas a laboratórios de IA para projetos de treino e avaliação.", src: S.mercorGuide }],
      apply: [
        { text: "Criar perfil e carregar o currículo (reutilizado em todos os anúncios).", src: S.mercorGuide },
        { text: "Entrevista sobre a tua área (não sobre IA) e depois verificação de autorização de trabalho e localização; alguns anúncios excluem países ou tipos de visto dos EUA.", src: S.mercorGuide },
        { text: "Ser escolhido para um projeto não é garantido; há quem espere dias e quem espere semanas.", src: S.mercorGuide },
        { text: "Candidatar-se aos anúncios que a SOJI publica não tem custo.", src: S.mercorGuide },
      ],
      docs: [{ text: "O currículo e as verificações que cada anúncio indica (área, localização, autorização de trabalho).", src: S.mercorGuide }],
      pay: [
        { text: "Os anúncios dizem muitas vezes pagamento semanal por Stripe ou Wise; à hora ou à tarefa, por isso confirma a unidade.", src: S.mercorGuide },
        { text: "Trabalho independente: tratas dos teus impostos.", src: S.mercorGuide },
      ],
      unknown: ["Verificação de documento de identidade (não descrita nas fontes)."],
    },
    {
      name: "micro1",
      site: "https://jobs.micro1.ai",
      who: [{ text: "Liga profissionais a laboratórios e empresas de IA para treino, avaliação e recolha de dados; anúncios em jobs.micro1.ai.", src: S.micro1Guide }],
      apply: [
        { text: "Candidatar-se aos anúncios analisados não tem custo.", src: S.micro1Guide },
        { text: "Cada anúncio indica a área, o tipo de tarefa, a unidade de pagamento e limites de localização ou autorização de trabalho.", src: S.micro1Guide },
      ],
      docs: [{ text: "Tarefas de recolha de dados (voz, vídeo, selfies): confirma o que é gravado, quem tem acesso e para que serve antes de aceitar.", src: S.micro1Guide }],
      pay: [
        { text: "À hora ou à tarefa, conforme o anúncio.", src: S.micro1Guide },
        { text: "Trabalho independente: o estatuto e os impostos são responsabilidade tua.", src: S.micro1Guide },
      ],
      unknown: ["Método e frequência de pagamento.", "Os passos de entrevista e avaliação."],
    },
  ],
  everywhere: {
    title: "Em qualquer plataforma",
    items: [
      "Escreve tu o endereço oficial; não sigas links de mensagens que não pediste.",
      "Nunca pagues para conseguir trabalho, formação ou equipamento, nem partilhes acessos ao banco, números de cartão ou códigos.",
      "Recrutadores no Telegram, no WhatsApp ou com email gratuito a dizer que contratam para uma plataforma são sinal de alerta.",
      "Guarda uma cópia do anúncio, dos termos que aceitaste e das mensagens.",
      "Dados de pagamento sempre em teu nome.",
    ],
  },
  formTitle: "Recebe o kit para imprimir e as vagas da semana",
  formBody: "Enviamos-te o PDF deste kit e, todas as terças, as vagas remotas de IA novas. Cancelas com um clique.",
  pdf: "Descarregar o PDF",
  disclosure: "A SOJI não tem ligação a estas plataformas. Alguns links de vagas na SOJI são links de referência; isso nunca muda estes factos.",
};

const es: Kit = {
  metaTitle: "Kit de entrada: Outlier, Mercor y micro1 antes de postularte",
  metaDescription: "Qué piden Outlier, Mercor y micro1, cómo filtran, cómo pagan y las señales de estafa, con fuente en cada punto. Gratis.",
  eyebrow: "Kit gratis",
  title: "Entrar en Outlier, Mercor y micro1",
  intro: "Qué pide cada plataforma, cómo funciona el filtro y cómo cobras, con la fuente de cada punto. Donde las fuentes no dicen nada, lo decimos.",
  checked: "Datos comprobados el {date}. Las plataformas cambian sus pasos; confírmalo en el sitio oficial antes de empezar.",
  sections: { who: "Quién la gestiona", apply: "Cómo se entra", docs: "Qué necesitas", pay: "Cómo cobras", unknown: "Lo que las fuentes no dicen", source: "Fuente" },
  platforms: [
    {
      name: "Outlier",
      site: "https://outlier.ai",
      who: [{ text: "La gestiona Scale AI: el pie del sitio dice \"powered by Scale AI\".", src: S.outlier }],
      apply: [
        { text: "Pasos: crear perfil, importar y revisar habilidades, verificar identidad, verificar habilidades, empezar a trabajar.", src: S.outlier },
        { text: "La incorporación dura unos 30–90 minutos; luego cada proyecto tiene la suya.", src: S.outlier },
        { text: "La calificación incluye tareas de evaluación.", src: S.outlierFaq },
      ],
      docs: [
        { text: "Documento de identidad válido, móvil de tu país de residencia, currículum y perfil de LinkedIn.", src: S.outlier },
        { text: "Al menos un título de grado asociado para el filtro general; algunos proyectos piden grado, máster o doctorado.", src: S.outlierFaq },
        { text: "Visado que permita trabajar, si aplica: Outlier no patrocina visados.", src: S.outlierFaq },
      ],
      pay: [
        { text: "Pago semanal los martes, por el trabajo del martes anterior al lunes a medianoche UTC.", src: S.outlierFaq },
        { text: "Por PayPal, Airtm o transferencia ACH (algunos proyectos indican solo algunos).", src: S.outlierFaq },
        { text: "Contratistas independientes, no empleados; sin horas mínimas; puedes rechazar proyectos. Ves la tarifa antes de empezar.", src: S.outlierFaq },
      ],
      unknown: ["Si las evaluaciones se pagan.", "La lista completa de países admitidos."],
    },
    {
      name: "Mercor",
      site: "https://work.mercor.com",
      who: [{ text: "Un marketplace en work.mercor.com que conecta a expertos con laboratorios de IA para proyectos de entrenamiento y evaluación.", src: S.mercorGuide }],
      apply: [
        { text: "Crear perfil y subir el currículum (se reutiliza en todos los anuncios).", src: S.mercorGuide },
        { text: "Entrevista sobre tu área (no sobre IA) y luego comprobación de autorización de trabajo y ubicación; algunos anuncios excluyen países o tipos de visado de EE. UU.", src: S.mercorGuide },
        { text: "Que te asignen un proyecto no está garantizado; hay quien espera días y quien espera semanas.", src: S.mercorGuide },
        { text: "Postularse a los anuncios que publica SOJI no tiene coste.", src: S.mercorGuide },
      ],
      docs: [{ text: "Tu currículum y las comprobaciones que indica cada anuncio (área, ubicación, autorización de trabajo).", src: S.mercorGuide }],
      pay: [
        { text: "Los anuncios suelen decir pago semanal por Stripe o Wise; por hora o por tarea, así que revisa la unidad.", src: S.mercorGuide },
        { text: "Trabajo independiente: gestionas tus impuestos.", src: S.mercorGuide },
      ],
      unknown: ["Comprobación de documento de identidad (no descrita en las fuentes)."],
    },
    {
      name: "micro1",
      site: "https://jobs.micro1.ai",
      who: [{ text: "Conecta a profesionales con laboratorios y empresas de IA para entrenamiento, evaluación y recogida de datos; anuncios en jobs.micro1.ai.", src: S.micro1Guide }],
      apply: [
        { text: "Postularse a los anuncios revisados no tiene coste.", src: S.micro1Guide },
        { text: "Cada anuncio indica el área, el tipo de tarea, la unidad de pago y límites de ubicación o autorización de trabajo.", src: S.micro1Guide },
      ],
      docs: [{ text: "Tareas de recogida de datos (voz, vídeo, selfies): comprueba qué se graba, quién tiene acceso y para qué se usa antes de aceptar.", src: S.micro1Guide }],
      pay: [
        { text: "Por hora o por tarea, según el anuncio.", src: S.micro1Guide },
        { text: "Trabajo independiente: tu estatus y tus impuestos son responsabilidad tuya.", src: S.micro1Guide },
      ],
      unknown: ["Método y frecuencia de pago.", "Los pasos de entrevista y evaluación."],
    },
  ],
  everywhere: {
    title: "En cualquier plataforma",
    items: [
      "Escribe tú la dirección oficial; no sigas enlaces de mensajes que no pediste.",
      "Nunca pagues por conseguir trabajo, formación o equipo, ni compartas accesos al banco, números de tarjeta o códigos.",
      "Reclutadores en Telegram, WhatsApp o con correo gratuito que dicen contratar para una plataforma son una señal de alerta.",
      "Guarda una copia del anuncio, de los términos aceptados y de los mensajes.",
      "Datos de pago siempre a tu nombre.",
    ],
  },
  formTitle: "Recibe el kit para imprimir y las ofertas de la semana",
  formBody: "Te enviamos el PDF de este kit y, cada martes, las ofertas remotas de IA nuevas. Te das de baja con un clic.",
  pdf: "Descargar el PDF",
  disclosure: "SOJI no está afiliada a estas plataformas. Algunos enlaces de ofertas en SOJI son de referencia; eso nunca cambia estos datos.",
};

export const KIT: Record<string, Kit> = { en, pt, es };
export const kitFor = (locale: string) => KIT[locale] ?? en;
