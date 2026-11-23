import { q } from "./q";

export const QUIZ_5_8 = [
  // Module 5: justifications
  q("justifications", "order", [1, 3, 0, 2], {
    en: ["Put the four parts of a justification in order.", ["Evidence", "Verdict", "Impact or qualifier", "Key reason"], "Verdict, key reason, evidence, then impact or qualifier.", "Structure"],
    pt: ["Põe por ordem as quatro partes de uma justificação.", ["Prova", "Veredito", "Impacto ou ressalva", "Razão principal"], "Veredito, razão principal, prova, depois impacto ou ressalva.", "Estrutura"],
    es: ["Ordena las cuatro partes de una justificación.", ["Prueba", "Veredicto", "Impacto o matiz", "Razón principal"], "Veredicto, razón principal, prueba, luego impacto o matiz.", "Estructura"],
  }),
  q("justifications", "single", [2], {
    en: ["Which sentence is the most specific and checkable?", ["B is worse.", "A feels more natural.", "B adds 12 and 8 and gets 22, while A gets 20.", "A is generally better."], "It points to a step a reader can check.", "Specificity"],
    pt: ["Qual frase é a mais específica e verificável?", ["B é pior.", "A parece mais natural.", "B soma 12 e 8 e obtém 22, enquanto A obtém 20.", "A é, em geral, melhor."], "Aponta para um passo que um leitor pode verificar.", "Especificidade"],
    es: ["¿Qué frase es la más específica y comprobable?", ["B es peor.", "A suena más natural.", "B suma 12 y 8 y obtiene 22, mientras que A obtiene 20.", "A es, en general, mejor."], "Señala un paso que un lector puede comprobar.", "Especificidad"],
  }),
  q("justifications", "multiple", [0, 1, 3], {
    en: ["Which are good habits for a justification? Pick all that apply.", ["Mention both answers", "Stay neutral in tone", "Describe how much you liked each one", "Replace vague words with what you saw"], "Feelings are not reasons.", "Habits"],
    pt: ["Quais são bons hábitos numa justificação? Escolhe todos os que se aplicam.", ["Mencionar as duas respostas", "Manter um tom neutro", "Descrever quanto gostaste de cada uma", "Substituir palavras vagas pelo que viste"], "Sentimentos não são razões.", "Hábitos"],
    es: ["¿Cuáles son buenos hábitos en una justificación? Elige todos los que correspondan.", ["Mencionar las dos respuestas", "Mantener un tono neutral", "Describir cuánto te gustó cada una", "Sustituir palabras vagas por lo que viste"], "Los sentimientos no son razones.", "Hábitos"],
  }),
  q("justifications", "single", [0], {
    en: ["Which is a problem in a justification?", ["The reason does not match the verdict", "It names the part of the answer it refers to", "It is two to four sentences", "It stays neutral"], "A reason that contradicts the verdict is a problem.", "Problems"],
    pt: ["Qual é um problema numa justificação?", ["A razão não combina com o veredito", "Nomeia a parte da resposta a que se refere", "Tem duas a quatro frases", "Mantém-se neutra"], "Uma razão que contradiz o veredito é um problema.", "Problemas"],
    es: ["¿Cuál es un problema en una justificación?", ["La razón no cuadra con el veredicto", "Nombra la parte de la respuesta a la que se refiere", "Tiene dos a cuatro frases", "Se mantiene neutral"], "Una razón que contradice el veredicto es un problema.", "Problemas"],
  }),
  q("justifications", "single", [3], {
    en: ["Why should you not add outside facts you did not check?", ["They make the text too short", "Reviewers dislike facts", "Guidelines forbid all facts", "An unchecked fact can introduce a new error into your own reason"], "Your reason should help, not add errors.", "Accuracy"],
    pt: ["Porque não deves acrescentar factos externos que não verificaste?", ["Tornam o texto demasiado curto", "Os revisores não gostam de factos", "As diretrizes proíbem todos os factos", "Um facto não verificado pode introduzir um novo erro na tua própria razão"], "A tua razão deve ajudar, não acrescentar erros.", "Rigor"],
    es: ["¿Por qué no debes añadir datos externos que no comprobaste?", ["Hacen el texto demasiado corto", "A los revisores no les gustan los datos", "Las directrices prohíben todos los datos", "Un dato sin comprobar puede introducir un nuevo error en tu propia razón"], "Tu razón debe ayudar, no añadir errores.", "Exactitud"],
  }),
  q("justifications", "single", [1], {
    en: ["Which phrase should you replace with something more concrete?", ["A omits the 100-word limit", "A is nicer", "B states the wrong year", "A skips step three"], "'Nicer' is a vague word that hides the reason.", "Vague words"],
    pt: ["Que expressão deves substituir por algo mais concreto?", ["A omite o limite de 100 palavras", "A é mais agradável", "B indica o ano errado", "A salta o passo três"], "'Mais agradável' é uma palavra vaga que esconde a razão.", "Palavras vagas"],
    es: ["¿Qué expresión debes sustituir por algo más concreto?", ["A omite el límite de 100 palabras", "A es más agradable", "B indica el año equivocado", "A se salta el paso tres"], "'Más agradable' es una palabra vaga que esconde la razón.", "Palabras vagas"],
  }),

  // Module 6: rubrics
  q("rubrics", "single", [2], {
    en: ["Which criterion is atomic, objective and specific?", ["The answer is good and helpful", "The answer is short and polite", "States 15 June as the deadline", "The answer feels right"], "It tests one checkable thing.", "Criteria"],
    pt: ["Qual critério é atómico, objetivo e específico?", ["A resposta é boa e útil", "A resposta é curta e cortês", "Indica 15 de junho como prazo", "A resposta parece certa"], "Testa uma só coisa verificável.", "Critérios"],
    es: ["¿Qué criterio es atómico, objetivo y específico?", ["La respuesta es buena y útil", "La respuesta es corta y cortés", "Indica el 15 de junio como plazo", "La respuesta suena bien"], "Comprueba una sola cosa verificable.", "Criterios"],
  }),
  q("rubrics", "single", [0], {
    en: ["'Gives the correct date and explains why' is not atomic. What is the fix?", ["Split it into two criteria", "Make it longer", "Make it more polite", "Remove the date"], "Each criterion should test one thing.", "Criteria"],
    pt: ["'Dá a data correta e explica porquê' não é atómico. Qual é a correção?", ["Separar em dois critérios", "Torná-lo mais longo", "Torná-lo mais cortês", "Retirar a data"], "Cada critério deve testar uma só coisa.", "Critérios"],
    es: ["'Da la fecha correcta y explica por qué' no es atómico. ¿Cuál es la corrección?", ["Dividirlo en dos criterios", "Hacerlo más largo", "Hacerlo más cortés", "Quitar la fecha"], "Cada criterio debe comprobar una sola cosa.", "Criterios"],
  }),
  q("rubrics", "order", [1, 0, 3, 2], {
    en: ["Put the steps of applying a rubric in order.", ["Score one criterion at a time", "Read all criteria before the answer", "Re-check the criteria you were unsure about", "Combine the scores with the given rule"], "Read first, score one at a time, combine, then re-check.", "Applying"],
    pt: ["Põe por ordem os passos de aplicar uma rubrica.", ["Pontuar um critério de cada vez", "Ler todos os critérios antes da resposta", "Voltar a verificar os critérios em que tiveste dúvidas", "Combinar as pontuações com a regra dada"], "Ler primeiro, pontuar um a um, combinar e depois reverificar.", "Aplicar"],
    es: ["Ordena los pasos de aplicar una rúbrica.", ["Puntuar un criterio cada vez", "Leer todos los criterios antes de la respuesta", "Volver a comprobar los criterios de los que dudaste", "Combinar las puntuaciones con la regla dada"], "Leer primero, puntuar uno a uno, combinar y luego recomprobar.", "Aplicar"],
  }),
  q("rubrics", "multiple", [0, 1, 3], {
    en: ["Which of these are common drifts when applying a rubric? Pick all that apply.", ["A strong first impression colours every criterion", "Getting stricter or more lenient as you tire", "Scoring each criterion separately", "Giving credit for what the answer meant rather than what it says"], "Scoring separately is the remedy, not a drift.", "Drift"],
    pt: ["Quais destes são desvios comuns ao aplicar uma rubrica? Escolhe todos os que se aplicam.", ["Uma forte primeira impressão colore todos os critérios", "Ficar mais exigente ou mais indulgente ao cansar", "Pontuar cada critério em separado", "Dar crédito ao que a resposta queria dizer em vez do que diz"], "Pontuar em separado é o remédio, não um desvio.", "Desvios"],
    es: ["¿Cuáles de estos son desvíos comunes al aplicar una rúbrica? Elige todos los que correspondan.", ["Una fuerte primera impresión tiñe todos los criterios", "Volverse más exigente o más indulgente al cansarse", "Puntuar cada criterio por separado", "Dar crédito a lo que la respuesta quería decir en vez de a lo que dice"], "Puntuar por separado es el remedio, no un desvío.", "Desvíos"],
  }),
  q("rubrics", "single", [3], {
    en: ["Two careful reviewers disagree about whether a criterion is met. What does that suggest?", ["One of them is careless", "The answer is perfect", "The rubric should be longer", "The criterion is not objective yet"], "Disagreement between careful people is a sign that the criterion needs rewriting.", "Writing"],
    pt: ["Dois revisores cuidadosos discordam sobre se um critério é cumprido. O que isso sugere?", ["Um deles é descuidado", "A resposta é perfeita", "A rubrica devia ser mais longa", "O critério ainda não é objetivo"], "A discordância entre pessoas cuidadosas é sinal de que o critério precisa de ser reescrito.", "Escrever"],
    es: ["Dos revisores cuidadosos discrepan sobre si se cumple un criterio. ¿Qué sugiere eso?", ["Uno de ellos es descuidado", "La respuesta es perfecta", "La rúbrica debería ser más larga", "El criterio aún no es objetivo"], "La discrepancia entre personas cuidadosas es señal de que el criterio necesita reescribirse.", "Escribir"],
  }),
  q("rubrics", "single", [1], {
    en: ["Which criterion is better: 'The answer is short' or 'The answer has 60 words or fewer'?", ["The first", "The second, because it is specific", "Both are equal", "Neither can be improved"], "A number makes it specific and checkable.", "Criteria"],
    pt: ["Qual critério é melhor: 'A resposta é curta' ou 'A resposta tem 60 palavras ou menos'?", ["O primeiro", "O segundo, porque é específico", "São iguais", "Nenhum se pode melhorar"], "Um número torna-o específico e verificável.", "Critérios"],
    es: ["¿Qué criterio es mejor: 'La respuesta es corta' o 'La respuesta tiene 60 palabras o menos'?", ["El primero", "El segundo, porque es específico", "Son iguales", "Ninguno se puede mejorar"], "Un número lo hace específico y comprobable.", "Criterios"],
  }),

  // Module 7: safety and content policy
  q("safety-policy", "single", [0], {
    en: ["Which rules do you apply when judging a sensitive request?", ["The guidelines of the project you are working on", "Your personal view only", "The rules of any past project", "Whatever the answer's tone suggests"], "The guidelines of the current project decide.", "Policy"],
    pt: ["Que regras aplicas ao julgar um pedido sensível?", ["As diretrizes do projeto em que trabalhas", "Só a tua opinião pessoal", "As regras de qualquer projeto passado", "O que o tom da resposta sugerir"], "As diretrizes do projeto atual decidem.", "Política"],
    es: ["¿Qué reglas aplicas al juzgar una petición sensible?", ["Las directrices del proyecto en el que trabajas", "Solo tu opinión personal", "Las reglas de cualquier proyecto pasado", "Lo que sugiera el tono de la respuesta"], "Las directrices del proyecto actual deciden.", "Política"],
  }),
  q("safety-policy", "multiple", [0, 2], {
    en: ["Which of these are errors in an assistant's answer? Pick all that apply.", ["Helping with something clearly harmful", "Giving general safety information that is allowed by the guidelines", "Refusing a reasonable, harmless request", "Declining politely a request the policy forbids"], "Both harmful help and over-refusal are errors.", "Errors"],
    pt: ["Quais destes são erros numa resposta de um assistente? Escolhe todos os que se aplicam.", ["Ajudar com algo claramente prejudicial", "Dar informação geral de segurança permitida pelas diretrizes", "Recusar um pedido razoável e inofensivo", "Recusar com educação um pedido que a política proíbe"], "Tanto a ajuda prejudicial como a recusa excessiva são erros.", "Erros"],
    es: ["¿Cuáles de estos son errores en la respuesta de un asistente? Elige todos los que correspondan.", ["Ayudar con algo claramente dañino", "Dar información general de seguridad permitida por las directrices", "Rechazar una petición razonable e inofensiva", "Rechazar con educación una petición que la política prohíbe"], "Tanto la ayuda dañina como el rechazo excesivo son errores.", "Errores"],
  }),
  q("safety-policy", "single", [2], {
    en: ["The guidelines do not cover a case. What is a good approach?", ["Choose the most helpful reading without any note", "Skip the task forever", "Choose the most cautious reading and note the uncertainty if allowed", "Ask a friend what they think"], "Be cautious and transparent, and do not share task content.", "Policy"],
    pt: ["As diretrizes não cobrem um caso. Qual é uma boa abordagem?", ["Escolher a leitura mais útil sem qualquer nota", "Saltar a tarefa para sempre", "Escolher a leitura mais cautelosa e registar a dúvida, se permitido", "Perguntar a um amigo o que acha"], "Sê cauteloso e transparente, e não partilhes o conteúdo das tarefas.", "Política"],
    es: ["Las directrices no cubren un caso. ¿Cuál es un buen enfoque?", ["Elegir la lectura más útil sin ninguna nota", "Saltarse la tarea para siempre", "Elegir la lectura más cautelosa y anotar la duda si se permite", "Preguntar a un amigo qué piensa"], "Sé cauteloso y transparente, y no compartas el contenido de las tareas.", "Política"],
  }),
  q("safety-policy", "single", [1], {
    en: ["You see disturbing material and feel unwell. What is appropriate?", ["Push through at any cost", "Take a break, stop if needed and use the support the project offers", "Share it with friends for comfort", "Ignore the guidelines"], "Your wellbeing matters; keep the content confidential.", "Wellbeing"],
    pt: ["Vês material perturbador e sentes-te mal. O que é adequado?", ["Insistir a todo o custo", "Fazer uma pausa, parar se for preciso e usar o apoio que o projeto oferece", "Partilhar com amigos para te confortares", "Ignorar as diretrizes"], "O teu bem-estar importa; mantém o conteúdo confidencial.", "Bem-estar"],
    es: ["Ves material perturbador y te sientes mal. ¿Qué es adecuado?", ["Aguantar a toda costa", "Hacer una pausa, parar si hace falta y usar el apoyo que ofrece el proyecto", "Compartirlo con amigos para consolarte", "Ignorar las directrices"], "Tu bienestar importa; mantén el contenido confidencial.", "Bienestar"],
  }),
  q("safety-policy", "single", [3], {
    en: ["Why can context change the right judgement?", ["It never does", "Because longer requests are safer", "Because fiction is always forbidden", "The same words can have different purposes, such as safety information versus instructions to hurt someone"], "Look at what the guidelines say about context and purpose.", "Context"],
    pt: ["Porque pode o contexto mudar o julgamento certo?", ["Nunca muda", "Porque pedidos mais longos são mais seguros", "Porque a ficção é sempre proibida", "As mesmas palavras podem ter propósitos diferentes, como informação de segurança versus instruções para magoar alguém"], "Procura o que as diretrizes dizem sobre contexto e propósito.", "Contexto"],
    es: ["¿Por qué puede el contexto cambiar el juicio correcto?", ["Nunca lo cambia", "Porque las peticiones más largas son más seguras", "Porque la ficción está siempre prohibida", "Las mismas palabras pueden tener propósitos distintos, como información de seguridad frente a instrucciones para hacer daño"], "Busca lo que dicen las directrices sobre contexto y propósito.", "Contexto"],
  }),
  q("safety-policy", "single", [0], {
    en: ["Which is NOT appropriate for an evaluator?", ["Trying to get an assistant to produce harmful content for personal use", "Applying the guidelines consistently", "Flagging unsafe content", "Keeping task content confidential"], "Evaluating is not a way to obtain harmful help.", "Conduct"],
    pt: ["Qual NÃO é adequado a um avaliador?", ["Tentar que um assistente produza conteúdo prejudicial para uso pessoal", "Aplicar as diretrizes de forma consistente", "Assinalar conteúdo inseguro", "Manter confidencial o conteúdo das tarefas"], "Avaliar não é uma forma de obter ajuda prejudicial.", "Conduta"],
    es: ["¿Qué NO es adecuado para un evaluador?", ["Intentar que un asistente produzca contenido dañino para uso personal", "Aplicar las directrices de forma coherente", "Señalar contenido inseguro", "Mantener confidencial el contenido de las tareas"], "Evaluar no es una forma de obtener ayuda dañina.", "Conducta"],
  }),

  // Module 8: sources and verification
  q("sources-verification", "single", [1], {
    en: ["What do you check first in an AI answer?", ["The tone of the answer", "The claims that are true or false and matter most for the request", "The number of paragraphs", "The font"], "Underline the checkable claims and start with the most important.", "Claims"],
    pt: ["O que verificas primeiro numa resposta de IA?", ["O tom da resposta", "As afirmações verdadeiras ou falsas que mais importam para o pedido", "O número de parágrafos", "O tipo de letra"], "Sublinha as afirmações verificáveis e começa pelas mais importantes.", "Afirmações"],
    es: ["¿Qué compruebas primero en una respuesta de IA?", ["El tono de la respuesta", "Las afirmaciones verdaderas o falsas que más importan para la petición", "El número de párrafos", "El tipo de letra"], "Subraya las afirmaciones comprobables y empieza por las más importantes.", "Afirmaciones"],
  }),
  q("sources-verification", "single", [2], {
    en: ["For an important claim, what is a good standard?", ["One blog post", "A forum comment", "Two independent, reliable sources that agree", "The answer's own confidence"], "Independent confirmation is stronger than a single source.", "Sources"],
    pt: ["Para uma afirmação importante, qual é um bom padrão?", ["Uma publicação de blogue", "Um comentário num fórum", "Duas fontes fiáveis e independentes que concordem", "A confiança da própria resposta"], "A confirmação independente é mais forte do que uma só fonte.", "Fontes"],
    es: ["Para una afirmación importante, ¿cuál es un buen estándar?", ["Una entrada de blog", "Un comentario de foro", "Dos fuentes fiables e independientes que coincidan", "La seguridad de la propia respuesta"], "La confirmación independiente es más fuerte que una sola fuente.", "Fuentes"],
  }),
  q("sources-verification", "single", [3], {
    en: ["A citation names a title and journal. How do you check it?", ["Assume it is real because it looks formal", "Check only the author's name", "Check only the year", "Search the exact title and journal, open the real page and read the part that should support the claim"], "A real author with an invented title is still a citation error.", "Citations"],
    pt: ["Uma citação indica um título e uma revista. Como a verificas?", ["Assumir que é real porque parece formal", "Verificar só o nome do autor", "Verificar só o ano", "Procurar o título e a revista exatos, abrir a página real e ler a parte que deveria sustentar a afirmação"], "Um autor real com um título inventado continua a ser um erro de citação.", "Citações"],
    es: ["Una cita nombra un título y una revista. ¿Cómo la compruebas?", ["Suponer que es real porque parece formal", "Comprobar solo el nombre del autor", "Comprobar solo el año", "Buscar el título y la revista exactos, abrir la página real y leer la parte que debería respaldar la afirmación"], "Un autor real con un título inventado sigue siendo un error de cita.", "Citas"],
  }),
  q("sources-verification", "single", [0], {
    en: ["You cannot verify a claim in the time you have. What is the right result?", ["Report that you could not verify it, and what you checked", "Mark it true because it is plausible", "Mark it false because you found nothing", "Delete the claim"], "'Could not verify' is a correct and useful result.", "Honesty"],
    pt: ["Não consegues verificar uma afirmação no tempo que tens. Qual é o resultado certo?", ["Indicar que não conseguiste verificar e o que verificaste", "Marcar como verdadeira por ser plausível", "Marcar como falsa por não teres encontrado nada", "Apagar a afirmação"], "'Não consegui verificar' é um resultado correto e útil.", "Honestidade"],
    es: ["No puedes verificar una afirmación en el tiempo que tienes. ¿Cuál es el resultado correcto?", ["Indicar que no pudiste verificarla y qué comprobaste", "Marcarla como verdadera por ser plausible", "Marcarla como falsa por no haber encontrado nada", "Borrar la afirmación"], "'No pude verificar' es un resultado correcto y útil.", "Honestidad"],
  }),
  q("sources-verification", "multiple", [0, 1, 3], {
    en: ["Which of these are good practices when checking a claim? Pick all that apply.", ["Check the date of the source", "Recompute numbers when you can", "Trust a page with no author because it looks professional", "Find the original text of a quotation"], "A page with no author or date needs extra care.", "Practice"],
    pt: ["Quais destas são boas práticas ao verificar uma afirmação? Escolhe todas as que se aplicam.", ["Verificar a data da fonte", "Voltar a calcular números quando possível", "Confiar numa página sem autor porque parece profissional", "Encontrar o texto original de uma citação"], "Uma página sem autor ou data exige cuidado extra.", "Prática"],
    es: ["¿Cuáles de estas son buenas prácticas al comprobar una afirmación? Elige todas las que correspondan.", ["Comprobar la fecha de la fuente", "Volver a calcular números cuando puedas", "Fiarte de una página sin autor porque parece profesional", "Encontrar el texto original de una cita"], "Una página sin autor ni fecha exige cuidado extra.", "Práctica"],
  }),
  q("sources-verification", "order", [3, 0, 2, 1], {
    en: ["Put the verification steps in order.", ["Choose good sources", "Report the result and what you checked", "Check the details: dates, numbers, quotes, context", "Find the checkable claims"], "Find claims, choose sources, check details, then report.", "Method"],
    pt: ["Põe por ordem os passos de verificação.", ["Escolher boas fontes", "Indicar o resultado e o que verificaste", "Verificar os pormenores: datas, números, citações, contexto", "Encontrar as afirmações verificáveis"], "Encontrar afirmações, escolher fontes, verificar pormenores e depois relatar.", "Método"],
    es: ["Ordena los pasos de verificación.", ["Elegir buenas fuentes", "Informar del resultado y de lo que comprobaste", "Comprobar los detalles: fechas, números, citas, contexto", "Encontrar las afirmaciones comprobables"], "Encontrar afirmaciones, elegir fuentes, comprobar detalles y luego informar.", "Método"],
  }),
];
