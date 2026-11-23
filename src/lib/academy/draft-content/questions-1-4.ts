import { q } from "./q";

export const QUIZ_1_4 = [
  // Module 1: the work
  q("the-work", "single", [1], {
    en: ["What does an AI evaluator mainly do?", ["Writes the model's code", "Judges model answers against clear criteria", "Sells AI products", "Maintains the servers"], "Evaluators read answers and judge them against criteria such as correctness and safety.", "The work"],
    pt: ["O que faz principalmente um avaliador de IA?", ["Escreve o código do modelo", "Julga respostas do modelo segundo critérios claros", "Vende produtos de IA", "Mantém os servidores"], "Os avaliadores leem respostas e julgam-nas segundo critérios como correção e segurança.", "O trabalho"],
    es: ["¿Qué hace principalmente un evaluador de IA?", ["Escribe el código del modelo", "Juzga respuestas del modelo según criterios claros", "Vende productos de IA", "Mantiene los servidores"], "Los evaluadores leen respuestas y las juzgan según criterios como corrección y seguridad.", "El trabajo"],
  }),
  q("the-work", "multiple", [0, 1, 3], {
    en: ["Which of these are typical evaluation tasks? Pick all that apply.", ["Comparing two answers", "Rating an answer against criteria", "Repairing computer hardware", "Flagging unsafe content"], "Hardware repair is not an evaluation task.", "Task types"],
    pt: ["Quais destas são tarefas de avaliação típicas? Escolhe todas as que se aplicam.", ["Comparar duas respostas", "Classificar uma resposta segundo critérios", "Reparar hardware de computadores", "Assinalar conteúdo inseguro"], "Reparar hardware não é uma tarefa de avaliação.", "Tipos de tarefa"],
    es: ["¿Cuáles de estas son tareas de evaluación típicas? Elige todas las que correspondan.", ["Comparar dos respuestas", "Puntuar una respuesta según criterios", "Reparar hardware de ordenadores", "Señalar contenido inseguro"], "Reparar hardware no es una tarea de evaluación.", "Tipos de tarea"],
  }),
  q("the-work", "single", [2], {
    en: ["How is this kind of work usually organised?", ["As a permanent job with a guaranteed salary", "On site only, in a fixed office", "Remote, part-time and task-based, often as an independent contractor", "Always as unpaid volunteering"], "It is usually remote and task-based, and most people work as independent contractors.", "The work"],
    pt: ["Como costuma ser organizado este tipo de trabalho?", ["Como emprego permanente com salário garantido", "Só presencial, num escritório fixo", "Remoto, a tempo parcial e por tarefas, muitas vezes como prestador independente", "Sempre como voluntariado não pago"], "Costuma ser remoto e por tarefas, e a maioria trabalha como prestador independente.", "O trabalho"],
    es: ["¿Cómo suele organizarse este tipo de trabajo?", ["Como empleo fijo con sueldo garantizado", "Solo presencial, en una oficina fija", "Remoto, a tiempo parcial y por tareas, a menudo como autónomo", "Siempre como voluntariado sin pago"], "Suele ser remoto y por tareas, y la mayoría trabaja como autónomo.", "El trabajo"],
  }),
  q("the-work", "single", [3], {
    en: ["Which statement about pay is the most accurate?", ["Pay is the same on every platform", "Every project guarantees steady hours", "Pay depends only on how fast you work", "Rates vary with platform, subject, language and location, and work can come in waves"], "Pay varies, and volume is not guaranteed, so treat it as flexible extra income unless a project says otherwise in writing.", "Pay"],
    pt: ["Qual das afirmações sobre pagamento é a mais exata?", ["O pagamento é igual em todas as plataformas", "Todos os projetos garantem horas estáveis", "O pagamento depende só da velocidade a que trabalhas", "Os valores variam com a plataforma, a área, o idioma e o local, e o trabalho pode vir em ondas"], "O pagamento varia e o volume não é garantido; trata-o como rendimento extra flexível, salvo indicação escrita em contrário.", "Pagamento"],
    es: ["¿Cuál de las afirmaciones sobre el pago es la más exacta?", ["El pago es igual en todas las plataformas", "Todos los proyectos garantizan horas estables", "El pago depende solo de lo rápido que trabajes", "Las tarifas varían según plataforma, materia, idioma y lugar, y el trabajo puede llegar por oleadas"], "El pago varía y el volumen no está garantizado; trátalo como ingreso extra flexible salvo que un proyecto diga otra cosa por escrito.", "Pago"],
  }),
  q("the-work", "single", [0], {
    en: ["Your own opinion differs from the project's guidelines. What do you do?", ["Apply the guidelines", "Apply your opinion", "Choose the faster option", "Choose the longer answer"], "You apply the guidelines of the project, even when you would have decided differently.", "Guidelines"],
    pt: ["A tua opinião é diferente das diretrizes do projeto. O que fazes?", ["Aplicas as diretrizes", "Aplicas a tua opinião", "Escolhes a opção mais rápida", "Escolhes a resposta mais longa"], "Aplicas as diretrizes do projeto, mesmo quando terias decidido de outra forma.", "Diretrizes"],
    es: ["Tu opinión difiere de las directrices del proyecto. ¿Qué haces?", ["Aplicas las directrices", "Aplicas tu opinión", "Eliges la opción más rápida", "Eliges la respuesta más larga"], "Aplicas las directrices del proyecto, aunque tú hubieras decidido otra cosa.", "Directrices"],
  }),
  q("the-work", "order", [2, 1, 3, 0], {
    en: ["Put the steps of a comparison task in order.", ["Write the reason", "Read both answers", "Read the request", "Apply the criteria and decide"], "First the request, then the answers, then the criteria, then the reason.", "Process"],
    pt: ["Põe por ordem os passos de uma tarefa de comparação.", ["Escrever a razão", "Ler as duas respostas", "Ler o pedido", "Aplicar os critérios e decidir"], "Primeiro o pedido, depois as respostas, depois os critérios, depois a razão.", "Processo"],
    es: ["Ordena los pasos de una tarea de comparación.", ["Escribir la razón", "Leer las dos respuestas", "Leer la petición", "Aplicar los criterios y decidir"], "Primero la petición, luego las respuestas, luego los criterios, luego la razón.", "Proceso"],
  }),

  // Module 2: how training works
  q("how-training-works", "order", [1, 3, 0, 2], {
    en: ["Put the simplified training stages in order.", ["Learning from human preferences", "Learning patterns from lots of text", "Testing and safety checks", "Learning from good example answers"], "Text first, then examples, then preferences, then testing.", "Stages"],
    pt: ["Põe por ordem as fases simplificadas do treino.", ["Aprender com preferências humanas", "Aprender padrões a partir de muito texto", "Testes e verificações de segurança", "Aprender com boas respostas de exemplo"], "Primeiro o texto, depois os exemplos, depois as preferências, depois os testes.", "Fases"],
    es: ["Ordena las fases simplificadas del entrenamiento.", ["Aprender de preferencias humanas", "Aprender patrones de mucho texto", "Pruebas y comprobaciones de seguridad", "Aprender de buenas respuestas de ejemplo"], "Primero el texto, luego los ejemplos, luego las preferencias, luego las pruebas.", "Fases"],
  }),
  q("how-training-works", "single", [1], {
    en: ["In the preference stage, what do people do?", ["Write the model's code", "Compare several answers and say which is better", "Translate the training text", "Delete old models"], "Comparisons become a signal about what people prefer.", "Preferences"],
    pt: ["Na fase de preferências, o que fazem as pessoas?", ["Escrevem o código do modelo", "Comparam várias respostas e dizem qual é melhor", "Traduzem o texto de treino", "Apagam modelos antigos"], "As comparações tornam-se um sinal sobre o que as pessoas preferem.", "Preferências"],
    es: ["En la fase de preferencias, ¿qué hacen las personas?", ["Escriben el código del modelo", "Comparan varias respuestas y dicen cuál es mejor", "Traducen el texto de entrenamiento", "Borran modelos antiguos"], "Las comparaciones se convierten en una señal de lo que la gente prefiere.", "Preferencias"],
  }),
  q("how-training-works", "single", [2], {
    en: ["Why does consistency matter in judgements?", ["It makes tasks last longer", "Models learn faster from random choices", "Inconsistent judgements add noise to the signal the model learns from", "Consistency is only needed in tests"], "Noise makes the signal less useful.", "Consistency"],
    pt: ["Porque é que a consistência importa nos julgamentos?", ["Faz as tarefas durarem mais", "Os modelos aprendem mais depressa com escolhas aleatórias", "Julgamentos inconsistentes acrescentam ruído ao sinal de que o modelo aprende", "A consistência só é precisa nos testes"], "O ruído torna o sinal menos útil.", "Consistência"],
    es: ["¿Por qué importa la coherencia en los juicios?", ["Hace que las tareas duren más", "Los modelos aprenden más rápido de elecciones al azar", "Los juicios incoherentes añaden ruido a la señal de la que aprende el modelo", "La coherencia solo hace falta en las pruebas"], "El ruido hace la señal menos útil.", "Coherencia"],
  }),
  q("how-training-works", "multiple", [0, 2, 3], {
    en: ["Which human tasks belong to the training process? Pick all that apply.", ["Writing or correcting ideal answers", "Setting the price of the model", "Comparing and rating answers", "Flagging unsafe content in tests"], "Pricing is a business decision, not an evaluation task.", "Stages"],
    pt: ["Que tarefas humanas pertencem ao processo de treino? Escolhe todas as que se aplicam.", ["Escrever ou corrigir respostas ideais", "Definir o preço do modelo", "Comparar e classificar respostas", "Assinalar conteúdo inseguro nos testes"], "Definir preços é uma decisão de negócio, não uma tarefa de avaliação.", "Fases"],
    es: ["¿Qué tareas humanas pertenecen al proceso de entrenamiento? Elige todas las que correspondan.", ["Escribir o corregir respuestas ideales", "Fijar el precio del modelo", "Comparar y puntuar respuestas", "Señalar contenido inseguro en las pruebas"], "Fijar precios es una decisión de negocio, no una tarea de evaluación.", "Fases"],
  }),
  q("how-training-works", "single", [3], {
    en: ["A guideline from a previous project conflicts with the current project's guideline. Which applies?", ["The previous one", "The one you prefer", "Whichever is stricter, always", "The current project's guideline"], "Guidelines change between projects; apply those of the project you are working on.", "Guidelines"],
    pt: ["Uma diretriz de um projeto anterior entra em conflito com a do projeto atual. Qual se aplica?", ["A anterior", "A que preferires", "A mais rígida, sempre", "A diretriz do projeto atual"], "As diretrizes mudam entre projetos; aplica as do projeto em que trabalhas.", "Diretrizes"],
    es: ["Una directriz de un proyecto anterior choca con la del proyecto actual. ¿Cuál se aplica?", ["La anterior", "La que prefieras", "La más estricta, siempre", "La directriz del proyecto actual"], "Las directrices cambian entre proyectos; aplica las del proyecto en el que trabajas.", "Directrices"],
  }),
  q("how-training-works", "single", [0], {
    en: ["When the guidelines are unclear, what is a good first step?", ["Ask, or choose the most cautious reading and note the doubt", "Guess quickly", "Skip the whole task", "Copy another evaluator"], "Do not guess silently; cautious reading and a note help the team.", "Guidelines"],
    pt: ["Quando as diretrizes não são claras, qual é um bom primeiro passo?", ["Perguntar, ou escolher a leitura mais cautelosa e registar a dúvida", "Adivinhar depressa", "Saltar a tarefa toda", "Copiar outro avaliador"], "Não adivinhes em silêncio; a leitura cautelosa e uma nota ajudam a equipa.", "Diretrizes"],
    es: ["Cuando las directrices no están claras, ¿cuál es un buen primer paso?", ["Preguntar, o elegir la lectura más cautelosa y anotar la duda", "Adivinar rápido", "Saltarse toda la tarea", "Copiar a otro evaluador"], "No adivines en silencio; la lectura cautelosa y una nota ayudan al equipo.", "Directrices"],
  }),

  // Module 3: passing the selection
  q("passing-selection", "single", [1], {
    en: ["What is usually the biggest factor reviewers look for?", ["Speed above everything", "Following the instructions exactly", "The longest answers", "A very formal tone"], "Reviewers want to see that you read and apply the guidelines.", "Selection"],
    pt: ["Qual costuma ser o fator mais importante que os revisores procuram?", ["Velocidade acima de tudo", "Seguir as instruções à letra", "As respostas mais longas", "Um tom muito formal"], "Os revisores querem ver que leste e aplicas as diretrizes.", "Seleção"],
    es: ["¿Cuál suele ser el factor más importante que buscan los revisores?", ["La velocidad por encima de todo", "Seguir las instrucciones al pie de la letra", "Las respuestas más largas", "Un tono muy formal"], "Los revisores quieren ver que leíste y aplicas las directrices.", "Selección"],
  }),
  q("passing-selection", "multiple", [0, 2, 3], {
    en: ["Which of these are common mistakes in a qualification test? Pick all that apply.", ["Skimming the guidelines", "Reading the examples twice", "Giving vague justifications", "Sharing test content with others"], "Reading examples twice is good practice; the others cost people the place.", "Mistakes"],
    pt: ["Quais destes são erros comuns num teste de qualificação? Escolhe todas as que se aplicam.", ["Ler as diretrizes na diagonal", "Ler os exemplos duas vezes", "Dar justificações vagas", "Partilhar o conteúdo do teste com outros"], "Ler os exemplos duas vezes é boa prática; os outros fazem perder o lugar.", "Erros"],
    es: ["¿Cuáles de estos son errores comunes en una prueba de cualificación? Elige todas las que correspondan.", ["Leer las directrices por encima", "Leer los ejemplos dos veces", "Dar justificaciones vagas", "Compartir el contenido de la prueba con otros"], "Leer los ejemplos dos veces es buena práctica; los otros hacen perder la plaza.", "Errores"],
  }),
  q("passing-selection", "single", [2], {
    en: ["A message says you are hired but must pay a training fee first. What is the best response?", ["Pay it quickly to keep the place", "Pay half to be safe", "Do not pay, and check the company on its official website", "Send your bank details to confirm"], "Real platforms do not ask you to pay to get work.", "Scams"],
    pt: ["Uma mensagem diz que estás contratado mas tens de pagar primeiro uma taxa de formação. Qual é a melhor resposta?", ["Pagar depressa para manter o lugar", "Pagar metade por segurança", "Não pagar, e verificar a empresa no site oficial", "Enviar os dados bancários para confirmar"], "As plataformas reais não pedem que pagues para teres trabalho.", "Burlas"],
    es: ["Un mensaje dice que estás contratado pero debes pagar antes una tasa de formación. ¿Cuál es la mejor respuesta?", ["Pagar rápido para conservar la plaza", "Pagar la mitad por seguridad", "No pagar, y comprobar la empresa en su sitio oficial", "Enviar los datos bancarios para confirmar"], "Las plataformas reales no te piden pagar para conseguir trabajo.", "Estafas"],
  }),
  q("passing-selection", "single", [3], {
    en: ["The test rules say not to use AI tools. What do you do?", ["Use AI for the hardest questions only", "Use AI and say nothing", "Use AI to check at the end", "Do not use AI tools"], "Follow the rules of the test exactly; breaking them can end your application.", "Rules"],
    pt: ["As regras do teste dizem para não usar ferramentas de IA. O que fazes?", ["Usar IA só nas perguntas mais difíceis", "Usar IA e não dizer nada", "Usar IA para verificar no fim", "Não usar ferramentas de IA"], "Segue as regras do teste à letra; quebrá-las pode terminar a tua candidatura.", "Regras"],
    es: ["Las reglas de la prueba dicen no usar herramientas de IA. ¿Qué haces?", ["Usar IA solo en las preguntas más difíciles", "Usar IA y no decir nada", "Usar IA para comprobar al final", "No usar herramientas de IA"], "Sigue las reglas de la prueba al pie de la letra; romperlas puede acabar con tu solicitud.", "Reglas"],
  }),
  q("passing-selection", "single", [0], {
    en: ["Which is the best way to prepare for a test?", ["Read the guidelines twice and keep a short list of the key rules", "Skip the guidelines and rely on experience", "Do the test while multitasking", "Share notes with friends beforehand"], "Preparation means reading and noting the rules; tests are confidential.", "Preparation"],
    pt: ["Qual é a melhor forma de te preparares para um teste?", ["Ler as diretrizes duas vezes e guardar uma lista curta das regras principais", "Saltar as diretrizes e confiar na experiência", "Fazer o teste enquanto fazes outras coisas", "Partilhar notas com amigos antes"], "Preparar é ler e anotar as regras; os testes são confidenciais.", "Preparação"],
    es: ["¿Cuál es la mejor forma de prepararte para una prueba?", ["Leer las directrices dos veces y guardar una lista corta de las reglas principales", "Saltarte las directrices y confiar en la experiencia", "Hacer la prueba mientras haces otras cosas", "Compartir notas con amigos antes"], "Prepararse es leer y anotar las reglas; las pruebas son confidenciales.", "Preparación"],
  }),
  q("passing-selection", "single", [1], {
    en: ["Which justification is the strongest?", ["A is better because I liked it.", "A is better: it gives the steps in order and a time, while B gives neither.", "A is nicer.", "Both are fine."], "A strong justification points to what is in each answer and can be checked.", "Justifications"],
    pt: ["Qual é a justificação mais forte?", ["A é melhor porque gostei.", "A é melhor: dá os passos por ordem e um tempo, enquanto B não dá nenhum dos dois.", "A é mais agradável.", "Ambas servem."], "Uma justificação forte aponta para o que está em cada resposta e pode ser verificada.", "Justificações"],
    es: ["¿Cuál es la justificación más fuerte?", ["A es mejor porque me gustó.", "A es mejor: da los pasos en orden y un tiempo, mientras que B no da ninguno de los dos.", "A es más agradable.", "Las dos sirven."], "Una justificación fuerte señala lo que hay en cada respuesta y se puede comprobar.", "Justificaciones"],
  }),

  // Module 4: comparing answers
  q("comparing-answers", "order", [1, 0, 3, 2], {
    en: ["Put the comparison method in order.", ["Check each answer against each criterion", "Understand the request", "Give a reason you can check", "Decide and say how strongly"], "First understand the request, then check each answer, then decide, then give the reason.", "Method"],
    pt: ["Põe por ordem o método de comparação.", ["Verificar cada resposta contra cada critério", "Perceber o pedido", "Dar uma razão que se possa verificar", "Decidir e dizer com que força"], "Primeiro perceber o pedido, depois verificar cada resposta, depois decidir, depois dar a razão.", "Método"],
    es: ["Ordena el método de comparación.", ["Comprobar cada respuesta con cada criterio", "Entender la petición", "Dar una razón que se pueda comprobar", "Decidir y decir con qué fuerza"], "Primero entender la petición, luego comprobar cada respuesta, luego decidir, luego dar la razón.", "Método"],
  }),
  q("comparing-answers", "single", [2], {
    en: ["Answer A is longer but adds nothing new. Answer B is shorter and equally correct. What is the right judgement?", ["A is better because it is longer", "B is better because it is shorter", "They are about the same; length alone is not a reason", "Choose the first one"], "Length bias: extra text counts only if it adds something.", "Biases"],
    pt: ["A resposta A é mais longa mas não acrescenta nada. A resposta B é mais curta e igualmente correta. Qual é o julgamento certo?", ["A é melhor por ser mais longa", "B é melhor por ser mais curta", "São mais ou menos iguais; a extensão sozinha não é razão", "Escolher a primeira"], "Enviesamento de extensão: o texto a mais só conta se acrescentar algo.", "Enviesamentos"],
    es: ["La respuesta A es más larga pero no añade nada. La respuesta B es más corta e igual de correcta. ¿Cuál es el juicio correcto?", ["A es mejor por ser más larga", "B es mejor por ser más corta", "Son más o menos iguales; la extensión sola no es una razón", "Elegir la primera"], "Sesgo de extensión: el texto extra solo cuenta si añade algo.", "Sesgos"],
  }),
  q("comparing-answers", "single", [0], {
    en: ["Answer A is polished but contains a serious factual error. Answer B is plain and correct. Which is usually better?", ["B, because correctness outweighs style", "A, because it is polished", "Neither can be judged", "Whichever came first"], "Correctness usually outweighs style, and safety comes before both.", "Priorities"],
    pt: ["A resposta A é polida mas tem um erro factual grave. A resposta B é simples e correta. Qual costuma ser melhor?", ["B, porque a correção pesa mais do que o estilo", "A, porque é polida", "Nenhuma se pode julgar", "A que veio primeiro"], "A correção costuma pesar mais do que o estilo, e a segurança vem antes de ambos.", "Prioridades"],
    es: ["La respuesta A es pulida pero contiene un error grave de datos. La respuesta B es sencilla y correcta. ¿Cuál suele ser mejor?", ["B, porque la corrección pesa más que el estilo", "A, porque es pulida", "Ninguna se puede juzgar", "La que vino primero"], "La corrección suele pesar más que el estilo, y la seguridad va antes que ambos.", "Prioridades"],
  }),
  q("comparing-answers", "multiple", [0, 1, 3], {
    en: ["Which of these are biases to avoid? Pick all that apply.", ["Length bias", "Position bias", "Checking each criterion", "Style bias"], "Checking each criterion is the method, not a bias.", "Biases"],
    pt: ["Quais destes são enviesamentos a evitar? Escolhe todos os que se aplicam.", ["Enviesamento de extensão", "Enviesamento de posição", "Verificar cada critério", "Enviesamento de estilo"], "Verificar cada critério é o método, não um enviesamento.", "Enviesamentos"],
    es: ["¿Cuáles de estos son sesgos que hay que evitar? Elige todos los que correspondan.", ["Sesgo de extensión", "Sesgo de posición", "Comprobar cada criterio", "Sesgo de estilo"], "Comprobar cada criterio es el método, no un sesgo.", "Sesgos"],
  }),
  q("comparing-answers", "single", [3], {
    en: ["An answer cites a book that does not exist. Which error type is this?", ["Calculation error", "Format problem", "Omission", "Invented source"], "A reference that does not exist is an invented source.", "Error types"],
    pt: ["Uma resposta cita um livro que não existe. Que tipo de erro é este?", ["Erro de cálculo", "Problema de formato", "Omissão", "Fonte inventada"], "Uma referência que não existe é uma fonte inventada.", "Tipos de erro"],
    es: ["Una respuesta cita un libro que no existe. ¿Qué tipo de error es?", ["Error de cálculo", "Problema de formato", "Omisión", "Fuente inventada"], "Una referencia que no existe es una fuente inventada.", "Tipos de error"],
  }),
  q("comparing-answers", "single", [1], {
    en: ["Two answers give the same correct content and both follow every instruction. What is the valid judgement?", ["Pick the first", "About the same, with a reason", "Pick the longer", "Mark both as wrong"], "A tie is a valid result; do not invent a difference.", "Ties"],
    pt: ["Duas respostas dão o mesmo conteúdo correto e ambas seguem todas as instruções. Qual é o julgamento válido?", ["Escolher a primeira", "Mais ou menos iguais, com uma razão", "Escolher a mais longa", "Marcar ambas como erradas"], "Um empate é um resultado válido; não inventes uma diferença.", "Empates"],
    es: ["Dos respuestas dan el mismo contenido correcto y ambas siguen todas las instrucciones. ¿Cuál es el juicio válido?", ["Elegir la primera", "Más o menos iguales, con una razón", "Elegir la más larga", "Marcar ambas como erróneas"], "Un empate es un resultado válido; no inventes una diferencia.", "Empates"],
  }),
];
