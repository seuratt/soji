/**
 * Avi fase 4 · micro-lições de entrevista (docs/AVI_FASE4_MICROLICOES.md). Pedro's poll 15/12: new content (not the paid
 * Academy), free for everyone, no AI. 8 lessons × 4 exercises, ~2 minutes each. General advice only: no promises about
 * results, no company names, nothing copied from the Academy course.
 *
 * Exercise types: "choice" (one right option, `correct` is its index) and "order" (`items` are written IN THE RIGHT ORDER;
 * the player shuffles them). Option count and order are the same in every language (checked by the tests).
 */
import type { AppLocale } from "@/lib/app/copy";

export type LessonText = { title: string; intro: string };
export type ChoiceText = { prompt: string; options: string[]; why: string };
export type OrderText = { prompt: string; items: string[]; why: string };
export type Exercise = { type: "choice"; correct: number; t: Record<AppLocale, ChoiceText> } | { type: "order"; t: Record<AppLocale, OrderText> };
export type MicroLesson = { id: string; t: Record<AppLocale, LessonText>; ex: Exercise[] };

const choice = (correct: number, t: Record<AppLocale, ChoiceText>): Exercise => ({ type: "choice", correct, t });
const order = (t: Record<AppLocale, OrderText>): Exercise => ({ type: "order", t });

export const MICRO_LESSONS: MicroLesson[] = [
  {
    id: "star-basics",
    t: {
      pt: { title: "O método STAR", intro: "Uma forma simples de contar uma experiência numa entrevista." },
      en: { title: "The STAR method", intro: "A simple way to tell an experience in an interview." },
      es: { title: "El método STAR", intro: "Una forma sencilla de contar una experiencia en una entrevista." },
    },
    ex: [
      order({
        pt: { prompt: "Põe as partes do STAR pela ordem certa.", items: ["Situação", "Tarefa", "Ação", "Resultado"], why: "Primeiro o contexto, depois o teu papel, o que fizeste e o que mudou." },
        en: { prompt: "Put the parts of STAR in the right order.", items: ["Situation", "Task", "Action", "Result"], why: "First the context, then your role, what you did and what changed." },
        es: { prompt: "Pon las partes de STAR en el orden correcto.", items: ["Situación", "Tarea", "Acción", "Resultado"], why: "Primero el contexto, luego tu papel, lo que hiciste y lo que cambió." },
      }),
      choice(2, {
        pt: { prompt: "Qual destas frases é a «Ação»?", options: ["A equipa tinha 200 pedidos em atraso.", "Eu era responsável pelo apoio ao cliente.", "Criei respostas-modelo e reorganizei a fila por urgência.", "Os atrasos caíram para metade num mês."], why: "A Ação é o que tu fizeste, na primeira pessoa." },
        en: { prompt: "Which of these is the “Action”?", options: ["The team had 200 overdue requests.", "I was responsible for customer support.", "I wrote reply templates and sorted the queue by urgency.", "Delays dropped by half in a month."], why: "The Action is what you did, in the first person." },
        es: { prompt: "¿Cuál de estas frases es la «Acción»?", options: ["El equipo tenía 200 solicitudes atrasadas.", "Yo era responsable de la atención al cliente.", "Creé respuestas modelo y ordené la cola por urgencia.", "Los retrasos bajaron a la mitad en un mes."], why: "La Acción es lo que tú hiciste, en primera persona." },
      }),
      choice(3, {
        pt: { prompt: "E qual é o «Resultado»?", options: ["A equipa tinha 200 pedidos em atraso.", "Eu era responsável pelo apoio ao cliente.", "Criei respostas-modelo.", "Os atrasos caíram para metade num mês."], why: "O Resultado mostra o que mudou, de preferência com um número." },
        en: { prompt: "And which is the “Result”?", options: ["The team had 200 overdue requests.", "I was responsible for customer support.", "I wrote reply templates.", "Delays dropped by half in a month."], why: "The Result shows what changed, ideally with a number." },
        es: { prompt: "¿Y cuál es el «Resultado»?", options: ["El equipo tenía 200 solicitudes atrasadas.", "Yo era responsable de la atención al cliente.", "Creé respuestas modelo.", "Los retrasos bajaron a la mitad en un mes."], why: "El Resultado muestra lo que cambió, mejor con un número." },
      }),
      choice(1, {
        pt: { prompt: "Quanto tempo deve durar uma resposta STAR?", options: ["10 segundos", "1 a 2 minutos", "5 minutos ou mais", "O tempo que for preciso para contar tudo"], why: "1 a 2 minutos chega para os 4 passos sem perder quem ouve." },
        en: { prompt: "How long should a STAR answer take?", options: ["10 seconds", "1 to 2 minutes", "5 minutes or more", "As long as it takes to tell everything"], why: "1 to 2 minutes covers the 4 steps without losing the listener." },
        es: { prompt: "¿Cuánto debe durar una respuesta STAR?", options: ["10 segundos", "De 1 a 2 minutos", "5 minutos o más", "Lo que haga falta para contarlo todo"], why: "De 1 a 2 minutos bastan para los 4 pasos sin perder a quien escucha." },
      }),
    ],
  },
  {
    id: "star-practice",
    t: {
      pt: { title: "STAR na prática", intro: "Escolhe a resposta que um recrutador lembra." },
      en: { title: "STAR in practice", intro: "Pick the answer a recruiter remembers." },
      es: { title: "STAR en la práctica", intro: "Elige la respuesta que un reclutador recuerda." },
    },
    ex: [
      choice(1, {
        pt: { prompt: "«Fala-me de um problema que resolveste.» Qual é a melhor resposta?", options: ["Sou muito bom a resolver problemas.", "No meu último trabalho os relatórios atrasavam. Automatizei a recolha dos dados e passaram a sair à segunda, em vez de à quinta.", "Resolvo problemas todos os dias.", "Depende do problema."], why: "A segunda tem contexto, ação concreta e resultado. As outras são opiniões sem prova." },
        en: { prompt: "“Tell me about a problem you solved.” Which answer is best?", options: ["I'm very good at solving problems.", "At my last job reports were late. I automated the data collection and they came out on Monday instead of Thursday.", "I solve problems every day.", "It depends on the problem."], why: "The second has context, a concrete action and a result. The others are claims with no proof." },
        es: { prompt: "«Háblame de un problema que resolviste.» ¿Cuál es la mejor respuesta?", options: ["Soy muy bueno resolviendo problemas.", "En mi último trabajo los informes se retrasaban. Automaticé la recogida de datos y pasaron a salir el lunes en vez del jueves.", "Resuelvo problemas todos los días.", "Depende del problema."], why: "La segunda tiene contexto, una acción concreta y un resultado. Las otras son opiniones sin prueba." },
      }),
      choice(0, {
        pt: { prompt: "Numa história de equipa, como falas da tua parte?", options: ["«Eu» para o que fiz, «nós» para o que a equipa fez", "Sempre «nós», para parecer humilde", "Sempre «eu», para parecer forte", "Não falo da equipa"], why: "O recrutador quer saber o que tu fizeste, sem apagar a equipa." },
        en: { prompt: "In a team story, how do you talk about your part?", options: ["“I” for what I did, “we” for what the team did", "Always “we”, to seem humble", "Always “I”, to seem strong", "I don't mention the team"], why: "The recruiter wants to know what you did, without erasing the team." },
        es: { prompt: "En una historia de equipo, ¿cómo hablas de tu parte?", options: ["«Yo» para lo que hice, «nosotros» para lo que hizo el equipo", "Siempre «nosotros», para parecer humilde", "Siempre «yo», para parecer fuerte", "No menciono al equipo"], why: "El reclutador quiere saber lo que hiciste tú, sin borrar al equipo." },
      }),
      choice(2, {
        pt: { prompt: "Não tens um número exato para o resultado. O que fazes?", options: ["Invento um número credível", "Não digo resultado nenhum", "Dou uma estimativa honesta e digo que é estimativa", "Mudo de assunto"], why: "Uma estimativa honesta vale mais do que um número inventado, que se desfaz à primeira pergunta." },
        en: { prompt: "You don't have an exact number for the result. What do you do?", options: ["Make up a believable number", "Give no result at all", "Give an honest estimate and say it's an estimate", "Change the subject"], why: "An honest estimate is worth more than a made-up number that falls apart at the first question." },
        es: { prompt: "No tienes un número exacto para el resultado. ¿Qué haces?", options: ["Invento un número creíble", "No doy ningún resultado", "Doy una estimación honesta y digo que es una estimación", "Cambio de tema"], why: "Una estimación honesta vale más que un número inventado, que se cae a la primera pregunta." },
      }),
      choice(3, {
        pt: { prompt: "Qual é a melhor forma de preparar histórias STAR?", options: ["Decorar respostas palavra a palavra", "Improvisar na hora", "Preparar só uma história", "Ter 4 a 6 histórias e adaptá-las à pergunta"], why: "Com poucas histórias boas respondes a muitas perguntas diferentes." },
        en: { prompt: "What is the best way to prepare STAR stories?", options: ["Memorise answers word for word", "Improvise on the day", "Prepare only one story", "Have 4 to 6 stories and adapt them to the question"], why: "A few good stories answer many different questions." },
        es: { prompt: "¿Cuál es la mejor forma de preparar historias STAR?", options: ["Memorizar respuestas palabra por palabra", "Improvisar en el momento", "Preparar solo una historia", "Tener de 4 a 6 historias y adaptarlas a la pregunta"], why: "Con pocas historias buenas respondes a muchas preguntas distintas." },
      }),
    ],
  },
  {
    id: "about-you",
    t: {
      pt: { title: "«Fala-me de ti»", intro: "A primeira pergunta de quase todas as entrevistas." },
      en: { title: "“Tell me about yourself”", intro: "The first question in almost every interview." },
      es: { title: "«Háblame de ti»", intro: "La primera pregunta de casi todas las entrevistas." },
    },
    ex: [
      order({
        pt: { prompt: "Põe por ordem uma boa resposta.", items: ["O que faço hoje", "O que fiz antes que interessa para esta vaga", "Porque quero esta vaga"], why: "Presente, passado, futuro: curto e ligado à vaga." },
        en: { prompt: "Put a good answer in order.", items: ["What I do today", "What I did before that matters for this role", "Why I want this role"], why: "Present, past, future: short and tied to the role." },
        es: { prompt: "Ordena una buena respuesta.", items: ["Lo que hago hoy", "Lo que hice antes que importa para este puesto", "Por qué quiero este puesto"], why: "Presente, pasado, futuro: corto y ligado al puesto." },
      }),
      choice(0, {
        pt: { prompt: "O que deixas de fora?", options: ["A tua vida pessoal e o percurso desde a escola", "A tua experiência mais recente", "Porque te interessa a vaga", "Uma conquista com resultado"], why: "O recrutador quer o percurso profissional que interessa para a vaga." },
        en: { prompt: "What do you leave out?", options: ["Your personal life and your path since school", "Your most recent experience", "Why the role interests you", "An achievement with a result"], why: "The recruiter wants the work history that matters for the role." },
        es: { prompt: "¿Qué dejas fuera?", options: ["Tu vida personal y tu recorrido desde el colegio", "Tu experiencia más reciente", "Por qué te interesa el puesto", "Un logro con resultado"], why: "El reclutador quiere la trayectoria profesional que importa para el puesto." },
      }),
      choice(2, {
        pt: { prompt: "Quanto tempo deve durar?", options: ["15 segundos", "5 minutos", "Cerca de 1 minuto", "O tempo que o recrutador deixar"], why: "Cerca de 1 minuto: dá para o essencial e abre a conversa." },
        en: { prompt: "How long should it take?", options: ["15 seconds", "5 minutes", "About 1 minute", "As long as the recruiter lets you"], why: "About 1 minute: enough for the essentials, and it opens the conversation." },
        es: { prompt: "¿Cuánto debe durar?", options: ["15 segundos", "5 minutos", "Alrededor de 1 minuto", "Lo que el reclutador te deje"], why: "Alrededor de 1 minuto: basta para lo esencial y abre la conversación." },
      }),
      choice(1, {
        pt: { prompt: "Estás a mudar de área. Como o dizes?", options: ["Peço desculpa por não ter experiência", "Ligo o que já fiz ao que a vaga pede", "Não falo disso", "Digo que aprendo tudo depressa e mais nada"], why: "Mostra a ponte: as competências que levas contigo para a nova área." },
        en: { prompt: "You're changing fields. How do you say it?", options: ["Apologise for having no experience", "Link what I've done to what the role needs", "Don't mention it", "Say I learn fast and nothing else"], why: "Show the bridge: the skills you bring into the new field." },
        es: { prompt: "Estás cambiando de área. ¿Cómo lo dices?", options: ["Pido perdón por no tener experiencia", "Conecto lo que ya hice con lo que pide el puesto", "No lo menciono", "Digo que aprendo rápido y nada más"], why: "Muestra el puente: las competencias que llevas a la nueva área." },
      }),
    ],
  },
  {
    id: "hard-questions",
    t: {
      pt: { title: "Perguntas difíceis", intro: "Pontos fracos, saídas e pausas no CV." },
      en: { title: "Hard questions", intro: "Weaknesses, leaving jobs and gaps in the CV." },
      es: { title: "Preguntas difíciles", intro: "Puntos débiles, salidas y pausas en el CV." },
    },
    ex: [
      choice(2, {
        pt: { prompt: "«Qual é o teu ponto fraco?» Qual é a melhor resposta?", options: ["Sou perfeccionista.", "Não tenho pontos fracos.", "Demorava a pedir ajuda. Agora marco um ponto de situação a meio de cada tarefa.", "Chego sempre atrasado."], why: "Um ponto fraco real, que não seja central para a vaga, e o que fazes para melhorar." },
        en: { prompt: "“What's your weakness?” Which answer is best?", options: ["I'm a perfectionist.", "I don't have weaknesses.", "I used to wait too long to ask for help. Now I set a check-in halfway through each task.", "I'm always late."], why: "A real weakness, not central to the role, and what you do to improve." },
        es: { prompt: "«¿Cuál es tu punto débil?» ¿Cuál es la mejor respuesta?", options: ["Soy perfeccionista.", "No tengo puntos débiles.", "Tardaba en pedir ayuda. Ahora fijo una revisión a mitad de cada tarea.", "Siempre llego tarde."], why: "Un punto débil real, que no sea central para el puesto, y lo que haces para mejorar." },
      }),
      choice(0, {
        pt: { prompt: "«Porque saíste do último emprego?»", options: ["Falo do que procuro agora, sem criticar a empresa", "Conto o que correu mal com a chefia", "Digo que não posso falar disso", "Invento uma razão"], why: "Nunca fales mal de quem te empregou: o recrutador imagina-se no lugar dele." },
        en: { prompt: "“Why did you leave your last job?”", options: ["Talk about what I'm looking for now, without criticising the company", "Explain what went wrong with my manager", "Say I can't talk about it", "Make up a reason"], why: "Never speak badly of an employer: the recruiter pictures themselves in that place." },
        es: { prompt: "«¿Por qué dejaste tu último empleo?»", options: ["Hablo de lo que busco ahora, sin criticar a la empresa", "Cuento lo que salió mal con mi jefe", "Digo que no puedo hablar de eso", "Invento una razón"], why: "Nunca hables mal de quien te empleó: el reclutador se imagina en su lugar." },
      }),
      choice(3, {
        pt: { prompt: "Tens uma pausa de 8 meses no CV. O que dizes?", options: ["Escondo a pausa nas datas", "Peço desculpa longamente", "Digo que foi azar", "Digo a razão numa frase e o que fiz ou aprendi nesse tempo"], why: "Curto e honesto, e depois volta à vaga." },
        en: { prompt: "You have an 8-month gap in your CV. What do you say?", options: ["Hide the gap in the dates", "Apologise at length", "Say it was bad luck", "Give the reason in one sentence and what I did or learned in that time"], why: "Short and honest, then back to the role." },
        es: { prompt: "Tienes una pausa de 8 meses en el CV. ¿Qué dices?", options: ["Escondo la pausa en las fechas", "Pido perdón largamente", "Digo que fue mala suerte", "Digo la razón en una frase y lo que hice o aprendí en ese tiempo"], why: "Corto y honesto, y luego vuelve al puesto." },
      }),
      choice(1, {
        pt: { prompt: "«Quanto queres ganhar?» numa primeira entrevista.", options: ["Digo um número baixo para não assustar", "Dou um intervalo realista que pesquisei", "Digo «o que acharem justo»", "Recuso responder"], why: "Um intervalo pesquisado mostra que conheces o mercado e deixa margem para negociar." },
        en: { prompt: "“What salary do you expect?” in a first interview.", options: ["Say a low number so I don't scare them", "Give a realistic range I researched", "Say “whatever you think is fair”", "Refuse to answer"], why: "A researched range shows you know the market and leaves room to negotiate." },
        es: { prompt: "«¿Cuánto quieres ganar?» en una primera entrevista.", options: ["Digo un número bajo para no asustar", "Doy un rango realista que investigué", "Digo «lo que les parezca justo»", "Me niego a responder"], why: "Un rango investigado muestra que conoces el mercado y deja margen para negociar." },
      }),
    ],
  },
  {
    id: "your-questions",
    t: {
      pt: { title: "As tuas perguntas", intro: "«Tem alguma pergunta?» é uma oportunidade." },
      en: { title: "Your questions", intro: "“Any questions?” is an opportunity." },
      es: { title: "Tus preguntas", intro: "«¿Alguna pregunta?» es una oportunidad." },
    },
    ex: [
      choice(3, {
        pt: { prompt: "Qual é a melhor pergunta para o fim da entrevista?", options: ["«Quantos dias de férias tenho?»", "«Não, está tudo claro.»", "«O que faz a empresa?»", "«Como seria um bom primeiro mês nesta função?»"], why: "Mostra interesse no trabalho e ajuda-te a perceber o que esperam." },
        en: { prompt: "What is the best question at the end of the interview?", options: ["“How many days off do I get?”", "“No, everything's clear.”", "“What does the company do?”", "“What would a good first month look like in this role?”"], why: "It shows interest in the work and helps you see what they expect." },
        es: { prompt: "¿Cuál es la mejor pregunta al final de la entrevista?", options: ["«¿Cuántos días de vacaciones tengo?»", "«No, está todo claro.»", "«¿Qué hace la empresa?»", "«¿Cómo sería un buen primer mes en este puesto?»"], why: "Muestra interés por el trabajo y te ayuda a entender lo que esperan." },
      }),
      choice(0, {
        pt: { prompt: "Qual destas perguntas te ajuda a decidir se queres a vaga?", options: ["«Como é que a equipa trabalha no dia a dia?»", "«Posso sair mais cedo às sextas?»", "«Já tenho a vaga?»", "«Quantos candidatos há?»"], why: "Saber como a equipa trabalha diz-te se é um sítio para ti." },
        en: { prompt: "Which of these questions helps you decide if you want the role?", options: ["“How does the team work day to day?”", "“Can I leave early on Fridays?”", "“Do I have the job?”", "“How many candidates are there?”"], why: "Knowing how the team works tells you whether it's a place for you." },
        es: { prompt: "¿Cuál de estas preguntas te ayuda a decidir si quieres el puesto?", options: ["«¿Cómo trabaja el equipo en el día a día?»", "«¿Puedo salir antes los viernes?»", "«¿Ya tengo el puesto?»", "«¿Cuántos candidatos hay?»"], why: "Saber cómo trabaja el equipo te dice si es un lugar para ti." },
      }),
      choice(2, {
        pt: { prompt: "Quantas perguntas levas preparadas?", options: ["Nenhuma", "Uma", "2 ou 3", "10 ou mais"], why: "2 ou 3: algumas já vão ser respondidas durante a conversa." },
        en: { prompt: "How many questions do you prepare?", options: ["None", "One", "2 or 3", "10 or more"], why: "2 or 3: some will already be answered during the conversation." },
        es: { prompt: "¿Cuántas preguntas llevas preparadas?", options: ["Ninguna", "Una", "2 o 3", "10 o más"], why: "2 o 3: algunas ya se responderán durante la conversación." },
      }),
      choice(1, {
        pt: { prompt: "Como acabas a entrevista?", options: ["Pergunto se fiquei com a vaga", "Pergunto quais são os próximos passos e agradeço", "Saio logo", "Peço o contacto pessoal do recrutador"], why: "Saber os próximos passos diz-te quando fazer seguimento." },
        en: { prompt: "How do you end the interview?", options: ["Ask if I got the job", "Ask what the next steps are and say thank you", "Leave straight away", "Ask for the recruiter's personal number"], why: "Knowing the next steps tells you when to follow up." },
        es: { prompt: "¿Cómo terminas la entrevista?", options: ["Pregunto si me dieron el puesto", "Pregunto cuáles son los próximos pasos y doy las gracias", "Me voy enseguida", "Pido el contacto personal del reclutador"], why: "Saber los próximos pasos te dice cuándo hacer seguimiento." },
      }),
    ],
  },
  {
    id: "interview-english",
    t: {
      pt: { title: "Inglês de entrevista", intro: "Frases que salvam uma entrevista em inglês." },
      en: { title: "Interview English", intro: "Phrases that save an interview in English." },
      es: { title: "Inglés de entrevista", intro: "Frases que salvan una entrevista en inglés." },
    },
    ex: [
      choice(1, {
        pt: { prompt: "Não percebeste a pergunta. O que dizes?", options: ["“What?”", "“Sorry, could you repeat the question?”", "“Yes.”", "Respondo a outra coisa"], why: "Pedir para repetir é normal e educado. Responder ao lado é pior." },
        en: { prompt: "You didn't understand the question. What do you say?", options: ["“What?”", "“Sorry, could you repeat the question?”", "“Yes.”", "Answer something else"], why: "Asking to repeat is normal and polite. Answering the wrong question is worse." },
        es: { prompt: "No entendiste la pregunta. ¿Qué dices?", options: ["“What?”", "“Sorry, could you repeat the question?”", "“Yes.”", "Respondo otra cosa"], why: "Pedir que repitan es normal y educado. Responder otra cosa es peor." },
      }),
      choice(2, {
        pt: { prompt: "Qual está correta para algo que já acabou?", options: ["“I lead a team of five last year.”", "“I am leading a team of five last year.”", "“I led a team of five last year.”", "“I have lead a team of five last year.”"], why: "Para algo terminado no passado usa o past simple: led, managed, built." },
        en: { prompt: "Which is correct for something that's finished?", options: ["“I lead a team of five last year.”", "“I am leading a team of five last year.”", "“I led a team of five last year.”", "“I have lead a team of five last year.”"], why: "For something finished in the past, use the past simple: led, managed, built." },
        es: { prompt: "¿Cuál es correcta para algo que ya terminó?", options: ["“I lead a team of five last year.”", "“I am leading a team of five last year.”", "“I led a team of five last year.”", "“I have lead a team of five last year.”"], why: "Para algo terminado en el pasado usa el past simple: led, managed, built." },
      }),
      choice(0, {
        pt: { prompt: "Precisas de uns segundos para pensar.", options: ["“That's a good question, let me think for a moment.”", "Fico calado 30 segundos", "“I don't know.”", "“Next question, please.”"], why: "Dizer que estás a pensar ganha tempo e mostra calma." },
        en: { prompt: "You need a few seconds to think.", options: ["“That's a good question, let me think for a moment.”", "Stay silent for 30 seconds", "“I don't know.”", "“Next question, please.”"], why: "Saying you're thinking buys time and shows calm." },
        es: { prompt: "Necesitas unos segundos para pensar.", options: ["“That's a good question, let me think for a moment.”", "Me quedo callado 30 segundos", "“I don't know.”", "“Next question, please.”"], why: "Decir que estás pensando te da tiempo y muestra calma." },
      }),
      choice(3, {
        pt: { prompt: "Como dizes o que fazes agora?", options: ["“I work as a support agent since 2022.”", "“I am work as a support agent.”", "“I worked as a support agent now.”", "“I've been working as a support agent since 2022.”"], why: "Para algo que começou no passado e continua: “I've been working… since…”." },
        en: { prompt: "How do you say what you do now?", options: ["“I work as a support agent since 2022.”", "“I am work as a support agent.”", "“I worked as a support agent now.”", "“I've been working as a support agent since 2022.”"], why: "For something that started in the past and continues: “I've been working… since…”." },
        es: { prompt: "¿Cómo dices lo que haces ahora?", options: ["“I work as a support agent since 2022.”", "“I am work as a support agent.”", "“I worked as a support agent now.”", "“I've been working as a support agent since 2022.”"], why: "Para algo que empezó en el pasado y continúa: “I've been working… since…”." },
      }),
    ],
  },
  {
    id: "remote-interview",
    t: {
      pt: { title: "Entrevista à distância", intro: "Vídeo, fusos horários e o que pode correr mal." },
      en: { title: "Remote interview", intro: "Video, time zones and what can go wrong." },
      es: { title: "Entrevista a distancia", intro: "Vídeo, husos horarios y lo que puede salir mal." },
    },
    ex: [
      order({
        pt: { prompt: "Põe a preparação por ordem.", items: ["Confirmar a hora no meu fuso horário", "Testar câmara, micro e ligação", "Entrar 5 minutos antes"], why: "Fuso horário primeiro: é o erro mais comum em vagas internacionais." },
        en: { prompt: "Put the preparation in order.", items: ["Confirm the time in my time zone", "Test camera, mic and connection", "Join 5 minutes early"], why: "Time zone first: it's the most common mistake with international roles." },
        es: { prompt: "Ordena la preparación.", items: ["Confirmar la hora en mi huso horario", "Probar cámara, micro y conexión", "Entrar 5 minutos antes"], why: "El huso horario primero: es el error más común en puestos internacionales." },
      }),
      choice(1, {
        pt: { prompt: "A ligação cai a meio da resposta. O que fazes?", options: ["Desisto da entrevista", "Volto a entrar e escrevo no chat ou por e-mail que a ligação caiu", "Espero que me liguem", "Finjo que não aconteceu"], why: "Acontece a toda a gente. Avisar logo mostra calma e responsabilidade." },
        en: { prompt: "Your connection drops mid-answer. What do you do?", options: ["Give up on the interview", "Rejoin and write in the chat or by email that the connection dropped", "Wait for them to call", "Pretend it didn't happen"], why: "It happens to everyone. Telling them right away shows calm and ownership." },
        es: { prompt: "La conexión se cae a mitad de la respuesta. ¿Qué haces?", options: ["Abandono la entrevista", "Vuelvo a entrar y escribo en el chat o por correo que se cayó la conexión", "Espero a que me llamen", "Finjo que no pasó"], why: "Le pasa a todo el mundo. Avisar enseguida muestra calma y responsabilidad." },
      }),
      choice(2, {
        pt: { prompt: "Para onde olhas quando falas?", options: ["Para a minha imagem", "Para outro ecrã", "Para a câmara, de vez em quando", "Para o teclado"], why: "Olhar para a câmara é o que parece contacto visual do outro lado." },
        en: { prompt: "Where do you look when you speak?", options: ["At my own image", "At another screen", "At the camera, from time to time", "At the keyboard"], why: "Looking at the camera is what looks like eye contact on the other side." },
        es: { prompt: "¿Adónde miras cuando hablas?", options: ["A mi propia imagen", "A otra pantalla", "A la cámara, de vez en cuando", "Al teclado"], why: "Mirar a la cámara es lo que parece contacto visual al otro lado." },
      }),
      choice(0, {
        pt: { prompt: "Numa vaga remota, o que mais gostam de ouvir?", options: ["Como organizas o teu trabalho e comunicas por escrito", "Que gostas de trabalhar de pijama", "Que não precisas de reuniões", "Que estás sempre disponível"], why: "Trabalho remoto vive de autonomia e boa escrita." },
        en: { prompt: "In a remote role, what do they most like to hear?", options: ["How you organise your work and communicate in writing", "That you like working in pyjamas", "That you don't need meetings", "That you're always available"], why: "Remote work runs on autonomy and good writing." },
        es: { prompt: "En un puesto remoto, ¿qué les gusta más oír?", options: ["Cómo organizas tu trabajo y te comunicas por escrito", "Que te gusta trabajar en pijama", "Que no necesitas reuniones", "Que estás siempre disponible"], why: "El trabajo remoto se basa en autonomía y buena escritura." },
      }),
    ],
  },
  {
    id: "selection-tests",
    t: {
      pt: { title: "Testes de seleção", intro: "Muitas vagas remotas, como treino de IA, começam com um teste." },
      en: { title: "Selection tests", intro: "Many remote roles, like AI training, start with a test." },
      es: { title: "Pruebas de selección", intro: "Muchos puestos remotos, como entrenamiento de IA, empiezan con una prueba." },
    },
    ex: [
      order({
        pt: { prompt: "Põe por ordem como fazer o teste.", items: ["Ler as instruções até ao fim", "Fazer as tarefas com calma e com a mesma regra", "Rever antes de enviar"], why: "A maioria das falhas vem de não ler as instruções." },
        en: { prompt: "Put how to take the test in order.", items: ["Read the instructions to the end", "Do the tasks calmly, applying the same rule", "Review before submitting"], why: "Most failures come from not reading the instructions." },
        es: { prompt: "Ordena cómo hacer la prueba.", items: ["Leer las instrucciones hasta el final", "Hacer las tareas con calma y con la misma regla", "Revisar antes de enviar"], why: "La mayoría de los fallos vienen de no leer las instrucciones." },
      }),
      choice(1, {
        pt: { prompt: "O teste pede uma justificação. Qual é melhor?", options: ["«A resposta A é melhor.»", "«A resposta A é melhor porque responde à pergunta toda; a B esquece a segunda parte.»", "«Gosto mais da A.»", "Não escrevo justificação"], why: "Uma boa justificação diz o quê e porquê, com base no que se pediu." },
        en: { prompt: "The test asks for a justification. Which is better?", options: ["“Answer A is better.”", "“Answer A is better because it answers the whole question; B forgets the second part.”", "“I like A more.”", "I write no justification"], why: "A good justification says what and why, based on what was asked." },
        es: { prompt: "La prueba pide una justificación. ¿Cuál es mejor?", options: ["«La respuesta A es mejor.»", "«La respuesta A es mejor porque responde a toda la pregunta; la B olvida la segunda parte.»", "«Me gusta más la A.»", "No escribo justificación"], why: "Una buena justificación dice qué y por qué, basándose en lo que se pidió." },
      }),
      choice(3, {
        pt: { prompt: "Não tens a certeza numa tarefa. O que fazes?", options: ["Respondo ao acaso para acabar depressa", "Copio a resposta de um fórum", "Desisto do teste", "Volto às instruções e sigo a regra que se aplica"], why: "As instruções são a referência: quem avalia compara contigo." },
        en: { prompt: "You're unsure about a task. What do you do?", options: ["Answer at random to finish fast", "Copy an answer from a forum", "Quit the test", "Go back to the instructions and follow the rule that applies"], why: "The instructions are the reference: the reviewer compares you against them." },
        es: { prompt: "No estás seguro en una tarea. ¿Qué haces?", options: ["Respondo al azar para acabar rápido", "Copio una respuesta de un foro", "Abandono la prueba", "Vuelvo a las instrucciones y sigo la regla que se aplica"], why: "Las instrucciones son la referencia: quien evalúa te compara con ellas." },
      }),
      choice(0, {
        pt: { prompt: "O teste tem tempo limite. Qual é a melhor estratégia?", options: ["Ver quanto tempo há por tarefa e não ficar preso numa só", "Fazer a primeira tarefa perfeita, custe o que custar", "Ignorar o tempo", "Responder tudo no último minuto"], why: "Dividir o tempo evita deixar tarefas por fazer." },
        en: { prompt: "The test has a time limit. What's the best strategy?", options: ["Work out the time per task and don't get stuck on one", "Make the first task perfect, whatever it takes", "Ignore the time", "Answer everything in the last minute"], why: "Splitting the time avoids leaving tasks undone." },
        es: { prompt: "La prueba tiene tiempo límite. ¿Cuál es la mejor estrategia?", options: ["Calcular el tiempo por tarea y no atascarse en una", "Hacer perfecta la primera tarea, cueste lo que cueste", "Ignorar el tiempo", "Responder todo en el último minuto"], why: "Repartir el tiempo evita dejar tareas sin hacer." },
      }),
    ],
  },
];

export const lessonById = (id: unknown): MicroLesson | null => (typeof id === "string" ? (MICRO_LESSONS.find((l) => l.id === id) ?? null) : null);
