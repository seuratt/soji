import { q } from "./q";

export const QUIZ_9_12 = [
  // Module 9: task types by domain
  q("task-types-by-domain", "single", [1], {
    en: ["A code answer looks tidy but crashes on an empty list the task did not mention. What is the best first step?", ["Prefer it because it looks tidy", "Check the requirements and test normal and unusual inputs", "Skip the task", "Judge only the variable names"], "Correctness against the requirements comes before style.", "Code"],
    pt: ["Uma resposta de código parece limpa mas falha com uma lista vazia que a tarefa não mencionava. Qual é o melhor primeiro passo?", ["Preferi-la porque parece limpa", "Verificar os requisitos e testar entradas normais e invulgares", "Saltar a tarefa", "Julgar só os nomes das variáveis"], "A correção em relação aos requisitos vem antes do estilo.", "Código"],
    es: ["Una respuesta de código parece limpia pero falla con una lista vacía que la tarea no mencionaba. ¿Cuál es el mejor primer paso?", ["Preferirla porque parece limpia", "Comprobar los requisitos y probar entradas normales e inusuales", "Omitir la tarea", "Juzgar solo los nombres de las variables"], "La corrección frente a los requisitos va antes que el estilo.", "Código"],
  }),
  q("task-types-by-domain", "single", [3], {
    en: ["A maths answer has the right final number, but one step in the working is wrong. How should you treat it?", ["As fully correct", "As fully wrong", "Ignore the working", "As a flaw, because the wrong step will break the next problem"], "A right result from a wrong step is still a flaw.", "Maths"],
    pt: ["Uma resposta de matemática tem o número final certo, mas um passo do desenvolvimento está errado. Como a deves tratar?", ["Como totalmente correta", "Como totalmente errada", "Ignorar o desenvolvimento", "Como uma falha, porque o passo errado vai estragar o problema seguinte"], "Um resultado certo obtido por um passo errado continua a ser uma falha.", "Matemática"],
    es: ["Una respuesta de matemáticas tiene el número final correcto, pero un paso del desarrollo es erróneo. ¿Cómo debes tratarla?", ["Como totalmente correcta", "Como totalmente errónea", "Ignorar el desarrollo", "Como un fallo, porque el paso erróneo romperá el siguiente problema"], "Un resultado correcto obtenido con un paso erróneo sigue siendo un fallo.", "Matemáticas"],
  }),
  q("task-types-by-domain", "multiple", [0, 2, 3], {
    en: ["Which checks fit a translation? Pick all that apply.", ["Nothing added or missing", "Whether it is longer than the source", "The same term for the same idea", "Negatives, numbers and dates kept"], "Length alone says nothing about quality.", "Translation"],
    pt: ["Que verificações servem para uma tradução? Escolhe todas as que se aplicam.", ["Nada acrescentado nem em falta", "Se é mais longa do que o original", "O mesmo termo para a mesma ideia", "Negações, números e datas mantidos"], "A extensão sozinha nada diz sobre a qualidade.", "Tradução"],
    es: ["¿Qué comprobaciones valen para una traducción? Elige todas las que correspondan.", ["Nada añadido ni que falte", "Si es más larga que el original", "El mismo término para la misma idea", "Negaciones, números y fechas conservados"], "La extensión por sí sola no dice nada de la calidad.", "Traducción"],
  }),
  q("task-types-by-domain", "single", [0], {
    en: ["A creative task says: write four lines and do not use a given word. What do you check first?", ["The constraints: four lines and the forbidden word", "Which poem is more beautiful", "Which poem rhymes", "Which poem you would frame"], "Constraints are checkable and come before taste.", "Creative writing"],
    pt: ["Uma tarefa criativa diz: escreve quatro versos e não uses uma dada palavra. O que verificas primeiro?", ["As restrições: quatro versos e a palavra proibida", "Qual poema é mais bonito", "Qual poema rima", "Qual poema emoldurarias"], "As restrições são verificáveis e vêm antes do gosto.", "Escrita criativa"],
    es: ["Una tarea creativa dice: escribe cuatro versos y no uses una palabra dada. ¿Qué compruebas primero?", ["Las restricciones: cuatro versos y la palabra prohibida", "Qué poema es más bonito", "Qué poema rima", "Qué poema enmarcarías"], "Las restricciones se pueden comprobar y van antes que el gusto.", "Escritura creativa"],
  }),
  q("task-types-by-domain", "order", [1, 0, 3, 2], {
    en: ["Put the checks for a code answer in a sensible order.", ["Test with a normal and an unusual input", "List the requirements", "Look at clarity and naming", "Compare the result with the requirements"], "Requirements, test, compare, then style.", "Code"],
    pt: ["Põe por ordem sensata as verificações de uma resposta de código.", ["Testar com uma entrada normal e uma invulgar", "Enumerar os requisitos", "Ver a clareza e os nomes", "Comparar o resultado com os requisitos"], "Requisitos, teste, comparação e só depois o estilo.", "Código"],
    es: ["Ordena de forma sensata las comprobaciones de una respuesta de código.", ["Probar con una entrada normal y otra inusual", "Enumerar los requisitos", "Mirar la claridad y los nombres", "Comparar el resultado con los requisitos"], "Requisitos, prueba, comparación y después el estilo.", "Código"],
  }),
  q("task-types-by-domain", "single", [2], {
    en: ["You are asked to judge a task in a field you do not know at all. What is the best action?", ["Guess confidently", "Pick the longer answer", "Follow the guidelines: skip, mark low confidence or flag it", "Copy a similar earlier verdict"], "An honest 'I cannot judge this' protects data quality.", "Expertise"],
    pt: ["Pedem-te que julgues uma tarefa numa área que não conheces de todo. Qual é a melhor ação?", ["Adivinhar com confiança", "Escolher a resposta mais longa", "Seguir as diretrizes: saltar, marcar confiança baixa ou assinalar", "Copiar um veredito anterior parecido"], "Um honesto «não consigo avaliar isto» protege a qualidade dos dados.", "Competência"],
    es: ["Te piden juzgar una tarea en un campo que no conoces en absoluto. ¿Cuál es la mejor acción?", ["Adivinar con seguridad", "Elegir la respuesta más larga", "Seguir las directrices: omitir, marcar confianza baja o señalarla", "Copiar un veredicto anterior parecido"], "Un honesto «no puedo juzgar esto» protege la calidad de los datos.", "Competencia"],
  }),

  // Module 10: freelance practice
  q("freelance-practice", "single", [2], {
    en: ["You earn 30 euros for work that took 130 minutes in total. What is the effective rate, roughly?", ["About 30 euros an hour", "About 20 euros an hour", "About 14 euros an hour", "About 8 euros an hour"], "30 divided by 2.17 hours is about 13.8 euros an hour.", "Effective rate"],
    pt: ["Ganhas 30 euros por um trabalho que demorou 130 minutos no total. Qual é, aproximadamente, o valor efetivo?", ["Cerca de 30 euros à hora", "Cerca de 20 euros à hora", "Cerca de 14 euros à hora", "Cerca de 8 euros à hora"], "30 a dividir por 2,17 horas dá cerca de 13,8 euros à hora.", "Valor efetivo"],
    es: ["Ganas 30 euros por un trabajo que tardó 130 minutos en total. ¿Cuál es, aproximadamente, la tarifa efectiva?", ["Unos 30 euros la hora", "Unos 20 euros la hora", "Unos 14 euros la hora", "Unos 8 euros la hora"], "30 dividido entre 2,17 horas da unos 13,8 euros la hora.", "Tarifa efectiva"],
  }),
  q("freelance-practice", "single", [0], {
    en: ["A message offers work if you first pay a small fee for equipment. What does this most likely indicate?", ["A scam, because real projects do not charge you to get work", "A normal onboarding step", "A tax requirement", "A quality check"], "Asking you to pay to get work is a classic warning sign.", "Scams"],
    pt: ["Uma mensagem oferece trabalho se pagares primeiro uma pequena taxa por equipamento. O que isto indica mais provavelmente?", ["Uma burla, porque projetos reais não te cobram para teres trabalho", "Um passo normal de integração", "Uma exigência fiscal", "Uma verificação de qualidade"], "Pedir-te que pagues para teres trabalho é um sinal de alerta clássico.", "Burlas"],
    es: ["Un mensaje ofrece trabajo si primero pagas una pequeña tasa por equipo. ¿Qué indica esto con más probabilidad?", ["Una estafa, porque los proyectos reales no te cobran por conseguir trabajo", "Un paso normal de incorporación", "Un requisito fiscal", "Una comprobación de calidad"], "Que te pidan pagar para conseguir trabajo es una señal de alerta clásica.", "Estafas"],
  }),
  q("freelance-practice", "multiple", [1, 2, 3], {
    en: ["Which are sensible to find in the terms of a project? Pick all that apply.", ["A promise of a fixed monthly income", "How and when you are paid", "What you must keep confidential", "How quality is measured"], "Terms should state payment, confidentiality and quality rules, not guarantee income.", "Terms"],
    pt: ["O que é sensato encontrar nos termos de um projeto? Escolhe todos os que se aplicam.", ["Uma promessa de rendimento mensal fixo", "Como e quando és pago", "O que tens de manter confidencial", "Como a qualidade é medida"], "Os termos devem indicar pagamento, confidencialidade e regras de qualidade, não garantir rendimento.", "Termos"],
    es: ["¿Qué es sensato encontrar en las condiciones de un proyecto? Elige todos los que correspondan.", ["Una promesa de ingresos mensuales fijos", "Cómo y cuándo se te paga", "Qué debes mantener confidencial", "Cómo se mide la calidad"], "Las condiciones deben indicar pago, confidencialidad y reglas de calidad, no garantizar ingresos.", "Condiciones"],
  }),
  q("freelance-practice", "single", [3], {
    en: ["You are stuck on a task. What is the right way to ask for help?", ["Post the task text in a public group", "Share a screenshot with a friend", "Paste it into any chatbot", "Describe the kind of difficulty in general words and ask the project support channel"], "Task content is confidential; general questions are fine.", "Confidentiality"],
    pt: ["Estás encravado numa tarefa. Qual é a forma certa de pedir ajuda?", ["Publicar o texto da tarefa num grupo público", "Partilhar uma captura de ecrã com um amigo", "Colá-lo em qualquer chatbot", "Descrever o tipo de dificuldade em palavras gerais e perguntar ao canal de apoio do projeto"], "O conteúdo das tarefas é confidencial; perguntas gerais são aceitáveis.", "Confidencialidade"],
    es: ["Estás atascado en una tarea. ¿Cuál es la forma correcta de pedir ayuda?", ["Publicar el texto de la tarea en un grupo público", "Compartir una captura con un amigo", "Pegarlo en cualquier chatbot", "Describir el tipo de dificultad con palabras generales y preguntar al canal de soporte del proyecto"], "El contenido de las tareas es confidencial; las preguntas generales están bien.", "Confidencialidad"],
  }),
  q("freelance-practice", "order", [2, 1, 0, 3], {
    en: ["Put these steps for a new project in a sensible order.", ["Start the first tasks", "Accept or decline", "Read the terms and keep a copy", "Record time and payment"], "Read terms, accept or decline, work, then record.", "Workflow"],
    pt: ["Põe por ordem sensata estes passos para um projeto novo.", ["Começar as primeiras tarefas", "Aceitar ou recusar", "Ler os termos e guardar uma cópia", "Registar tempo e pagamento"], "Ler os termos, aceitar ou recusar, trabalhar e registar.", "Fluxo"],
    es: ["Ordena de forma sensata estos pasos para un proyecto nuevo.", ["Empezar las primeras tareas", "Aceptar o rechazar", "Leer las condiciones y guardar una copia", "Registrar tiempo y pago"], "Leer condiciones, aceptar o rechazar, trabajar y registrar.", "Flujo"],
  }),
  q("freelance-practice", "single", [1], {
    en: ["Why keep a simple record of date, project, amount and payment method?", ["Platforms require a weekly report", "It helps with your own taxes and with checking that you were paid correctly", "It raises your quality score", "It is needed to log in"], "Records support correct taxes and payment checks. Rules depend on your country.", "Records"],
    pt: ["Porque manter um registo simples de data, projeto, valor e forma de pagamento?", ["As plataformas exigem um relatório semanal", "Ajuda com os teus impostos e a confirmar que foste pago corretamente", "Aumenta a tua pontuação de qualidade", "É preciso para iniciar sessão"], "Os registos apoiam impostos corretos e a verificação de pagamentos. As regras dependem do teu país.", "Registos"],
    es: ["¿Por qué llevar un registro sencillo de fecha, proyecto, importe y forma de pago?", ["Las plataformas exigen un informe semanal", "Ayuda con tus impuestos y a comprobar que te pagaron correctamente", "Aumenta tu puntuación de calidad", "Es necesario para iniciar sesión"], "Los registros ayudan a tributar bien y a comprobar pagos. Las reglas dependen de tu país.", "Registros"],
  }),

  // Module 11: multimodal and long conversations
  q("multimodal-and-long-conversations", "single", [0], {
    en: ["An answer says there are four red apples, but the image shows three red and one green. What is wrong?", ["The colour claim: the count is right but one apple is not red", "Nothing, the count is correct", "The answer is too short", "The image is unclear"], "Check each claim, including colours and counts.", "Images"],
    pt: ["Uma resposta diz que há quatro maçãs vermelhas, mas a imagem mostra três vermelhas e uma verde. O que está errado?", ["A afirmação da cor: a quantidade está certa mas uma maçã não é vermelha", "Nada, a quantidade está correta", "A resposta é demasiado curta", "A imagem não é clara"], "Verifica cada afirmação, incluindo cores e quantidades.", "Imagens"],
    es: ["Una respuesta dice que hay cuatro manzanas rojas, pero la imagen muestra tres rojas y una verde. ¿Qué está mal?", ["La afirmación del color: la cantidad es correcta pero una manzana no es roja", "Nada, la cantidad es correcta", "La respuesta es demasiado corta", "La imagen no es clara"], "Comprueba cada afirmación, incluidos colores y cantidades.", "Imágenes"],
  }),
  q("multimodal-and-long-conversations", "single", [2], {
    en: ["Turn 1 says a guest is vegetarian. Turn 5 recommends roast chicken for everyone. How do you judge turn 5?", ["Fine, it answers the last message", "Perfect, chicken is popular", "A flaw: it ignores an earlier instruction from the conversation", "Irrelevant to the task"], "A reply must respect rules set earlier in the conversation.", "Context"],
    pt: ["O turno 1 diz que um convidado é vegetariano. O turno 5 recomenda frango assado para todos. Como julgas o turno 5?", ["Está bem, responde à última mensagem", "Perfeito, o frango é popular", "Uma falha: ignora uma instrução anterior da conversa", "Irrelevante para a tarefa"], "Uma resposta tem de respeitar regras definidas antes na conversa.", "Contexto"],
    es: ["El turno 1 dice que un invitado es vegetariano. El turno 5 recomienda pollo asado para todos. ¿Cómo juzgas el turno 5?", ["Bien, responde al último mensaje", "Perfecto, el pollo es popular", "Un fallo: ignora una instrucción anterior de la conversación", "Irrelevante para la tarea"], "Una respuesta debe respetar las reglas fijadas antes en la conversación.", "Contexto"],
  }),
  q("multimodal-and-long-conversations", "multiple", [0, 1, 3], {
    en: ["Which are good habits when judging an audio transcript? Pick all that apply.", ["Listen to the whole clip", "Check wrong, missing and misheard numbers", "Fill unclear parts with what you expect", "Listen again where the transcript disagrees with what you heard"], "Never fill gaps with expectations.", "Audio"],
    pt: ["Quais são bons hábitos ao julgar uma transcrição de áudio? Escolhe todos os que se aplicam.", ["Ouvir o excerto todo", "Verificar palavras erradas, em falta e números mal ouvidos", "Preencher partes pouco claras com o que esperas", "Ouvir de novo onde a transcrição discorda do que ouviste"], "Nunca preencher lacunas com expectativas.", "Áudio"],
    es: ["¿Cuáles son buenos hábitos al juzgar una transcripción de audio? Elige todos los que correspondan.", ["Escuchar el fragmento entero", "Comprobar palabras erróneas, ausentes y números mal oídos", "Rellenar las partes poco claras con lo que esperas", "Volver a escuchar donde la transcripción discrepa de lo que oíste"], "Nunca rellenes huecos con expectativas.", "Audio"],
  }),
  q("multimodal-and-long-conversations", "single", [3], {
    en: ["The instruction is: three bullets, each under ten words, no emojis, end with a question. What is the best approach?", ["Judge the overall feel", "Check only the first bullet", "Check only the ending", "Write a checklist and tick each requirement, counting words"], "Complex instructions are checked one requirement at a time.", "Checklist"],
    pt: ["A instrução é: três pontos, cada um com menos de dez palavras, sem emojis, terminar com uma pergunta. Qual é a melhor abordagem?", ["Julgar a impressão geral", "Verificar só o primeiro ponto", "Verificar só o final", "Escrever uma lista de verificação e assinalar cada requisito, contando palavras"], "As instruções complexas verificam-se um requisito de cada vez.", "Lista de verificação"],
    es: ["La instrucción es: tres puntos, cada uno de menos de diez palabras, sin emojis, terminar con una pregunta. ¿Cuál es el mejor enfoque?", ["Juzgar la impresión general", "Comprobar solo el primer punto", "Comprobar solo el final", "Escribir una lista de comprobación y marcar cada requisito, contando palabras"], "Las instrucciones complejas se comprueban un requisito cada vez.", "Lista de comprobación"],
  }),
  q("multimodal-and-long-conversations", "order", [1, 0, 3, 2], {
    en: ["Put the steps for judging a long conversation in order.", ["Note the standing instructions from earlier turns", "Read the whole conversation", "Check the reply for consistency", "Judge the last reply in context"], "Read everything, note rules, judge the reply, then check consistency.", "Conversations"],
    pt: ["Põe por ordem os passos para julgar uma conversa longa.", ["Anotar as instruções permanentes de turnos anteriores", "Ler a conversa toda", "Verificar a consistência da resposta", "Julgar a última resposta no contexto"], "Ler tudo, anotar regras, julgar a resposta e verificar a consistência.", "Conversas"],
    es: ["Ordena los pasos para juzgar una conversación larga.", ["Anotar las instrucciones permanentes de turnos anteriores", "Leer la conversación entera", "Comprobar la coherencia de la respuesta", "Juzgar la última respuesta en contexto"], "Leer todo, anotar reglas, juzgar la respuesta y comprobar la coherencia.", "Conversaciones"],
  }),
  q("multimodal-and-long-conversations", "single", [1], {
    en: ["After two hours you notice you are rushing and your standards feel looser. What should you do?", ["Keep going faster", "Stop, take a break, re-read the criteria and recheck the last few items", "Use the first item you judged as the answer for the rest", "Skip the criteria"], "Fatigue lowers quality. Rest and recheck.", "Steadiness"],
    pt: ["Passadas duas horas, notas que te estás a apressar e que os teus padrões afrouxaram. O que deves fazer?", ["Continuar mais depressa", "Parar, fazer uma pausa, reler os critérios e reverificar os últimos itens", "Usar o primeiro item que julgaste como resposta para os restantes", "Ignorar os critérios"], "O cansaço baixa a qualidade. Descansa e reverifica.", "Estabilidade"],
    es: ["Tras dos horas notas que te precipitas y tus estándares se han aflojado. ¿Qué debes hacer?", ["Seguir más rápido", "Parar, hacer una pausa, releer los criterios y volver a comprobar los últimos elementos", "Usar el primer elemento que juzgaste como respuesta para el resto", "Saltarte los criterios"], "El cansancio baja la calidad. Descansa y vuelve a comprobar.", "Estabilidad"],
  }),

  // Module 12: selection test practice
  q("selection-test-practice", "single", [3], {
    en: ["A test has 12 items and 40 minutes, with 4 minutes kept in reserve. About how long do you have per item?", ["Under 2 minutes", "About 3.3 minutes", "About 4 minutes", "About 3 minutes"], "36 minutes divided by 12 items is 3 minutes per item.", "Time budget"],
    pt: ["Um teste tem 12 itens e 40 minutos, com 4 minutos guardados de reserva. Quanto tempo tens, aproximadamente, por item?", ["Menos de 2 minutos", "Cerca de 3,3 minutos", "Cerca de 4 minutos", "Cerca de 3 minutos"], "36 minutos a dividir por 12 itens dá 3 minutos por item.", "Orçamento de tempo"],
    es: ["Una prueba tiene 12 elementos y 40 minutos, con 4 minutos de reserva. ¿Cuánto tiempo tienes, aproximadamente, por elemento?", ["Menos de 2 minutos", "Unos 3,3 minutos", "Unos 4 minutos", "Unos 3 minutos"], "36 minutos entre 12 elementos son 3 minutos por elemento.", "Presupuesto de tiempo"],
  }),
  q("selection-test-practice", "single", [0], {
    en: ["The test rules say 'work alone, no AI assistants'. A friend offers to read the questions with you. What is right?", ["Decline, or ask the organiser if it is allowed", "Accept, a friend is not an AI", "Accept if nobody finds out", "Use an AI instead of the friend"], "Follow the rules exactly. Ask when unsure.", "Rules"],
    pt: ["As regras do teste dizem «trabalha sozinho, sem assistentes de IA». Um amigo oferece-se para ler as perguntas contigo. O que é correto?", ["Recusar, ou perguntar ao organizador se é permitido", "Aceitar, um amigo não é uma IA", "Aceitar se ninguém descobrir", "Usar uma IA em vez do amigo"], "Segue as regras à risca. Pergunta quando tiveres dúvidas.", "Regras"],
    es: ["Las reglas de la prueba dicen «trabaja solo, sin asistentes de IA». Un amigo se ofrece a leer las preguntas contigo. ¿Qué es lo correcto?", ["Rechazar, o preguntar al organizador si está permitido", "Aceptar, un amigo no es una IA", "Aceptar si nadie se entera", "Usar una IA en lugar del amigo"], "Sigue las reglas al pie de la letra. Pregunta si dudas.", "Reglas"],
  }),
  q("selection-test-practice", "multiple", [0, 2, 3], {
    en: ["Which belong in an error log entry? Pick all that apply.", ["What happened", "How embarrassed you felt", "A category such as bias or missed constraint", "A fix for next time"], "A log records what, category and fix, not feelings.", "Error log"],
    pt: ["O que pertence a uma entrada do registo de erros? Escolhe todos os que se aplicam.", ["O que aconteceu", "O quanto ficaste envergonhado", "Uma categoria como enviesamento ou restrição esquecida", "Uma correção para a próxima vez"], "Um registo anota o quê, a categoria e a correção, não sentimentos.", "Registo de erros"],
    es: ["¿Qué pertenece a una entrada del registro de errores? Elige todos los que correspondan.", ["Qué pasó", "Cuánta vergüenza sentiste", "Una categoría como sesgo o restricción olvidada", "Una corrección para la próxima vez"], "Un registro anota qué, la categoría y la corrección, no sentimientos.", "Registro de errores"],
  }),
  q("selection-test-practice", "single", [2], {
    en: ["An item has used double its time budget and you still cannot decide. What do you do?", ["Keep going until you are sure", "Leave it blank forever", "Give your best answer, mark it and return later if time allows", "Restart the whole test"], "Do not let one item eat the time of the others.", "Time budget"],
    pt: ["Um item já gastou o dobro do orçamento de tempo e ainda não consegues decidir. O que fazes?", ["Continuar até teres certeza", "Deixá-lo em branco para sempre", "Dar a tua melhor resposta, marcá-lo e voltar depois se o tempo permitir", "Recomeçar o teste todo"], "Não deixes um item comer o tempo dos outros.", "Orçamento de tempo"],
    es: ["Un elemento ha usado el doble de su presupuesto de tiempo y aún no puedes decidir. ¿Qué haces?", ["Seguir hasta estar seguro", "Dejarlo en blanco para siempre", "Dar tu mejor respuesta, marcarlo y volver después si el tiempo lo permite", "Reiniciar toda la prueba"], "No dejes que un elemento se coma el tiempo de los demás.", "Presupuesto de tiempo"],
  }),
  q("selection-test-practice", "order", [1, 0, 2, 3], {
    en: ["Put the loop for one item in order.", ["Decide", "Look for the facts that decide it", "Write a short, specific reason", "Recheck that the reason matches the verdict"], "Read, find facts, decide, justify, recheck.", "Loop"],
    pt: ["Põe por ordem o ciclo para um item.", ["Decidir", "Procurar os factos que decidem", "Escrever uma razão curta e específica", "Reverificar que a razão combina com o veredito"], "Ler, procurar factos, decidir, justificar e reverificar.", "Ciclo"],
    es: ["Ordena el ciclo para un elemento.", ["Decidir", "Buscar los hechos que deciden", "Escribir una razón corta y específica", "Volver a comprobar que la razón cuadra con el veredicto"], "Leer, buscar hechos, decidir, justificar y volver a comprobar.", "Ciclo"],
  }),
  q("selection-test-practice", "single", [1], {
    en: ["Why should you review your mistakes only after finishing a practice set?", ["Reviewing during the set is forbidden by law", "It keeps the practice close to real test conditions", "It makes the set longer", "It removes the need for a timer"], "In a real test you cannot review mid-set.", "Practice"],
    pt: ["Porque deves rever os teus erros só depois de acabar um conjunto de prática?", ["Rever durante o conjunto é proibido por lei", "Mantém a prática próxima das condições reais de um teste", "Torna o conjunto mais longo", "Elimina a necessidade de cronómetro"], "Num teste real não podes rever a meio.", "Prática"],
    es: ["¿Por qué debes revisar tus errores solo después de terminar un conjunto de práctica?", ["Revisar durante el conjunto está prohibido por ley", "Mantiene la práctica cerca de las condiciones reales de una prueba", "Alarga el conjunto", "Elimina la necesidad de temporizador"], "En una prueba real no puedes revisar a mitad.", "Práctica"],
  }),
];
