import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL ?? "admin@sojistudio.com";
  const password = process.env.ADMIN_PASSWORD ?? "change-me-now";
  const hashed = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: { password: hashed },
    create: { email, password: hashed, name: "SOJI Admin" },
  });

  console.log(`Admin user ready: ${email}`);
}

async function seedJobs() {
  const jobs = [
    {
      slug: "mercor-ai-writing-reasoning-evaluator",
      company: "Mercor",
      location: "Worldwide",
      remote: true,
      contractType: "CONTRACT" as const,
      salaryMin: 35,
      salaryMax: 55,
      salaryCurrency: "USD",
      referralUrl: "https://work.mercor.com/?referral=soji-placeholder",
      featured: true,
      translations: {
        en: {
          title: "AI Writing & Reasoning Evaluator",
          summary:
            "Score and critique AI-generated writing and reasoning chains for a leading frontier lab, fully remote and flexible hours.",
          description: `Mercor is hiring AI Writing & Reasoning Evaluators to help improve the quality of large language models through structured human feedback.

## What you'll do

- Review pairs of AI-generated responses and rank them by quality, accuracy, and reasoning soundness
- Write detailed critiques explaining why one response is better than another
- Flag factual errors, unsafe content, or reasoning gaps
- Work asynchronously on your own schedule

## What we're looking for

- Strong written English and attention to detail
- Comfort reading technical or academic material
- Background in writing, research, tutoring, law, or STEM fields is a plus
- A laptop and reliable internet connection

## Pay & logistics

This is a 1099 contractor role paid hourly, with weekly payouts. Most evaluators work 10–30 hours per week, though full-time hours are often available.`,
        },
        pt: {
          title: "Avaliador de Escrita e Raciocínio de IA",
          summary:
            "Avalia e critica textos e cadeias de raciocínio gerados por IA para um laboratório de IA de topo, 100% remoto e horário flexível.",
          description: `A Mercor está a contratar Avaliadores de Escrita e Raciocínio de IA para ajudar a melhorar a qualidade de modelos de linguagem através de feedback humano estruturado.

## O que vais fazer

- Rever pares de respostas geradas por IA e classificá-las por qualidade, precisão e solidez do raciocínio
- Escrever críticas detalhadas explicando porque uma resposta é melhor que outra
- Assinalar erros factuais, conteúdo inseguro ou falhas de raciocínio
- Trabalhar de forma assíncrona, no teu próprio horário

## O que procuramos

- Inglês escrito forte e atenção ao detalhe
- Facilidade a ler material técnico ou académico
- Background em escrita, investigação, ensino, direito ou áreas STEM é uma mais-valia
- Portátil e ligação à internet estável

## Pagamento & logística

É uma função como contratado (1099), paga à hora, com pagamentos semanais. A maioria trabalha 10–30 horas por semana, embora haja frequentemente disponibilidade para horário completo.`,
        },
        es: {
          title: "Evaluador de Escritura y Razonamiento de IA",
          summary:
            "Evalúa y critica textos y cadenas de razonamiento generados por IA para un laboratorio de IA líder, 100% remoto y horario flexible.",
          description: `Mercor está contratando Evaluadores de Escritura y Razonamiento de IA para ayudar a mejorar la calidad de los modelos de lenguaje mediante retroalimentación humana estructurada.

## Qué harás

- Revisar pares de respuestas generadas por IA y clasificarlas por calidad, precisión y solidez del razonamiento
- Escribir críticas detalladas explicando por qué una respuesta es mejor que otra
- Señalar errores factuales, contenido inseguro o fallos de razonamiento
- Trabajar de forma asíncrona, con tu propio horario

## Qué buscamos

- Inglés escrito sólido y atención al detalle
- Facilidad para leer material técnico o académico
- Experiencia en escritura, investigación, docencia, derecho o áreas STEM es un plus
- Portátil y conexión a internet estable

## Pago y logística

Es un rol como contratista (1099), pagado por hora, con pagos semanales. La mayoría trabaja 10–30 horas semanales, aunque suele haber disponibilidad de tiempo completo.`,
        },
      },
    },
    {
      slug: "mercor-senior-software-engineer-ai-trainer",
      company: "Mercor",
      location: "United States",
      remote: true,
      contractType: "CONTRACT" as const,
      salaryMin: 60,
      salaryMax: 90,
      salaryCurrency: "USD",
      referralUrl: "https://work.mercor.com/?referral=soji-placeholder",
      featured: false,
      translations: {
        en: {
          title: "Senior Software Engineer — AI Trainer",
          summary:
            "Write and review production-grade code to train coding models, working directly with frontier AI labs on real engineering problems.",
          description: `Help train the next generation of coding models by solving real software engineering problems and reviewing AI-generated code.

## What you'll do

- Solve engineering problems across web, backend, and systems programming
- Review AI-generated code for correctness, style, and security issues
- Write test cases and document edge cases models get wrong
- Provide structured feedback that's used to fine-tune coding models

## What we're looking for

- 4+ years of professional software engineering experience
- Strong fundamentals in at least one of: Python, TypeScript, Go, Java, or C++
- Comfortable reading unfamiliar codebases quickly
- Available for 20+ hours per week

## Pay & logistics

Senior engineers typically earn $60–$90/hr depending on experience and specialization. Contracts are project-based, renewed based on performance.`,
        },
        pt: {
          title: "Engenheiro de Software Sénior — Treinador de IA",
          summary:
            "Escreve e revê código de nível produção para treinar modelos de código, trabalhando diretamente com laboratórios de IA de topo em problemas reais.",
          description: `Ajuda a treinar a próxima geração de modelos de código resolvendo problemas reais de engenharia de software e revendo código gerado por IA.

## O que vais fazer

- Resolver problemas de engenharia em web, backend e programação de sistemas
- Rever código gerado por IA quanto a correção, estilo e problemas de segurança
- Escrever casos de teste e documentar edge cases que os modelos erram
- Dar feedback estruturado usado para afinar modelos de código

## O que procuramos

- 4+ anos de experiência profissional em engenharia de software
- Bases sólidas em pelo menos uma de: Python, TypeScript, Go, Java ou C++
- Facilidade a ler código de bases desconhecidas rapidamente
- Disponibilidade de 20+ horas por semana

## Pagamento & logística

Engenheiros sénior ganham normalmente $60–$90/hora, dependendo da experiência e especialização. Os contratos são por projeto, renovados consoante o desempenho.`,
        },
        es: {
          title: "Ingeniero de Software Senior — Entrenador de IA",
          summary:
            "Escribe y revisa código de nivel producción para entrenar modelos de código, trabajando directamente con laboratorios de IA líderes en problemas reales.",
          description: `Ayuda a entrenar la próxima generación de modelos de código resolviendo problemas reales de ingeniería de software y revisando código generado por IA.

## Qué harás

- Resolver problemas de ingeniería en web, backend y programación de sistemas
- Revisar código generado por IA en cuanto a corrección, estilo y problemas de seguridad
- Escribir casos de prueba y documentar los edge cases que los modelos fallan
- Dar retroalimentación estructurada usada para ajustar modelos de código

## Qué buscamos

- 4+ años de experiencia profesional en ingeniería de software
- Bases sólidas en al menos uno de: Python, TypeScript, Go, Java o C++
- Facilidad para leer rápidamente bases de código desconocidas
- Disponibilidad de 20+ horas semanales

## Pago y logística

Los ingenieros senior suelen ganar $60–$90/hora, según experiencia y especialización. Los contratos son por proyecto, renovados según desempeño.`,
        },
      },
    },
    {
      slug: "micro1-rlhf-data-annotator",
      company: "Micro1",
      location: "Worldwide",
      remote: true,
      contractType: "CONTRACT" as const,
      salaryMin: 20,
      salaryMax: 30,
      salaryCurrency: "USD",
      referralUrl: "https://jobs.micro1.ai/?referral=soji-placeholder",
      featured: true,
      translations: {
        en: {
          title: "RLHF Data Annotator",
          summary:
            "Label and rank AI model outputs to support reinforcement learning from human feedback, no coding experience required.",
          description: `Micro1 is looking for detail-oriented annotators to support RLHF pipelines for AI labs building next-generation assistants.

## What you'll do

- Compare pairs of AI responses and rank them by helpfulness and safety
- Annotate conversations according to detailed guidelines
- Complete short calibration tasks to stay aligned with quality standards
- Flag ambiguous or harmful content for review

## What we're looking for

- Excellent reading comprehension in English
- Consistent, detail-oriented work habits
- No coding background needed — training is provided
- Available for flexible, part-time hours

## Pay & logistics

Paid hourly with weekly payouts. Most annotators start part-time and can move to more hours as they build a quality track record.`,
        },
        pt: {
          title: "Anotador de Dados RLHF",
          summary:
            "Classifica e ordena respostas de modelos de IA para apoiar aprendizagem por reforço com feedback humano, sem experiência de programação necessária.",
          description: `A Micro1 procura anotadores atentos ao detalhe para apoiar pipelines de RLHF de laboratórios de IA que constroem assistentes de nova geração.

## O que vais fazer

- Comparar pares de respostas de IA e classificá-las por utilidade e segurança
- Anotar conversas de acordo com diretrizes detalhadas
- Completar pequenas tarefas de calibração para manteres o alinhamento com os padrões de qualidade
- Assinalar conteúdo ambíguo ou prejudicial para revisão

## O que procuramos

- Excelente compreensão de leitura em inglês
- Hábitos de trabalho consistentes e atentos ao detalhe
- Não é preciso experiência de programação — há formação incluída
- Disponibilidade flexível, part-time

## Pagamento & logística

Pago à hora, com pagamentos semanais. A maioria começa part-time e pode passar a mais horas conforme constrói um histórico de qualidade.`,
        },
        es: {
          title: "Anotador de Datos RLHF",
          summary:
            "Clasifica y ordena respuestas de modelos de IA para apoyar el aprendizaje por refuerzo con retroalimentación humana, sin experiencia en programación.",
          description: `Micro1 busca anotadores atentos al detalle para apoyar pipelines de RLHF de laboratorios de IA que construyen asistentes de nueva generación.

## Qué harás

- Comparar pares de respuestas de IA y clasificarlas por utilidad y seguridad
- Anotar conversaciones según directrices detalladas
- Completar pequeñas tareas de calibración para mantenerte alineado con los estándares de calidad
- Señalar contenido ambiguo o dañino para revisión

## Qué buscamos

- Excelente comprensión lectora en inglés
- Hábitos de trabajo consistentes y atentos al detalle
- No se necesita experiencia en programación — se ofrece formación
- Disponibilidad flexible, tiempo parcial

## Pago y logística

Pago por hora, con pagos semanales. La mayoría empieza a tiempo parcial y puede pasar a más horas al construir un historial de calidad.`,
        },
      },
    },
    {
      slug: "micro1-ai-model-evaluation-specialist",
      company: "Micro1",
      location: "Worldwide",
      remote: true,
      contractType: "CONTRACT" as const,
      salaryMin: 25,
      salaryMax: 40,
      salaryCurrency: "USD",
      referralUrl: "https://jobs.micro1.ai/?referral=soji-placeholder",
      featured: false,
      translations: {
        en: {
          title: "AI Model Evaluation Specialist",
          summary:
            "Design and run structured evaluations of AI model outputs across reasoning, coding, and safety benchmarks.",
          description: `Join Micro1's evaluation team to help AI labs understand how their models perform across real-world tasks.

## What you'll do

- Run structured evaluations across reasoning, coding, and factuality benchmarks
- Design new test cases that probe model weaknesses
- Summarize findings in clear, actionable reports
- Collaborate with researchers on evaluation methodology

## What we're looking for

- Analytical mindset and strong written communication
- Familiarity with AI/ML concepts is a plus but not required
- Comfortable working independently against detailed rubrics
- Available 15+ hours per week

## Pay & logistics

Hourly contract role, paid weekly, with opportunities to move into specialized evaluation tracks over time.`,
        },
        pt: {
          title: "Especialista em Avaliação de Modelos de IA",
          summary:
            "Desenha e executa avaliações estruturadas de respostas de modelos de IA em raciocínio, código e segurança.",
          description: `Junta-te à equipa de avaliação da Micro1 para ajudar laboratórios de IA a perceber como os seus modelos se comportam em tarefas reais.

## O que vais fazer

- Executar avaliações estruturadas em benchmarks de raciocínio, código e factualidade
- Desenhar novos casos de teste que exponham fraquezas dos modelos
- Resumir resultados em relatórios claros e acionáveis
- Colaborar com investigadores na metodologia de avaliação

## O que procuramos

- Mentalidade analítica e boa comunicação escrita
- Conhecimento de conceitos de IA/ML é uma mais-valia, não obrigatório
- Facilidade a trabalhar de forma independente segundo rubricas detalhadas
- Disponibilidade de 15+ horas por semana

## Pagamento & logística

Função de contrato pago à hora, com pagamentos semanais, com oportunidade de evoluir para pistas de avaliação especializadas ao longo do tempo.`,
        },
        es: {
          title: "Especialista en Evaluación de Modelos de IA",
          summary:
            "Diseña y ejecuta evaluaciones estructuradas de resultados de modelos de IA en razonamiento, código y seguridad.",
          description: `Únete al equipo de evaluación de Micro1 para ayudar a laboratorios de IA a entender cómo se comportan sus modelos en tareas reales.

## Qué harás

- Ejecutar evaluaciones estructuradas en benchmarks de razonamiento, código y factualidad
- Diseñar nuevos casos de prueba que expongan debilidades de los modelos
- Resumir hallazgos en informes claros y accionables
- Colaborar con investigadores en la metodología de evaluación

## Qué buscamos

- Mentalidad analítica y buena comunicación escrita
- Conocimiento de conceptos de IA/ML es un plus, no obligatorio
- Facilidad para trabajar de forma independiente según rúbricas detalladas
- Disponibilidad de 15+ horas semanales

## Pago y logística

Rol de contrato pagado por hora, con pagos semanales, con oportunidad de evolucionar hacia pistas de evaluación especializadas con el tiempo.`,
        },
      },
    },
    {
      slug: "mercor-bilingual-ai-tutor-portuguese",
      company: "Mercor",
      location: "Worldwide",
      remote: true,
      contractType: "FREELANCE" as const,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: "USD",
      referralUrl: "https://work.mercor.com/?referral=soji-placeholder",
      featured: false,
      translations: {
        en: {
          title: "Bilingual AI Tutor (Portuguese)",
          summary:
            "Help train AI models in Portuguese by writing prompts, evaluating responses, and correcting language errors.",
          description: `Mercor is looking for native Portuguese speakers to help improve AI model performance in Portuguese.

## What you'll do

- Write and evaluate prompts and responses in Portuguese
- Correct grammar, tone, and cultural nuance issues in AI output
- Compare English and Portuguese responses for consistency
- Provide structured feedback used to fine-tune multilingual models

## What we're looking for

- Native or near-native Portuguese fluency (European or Brazilian)
- Strong written English for internal guidelines and tools
- Attention to detail and consistency
- Flexible, freelance schedule

## Pay & logistics

Freelance role, paid per completed task batch. Great fit alongside another remote job or studies.`,
        },
        pt: {
          title: "Tutor de IA Bilingue (Português)",
          summary:
            "Ajuda a treinar modelos de IA em português escrevendo prompts, avaliando respostas e corrigindo erros de linguagem.",
          description: `A Mercor procura falantes nativos de português para ajudar a melhorar o desempenho de modelos de IA em português.

## O que vais fazer

- Escrever e avaliar prompts e respostas em português
- Corrigir gramática, tom e nuances culturais nas respostas de IA
- Comparar respostas em inglês e português quanto a consistência
- Dar feedback estruturado usado para afinar modelos multilingues

## O que procuramos

- Português nativo ou quase nativo (europeu ou brasileiro)
- Bom inglês escrito para diretrizes e ferramentas internas
- Atenção ao detalhe e consistência
- Horário flexível, freelance

## Pagamento & logística

Função freelance, paga por lote de tarefas concluído. Ótimo para conciliar com outro trabalho remoto ou estudos.`,
        },
        es: {
          title: "Tutor de IA Bilingüe (Portugués)",
          summary:
            "Ayuda a entrenar modelos de IA en portugués escribiendo prompts, evaluando respuestas y corrigiendo errores de idioma.",
          description: `Mercor busca hablantes nativos de portugués para ayudar a mejorar el desempeño de modelos de IA en portugués.

## Qué harás

- Escribir y evaluar prompts y respuestas en portugués
- Corregir gramática, tono y matices culturales en las respuestas de IA
- Comparar respuestas en inglés y portugués en cuanto a consistencia
- Dar retroalimentación estructurada usada para ajustar modelos multilingües

## Qué buscamos

- Portugués nativo o casi nativo (europeo o brasileño)
- Buen inglés escrito para directrices y herramientas internas
- Atención al detalle y consistencia
- Horario flexible, freelance

## Pago y logística

Rol freelance, pagado por lote de tareas completado. Ideal junto a otro trabajo remoto o estudios.`,
        },
      },
    },
  ];

  for (const job of jobs) {
    const { translations, ...data } = job;
    await prisma.job.upsert({
      where: { slug: job.slug },
      update: {},
      create: {
        ...data,
        translations: {
          create: Object.entries(translations).map(([locale, t]) => ({
            locale,
            ...t,
          })),
        },
      },
    });
  }

  console.log(`Seeded ${jobs.length} jobs.`);
}

async function seedArticles() {
  const articles = [
    {
      slug: "how-mercors-ai-interview-works",
      translations: {
        en: {
          title: "How Mercor's AI interview process works",
          excerpt:
            "A step-by-step look at Mercor's screening, assessment, and interview flow for AI training roles.",
          content: `Mercor's hiring process is built to move fast while still filtering for quality. Here's what to expect if you apply.

## Step 1: Application and profile

You start by creating a profile and answering a short set of questions about your background, skills, and availability. This determines which roles you're matched to.

## Step 2: Skills assessment

Most roles include a timed skills assessment relevant to the position — writing evaluation, coding, or domain knowledge. This is usually the biggest filter in the process, so read instructions carefully and manage your time.

## Step 3: AI-assisted interview

For many roles, Mercor uses an AI interviewer to ask structured questions about your experience and reasoning. Treat it like a real interview: give specific examples, think out loud, and don't rush your answers.

## Step 4: Trial task or onboarding

If you pass the interview, you'll usually complete a short paid trial task before being fully onboarded onto a project. This helps both sides confirm fit before committing to ongoing work.

## Tips to do well

- Read every instruction twice before starting a timed task
- Answer the AI interview as if a human hiring manager were listening
- Be honest about your availability — mismatches are the top reason contracts end early`,
        },
        pt: {
          title: "Como funciona a entrevista de IA da Mercor",
          excerpt:
            "Um guia passo a passo pelo processo de seleção, avaliação e entrevista da Mercor para vagas de treino de IA.",
          content: `O processo de contratação da Mercor é feito para ser rápido sem perder qualidade na filtragem. Aqui está o que esperar se te candidatares.

## Passo 1: Candidatura e perfil

Começas por criar um perfil e responder a um conjunto curto de perguntas sobre o teu background, skills e disponibilidade. Isto determina a que vagas és associado.

## Passo 2: Avaliação de skills

A maioria das vagas inclui uma avaliação cronometrada relevante para a posição — avaliação de escrita, código ou conhecimento de domínio. É normalmente o maior filtro do processo, por isso lê as instruções com atenção e gere bem o tempo.

## Passo 3: Entrevista assistida por IA

Em muitas vagas, a Mercor usa um entrevistador de IA para fazer perguntas estruturadas sobre a tua experiência e raciocínio. Trata isto como uma entrevista real: dá exemplos concretos, pensa em voz alta e não apresses as respostas.

## Passo 4: Tarefa de teste ou onboarding

Se passares a entrevista, normalmente completas uma pequena tarefa de teste paga antes de seres totalmente integrado num projeto. Isto ajuda ambas as partes a confirmar o fit antes de se comprometerem com trabalho contínuo.

## Dicas para teres sucesso

- Lê cada instrução duas vezes antes de começares uma tarefa cronometrada
- Responde à entrevista de IA como se um recrutador humano estivesse a ouvir
- Sê honesto sobre a tua disponibilidade — desalinhamentos são a principal razão para contratos terminarem cedo`,
        },
        es: {
          title: "Cómo funciona la entrevista de IA de Mercor",
          excerpt:
            "Una guía paso a paso del proceso de selección, evaluación y entrevista de Mercor para empleos de entrenamiento de IA.",
          content: `El proceso de contratación de Mercor está diseñado para ser rápido sin perder calidad en el filtrado. Esto es lo que puedes esperar si aplicas.

## Paso 1: Solicitud y perfil

Empiezas creando un perfil y respondiendo un breve conjunto de preguntas sobre tu experiencia, habilidades y disponibilidad. Esto determina a qué empleos te asocian.

## Paso 2: Evaluación de habilidades

La mayoría de los empleos incluye una evaluación cronometrada relevante para el puesto — evaluación de escritura, código o conocimiento del dominio. Suele ser el mayor filtro del proceso, así que lee las instrucciones con cuidado y administra bien tu tiempo.

## Paso 3: Entrevista asistida por IA

En muchos empleos, Mercor usa un entrevistador de IA para hacer preguntas estructuradas sobre tu experiencia y razonamiento. Trátalo como una entrevista real: da ejemplos concretos, piensa en voz alta y no apresures tus respuestas.

## Paso 4: Tarea de prueba u onboarding

Si pasas la entrevista, normalmente completarás una breve tarea de prueba pagada antes de integrarte por completo a un proyecto. Esto ayuda a ambas partes a confirmar el encaje antes de comprometerse a trabajo continuo.

## Consejos para hacerlo bien

- Lee cada instrucción dos veces antes de empezar una tarea cronometrada
- Responde la entrevista de IA como si un reclutador humano estuviera escuchando
- Sé honesto sobre tu disponibilidad — los desajustes son la principal razón por la que los contratos terminan pronto`,
        },
      },
    },
    {
      slug: "mercor-vs-micro1-salary-comparison",
      translations: {
        en: {
          title: "Mercor vs Micro1: comparing pay, roles, and onboarding",
          excerpt:
            "Both platforms hire for AI training and evaluation work — here's how their pay, project variety, and onboarding actually compare.",
          content: `Mercor and Micro1 are two of the most active platforms hiring for remote AI training and evaluation work. Both connect contractors to frontier AI labs, but they differ in a few practical ways.

## Pay ranges

Mercor tends to skew toward higher-skill, higher-pay roles — senior engineering and specialized evaluation work often pays $50–$90/hr. Micro1 has a broader mix, including entry-level annotation work starting around $15–$25/hr alongside more specialized roles paying $30–$50/hr.

## Project variety

Micro1 typically runs a wider spread of project types at any given time — annotation, evaluation, tutoring, and specialized domain work. Mercor projects tend to cluster more around engineering, writing, and reasoning evaluation for frontier labs.

## Onboarding speed

Both platforms move quickly compared to traditional hiring, but Micro1's entry-level roles often onboard within days, while Mercor's more specialized tracks can take one to two weeks due to additional interview and trial-task steps.

## Which one should you try?

If you have a specialized skill (senior engineering, advanced writing, a rare language pair), Mercor's higher-skill tracks are worth applying to first. If you want to get started quickly with fewer prerequisites, Micro1's broader project mix is usually easier to break into. Many contractors end up working with both platforms at once, since projects come and go independently.`,
        },
        pt: {
          title: "Mercor vs Micro1: comparação de salários, vagas e onboarding",
          excerpt:
            "Ambas as plataformas contratam para treino e avaliação de IA — vê como comparam salários, variedade de projetos e onboarding.",
          content: `A Mercor e a Micro1 são duas das plataformas mais ativas a contratar para trabalho remoto de treino e avaliação de IA. Ambas ligam contratados a laboratórios de IA de topo, mas diferem em alguns aspetos práticos.

## Faixas salariais

A Mercor tende para vagas de maior skill e maior salário — engenharia sénior e avaliação especializada pagam frequentemente $50–$90/hora. A Micro1 tem uma mistura mais ampla, incluindo anotação de entrada a partir de $15–$25/hora, junto com vagas mais especializadas a $30–$50/hora.

## Variedade de projetos

A Micro1 costuma ter maior variedade de tipos de projeto em simultâneo — anotação, avaliação, tutoria e trabalho de domínio especializado. Os projetos da Mercor tendem a concentrar-se mais em engenharia, escrita e avaliação de raciocínio para laboratórios de topo.

## Velocidade de onboarding

Ambas as plataformas são rápidas comparadas com contratação tradicional, mas as vagas de entrada da Micro1 costumam integrar em dias, enquanto as pistas mais especializadas da Mercor podem demorar uma a duas semanas devido a passos extra de entrevista e tarefa de teste.

## Qual experimentar primeiro?

Se tens uma skill especializada (engenharia sénior, escrita avançada, um par de idiomas raro), vale a pena candidatares-te primeiro às pistas de maior skill da Mercor. Se queres começar rápido com menos pré-requisitos, a variedade mais ampla da Micro1 costuma ser mais fácil de entrar. Muitos contratados acabam por trabalhar com as duas plataformas ao mesmo tempo, já que os projetos aparecem e terminam de forma independente.`,
        },
        es: {
          title: "Mercor vs Micro1: comparación de sueldos, roles y onboarding",
          excerpt:
            "Ambas plataformas contratan para trabajo de entrenamiento y evaluación de IA — así se comparan sueldos, variedad de proyectos y onboarding.",
          content: `Mercor y Micro1 son dos de las plataformas más activas contratando para trabajo remoto de entrenamiento y evaluación de IA. Ambas conectan contratistas con laboratorios de IA líderes, pero difieren en algunos aspectos prácticos.

## Rangos de pago

Mercor tiende hacia roles de mayor habilidad y mayor pago — ingeniería senior y evaluación especializada suelen pagar $50–$90/hora. Micro1 tiene una mezcla más amplia, incluyendo anotación de nivel inicial desde $15–$25/hora junto con roles más especializados de $30–$50/hora.

## Variedad de proyectos

Micro1 suele tener una mayor variedad de tipos de proyecto a la vez — anotación, evaluación, tutoría y trabajo de dominio especializado. Los proyectos de Mercor tienden a concentrarse más en ingeniería, escritura y evaluación de razonamiento para laboratorios líderes.

## Velocidad de onboarding

Ambas plataformas son rápidas comparadas con la contratación tradicional, pero los roles de nivel inicial de Micro1 suelen integrarse en días, mientras que las pistas más especializadas de Mercor pueden tardar una o dos semanas por pasos adicionales de entrevista y tarea de prueba.

## ¿Cuál probar primero?

Si tienes una habilidad especializada (ingeniería senior, escritura avanzada, un par de idiomas poco común), vale la pena aplicar primero a las pistas de mayor habilidad de Mercor. Si quieres empezar rápido con menos requisitos, la variedad más amplia de Micro1 suele ser más fácil de conseguir. Muchos contratistas terminan trabajando con ambas plataformas a la vez, ya que los proyectos aparecen y terminan de forma independiente.`,
        },
      },
    },
    {
      slug: "5-tips-to-pass-the-rlhf-evaluator-assessment",
      translations: {
        en: {
          title: "5 tips to pass the RLHF evaluator assessment",
          excerpt:
            "Practical advice for getting through the timed skills assessment most AI training platforms use to screen evaluators.",
          content: `Most RLHF and evaluation roles start with a timed skills assessment. Here's how to approach it.

## 1. Read the rubric before you start ranking

Assessments almost always come with explicit criteria — helpfulness, accuracy, safety, tone. Skim the full rubric before answering the first question so you're not recalibrating halfway through.

## 2. Justify your ranking in one or two sentences

Even when a written justification isn't strictly required, platforms often score partial credit for reasoning. Get in the habit of noting *why* one response is better, not just which one.

## 3. Watch for subtle factual errors

Assessments frequently include responses that sound confident but contain a small factual mistake. Read technical or numerical claims twice before trusting them.

## 4. Manage your time per question

Time pressure is often the real test. Skim question counts and time limits upfront, and don't spend more than a minute or two deciding on any single comparison unless it's genuinely close.

## 5. Treat edge cases consistently

If two responses are both borderline unsafe or both equally vague, apply the same standard you used earlier in the assessment. Inconsistent judgment is one of the most common reasons for failing calibration checks.`,
        },
        pt: {
          title: "5 dicas para passar na avaliação de evaluator RLHF",
          excerpt:
            "Conselhos práticos para passares na avaliação cronometrada que a maioria das plataformas de treino de IA usa para selecionar avaliadores.",
          content: `A maioria das vagas de RLHF e avaliação começa com uma avaliação de skills cronometrada. Aqui está como abordá-la.

## 1. Lê a rubrica antes de começares a classificar

As avaliações quase sempre vêm com critérios explícitos — utilidade, precisão, segurança, tom. Lê a rubrica completa antes de responderes à primeira pergunta, para não teres de recalibrar a meio.

## 2. Justifica a tua classificação em uma ou duas frases

Mesmo quando não é obrigatório escrever justificação, as plataformas dão frequentemente crédito parcial pelo raciocínio. Habitua-te a anotar *porque* uma resposta é melhor, não só qual é.

## 3. Repara em erros factuais subtis

As avaliações incluem frequentemente respostas que soam confiantes mas têm um pequeno erro factual. Lê afirmações técnicas ou numéricas duas vezes antes de confiares nelas.

## 4. Gere bem o teu tempo por pergunta

A pressão de tempo é muitas vezes o verdadeiro teste. Vê à partida o número de perguntas e o limite de tempo, e não gastes mais de um ou dois minutos a decidir numa comparação, a não ser que seja mesmo renhida.

## 5. Sê consistente nos casos-limite

Se duas respostas forem ambas fronteiriças em segurança ou igualmente vagas, aplica o mesmo padrão que usaste antes na avaliação. Julgamento inconsistente é uma das razões mais comuns para falhar verificações de calibração.`,
        },
        es: {
          title: "5 consejos para pasar la evaluación de evaluador RLHF",
          excerpt:
            "Consejos prácticos para superar la evaluación cronometrada que la mayoría de plataformas de entrenamiento de IA usan para filtrar evaluadores.",
          content: `La mayoría de los roles de RLHF y evaluación empiezan con una evaluación de habilidades cronometrada. Así es como abordarla.

## 1. Lee la rúbrica antes de empezar a clasificar

Las evaluaciones casi siempre vienen con criterios explícitos — utilidad, precisión, seguridad, tono. Repasa toda la rúbrica antes de responder la primera pregunta, para no tener que recalibrar a mitad de camino.

## 2. Justifica tu clasificación en una o dos frases

Incluso cuando no se exige justificación escrita, las plataformas suelen dar crédito parcial por el razonamiento. Acostúmbrate a anotar *por qué* una respuesta es mejor, no solo cuál lo es.

## 3. Presta atención a errores factuales sutiles

Las evaluaciones suelen incluir respuestas que suenan seguras pero contienen un pequeño error factual. Lee dos veces las afirmaciones técnicas o numéricas antes de confiar en ellas.

## 4. Administra bien tu tiempo por pregunta

La presión de tiempo suele ser la verdadera prueba. Revisa de antemano el número de preguntas y el límite de tiempo, y no dediques más de uno o dos minutos a decidir una comparación, a menos que sea realmente reñida.

## 5. Sé consistente en los casos límite

Si dos respuestas son igualmente fronterizas en seguridad o igualmente vagas, aplica el mismo estándar que usaste antes en la evaluación. El juicio inconsistente es una de las razones más comunes para fallar las verificaciones de calibración.`,
        },
      },
    },
  ];

  for (const article of articles) {
    await prisma.article.upsert({
      where: { slug: article.slug },
      update: {},
      create: {
        slug: article.slug,
        translations: {
          create: Object.entries(article.translations).map(([locale, t]) => ({
            locale,
            ...t,
          })),
        },
      },
    });
  }

  console.log(`Seeded ${articles.length} articles.`);
}

async function main() {
  await seedAdmin();
  await seedJobs();
  await seedArticles();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
