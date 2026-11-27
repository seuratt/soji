import type { AppLocale } from "./copy";
import type { Equipment, Experience, Goal, Sector, StartWhen, WorkType } from "./profile-wizard";
import type { SectionId, StepId } from "./wizard-graph";

/**
 * Profile wizard copy (APP-544). Honest (R8): the result is a real count; no promise of jobs, income or e-mails; the
 * trial lines repeat the plan facts (7 days, no card, ends by itself). Every question says what the answer is used for.
 */
type W = {
  /** "Secção {n} de {total} · {name}" (progress bar value). */
  sectionOf: string;
  /** "{section} · passo {n} de {total} · {time}". */
  stepLine: string;
  minutes: { lessThanOne: string; one: string; many: string };
  sections: Record<SectionId, string>;
  stepTitles: Record<StepId, string>;
  fromCv: string;
  goals: { title: string; body: string; label: string };
  goalMain: { title: string; body: string; label: string };
  workTypes: { title: string; body: string; label: string; options: Record<WorkType, string>; meta: Record<WorkType, string> };
  workTypeMain: { title: string; body: string; label: string };
  roles: { title: string; body: string; label: string; hint: string; add: string; remove: string; max: string; engine: string; none: string; fieldLabel: string };
  sectors: { title: string; body: string; seek: string; avoid: string; options: Record<Sector, string>; conflict: string };
  goal: { title: string; body: string; label: string; options: Record<Goal, string> };
  cv: { title: string; body: string; review: string; reviewBody: string };
  work: { title: string; body: string; skipNote: string };
  langs: { title: string; body: string };
  country: { title: string; body: string };
  avail: { title: string; body: string; startLabel: string; start: Record<StartWhen, string> };
  rate: { title: string; body: string };
  exp: { title: string; body: string; label: string; options: Record<Experience, string> };
  equip: { title: string; body: string; label: string; options: Record<Equipment, string>; none: string };
  result: {
    title: string;
    countOne: string;
    countMany: string;
    countNone: string;
    noRoles: string;
    loading: string;
    bodyPaid: string;
    bodyFree: string;
    seeAll: string;
    pickWork: string;
    trial: string;
    trialMeta: string;
    pro: string;
    proMeta: string;
    locked: string;
  };
  continue: string;
  skip: string;
  finish: string;
  error: string;
  /** Perfil › O que procuras rows and Hoje lines (APP-544: where the answers show). */
  summary: { goal: string; start: string; experience: string; equipment: string; none: string; review: string; equipNone: string; goals: string; main: string; workTypes: string; titles: string; sectorsSeek: string; sectorsAvoid: string };
  today: Record<Goal | "now", string>;
  applyTask: string;
  applyTaskMeta: string;
  applyTaskCta: string;
  hints: Record<Equipment, string> & { years: string };
};

export const WIZARD_V2_COPY: Record<AppLocale, W> = {
  en: {
    sectionOf: "Section {n} of {total} · {name}",
    stepLine: "{section} · step {n} of {total} · {time}",
    minutes: { lessThanOne: "under 1 min left", one: "about 1 min left", many: "about {n} min left" },
    sections: { cv: "Your CV", search: "What you are looking for", where: "Where and how", experience: "Experience", conditions: "Conditions", result: "Your jobs" },
    stepTitles: { cv: "Your CV", goals: "Your goals", goalMain: "Main goal", workTypes: "Kinds of work", workTypeMain: "Main kind of work", roles: "Roles", sectors: "Sectors", languages: "Languages", country: "Country", experience: "Experience", availability: "Availability", rate: "Minimum rate", equipment: "Equipment", result: "Your jobs" },
    fromCv: "From your CV",
    goals: { title: "What do you want from work right now?", body: "Pick all that apply. Today puts the main one first.", label: "Your goals" },
    goalMain: { title: "Which one matters most?", body: "We show this one first on Today. You can change it in Profile.", label: "Main goal" },
    workTypes: { title: "What kinds of work are you open to?", body: "Pick all that apply. Jobs for you only show these kinds.", label: "Kinds of work", options: { fulltime: "Full-time job", parttime: "Part-time job", contract: "Freelance or contract", hourly: "Hourly projects and AI training" }, meta: { fulltime: "An employment contract, monthly or yearly salary", parttime: "Fewer hours, a set schedule", contract: "Projects or fixed-term contracts, you invoice", hourly: "Flexible tasks paid by the hour (Outlier, Mercor, TELUS…)" } },
    workTypeMain: { title: "Which kind comes first?", body: "Jobs of this kind go to the top of your list.", label: "Main kind of work" },
    roles: { title: "Which roles are you looking for?", body: "Up to 5. Pick from the suggestions or type a job title.", label: "Roles", hint: "Suggestions come from the roles we match on; any other title helps order your jobs.", add: "Add", remove: "Remove {x}", max: "You already have 5 roles. Remove one to add another.", engine: "Matched", none: "No roles yet", fieldLabel: "Your professional field" },
    sectors: { title: "Sectors to look for or avoid?", body: "Optional. Jobs in sectors you avoid go to the end of your list; nothing is hidden.", seek: "Sectors I like", avoid: "Sectors to avoid", options: { ai: "AI", tech: "Technology", fintech: "Finance and fintech", health: "Health", education: "Education", ecommerce: "E-commerce and retail", media: "Media and marketing", gaming: "Gaming", travel: "Travel and hospitality", public: "Public sector", nonprofit: "Non-profit", crypto: "Crypto", gambling: "Gambling" }, conflict: "Already in the sectors you like." },
    goal: { title: "What do you want from remote work?", body: "We use it to set what Today shows you first.", label: "Your goal", options: { extra: "Extra income on the side", fulltime: "A full-time income", switch: "Move into a new field", explore: "Just exploring for now" } },
    cv: { title: "Start with your CV", body: "PDF or Word, up to 5 MB. We read it to fill in your profile; you check it before anything is saved.", review: "Check what we read", reviewBody: "Save it to your profile or skip. You can change everything later in Profile." },
    work: { title: "What kind of work?", body: "Up to 5 kinds and your field. This is what matching looks at first.", skipNote: "Without a kind of work we cannot pick jobs for you." },
    langs: { title: "Which languages do you work in?", body: "Many roles need a language at a set level. We only show you the ones you can do." },
    country: { title: "Where do you live?", body: "Some roles only accept some countries. We use it to tell you before you apply." },
    avail: { title: "How much time do you have?", body: "Hours a week help rank roles; when you want to start shapes Today.", startLabel: "When do you want to start?", start: { now: "Now", month: "This month", later: "No rush" } },
    rate: { title: "What is your minimum rate?", body: "Roles below it go to the end of your list. Leave it empty if you are not sure." },
    exp: { title: "How much work experience do you have?", body: "We compare it with what each job asks and tell you when a role asks for more.", label: "Experience", options: { lt1: "Less than 1 year", y1_3: "1 to 3 years", y3_5: "3 to 5 years", y5p: "More than 5 years" } },
    equip: { title: "What do you have to work with?", body: "Some roles need a headset or a webcam. We warn you on those jobs. Pick all that apply.", label: "Equipment", options: { laptop: "A laptop or computer", internet: "Stable internet", headset: "A headset with a microphone", webcam: "A webcam" }, none: "None of these" },
    result: {
      title: "Your jobs",
      countOne: "1 open job fits your profile",
      countMany: "{n} open jobs fit your profile",
      countNone: "No open job fits your profile right now",
      noRoles: "Pick at least one kind of work so we can find jobs for you.",
      loading: "Looking for jobs that fit…",
      bodyPaid: "Counted now from the open jobs on SOJI. Here are the first 3.",
      bodyFree: "Counted now from the open jobs on SOJI. With Pro you see why each one fits you and whether you can apply.",
      seeAll: "See jobs",
      pickWork: "Choose a kind of work",
      trial: "7 days of Pro, free",
      trialMeta: "See why each job fits you and prepare CV and message with AI. No card. It ends by itself after 7 days.",
      pro: "See SOJI Pro",
      proMeta: "Why each job fits you and CV and message with AI.",
      locked: "Fit and eligibility with Pro",
    },
    continue: "Continue",
    skip: "Skip",
    finish: "Go to Today",
    error: "Could not save. Try again.",
    summary: { goal: "Goal", start: "Start", experience: "Experience", equipment: "Equipment", none: "Not answered", review: "Review answers", equipNone: "None of these", goals: "Goals", main: "main", workTypes: "Kinds of work", titles: "Roles", sectorsSeek: "Sectors I like", sectorsAvoid: "Sectors to avoid" },
    today: { extra: "Goal: extra income. A few good roles a week are enough.", fulltime: "Goal: a full-time income. Keep several applications going.", switch: "Goal: a new field. Look at roles that train you.", explore: "Exploring: save the roles you like to compare them later.", now: "You want to start now: apply to the open jobs that fit you this week." },
    applyTask: "Apply to {n} jobs this week",
    applyTaskMeta: "You said you want to start now · {done} of {n} this week",
    applyTaskCta: "See jobs",
    hints: { laptop: "This job asks for your own computer; you did not tick it in your set-up.", internet: "This job asks for stable internet; you did not tick it in your set-up.", headset: "This job asks for a headset or microphone; you did not tick it in your set-up.", webcam: "This job asks for a webcam; you did not tick it in your set-up.", years: "This job asks for {asks}+ years of experience; you said {have}." },
  },
  pt: {
    sectionOf: "Secção {n} de {total} · {name}",
    stepLine: "{section} · passo {n} de {total} · {time}",
    minutes: { lessThanOne: "falta menos de 1 min", one: "falta cerca de 1 min", many: "faltam cerca de {n} min" },
    sections: { cv: "O teu CV", search: "O que procuras", where: "Onde e como", experience: "Experiência", conditions: "Condições", result: "As tuas vagas" },
    stepTitles: { cv: "O teu CV", goals: "Os teus objetivos", goalMain: "Objetivo principal", workTypes: "Tipos de trabalho", workTypeMain: "Tipo principal", roles: "Funções", sectors: "Setores", languages: "Línguas", country: "País", experience: "Experiência", availability: "Disponibilidade", rate: "Tarifa mínima", equipment: "Equipamento", result: "As tuas vagas" },
    fromCv: "Do teu CV",
    goals: { title: "O que queres do trabalho neste momento?", body: "Escolhe todos os que se aplicam. O Hoje mostra primeiro o principal.", label: "Os teus objetivos" },
    goalMain: { title: "Qual é o mais importante?", body: "É o que o Hoje te mostra primeiro. Podes mudar no Perfil.", label: "Objetivo principal" },
    workTypes: { title: "Que tipos de trabalho aceitas?", body: "Escolhe todos os que se aplicam. As vagas para ti só mostram estes tipos.", label: "Tipos de trabalho", options: { fulltime: "Emprego a tempo inteiro", parttime: "Part-time", contract: "Freelance ou contrato", hourly: "Projetos à hora e AI training" }, meta: { fulltime: "Contrato de trabalho, salário mensal ou anual", parttime: "Menos horas, horário definido", contract: "Projetos ou contratos a prazo, passas fatura", hourly: "Tarefas flexíveis pagas à hora (Outlier, Mercor, TELUS…)" } },
    workTypeMain: { title: "Qual vem primeiro?", body: "As vagas deste tipo ficam no topo da tua lista.", label: "Tipo principal" },
    roles: { title: "Que funções procuras?", body: "Até 5. Escolhe das sugestões ou escreve um cargo.", label: "Funções", hint: "As sugestões são as funções que usamos no matching; outros cargos ajudam a ordenar as vagas.", add: "Adicionar", remove: "Tirar {x}", max: "Já tens 5 funções. Tira uma para acrescentar outra.", engine: "Matching", none: "Ainda sem funções", fieldLabel: "A tua área profissional" },
    sectors: { title: "Setores a procurar ou a evitar?", body: "Opcional. As vagas de setores a evitar vão para o fim da lista; nada fica escondido.", seek: "Setores de que gosto", avoid: "Setores a evitar", options: { ai: "IA", tech: "Tecnologia", fintech: "Finanças e fintech", health: "Saúde", education: "Educação", ecommerce: "E-commerce e retalho", media: "Media e marketing", gaming: "Jogos", travel: "Viagens e hotelaria", public: "Setor público", nonprofit: "Sem fins lucrativos", crypto: "Cripto", gambling: "Apostas" }, conflict: "Já está nos setores de que gostas." },
    goal: { title: "O que queres do trabalho remoto?", body: "Usamos isto para decidir o que o Hoje te mostra primeiro.", label: "O teu objetivo", options: { extra: "Um rendimento extra", fulltime: "Um rendimento a tempo inteiro", switch: "Mudar para uma área nova", explore: "Só estou a explorar" } },
    cv: { title: "Começa pelo teu CV", body: "PDF ou Word, até 5 MB. Lemos o CV para preencher o teu perfil; confirmas antes de guardarmos.", review: "Confirma o que lemos", reviewBody: "Guarda no perfil ou salta. Podes mudar tudo depois em Perfil." },
    work: { title: "Que tipo de trabalho procuras?", body: "Até 5 tipos e a tua área. É o primeiro critério das vagas para ti.", skipNote: "Sem tipo de trabalho não conseguimos escolher vagas para ti." },
    langs: { title: "Em que línguas trabalhas?", body: "Muitas vagas pedem uma língua num certo nível. Só te mostramos as que consegues fazer." },
    country: { title: "Onde vives?", body: "Algumas vagas só aceitam alguns países. Usamos isto para te avisar antes de te candidatares." },
    avail: { title: "Quanto tempo tens?", body: "As horas por semana ajudam a ordenar as vagas; quando queres começar decide o que o Hoje te mostra.", startLabel: "Quando queres começar?", start: { now: "Já", month: "Este mês", later: "Sem pressa" } },
    rate: { title: "Qual é a tua tarifa mínima?", body: "As vagas abaixo dela vão para o fim da tua lista. Deixa vazio se não tiveres a certeza." },
    exp: { title: "Quanta experiência de trabalho tens?", body: "Comparamos com o que cada vaga pede e avisamos-te quando uma pede mais.", label: "Experiência", options: { lt1: "Menos de 1 ano", y1_3: "1 a 3 anos", y3_5: "3 a 5 anos", y5p: "Mais de 5 anos" } },
    equip: { title: "Com que equipamento trabalhas?", body: "Algumas vagas pedem auscultadores ou webcam. Avisamos-te nessas vagas. Escolhe tudo o que tens.", label: "Equipamento", options: { laptop: "Portátil ou computador", internet: "Internet estável", headset: "Auscultadores com microfone", webcam: "Webcam" }, none: "Não tenho nenhum destes" },
    result: {
      title: "As tuas vagas",
      countOne: "1 vaga aberta encaixa no teu perfil",
      countMany: "{n} vagas abertas encaixam no teu perfil",
      countNone: "Nenhuma vaga aberta encaixa no teu perfil neste momento",
      noRoles: "Escolhe pelo menos um tipo de trabalho para encontrarmos vagas para ti.",
      loading: "A procurar vagas que encaixam…",
      bodyPaid: "Contadas agora nas vagas abertas da SOJI. Aqui tens as 3 primeiras.",
      bodyFree: "Contadas agora nas vagas abertas da SOJI. Com o Pro vês porque cada uma te serve e se te podes candidatar.",
      seeAll: "Ver vagas",
      pickWork: "Escolher tipo de trabalho",
      trial: "7 dias de Pro, grátis",
      trialMeta: "Vê porque cada vaga te serve e prepara CV e mensagem com IA. Sem cartão. Acaba sozinho ao fim de 7 dias.",
      pro: "Ver o SOJI Pro",
      proMeta: "Porque cada vaga te serve e CV e mensagem com IA.",
      locked: "Compatibilidade e elegibilidade com o Pro",
    },
    continue: "Continuar",
    skip: "Saltar",
    finish: "Ir para Hoje",
    error: "Não foi possível guardar. Tenta outra vez.",
    summary: { goal: "Objetivo", start: "Começar", experience: "Experiência", equipment: "Equipamento", none: "Sem resposta", review: "Rever respostas", equipNone: "Nenhum destes", goals: "Objetivos", main: "principal", workTypes: "Tipos de trabalho", titles: "Funções", sectorsSeek: "Setores de que gosto", sectorsAvoid: "Setores a evitar" },
    today: { extra: "Objetivo: rendimento extra. Algumas boas vagas por semana chegam.", fulltime: "Objetivo: rendimento a tempo inteiro. Mantém várias candidaturas a andar.", switch: "Objetivo: área nova. Procura vagas que te dão formação.", explore: "A explorar: guarda as vagas de que gostas para as comparar depois.", now: "Queres começar já: candidata-te esta semana às vagas abertas que te servem." },
    applyTask: "Candidata-te a {n} vagas esta semana",
    applyTaskMeta: "Disseste que queres começar já · {done} de {n} esta semana",
    applyTaskCta: "Ver vagas",
    hints: { laptop: "Esta vaga pede computador próprio; não o marcaste na configuração.", internet: "Esta vaga pede internet estável; não a marcaste na configuração.", headset: "Esta vaga pede auscultadores ou microfone; não os marcaste na configuração.", webcam: "Esta vaga pede webcam; não a marcaste na configuração.", years: "Esta vaga pede {asks}+ anos de experiência; disseste {have}." },
  },
  es: {
    sectionOf: "Sección {n} de {total} · {name}",
    stepLine: "{section} · paso {n} de {total} · {time}",
    minutes: { lessThanOne: "falta menos de 1 min", one: "falta 1 min aprox.", many: "faltan {n} min aprox." },
    sections: { cv: "Tu CV", search: "Qué buscas", where: "Dónde y cómo", experience: "Experiencia", conditions: "Condiciones", result: "Tus vacantes" },
    stepTitles: { cv: "Tu CV", goals: "Tus objetivos", goalMain: "Objetivo principal", workTypes: "Tipos de trabajo", workTypeMain: "Tipo principal", roles: "Puestos", sectors: "Sectores", languages: "Idiomas", country: "País", experience: "Experiencia", availability: "Disponibilidad", rate: "Tarifa mínima", equipment: "Equipo", result: "Tus vacantes" },
    fromCv: "De tu CV",
    goals: { title: "¿Qué quieres del trabajo ahora mismo?", body: "Elige todos los que apliquen. Hoy muestra primero el principal.", label: "Tus objetivos" },
    goalMain: { title: "¿Cuál es el más importante?", body: "Es lo que Hoy te muestra primero. Puedes cambiarlo en Perfil.", label: "Objetivo principal" },
    workTypes: { title: "¿Qué tipos de trabajo aceptas?", body: "Elige todos los que apliquen. Las vacantes para ti solo muestran estos tipos.", label: "Tipos de trabajo", options: { fulltime: "Empleo a tiempo completo", parttime: "Media jornada", contract: "Freelance o contrato", hourly: "Proyectos por hora y AI training" }, meta: { fulltime: "Contrato laboral, salario mensual o anual", parttime: "Menos horas, horario fijo", contract: "Proyectos o contratos temporales, facturas tú", hourly: "Tareas flexibles pagadas por hora (Outlier, Mercor, TELUS…)" } },
    workTypeMain: { title: "¿Cuál va primero?", body: "Las vacantes de este tipo van al principio de tu lista.", label: "Tipo principal" },
    roles: { title: "¿Qué puestos buscas?", body: "Hasta 5. Elige de las sugerencias o escribe un puesto.", label: "Puestos", hint: "Las sugerencias son los puestos que usamos para el matching; otros puestos ayudan a ordenar las vacantes.", add: "Añadir", remove: "Quitar {x}", max: "Ya tienes 5 puestos. Quita uno para añadir otro.", engine: "Matching", none: "Aún sin puestos", fieldLabel: "Tu área profesional" },
    sectors: { title: "¿Sectores a buscar o a evitar?", body: "Opcional. Las vacantes de sectores a evitar van al final de la lista; nada se oculta.", seek: "Sectores que me gustan", avoid: "Sectores a evitar", options: { ai: "IA", tech: "Tecnología", fintech: "Finanzas y fintech", health: "Salud", education: "Educación", ecommerce: "E-commerce y retail", media: "Medios y marketing", gaming: "Videojuegos", travel: "Viajes y hostelería", public: "Sector público", nonprofit: "Sin ánimo de lucro", crypto: "Cripto", gambling: "Apuestas" }, conflict: "Ya está en los sectores que te gustan." },
    goal: { title: "¿Qué quieres del trabajo remoto?", body: "Lo usamos para decidir qué te muestra Hoy primero.", label: "Tu objetivo", options: { extra: "Un ingreso extra", fulltime: "Un ingreso a tiempo completo", switch: "Pasar a un área nueva", explore: "Solo estoy explorando" } },
    cv: { title: "Empieza por tu CV", body: "PDF o Word, hasta 5 MB. Leemos tu CV para rellenar tu perfil; lo confirmas antes de guardarlo.", review: "Revisa lo que leímos", reviewBody: "Guárdalo en tu perfil o sáltalo. Puedes cambiarlo todo después en Perfil." },
    work: { title: "¿Qué tipo de trabajo buscas?", body: "Hasta 5 tipos y tu área. Es el primer criterio de las vacantes para ti.", skipNote: "Sin tipo de trabajo no podemos elegir vacantes para ti." },
    langs: { title: "¿En qué idiomas trabajas?", body: "Muchas vacantes piden un idioma a cierto nivel. Solo te mostramos las que puedes hacer." },
    country: { title: "¿Dónde vives?", body: "Algunas vacantes solo aceptan algunos países. Lo usamos para avisarte antes de postularte." },
    avail: { title: "¿Cuánto tiempo tienes?", body: "Las horas por semana ayudan a ordenar las vacantes; cuándo quieres empezar decide qué te muestra Hoy.", startLabel: "¿Cuándo quieres empezar?", start: { now: "Ya", month: "Este mes", later: "Sin prisa" } },
    rate: { title: "¿Cuál es tu tarifa mínima?", body: "Las vacantes por debajo van al final de tu lista. Déjalo vacío si no estás seguro." },
    exp: { title: "¿Cuánta experiencia laboral tienes?", body: "La comparamos con lo que pide cada vacante y te avisamos cuando una pide más.", label: "Experiencia", options: { lt1: "Menos de 1 año", y1_3: "De 1 a 3 años", y3_5: "De 3 a 5 años", y5p: "Más de 5 años" } },
    equip: { title: "¿Con qué equipo trabajas?", body: "Algunas vacantes piden auriculares o webcam. Te avisamos en esas vacantes. Elige todo lo que tienes.", label: "Equipo", options: { laptop: "Portátil u ordenador", internet: "Internet estable", headset: "Auriculares con micrófono", webcam: "Webcam" }, none: "No tengo ninguno de estos" },
    result: {
      title: "Tus vacantes",
      countOne: "1 vacante abierta encaja con tu perfil",
      countMany: "{n} vacantes abiertas encajan con tu perfil",
      countNone: "Ninguna vacante abierta encaja con tu perfil ahora mismo",
      noRoles: "Elige al menos un tipo de trabajo para encontrar vacantes para ti.",
      loading: "Buscando vacantes que encajan…",
      bodyPaid: "Contadas ahora en las vacantes abiertas de SOJI. Aquí tienes las 3 primeras.",
      bodyFree: "Contadas ahora en las vacantes abiertas de SOJI. Con Pro ves por qué te sirve cada una y si puedes postularte.",
      seeAll: "Ver vacantes",
      pickWork: "Elegir tipo de trabajo",
      trial: "7 días de Pro, gratis",
      trialMeta: "Mira por qué te sirve cada vacante y prepara CV y mensaje con IA. Sin tarjeta. Termina solo a los 7 días.",
      pro: "Ver SOJI Pro",
      proMeta: "Por qué te sirve cada vacante y CV y mensaje con IA.",
      locked: "Compatibilidad y elegibilidad con Pro",
    },
    continue: "Continuar",
    skip: "Saltar",
    finish: "Ir a Hoy",
    error: "No se pudo guardar. Inténtalo de nuevo.",
    summary: { goal: "Objetivo", start: "Empezar", experience: "Experiencia", equipment: "Equipo", none: "Sin respuesta", review: "Revisar respuestas", equipNone: "Ninguno de estos", goals: "Objetivos", main: "principal", workTypes: "Tipos de trabajo", titles: "Puestos", sectorsSeek: "Sectores que me gustan", sectorsAvoid: "Sectores a evitar" },
    today: { extra: "Objetivo: ingreso extra. Unas pocas buenas vacantes por semana bastan.", fulltime: "Objetivo: ingreso a tiempo completo. Mantén varias candidaturas en marcha.", switch: "Objetivo: área nueva. Busca vacantes que te formen.", explore: "Explorando: guarda las vacantes que te gusten para compararlas después.", now: "Quieres empezar ya: postúlate esta semana a las vacantes abiertas que te sirven." },
    applyTask: "Postúlate a {n} vacantes esta semana",
    applyTaskMeta: "Dijiste que quieres empezar ya · {done} de {n} esta semana",
    applyTaskCta: "Ver vacantes",
    hints: { laptop: "Esta vacante pide ordenador propio; no lo marcaste en la configuración.", internet: "Esta vacante pide internet estable; no lo marcaste en la configuración.", headset: "Esta vacante pide auriculares o micrófono; no los marcaste en la configuración.", webcam: "Esta vacante pide webcam; no la marcaste en la configuración.", years: "Esta vacante pide {asks}+ años de experiencia; dijiste {have}." },
  },
};
