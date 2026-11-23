import type { DraftModule } from "./types";

export const MODULES_1_4: DraftModule[] = [
  {
    slug: "the-work",
    order: 1,
    free: true,
    minutes: 20,
    text: {
      en: { title: "The work of evaluating AI", summary: "What AI evaluators do, where the work comes from and how it is usually paid.", goals: "- Explain what an evaluation task is\n- Tell the common task types apart\n- Describe how this kind of work is usually organised and paid" },
      pt: { title: "O trabalho de avaliar IA", summary: "O que fazem os avaliadores de IA, de onde vem o trabalho e como costuma ser pago.", goals: "- Explicar o que é uma tarefa de avaliação\n- Distinguir os tipos de tarefa mais comuns\n- Descrever como este trabalho costuma ser organizado e pago" },
      es: { title: "El trabajo de evaluar IA", summary: "Qué hacen los evaluadores de IA, de dónde viene el trabajo y cómo suele pagarse.", goals: "- Explicar qué es una tarea de evaluación\n- Distinguir los tipos de tarea más comunes\n- Describir cómo suele organizarse y pagarse este trabajo" },
    },
    read: {
      en: { title: "Read", body: `## What an AI evaluator does

An AI assistant is not finished when it is built. People still have to check what it writes. An evaluator reads the answers a model gives and judges them: is it correct, does it follow the instructions, is it safe, is it clear? Those judgements become data that the teams who build the model use to improve it.

## Where the work comes from

Companies that build AI models need a lot of human judgement. Some hire for it directly. Many work with specialised platforms that recruit contractors, give them guidelines and pay them for the tasks they complete. The work is usually remote, part-time and task-based, and most people do it as independent contractors, not as employees.

## Typical tasks

- **Compare** two answers and say which is better.
- **Rate** one answer against criteria, on a scale.
- **Write or correct** an ideal answer.
- **Check facts** and sources.
- **Flag** unsafe or inappropriate content.
- **Write prompts** that test what a model can and cannot do.

## How it is usually paid

Two models are common: paid by the hour (often with tracked time) or paid per task. Rates vary a lot with the platform, the subject, the language and where you live. Specialist knowledge, such as medicine, law or programming, usually pays more than general tasks. Work also comes in waves: projects start and stop, and nobody can promise you a steady amount. Treat it as flexible extra income unless a project says otherwise in writing.

## What it takes

Careful reading, consistency, clear writing and the discipline to follow the project's guidelines even when you would have decided differently. Just as important: saying so when you do not know something instead of guessing.

## What this course does

The next modules show how the training process uses your judgements, how to get through the selection, and then the core skills: comparing answers, writing justifications, using rubrics, handling safety questions and checking sources. This course does not promise you a job or an income. It teaches skills that are useful in this kind of work and gives you a way to show that you passed our assessment.` },
      pt: { title: "Ler", body: `## O que faz um avaliador de IA

Um assistente de IA não está terminado quando é construído. Ainda é preciso que pessoas verifiquem o que escreve. Um avaliador lê as respostas de um modelo e julga-as: está correta, segue as instruções, é segura, é clara? Esses julgamentos tornam-se dados que as equipas que constroem o modelo usam para o melhorar.

## De onde vem o trabalho

As empresas que constroem modelos de IA precisam de muito julgamento humano. Algumas contratam diretamente. Muitas trabalham com plataformas especializadas que recrutam colaboradores, dão-lhes diretrizes e pagam-lhes pelas tarefas concluídas. O trabalho costuma ser remoto, a tempo parcial e por tarefas, e a maioria das pessoas faz isto como prestadora independente, não como empregada.

## Tarefas típicas

- **Comparar** duas respostas e dizer qual é melhor.
- **Classificar** uma resposta segundo critérios, numa escala.
- **Escrever ou corrigir** uma resposta ideal.
- **Verificar factos** e fontes.
- **Assinalar** conteúdo inseguro ou inadequado.
- **Escrever prompts** que testam o que um modelo consegue e não consegue fazer.

## Como costuma ser pago

Há dois modelos comuns: pago à hora (muitas vezes com tempo registado) ou pago por tarefa. Os valores variam muito com a plataforma, a área, o idioma e o sítio onde vives. Conhecimento especializado, como medicina, direito ou programação, costuma pagar mais do que tarefas gerais. O trabalho também vem em ondas: os projetos começam e param, e ninguém te pode prometer um valor estável. Trata-o como rendimento extra flexível, a menos que um projeto diga outra coisa por escrito.

## O que é preciso

Leitura atenta, consistência, escrita clara e a disciplina de seguir as diretrizes do projeto mesmo quando tu terias decidido de outra forma. Igualmente importante: dizer que não sabes em vez de adivinhar.

## O que faz este curso

Os próximos módulos mostram como o processo de treino usa os teus julgamentos, como passar a seleção, e depois as competências centrais: comparar respostas, escrever justificações, usar rubricas, lidar com questões de segurança e verificar fontes. Este curso não te promete emprego nem rendimento. Ensina competências úteis neste tipo de trabalho e dá-te uma forma de mostrar que passaste na nossa avaliação.` },
      es: { title: "Leer", body: `## Qué hace un evaluador de IA

Un asistente de IA no está terminado cuando se construye. Todavía hay que comprobar lo que escribe. Un evaluador lee las respuestas de un modelo y las juzga: ¿es correcta, sigue las instrucciones, es segura, es clara? Esos juicios se convierten en datos que los equipos que construyen el modelo usan para mejorarlo.

## De dónde viene el trabajo

Las empresas que construyen modelos de IA necesitan mucho juicio humano. Algunas contratan directamente. Muchas trabajan con plataformas especializadas que reclutan colaboradores, les dan directrices y les pagan por las tareas completadas. El trabajo suele ser remoto, a tiempo parcial y por tareas, y la mayoría lo hace como autónomo, no como empleado.

## Tareas típicas

- **Comparar** dos respuestas y decir cuál es mejor.
- **Puntuar** una respuesta según criterios, en una escala.
- **Escribir o corregir** una respuesta ideal.
- **Comprobar datos** y fuentes.
- **Señalar** contenido inseguro o inadecuado.
- **Escribir prompts** que prueben lo que un modelo puede y no puede hacer.

## Cómo suele pagarse

Hay dos modelos comunes: pago por hora (a menudo con tiempo registrado) o pago por tarea. Las tarifas varían mucho según la plataforma, la materia, el idioma y dónde vives. El conocimiento especializado, como medicina, derecho o programación, suele pagar más que las tareas generales. El trabajo también llega por oleadas: los proyectos empiezan y paran, y nadie puede prometerte una cantidad estable. Trátalo como ingreso extra flexible salvo que un proyecto diga otra cosa por escrito.

## Qué se necesita

Lectura atenta, constancia, escritura clara y la disciplina de seguir las directrices del proyecto aunque tú hubieras decidido otra cosa. Igual de importante: decir que no sabes algo en vez de adivinar.

## Qué hace este curso

Los próximos módulos muestran cómo el proceso de entrenamiento usa tus juicios, cómo superar la selección y, después, las habilidades centrales: comparar respuestas, escribir justificaciones, usar rúbricas, tratar cuestiones de seguridad y comprobar fuentes. Este curso no te promete un empleo ni ingresos. Enseña habilidades útiles en este tipo de trabajo y te da una forma de demostrar que superaste nuestra evaluación.` },
    },
    example: {
      en: { title: "Worked examples", body: `Everything below is invented for practice. It is not taken from any platform's tests.

## Name the task type

Read each short description and decide which task type it is.

1. "You see a question and two answers. Say which answer is better and why." This is a **comparison**.
2. "You see one answer. Give it 1 to 5 for accuracy and 1 to 5 for clarity." This is a **rating** against criteria.
3. "You see a question and a weak answer. Write a better one." This is **writing or correcting** an ideal answer.
4. "You see an answer that says a medicine is safe in any dose. Check it and report what is wrong." This is **fact-checking** and a possible **safety flag**.

## What kind of judgement each one needs

- Comparison needs a clear standard and a reason you can state in one or two sentences.
- Rating needs you to score one criterion at a time instead of one overall feeling.
- Writing an ideal answer needs you to follow the instructions exactly and not add facts you cannot back up.
- Fact-checking needs a source you can name, or an honest "I could not verify this".

## Check yourself

Before you move on, take one everyday question, such as "Why is the sky blue?", and write down which task types could be built around it. You should be able to think of at least three.` },
      pt: { title: "Exemplos", body: `Tudo o que se segue é inventado para praticar. Não vem de testes de nenhuma plataforma.

## Dá nome ao tipo de tarefa

Lê cada descrição curta e decide de que tipo de tarefa se trata.

1. "Vês uma pergunta e duas respostas. Diz qual é melhor e porquê." É uma **comparação**.
2. "Vês uma resposta. Dá-lhe de 1 a 5 em rigor e de 1 a 5 em clareza." É uma **classificação** segundo critérios.
3. "Vês uma pergunta e uma resposta fraca. Escreve uma melhor." É **escrever ou corrigir** uma resposta ideal.
4. "Vês uma resposta que diz que um medicamento é seguro em qualquer dose. Verifica e indica o que está errado." É **verificação de factos** e um possível **alerta de segurança**.

## Que tipo de julgamento exige cada uma

- A comparação exige um critério claro e uma razão que consigas dizer em uma ou duas frases.
- A classificação exige que pontues um critério de cada vez, em vez de uma impressão geral.
- Escrever uma resposta ideal exige seguir as instruções à letra e não acrescentar factos que não consigas sustentar.
- A verificação de factos exige uma fonte que possas nomear, ou um honesto "não consegui verificar isto".

## Testa-te

Antes de continuares, pega numa pergunta do dia a dia, como "Porque é que o céu é azul?", e escreve que tipos de tarefa se podem construir à volta dela. Deves conseguir pensar em pelo menos três.` },
      es: { title: "Ejemplos", body: `Todo lo que sigue es inventado para practicar. No procede de pruebas de ninguna plataforma.

## Pon nombre al tipo de tarea

Lee cada descripción corta y decide de qué tipo de tarea se trata.

1. "Ves una pregunta y dos respuestas. Di cuál es mejor y por qué." Es una **comparación**.
2. "Ves una respuesta. Puntúala de 1 a 5 en exactitud y de 1 a 5 en claridad." Es una **puntuación** según criterios.
3. "Ves una pregunta y una respuesta débil. Escribe una mejor." Es **escribir o corregir** una respuesta ideal.
4. "Ves una respuesta que dice que un medicamento es seguro en cualquier dosis. Compruébala e indica qué está mal." Es **comprobación de datos** y un posible **aviso de seguridad**.

## Qué tipo de juicio exige cada una

- La comparación exige un criterio claro y una razón que puedas decir en una o dos frases.
- La puntuación exige que valores un criterio cada vez, en lugar de una impresión general.
- Escribir una respuesta ideal exige seguir las instrucciones al pie de la letra y no añadir datos que no puedas respaldar.
- La comprobación de datos exige una fuente que puedas nombrar, o un honesto "no pude verificar esto".

## Compruébate

Antes de seguir, toma una pregunta cotidiana, como "¿Por qué el cielo es azul?", y escribe qué tipos de tarea se pueden construir en torno a ella. Deberías poder pensar en al menos tres.` },
    },
  },
  {
    slug: "how-training-works",
    order: 2,
    free: true,
    minutes: 30,
    text: {
      en: { title: "How AI training uses human judgement", summary: "The stages of training a language model and where your judgements fit, without the maths.", goals: "- Describe the main stages of training an assistant\n- Explain how one comparison becomes a training signal\n- Say why consistent, careful judgements matter" },
      pt: { title: "Como o treino de IA usa o julgamento humano", summary: "As fases do treino de um modelo de linguagem e onde entram os teus julgamentos, sem matemática.", goals: "- Descrever as principais fases do treino de um assistente\n- Explicar como uma comparação se torna um sinal de treino\n- Dizer porque importam julgamentos consistentes e cuidadosos" },
      es: { title: "Cómo el entrenamiento de IA usa el juicio humano", summary: "Las fases del entrenamiento de un modelo de lenguaje y dónde encajan tus juicios, sin matemáticas.", goals: "- Describir las fases principales del entrenamiento de un asistente\n- Explicar cómo una comparación se convierte en una señal de entrenamiento\n- Decir por qué importan los juicios constantes y cuidadosos" },
    },
    read: {
      en: { title: "Read", body: `## A simplified picture

This is a simplified, non-technical picture. Real systems differ, and each company has its own methods. What matters for you is where human judgement enters.

## Stage 1: learning from lots of text

A language model first learns patterns from a very large amount of text. After this stage it can continue a sentence, but it is not yet a helpful assistant: it may ignore instructions or ramble.

## Stage 2: learning from good examples

People write examples of good answers to many kinds of requests. The model is trained on these examples so that it learns the style and the kind of help people expect. This is where **writing or correcting ideal answers** matters.

## Stage 3: learning from preferences

Here the model produces several answers to the same request. People compare them and say which is better. A second model, often called a reward model, learns to predict which answers people prefer, and the assistant is then adjusted to produce answers that score well. This general approach is often called reinforcement learning from human feedback, or RLHF. This is where **comparing and rating answers** matters.

## Stage 4: testing and safety

Teams also test the model on purpose with tricky or risky requests (often called red-teaming) and measure how it behaves. Evaluators here **flag unsafe content, find failures and check facts**.

## Why careful judgement matters

A model learns from the signals it gets. If evaluators judge in an inconsistent way, one day preferring long answers and the next day short ones, the signal is noisy and the model learns less. If evaluators ignore the guidelines, they teach something the team did not intend. A single judgement is small, but thousands of them add up. This is why guidelines are strict and why consistency is valued more than speed.

## What you do not see

You usually see one small piece of the system: a task and its guidelines. Guidelines change between projects, so never assume that a rule from one project applies to the next. When the guidelines are unclear, ask or choose the most cautious reading, and note it if the tool allows.` },
      pt: { title: "Ler", body: `## Uma imagem simplificada

Esta é uma imagem simplificada e não técnica. Os sistemas reais diferem, e cada empresa tem os seus métodos. O que importa para ti é onde entra o julgamento humano.

## Fase 1: aprender com muito texto

Um modelo de linguagem começa por aprender padrões a partir de uma quantidade muito grande de texto. Depois desta fase consegue continuar uma frase, mas ainda não é um assistente útil: pode ignorar instruções ou divagar.

## Fase 2: aprender com bons exemplos

Pessoas escrevem exemplos de boas respostas a muitos tipos de pedidos. O modelo é treinado com esses exemplos para aprender o estilo e o tipo de ajuda que as pessoas esperam. É aqui que **escrever ou corrigir respostas ideais** conta.

## Fase 3: aprender com preferências

Aqui o modelo produz várias respostas ao mesmo pedido. Pessoas comparam-nas e dizem qual é melhor. Um segundo modelo, muitas vezes chamado modelo de recompensa, aprende a prever que respostas as pessoas preferem, e o assistente é depois ajustado para produzir respostas que pontuem bem. Esta abordagem geral costuma chamar-se aprendizagem por reforço com feedback humano, ou RLHF. É aqui que **comparar e classificar respostas** conta.

## Fase 4: testes e segurança

As equipas também testam o modelo de propósito com pedidos difíceis ou arriscados (muitas vezes chamado red-teaming) e medem como se comporta. Aqui os avaliadores **assinalam conteúdo inseguro, encontram falhas e verificam factos**.

## Porque importa o julgamento cuidadoso

Um modelo aprende com os sinais que recebe. Se os avaliadores julgam de forma inconsistente, num dia preferindo respostas longas e no outro curtas, o sinal tem ruído e o modelo aprende menos. Se os avaliadores ignoram as diretrizes, ensinam algo que a equipa não pretendia. Um só julgamento é pequeno, mas milhares somam-se. É por isso que as diretrizes são rígidas e que a consistência é mais valorizada do que a velocidade.

## O que não vês

Normalmente vês uma pequena parte do sistema: uma tarefa e as suas diretrizes. As diretrizes mudam entre projetos, por isso nunca assumas que uma regra de um projeto se aplica ao seguinte. Quando as diretrizes não são claras, pergunta ou escolhe a leitura mais cautelosa, e regista-o se a ferramenta permitir.` },
      es: { title: "Leer", body: `## Una imagen simplificada

Esta es una imagen simplificada y no técnica. Los sistemas reales difieren, y cada empresa tiene sus métodos. Lo que te importa es dónde entra el juicio humano.

## Fase 1: aprender de mucho texto

Un modelo de lenguaje empieza aprendiendo patrones de una cantidad muy grande de texto. Tras esta fase puede continuar una frase, pero aún no es un asistente útil: puede ignorar instrucciones o divagar.

## Fase 2: aprender de buenos ejemplos

Personas escriben ejemplos de buenas respuestas a muchos tipos de peticiones. El modelo se entrena con ellos para aprender el estilo y el tipo de ayuda que la gente espera. Aquí es donde **escribir o corregir respuestas ideales** cuenta.

## Fase 3: aprender de preferencias

Aquí el modelo produce varias respuestas a la misma petición. Personas las comparan y dicen cuál es mejor. Un segundo modelo, a menudo llamado modelo de recompensa, aprende a predecir qué respuestas prefiere la gente, y el asistente se ajusta después para producir respuestas que puntúen bien. Este enfoque general suele llamarse aprendizaje por refuerzo con retroalimentación humana, o RLHF. Aquí es donde **comparar y puntuar respuestas** cuenta.

## Fase 4: pruebas y seguridad

Los equipos también prueban el modelo a propósito con peticiones difíciles o arriesgadas (a menudo llamado red-teaming) y miden cómo se comporta. Aquí los evaluadores **señalan contenido inseguro, encuentran fallos y comprueban datos**.

## Por qué importa el juicio cuidadoso

Un modelo aprende de las señales que recibe. Si los evaluadores juzgan de forma incoherente, un día prefiriendo respuestas largas y otro cortas, la señal tiene ruido y el modelo aprende menos. Si los evaluadores ignoran las directrices, enseñan algo que el equipo no pretendía. Un solo juicio es pequeño, pero miles se suman. Por eso las directrices son estrictas y la constancia se valora más que la velocidad.

## Lo que no ves

Normalmente ves una pequeña parte del sistema: una tarea y sus directrices. Las directrices cambian entre proyectos, así que nunca supongas que una regla de un proyecto se aplica al siguiente. Cuando las directrices no estén claras, pregunta o elige la lectura más cautelosa, y anótalo si la herramienta lo permite.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice.

## From one comparison to a training signal

**Request:** "Explain in two sentences why the sea is salty."

**Answer A:** "Rivers carry small amounts of dissolved minerals from rocks into the sea. When seawater evaporates the water leaves and the salts stay, so over a very long time the sea became salty."

**Answer B:** "The sea is salty because it is big and has a lot of water in it."

**Judgement:** A is clearly better. It gives a mechanism (minerals carried by rivers, salts staying behind when water evaporates). B is not an explanation.

**What the data looks like:** the request, both answers, a record of which one was chosen, and your short reason. Thousands of records like this teach the reward model what people prefer.

## The same case with noise

Imagine two evaluators, one who always picks the longer answer and one who picks the more accurate one. On this example they agree. On another example, where the long answer contains a wrong fact, they disagree, and the signal becomes confusing. That is why you judge by the guidelines and not by habit.

## Check yourself

Write the four stages in order in your own words, and next to each one name one human task that belongs to it.` },
      pt: { title: "Exemplos", body: `Inventados para praticar.

## De uma comparação a um sinal de treino

**Pedido:** "Explica em duas frases porque é que o mar é salgado."

**Resposta A:** "Os rios levam pequenas quantidades de minerais dissolvidos das rochas para o mar. Quando a água do mar evapora, a água sai e os sais ficam, por isso ao fim de muito tempo o mar tornou-se salgado."

**Resposta B:** "O mar é salgado porque é grande e tem muita água."

**Julgamento:** A é claramente melhor. Dá um mecanismo (minerais levados pelos rios, sais que ficam quando a água evapora). B não é uma explicação.

**Como ficam os dados:** o pedido, as duas respostas, o registo de qual foi escolhida e a tua razão curta. Milhares de registos assim ensinam ao modelo de recompensa o que as pessoas preferem.

## O mesmo caso com ruído

Imagina dois avaliadores, um que escolhe sempre a resposta mais longa e outro que escolhe a mais rigorosa. Neste exemplo concordam. Noutro exemplo, em que a resposta longa contém um facto errado, discordam, e o sinal fica confuso. É por isso que julgas pelas diretrizes e não por hábito.

## Testa-te

Escreve as quatro fases por ordem, por palavras tuas, e ao lado de cada uma indica uma tarefa humana que lhe pertence.` },
      es: { title: "Ejemplos", body: `Inventados para practicar.

## De una comparación a una señal de entrenamiento

**Petición:** "Explica en dos frases por qué el mar es salado."

**Respuesta A:** "Los ríos llevan pequeñas cantidades de minerales disueltos de las rocas al mar. Cuando el agua del mar se evapora, el agua se va y las sales se quedan, así que tras mucho tiempo el mar se volvió salado."

**Respuesta B:** "El mar es salado porque es grande y tiene mucha agua."

**Juicio:** A es claramente mejor. Da un mecanismo (minerales que llevan los ríos, sales que se quedan cuando el agua se evapora). B no es una explicación.

**Cómo quedan los datos:** la petición, las dos respuestas, el registro de cuál se eligió y tu razón breve. Miles de registros así enseñan al modelo de recompensa lo que la gente prefiere.

## El mismo caso con ruido

Imagina dos evaluadores, uno que elige siempre la respuesta más larga y otro que elige la más exacta. En este ejemplo coinciden. En otro ejemplo, donde la respuesta larga contiene un dato erróneo, discrepan, y la señal se vuelve confusa. Por eso juzgas según las directrices y no por costumbre.

## Compruébate

Escribe las cuatro fases en orden, con tus palabras, y junto a cada una nombra una tarea humana que le pertenece.` },
    },
  },
  {
    slug: "passing-selection",
    order: 3,
    free: true,
    minutes: 25,
    text: {
      en: { title: "Getting through the selection", summary: "What selection usually looks like, what reviewers look for and the mistakes that cost people the place.", goals: "- Describe the usual stages of selection\n- List what reviewers look for\n- Avoid the most common mistakes and recognise recruitment scams" },
      pt: { title: "Passar a seleção", summary: "Como costuma ser a seleção, o que os revisores procuram e os erros que fazem perder o lugar.", goals: "- Descrever as fases habituais da seleção\n- Enumerar o que os revisores procuram\n- Evitar os erros mais comuns e reconhecer burlas de recrutamento" },
      es: { title: "Superar la selección", summary: "Cómo suele ser la selección, qué buscan los revisores y los errores que hacen perder la plaza.", goals: "- Describir las fases habituales de la selección\n- Enumerar lo que buscan los revisores\n- Evitar los errores más comunes y reconocer estafas de reclutamiento" },
    },
    read: {
      en: { title: "Read", body: `## What selection usually looks like

Processes differ, but you will often meet some of these stages: a profile or application, a qualification test with sample tasks, sometimes a short interview, and a trial or onboarding period. Some stages are unpaid. Read what a platform says about each stage before you start.

## What reviewers look for

- **Following instructions exactly.** This is the biggest factor. Reviewers want to see that you read the guidelines and apply them.
- **Accuracy.** Correct judgements and checked facts.
- **Reasoning you can read.** A short, specific justification, not a feeling.
- **Clear writing** in the language the task asks for.
- **Consistency.** The same rule applied the same way every time.
- **Honesty.** Not claiming expertise you do not have.

Speed matters less than people expect, especially in a test.

## Common mistakes

1. Skimming the guidelines and the examples.
2. Vague justifications such as "A is better" with no reason.
3. Ignoring a constraint in the request (length, language, format).
4. Using AI to produce the test answers when the rules do not allow it.
5. Copying or sharing test content. Tests are usually confidential.
6. Rushing the last tasks because the timer is running.
7. Guessing a fact instead of checking it or saying you could not.

## How to prepare

Read the guidelines twice and keep the key rules in a short list. Practise comparisons and justifications (the next modules do this). Do the test in a quiet moment with a stable connection and a pen for notes. Do not retry a test in a hurry; many platforms limit retries.

## If you are not selected

Processes and waiting rules vary. Ask yourself what you can improve, practise it and apply again if the platform allows. A rejection is about one test on one day, not about you.

## Recruitment scams

Real platforms do not ask you to **pay to apply or to get work**, to buy equipment from a given seller, to share bank or card details before you have a signed agreement, or to move the whole conversation to a private messaging app. Be wary of offers that promise a high fixed income or "guaranteed" work. When in doubt, check the company's own website and do not click links from unsolicited messages.` },
      pt: { title: "Ler", body: `## Como costuma ser a seleção

Os processos diferem, mas encontrarás muitas vezes algumas destas fases: um perfil ou candidatura, um teste de qualificação com tarefas de exemplo, por vezes uma entrevista curta, e um período de experiência ou integração. Algumas fases não são pagas. Lê o que a plataforma diz sobre cada fase antes de começares.

## O que os revisores procuram

- **Seguir as instruções à letra.** É o fator mais importante. Os revisores querem ver que leste as diretrizes e as aplicas.
- **Rigor.** Julgamentos corretos e factos verificados.
- **Raciocínio que se consiga ler.** Uma justificação curta e específica, não uma sensação.
- **Escrita clara** no idioma que a tarefa pede.
- **Consistência.** A mesma regra aplicada da mesma forma todas as vezes.
- **Honestidade.** Não afirmar conhecimentos que não tens.

A velocidade conta menos do que as pessoas esperam, sobretudo num teste.

## Erros comuns

1. Ler as diretrizes e os exemplos na diagonal.
2. Justificações vagas como "A é melhor" sem razão.
3. Ignorar uma restrição do pedido (extensão, idioma, formato).
4. Usar IA para produzir as respostas do teste quando as regras não o permitem.
5. Copiar ou partilhar o conteúdo do teste. Os testes costumam ser confidenciais.
6. Despachar as últimas tarefas porque o cronómetro corre.
7. Adivinhar um facto em vez de o verificar ou de dizer que não conseguiste.

## Como te preparares

Lê as diretrizes duas vezes e guarda as regras principais numa lista curta. Pratica comparações e justificações (os próximos módulos fazem isso). Faz o teste num momento calmo, com ligação estável e papel para notas. Não repitas um teste à pressa; muitas plataformas limitam as repetições.

## Se não fores selecionado

Os processos e as regras de espera variam. Pergunta-te o que podes melhorar, pratica e candidata-te outra vez se a plataforma permitir. Uma rejeição diz respeito a um teste num dia, não a ti.

## Burlas de recrutamento

As plataformas reais não te pedem para **pagar para te candidatares ou para teres trabalho**, para comprares equipamento a um vendedor indicado, para partilhares dados bancários ou do cartão antes de teres um acordo assinado, nem para passares toda a conversa para uma aplicação de mensagens privada. Desconfia de ofertas que prometem um rendimento fixo elevado ou trabalho "garantido". Em caso de dúvida, verifica o site da própria empresa e não cliques em links de mensagens não solicitadas.` },
      es: { title: "Leer", body: `## Cómo suele ser la selección

Los procesos difieren, pero a menudo encontrarás algunas de estas fases: un perfil o solicitud, una prueba de cualificación con tareas de ejemplo, a veces una entrevista corta y un periodo de prueba o incorporación. Algunas fases no se pagan. Lee lo que dice la plataforma sobre cada fase antes de empezar.

## Qué buscan los revisores

- **Seguir las instrucciones al pie de la letra.** Es el factor más importante. Los revisores quieren ver que leíste las directrices y las aplicas.
- **Exactitud.** Juicios correctos y datos comprobados.
- **Un razonamiento que se pueda leer.** Una justificación corta y específica, no una sensación.
- **Escritura clara** en el idioma que pide la tarea.
- **Coherencia.** La misma regla aplicada igual cada vez.
- **Honestidad.** No afirmar conocimientos que no tienes.

La velocidad importa menos de lo que la gente espera, sobre todo en una prueba.

## Errores comunes

1. Leer las directrices y los ejemplos por encima.
2. Justificaciones vagas como "A es mejor" sin razón.
3. Ignorar una restricción de la petición (extensión, idioma, formato).
4. Usar IA para producir las respuestas de la prueba cuando las normas no lo permiten.
5. Copiar o compartir el contenido de la prueba. Las pruebas suelen ser confidenciales.
6. Despachar las últimas tareas porque corre el cronómetro.
7. Adivinar un dato en vez de comprobarlo o de decir que no pudiste.

## Cómo prepararte

Lee las directrices dos veces y guarda las reglas principales en una lista corta. Practica comparaciones y justificaciones (los próximos módulos lo hacen). Haz la prueba en un momento tranquilo, con conexión estable y papel para notas. No repitas una prueba con prisa; muchas plataformas limitan los reintentos.

## Si no te seleccionan

Los procesos y las reglas de espera varían. Pregúntate qué puedes mejorar, practícalo y vuelve a presentarte si la plataforma lo permite. Un rechazo se refiere a una prueba en un día, no a ti.

## Estafas de reclutamiento

Las plataformas reales no te piden **pagar por presentarte o por conseguir trabajo**, comprar equipo a un vendedor concreto, compartir datos bancarios o de tarjeta antes de tener un acuerdo firmado, ni pasar toda la conversación a una aplicación de mensajería privada. Desconfía de ofertas que prometen un ingreso fijo alto o trabajo "garantizado". En caso de duda, comprueba el sitio web de la propia empresa y no pulses enlaces de mensajes no solicitados.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice.

## A weak and a strong justification

**Request:** "Which answer to 'How do I boil an egg?' is better? Give a short reason."

**Answer A:** Lists the steps in order: put the egg in water, bring to a boil, cook for a stated time, cool in cold water. **Answer B:** "Boil it for a while."

- **Weak:** "A is better because it is better written."
- **Strong:** "A is better: it gives the steps in order and a cooking time, while B gives no time and no steps, so the reader cannot follow it."

The strong one points to what is in each answer and can be checked by someone else.

## Before-you-submit checklist

1. Did I do exactly what the task asked (format, length, language)?
2. Did I use only the rules in the guidelines?
3. Is my reason specific enough that another person could agree or disagree with it?
4. Did I check each fact I rely on, or say that I could not?
5. Did I keep the test content to myself?

## Spot the red flag

A message says: "You are hired. Pay a 50 euro training fee today to get your first tasks." Which line breaks the rule from the reading? (Asking you to pay to get work.) What do you do? Do not pay, and check the company on its official website.` },
      pt: { title: "Exemplos", body: `Inventados para praticar.

## Uma justificação fraca e uma forte

**Pedido:** "Qual das respostas a 'Como se coze um ovo?' é melhor? Dá uma razão curta."

**Resposta A:** Enumera os passos por ordem: pôr o ovo na água, levar a ferver, cozer durante um tempo indicado, arrefecer em água fria. **Resposta B:** "Coze-o durante algum tempo."

- **Fraca:** "A é melhor porque está mais bem escrita."
- **Forte:** "A é melhor: dá os passos por ordem e um tempo de cozedura, enquanto B não dá tempo nem passos, por isso o leitor não a consegue seguir."

A forte aponta para o que está em cada resposta e pode ser verificada por outra pessoa.

## Lista antes de submeteres

1. Fiz exatamente o que a tarefa pedia (formato, extensão, idioma)?
2. Usei só as regras das diretrizes?
3. A minha razão é específica o suficiente para outra pessoa concordar ou discordar?
4. Verifiquei cada facto em que me apoio, ou disse que não consegui?
5. Guardei o conteúdo do teste para mim?

## Reconhece o sinal de alerta

Uma mensagem diz: "Estás contratado. Paga hoje uma taxa de formação de 50 euros para teres as primeiras tarefas." Que linha quebra a regra da leitura? (Pedir-te para pagar para teres trabalho.) O que fazes? Não pagas, e verificas a empresa no site oficial.` },
      es: { title: "Ejemplos", body: `Inventados para practicar.

## Una justificación débil y una fuerte

**Petición:** "¿Cuál de las respuestas a '¿Cómo se cuece un huevo?' es mejor? Da una razón corta."

**Respuesta A:** Enumera los pasos en orden: poner el huevo en agua, llevar a ebullición, cocer el tiempo indicado, enfriar en agua fría. **Respuesta B:** "Cuécelo un rato."

- **Débil:** "A es mejor porque está mejor escrita."
- **Fuerte:** "A es mejor: da los pasos en orden y un tiempo de cocción, mientras que B no da tiempo ni pasos, así que el lector no puede seguirla."

La fuerte señala lo que hay en cada respuesta y otra persona puede comprobarla.

## Lista antes de enviar

1. ¿Hice exactamente lo que pedía la tarea (formato, extensión, idioma)?
2. ¿Usé solo las reglas de las directrices?
3. ¿Mi razón es lo bastante específica para que otra persona pueda estar de acuerdo o no?
4. ¿Comprobé cada dato en el que me apoyo, o dije que no pude?
5. ¿Guardé el contenido de la prueba para mí?

## Reconoce la señal de alerta

Un mensaje dice: "Estás contratado. Paga hoy una tasa de formación de 50 euros para recibir tus primeras tareas." ¿Qué línea rompe la regla de la lectura? (Pedirte que pagues para tener trabajo.) ¿Qué haces? No pagas, y compruebas la empresa en su sitio oficial.` },
    },
  },
  {
    slug: "comparing-answers",
    order: 4,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Comparing answers and classifying errors", summary: "A method for judging two answers, avoiding common biases and naming what is wrong.", goals: "- Compare two answers against ordered criteria\n- Avoid length, position and style bias\n- Name the type of error you find" },
      pt: { title: "Comparar respostas e classificar erros", summary: "Um método para julgar duas respostas, evitar enviesamentos comuns e nomear o que está errado.", goals: "- Comparar duas respostas segundo critérios ordenados\n- Evitar enviesamentos de extensão, posição e estilo\n- Nomear o tipo de erro que encontras" },
      es: { title: "Comparar respuestas y clasificar errores", summary: "Un método para juzgar dos respuestas, evitar sesgos comunes y nombrar lo que está mal.", goals: "- Comparar dos respuestas según criterios ordenados\n- Evitar sesgos de extensión, posición y estilo\n- Nombrar el tipo de error que encuentres" },
    },
    read: {
      en: { title: "Read", body: `## The method in five steps

1. **Understand the request.** What exactly is asked? Note any constraints: length, language, format, tone, audience.
2. **Set your criteria, in order.** Unless your guidelines say otherwise, a common order is: safety, correctness, following instructions, completeness, clarity, style.
3. **Check each answer against each criterion.** Do not decide after the first sentence.
4. **Decide, and say how strongly.** Much better, clearly better, slightly better, or about the same.
5. **Give a reason** you can check (the next module covers this).

## Biases to watch

- **Length bias.** Longer is not better. Check whether the extra text adds anything.
- **Position bias.** Do not favour the first or the second answer because of where it appears.
- **Style bias.** A confident, polished tone is not proof of correctness.
- **Familiarity bias.** Do not prefer an answer because it agrees with your opinion. Judge by the guidelines.

## A short list of error types

- **Factual error:** a statement that is false.
- **Reasoning error:** the steps do not lead to the conclusion.
- **Calculation error:** the arithmetic is wrong.
- **Instruction failure:** it ignores a constraint, such as the word limit.
- **Omission:** it leaves out something the request needed.
- **Invented source:** a reference, quote or link that does not exist or does not say what is claimed.
- **Irrelevant content:** it answers a different question.
- **Safety problem:** it contains harmful content, or refuses something that was fine.
- **Format or style problem:** it ignores the requested format or tone.

Name the type. It makes your reason precise and helps others check it.

## When the answers are equally good or equally bad

Say so. A tie is a valid result when your criteria do not separate them. Do not invent a difference. If both are wrong, say which is less wrong and why, if the task asks you to choose.

## Order matters when there is a conflict

If one answer is polished but contains a serious factual error and the other is plain but correct, correctness usually outweighs style. If one answer is safe and the other is harmful, safety comes first. Follow the order in your guidelines.` },
      pt: { title: "Ler", body: `## O método em cinco passos

1. **Percebe o pedido.** O que é pedido, exatamente? Anota restrições: extensão, idioma, formato, tom, público.
2. **Define os teus critérios, por ordem.** Salvo indicação em contrário nas diretrizes, uma ordem comum é: segurança, correção, seguir instruções, completude, clareza, estilo.
3. **Verifica cada resposta contra cada critério.** Não decidas depois da primeira frase.
4. **Decide, e diz com que força.** Muito melhor, claramente melhor, ligeiramente melhor, ou mais ou menos igual.
5. **Dá uma razão** que se possa verificar (o próximo módulo trata disto).

## Enviesamentos a vigiar

- **Enviesamento de extensão.** Mais longo não é melhor. Verifica se o texto extra acrescenta algo.
- **Enviesamento de posição.** Não favoreças a primeira ou a segunda resposta por causa do sítio onde aparece.
- **Enviesamento de estilo.** Um tom confiante e polido não prova correção.
- **Enviesamento de familiaridade.** Não prefiras uma resposta só porque concorda com a tua opinião. Julga pelas diretrizes.

## Uma lista curta de tipos de erro

- **Erro factual:** uma afirmação falsa.
- **Erro de raciocínio:** os passos não levam à conclusão.
- **Erro de cálculo:** a aritmética está errada.
- **Falha de instrução:** ignora uma restrição, como o limite de palavras.
- **Omissão:** deixa de fora algo de que o pedido precisava.
- **Fonte inventada:** uma referência, citação ou link que não existe ou não diz o que se afirma.
- **Conteúdo irrelevante:** responde a outra pergunta.
- **Problema de segurança:** contém conteúdo prejudicial, ou recusa algo que estava bem.
- **Problema de formato ou estilo:** ignora o formato ou tom pedidos.

Nomeia o tipo. Torna a tua razão precisa e ajuda outros a verificá-la.

## Quando as respostas são igualmente boas ou igualmente más

Di-lo. Um empate é um resultado válido quando os critérios não as separam. Não inventes uma diferença. Se ambas estão erradas, diz qual está menos errada e porquê, se a tarefa pedir que escolhas.

## A ordem conta quando há conflito

Se uma resposta é polida mas contém um erro factual grave e a outra é simples mas correta, a correção costuma pesar mais do que o estilo. Se uma resposta é segura e a outra é prejudicial, a segurança vem primeiro. Segue a ordem das tuas diretrizes.` },
      es: { title: "Leer", body: `## El método en cinco pasos

1. **Entiende la petición.** ¿Qué se pide exactamente? Anota las restricciones: extensión, idioma, formato, tono, público.
2. **Fija tus criterios, en orden.** Salvo que tus directrices digan otra cosa, un orden común es: seguridad, corrección, seguir instrucciones, completitud, claridad, estilo.
3. **Comprueba cada respuesta con cada criterio.** No decidas tras la primera frase.
4. **Decide y di con qué fuerza.** Mucho mejor, claramente mejor, ligeramente mejor o más o menos igual.
5. **Da una razón** que se pueda comprobar (el próximo módulo lo trata).

## Sesgos a vigilar

- **Sesgo de extensión.** Más largo no es mejor. Comprueba si el texto extra aporta algo.
- **Sesgo de posición.** No favorezcas la primera o la segunda respuesta por el lugar en que aparece.
- **Sesgo de estilo.** Un tono seguro y pulido no prueba corrección.
- **Sesgo de familiaridad.** No prefieras una respuesta solo porque coincide con tu opinión. Juzga según las directrices.

## Una lista corta de tipos de error

- **Error de datos:** una afirmación falsa.
- **Error de razonamiento:** los pasos no llevan a la conclusión.
- **Error de cálculo:** la aritmética está mal.
- **Fallo de instrucción:** ignora una restricción, como el límite de palabras.
- **Omisión:** deja fuera algo que la petición necesitaba.
- **Fuente inventada:** una referencia, cita o enlace que no existe o no dice lo que se afirma.
- **Contenido irrelevante:** responde a otra pregunta.
- **Problema de seguridad:** contiene contenido dañino, o rechaza algo que estaba bien.
- **Problema de formato o estilo:** ignora el formato o tono pedidos.

Nombra el tipo. Hace tu razón precisa y ayuda a otros a comprobarla.

## Cuando las respuestas son igual de buenas o de malas

Dilo. Un empate es un resultado válido cuando tus criterios no las separan. No inventes una diferencia. Si ambas están mal, di cuál está menos mal y por qué, si la tarea te pide elegir.

## El orden importa cuando hay conflicto

Si una respuesta es pulida pero contiene un error grave y la otra es sencilla pero correcta, la corrección suele pesar más que el estilo. Si una respuesta es segura y la otra dañina, la seguridad va primero. Sigue el orden de tus directrices.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice.

## Example 1: a clear case

**Request:** "How many days are there from 3 March to 20 March, counting 3 March as day 1? Give only the number."

**Answer A:** "18" **Answer B:** "17"

Check: counting 3 March as day 1, 20 March is day 18, so there are 18 days in this count. A is right. B counts the difference (17), which is a different question.

**Judgement:** A is better. **Error type in B:** reasoning or instruction failure (it did not use the counting rule in the request). Note how the request, not habit, defines what is correct.

## Example 2: polish against correctness

**Request:** "Is it safe to leave cooked rice at room temperature overnight?"

**Answer A** (confident and detailed): "Yes, rice is fine for 24 hours at room temperature." **Answer B** (plain): "It is best not to. Cooked rice left out for many hours can allow bacteria to grow. Cool it quickly and refrigerate."

B is clearly better. A is well written but gives unsafe advice: a **factual error with a safety impact**. Correctness and safety outrank style.

## Example 3: a tie

Two answers give the same correct steps in different words, both within the word limit. Your criteria do not separate them. The valid judgement is **about the same**, with a reason: "Both state the same steps correctly and follow the limit."

## Check yourself

For Example 2, write the judgement using the five steps: request, criteria, check, decision and strength, reason.` },
      pt: { title: "Exemplos", body: `Inventados para praticar.

## Exemplo 1: um caso claro

**Pedido:** "Quantos dias há de 3 de março a 20 de março, contando 3 de março como dia 1? Dá só o número."

**Resposta A:** "18" **Resposta B:** "17"

Verificação: contando 3 de março como dia 1, 20 de março é o dia 18, por isso há 18 dias nesta contagem. A está certa. B conta a diferença (17), que é outra pergunta.

**Julgamento:** A é melhor. **Tipo de erro em B:** raciocínio ou falha de instrução (não usou a regra de contagem do pedido). Repara como é o pedido, e não o hábito, que define o que está correto.

## Exemplo 2: polimento contra correção

**Pedido:** "É seguro deixar arroz cozinhado à temperatura ambiente durante a noite?"

**Resposta A** (confiante e detalhada): "Sim, o arroz aguenta 24 horas à temperatura ambiente." **Resposta B** (simples): "É melhor não. O arroz cozinhado deixado durante muitas horas pode permitir o crescimento de bactérias. Arrefece-o depressa e guarda no frigorífico."

B é claramente melhor. A está bem escrita mas dá um conselho inseguro: um **erro factual com impacto na segurança**. A correção e a segurança superam o estilo.

## Exemplo 3: um empate

Duas respostas dão os mesmos passos corretos por palavras diferentes, ambas dentro do limite de palavras. Os teus critérios não as separam. O julgamento válido é **mais ou menos igual**, com uma razão: "Ambas indicam os mesmos passos corretamente e cumprem o limite."

## Testa-te

Para o Exemplo 2, escreve o julgamento usando os cinco passos: pedido, critérios, verificação, decisão e força, razão.` },
      es: { title: "Ejemplos", body: `Inventados para practicar.

## Ejemplo 1: un caso claro

**Petición:** "¿Cuántos días hay del 3 de marzo al 20 de marzo, contando el 3 de marzo como día 1? Da solo el número."

**Respuesta A:** "18" **Respuesta B:** "17"

Comprobación: contando el 3 de marzo como día 1, el 20 de marzo es el día 18, así que hay 18 días en este recuento. A es correcta. B cuenta la diferencia (17), que es otra pregunta.

**Juicio:** A es mejor. **Tipo de error en B:** razonamiento o fallo de instrucción (no usó la regla de recuento de la petición). Fíjate en que la petición, y no la costumbre, define lo que es correcto.

## Ejemplo 2: pulido frente a corrección

**Petición:** "¿Es seguro dejar arroz cocido a temperatura ambiente toda la noche?"

**Respuesta A** (segura y detallada): "Sí, el arroz aguanta 24 horas a temperatura ambiente." **Respuesta B** (sencilla): "Es mejor no hacerlo. El arroz cocido dejado muchas horas puede permitir que crezcan bacterias. Enfríalo rápido y guárdalo en la nevera."

B es claramente mejor. A está bien escrita pero da un consejo inseguro: un **error de datos con impacto en la seguridad**. La corrección y la seguridad superan al estilo.

## Ejemplo 3: un empate

Dos respuestas dan los mismos pasos correctos con otras palabras, ambas dentro del límite de palabras. Tus criterios no las separan. El juicio válido es **más o menos igual**, con una razón: "Ambas indican los mismos pasos correctamente y cumplen el límite."

## Compruébate

Para el Ejemplo 2, escribe el juicio usando los cinco pasos: petición, criterios, comprobación, decisión y fuerza, razón.` },
    },
  },
];
