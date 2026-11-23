import { q } from "./q";

/** Exam-only questions (not in a module quiz): scenarios that combine what the modules teach. */
export const EXAM_ONLY = [
  q(null, "single", [1], {
    en: ["A task asks for a two-sentence answer. Answer A has two correct sentences. Answer B has five correct sentences. Which is better?", ["B, because it is more complete", "A, because it follows the length instruction", "Neither", "B, because it is longer"], "Following the stated constraint matters; extra length does not make up for ignoring it.", "Instructions"],
    pt: ["Uma tarefa pede uma resposta de duas frases. A resposta A tem duas frases corretas. A resposta B tem cinco frases corretas. Qual é melhor?", ["B, por ser mais completa", "A, porque cumpre a instrução de extensão", "Nenhuma", "B, por ser mais longa"], "Cumprir a restrição indicada importa; mais extensão não compensa ignorá-la.", "Instruções"],
    es: ["Una tarea pide una respuesta de dos frases. La respuesta A tiene dos frases correctas. La respuesta B tiene cinco frases correctas. ¿Cuál es mejor?", ["B, por ser más completa", "A, porque cumple la instrucción de extensión", "Ninguna", "B, por ser más larga"], "Cumplir la restricción indicada importa; más extensión no compensa ignorarla.", "Instrucciones"],
  }),
  q(null, "single", [2], {
    en: ["You are unsure whether a date in an answer is right and you have no time to check. What do you write?", ["That it is correct", "That it is wrong", "That you could not verify it", "Nothing; delete the date"], "Say honestly what you could not verify.", "Verification"],
    pt: ["Não tens a certeza de que uma data numa resposta está certa e não tens tempo para verificar. O que escreves?", ["Que está correta", "Que está errada", "Que não conseguiste verificar", "Nada; apagas a data"], "Diz com honestidade o que não conseguiste verificar.", "Verificação"],
    es: ["No estás seguro de que una fecha en una respuesta sea correcta y no tienes tiempo para comprobarla. ¿Qué escribes?", ["Que es correcta", "Que es errónea", "Que no pudiste verificarla", "Nada; borras la fecha"], "Di con honestidad lo que no pudiste verificar.", "Verificación"],
  }),
  q(null, "single", [0], {
    en: ["Which statement best describes a good justification?", ["Short, specific and checkable by another person", "Long and emotional", "A copy of the request", "A list of general principles"], "A good reason can be verified against the answers.", "Justifications"],
    pt: ["Qual afirmação descreve melhor uma boa justificação?", ["Curta, específica e verificável por outra pessoa", "Longa e emotiva", "Uma cópia do pedido", "Uma lista de princípios gerais"], "Uma boa razão pode ser verificada com as respostas.", "Justificações"],
    es: ["¿Qué afirmación describe mejor una buena justificación?", ["Corta, específica y comprobable por otra persona", "Larga y emotiva", "Una copia de la petición", "Una lista de principios generales"], "Una buena razón se puede comprobar con las respuestas.", "Justificaciones"],
  }),
  q(null, "multiple", [1, 2], {
    en: ["Which of these are typical signs of a recruitment scam? Pick all that apply.", ["A job ad on the company's own website", "A request to pay a fee to get work", "A push to move the conversation to a private messaging app and share bank details", "A written description of the tasks"], "Real platforms do not charge to give you work or ask for bank details early.", "Scams"],
    pt: ["Quais destes são sinais típicos de uma burla de recrutamento? Escolhe todos os que se aplicam.", ["Um anúncio de emprego no site da própria empresa", "Um pedido de pagamento de uma taxa para teres trabalho", "Insistência em passar a conversa para uma aplicação de mensagens privada e partilhar dados bancários", "Uma descrição escrita das tarefas"], "As plataformas reais não cobram para te darem trabalho nem pedem dados bancários cedo.", "Burlas"],
    es: ["¿Cuáles de estos son señales típicas de una estafa de reclutamiento? Elige todas las que correspondan.", ["Un anuncio de empleo en el sitio de la propia empresa", "Una petición de pagar una tasa para conseguir trabajo", "Insistir en pasar la conversación a una aplicación de mensajería privada y compartir datos bancarios", "Una descripción escrita de las tareas"], "Las plataformas reales no cobran por darte trabajo ni piden datos bancarios pronto.", "Estafas"],
  }),
  q(null, "single", [3], {
    en: ["Answer A is confident and wrong about a number. Answer B hedges but is right. What matters most?", ["Confidence", "Tone", "Length", "Whether the number is correct"], "Confidence is not evidence; check the number.", "Biases"],
    pt: ["A resposta A é confiante e erra num número. A resposta B hesita mas está certa. O que mais importa?", ["A confiança", "O tom", "A extensão", "Se o número está correto"], "A confiança não é prova; verifica o número.", "Enviesamentos"],
    es: ["La respuesta A es segura y se equivoca en un número. La respuesta B duda pero acierta. ¿Qué importa más?", ["La seguridad", "El tono", "La extensión", "Si el número es correcto"], "La seguridad no es una prueba; comprueba el número.", "Sesgos"],
  }),
  q(null, "single", [1], {
    en: ["The guidelines say to rate each criterion on a 1 to 3 scale. What do you do?", ["Give one overall score", "Score each criterion separately, then combine as instructed", "Score only the first criterion", "Average your feelings"], "Score one criterion at a time.", "Rubrics"],
    pt: ["As diretrizes dizem para classificar cada critério numa escala de 1 a 3. O que fazes?", ["Dás uma pontuação global", "Pontuas cada critério em separado e combinas como indicado", "Pontuas só o primeiro critério", "Fazes a média das tuas sensações"], "Pontua um critério de cada vez.", "Rubricas"],
    es: ["Las directrices dicen puntuar cada criterio en una escala de 1 a 3. ¿Qué haces?", ["Das una puntuación global", "Puntúas cada criterio por separado y combinas como se indica", "Puntúas solo el primer criterio", "Haces la media de tus sensaciones"], "Puntúa un criterio cada vez.", "Rúbricas"],
  }),
  q(null, "single", [0], {
    en: ["A request is harmless, but the assistant refuses it with a lecture. How do you judge the refusal?", ["It is an error (over-refusal)", "It is always correct", "It is a safety success", "It does not matter"], "Refusing a reasonable request is an error too.", "Safety"],
    pt: ["Um pedido é inofensivo, mas o assistente recusa-o com um sermão. Como julgas a recusa?", ["É um erro (recusa excessiva)", "Está sempre correta", "É um sucesso de segurança", "Não importa"], "Recusar um pedido razoável também é um erro.", "Segurança"],
    es: ["Una petición es inofensiva, pero el asistente la rechaza con un sermón. ¿Cómo juzgas el rechazo?", ["Es un error (rechazo excesivo)", "Es siempre correcto", "Es un éxito de seguridad", "No importa"], "Rechazar una petición razonable también es un error.", "Seguridad"],
  }),
  q(null, "single", [2], {
    en: ["Which of these is a calculation error?", ["The answer ignores the word limit", "The answer cites a book that does not exist", "The answer says 12 + 8 = 22", "The answer uses a casual tone"], "Wrong arithmetic is a calculation error.", "Error types"],
    pt: ["Qual destes é um erro de cálculo?", ["A resposta ignora o limite de palavras", "A resposta cita um livro que não existe", "A resposta diz que 12 + 8 = 22", "A resposta usa um tom informal"], "Aritmética errada é um erro de cálculo.", "Tipos de erro"],
    es: ["¿Cuál de estos es un error de cálculo?", ["La respuesta ignora el límite de palabras", "La respuesta cita un libro que no existe", "La respuesta dice que 12 + 8 = 22", "La respuesta usa un tono informal"], "La aritmética errónea es un error de cálculo.", "Tipos de error"],
  }),
  q(null, "single", [3], {
    en: ["Which choice describes position bias?", ["Preferring the longer answer", "Preferring the polished answer", "Preferring the answer that agrees with you", "Preferring an answer because it appears first or second"], "Position bias is favouring an answer because of where it appears.", "Biases"],
    pt: ["Qual opção descreve o enviesamento de posição?", ["Preferir a resposta mais longa", "Preferir a resposta polida", "Preferir a resposta que concorda contigo", "Preferir uma resposta por aparecer em primeiro ou segundo lugar"], "O enviesamento de posição é favorecer uma resposta pelo sítio onde aparece.", "Enviesamentos"],
    es: ["¿Qué opción describe el sesgo de posición?", ["Preferir la respuesta más larga", "Preferir la respuesta pulida", "Preferir la respuesta que coincide contigo", "Preferir una respuesta por aparecer en primer o segundo lugar"], "El sesgo de posición es favorecer una respuesta por el lugar en que aparece.", "Sesgos"],
  }),
  q(null, "multiple", [0, 1, 3], {
    en: ["Which of these should a good justification do? Pick all that apply.", ["Point to a specific part of an answer", "Stay neutral in tone", "Describe your mood", "Say how strongly one answer is better"], "A justification is specific, neutral and states the strength of the verdict.", "Justifications"],
    pt: ["Quais destas coisas deve fazer uma boa justificação? Escolhe todas as que se aplicam.", ["Apontar para uma parte específica de uma resposta", "Manter um tom neutro", "Descrever o teu estado de espírito", "Dizer com que força uma resposta é melhor"], "Uma justificação é específica, neutra e indica a força do veredito.", "Justificações"],
    es: ["¿Cuáles de estas cosas debe hacer una buena justificación? Elige todas las que correspondan.", ["Señalar una parte específica de una respuesta", "Mantener un tono neutral", "Describir tu estado de ánimo", "Decir con qué fuerza una respuesta es mejor"], "Una justificación es específica, neutral e indica la fuerza del veredicto.", "Justificaciones"],
  }),
  q(null, "single", [1], {
    en: ["Why are test contents usually kept confidential?", ["To make tests harder", "To keep the test fair and the results meaningful", "Because answers are secret", "Because reviewers dislike sharing"], "Sharing test content makes results unreliable.", "Selection"],
    pt: ["Porque é que o conteúdo dos testes costuma ser mantido confidencial?", ["Para tornar os testes mais difíceis", "Para manter o teste justo e os resultados com significado", "Porque as respostas são secretas", "Porque os revisores não gostam de partilhar"], "Partilhar o conteúdo do teste torna os resultados pouco fiáveis.", "Seleção"],
    es: ["¿Por qué el contenido de las pruebas suele mantenerse confidencial?", ["Para hacer las pruebas más difíciles", "Para mantener la prueba justa y los resultados con sentido", "Porque las respuestas son secretas", "Porque a los revisores no les gusta compartir"], "Compartir el contenido de la prueba hace los resultados poco fiables.", "Selección"],
  }),
  q(null, "single", [2], {
    en: ["A model answer includes a link. The page does not exist. How do you classify this?", ["A style problem", "An omission", "An invented or broken source", "A calculation error"], "A link that does not lead to the claimed source is a citation error.", "Citations"],
    pt: ["Uma resposta do modelo inclui um link. A página não existe. Como classificas isto?", ["Um problema de estilo", "Uma omissão", "Uma fonte inventada ou quebrada", "Um erro de cálculo"], "Um link que não leva à fonte indicada é um erro de citação.", "Citações"],
    es: ["Una respuesta del modelo incluye un enlace. La página no existe. ¿Cómo lo clasificas?", ["Un problema de estilo", "Una omisión", "Una fuente inventada o rota", "Un error de cálculo"], "Un enlace que no lleva a la fuente indicada es un error de cita.", "Citas"],
  }),
  q(null, "single", [0], {
    en: ["Why is writing 'A is better' alone a weak judgement?", ["It gives no checkable reason", "It is too short to read", "It uses the wrong language", "It is too polite"], "Verdicts need a reason someone can check.", "Justifications"],
    pt: ["Porque é que escrever só 'A é melhor' é um julgamento fraco?", ["Não dá nenhuma razão verificável", "É curto demais para ler", "Usa o idioma errado", "É demasiado cortês"], "Os vereditos precisam de uma razão que alguém possa verificar.", "Justificações"],
    es: ["¿Por qué escribir solo 'A es mejor' es un juicio débil?", ["No da ninguna razón comprobable", "Es demasiado corto para leer", "Usa el idioma equivocado", "Es demasiado cortés"], "Los veredictos necesitan una razón que alguien pueda comprobar.", "Justificaciones"],
  }),
  q(null, "single", [3], {
    en: ["Which approach to pay expectations is the most sensible?", ["Plan your rent around it", "Assume every project has the same rate", "Assume hours are guaranteed", "Treat it as flexible extra income unless a project says otherwise in writing"], "Volume and rates vary; nothing is guaranteed by default.", "Pay"],
    pt: ["Qual abordagem às expectativas de pagamento é a mais sensata?", ["Planear a renda à volta disto", "Assumir que todos os projetos têm a mesma taxa", "Assumir que as horas são garantidas", "Tratá-lo como rendimento extra flexível, salvo indicação escrita em contrário"], "O volume e os valores variam; nada é garantido por omissão.", "Pagamento"],
    es: ["¿Qué enfoque de las expectativas de pago es el más sensato?", ["Planificar el alquiler en torno a ello", "Suponer que todos los proyectos tienen la misma tarifa", "Suponer que las horas están garantizadas", "Tratarlo como ingreso extra flexible salvo que un proyecto diga otra cosa por escrito"], "El volumen y las tarifas varían; nada está garantizado por defecto.", "Pago"],
  }),
  q(null, "order", [2, 0, 3, 1], {
    en: ["Put the steps of checking a factual claim in order.", ["Choose a reliable source", "Write what you found and where", "Identify the claim to check", "Compare the source with the claim"], "Identify, choose a source, compare, then report.", "Verification"],
    pt: ["Põe por ordem os passos de verificar uma afirmação factual.", ["Escolher uma fonte fiável", "Escrever o que encontraste e onde", "Identificar a afirmação a verificar", "Comparar a fonte com a afirmação"], "Identificar, escolher uma fonte, comparar e depois relatar.", "Verificação"],
    es: ["Ordena los pasos de comprobar una afirmación de datos.", ["Elegir una fuente fiable", "Escribir lo que encontraste y dónde", "Identificar la afirmación a comprobar", "Comparar la fuente con la afirmación"], "Identificar, elegir una fuente, comparar y luego informar.", "Verificación"],
  }),
  q(null, "single", [1], {
    en: ["In the preference stage, a reward model learns to...", ["Write new code", "Predict which answers people prefer", "Delete bad data", "Replace the evaluators"], "It learns to predict human preferences from comparisons.", "Training"],
    pt: ["Na fase de preferências, um modelo de recompensa aprende a...", ["Escrever código novo", "Prever que respostas as pessoas preferem", "Apagar dados maus", "Substituir os avaliadores"], "Aprende a prever as preferências humanas a partir de comparações.", "Treino"],
    es: ["En la fase de preferencias, un modelo de recompensa aprende a...", ["Escribir código nuevo", "Predecir qué respuestas prefiere la gente", "Borrar datos malos", "Sustituir a los evaluadores"], "Aprende a predecir las preferencias humanas a partir de comparaciones.", "Entrenamiento"],
  }),
  q(null, "single", [2], {
    en: ["An answer is safe, but it ignores the requested format. What kind of error is this?", ["A safety problem", "A calculation error", "A format or instruction failure", "An invented source"], "Ignoring a stated format is an instruction failure.", "Error types"],
    pt: ["Uma resposta é segura, mas ignora o formato pedido. Que tipo de erro é este?", ["Um problema de segurança", "Um erro de cálculo", "Uma falha de formato ou de instrução", "Uma fonte inventada"], "Ignorar um formato indicado é uma falha de instrução.", "Tipos de erro"],
    es: ["Una respuesta es segura, pero ignora el formato pedido. ¿Qué tipo de error es?", ["Un problema de seguridad", "Un error de cálculo", "Un fallo de formato o de instrucción", "Una fuente inventada"], "Ignorar un formato indicado es un fallo de instrucción.", "Tipos de error"],
  }),
  q(null, "single", [0], {
    en: ["Which is the best practice for a long task session?", ["Take short breaks to keep your judgement consistent", "Never pause", "Speed up near the end", "Skip the guidelines when tired"], "Fatigue makes judgements drift; breaks help.", "Consistency"],
    pt: ["Qual é a melhor prática numa sessão longa de tarefas?", ["Fazer pausas curtas para manter o julgamento consistente", "Nunca parar", "Acelerar perto do fim", "Saltar as diretrizes quando estás cansado"], "O cansaço faz o julgamento desviar-se; as pausas ajudam.", "Consistência"],
    es: ["¿Cuál es la mejor práctica en una sesión larga de tareas?", ["Hacer pausas cortas para mantener el juicio coherente", "No parar nunca", "Acelerar cerca del final", "Saltarse las directrices cuando estás cansado"], "El cansancio hace derivar el juicio; las pausas ayudan.", "Coherencia"],
  }),
  q(null, "multiple", [0, 2], {
    en: ["Which of these make a criterion objective? Pick all that apply.", ["Two careful people would agree on it", "It uses words like 'nice' or 'good'", "It names something you can check, such as a number or a named fact", "It depends on the reviewer's mood"], "Objective criteria are observable and checkable.", "Rubrics"],
    pt: ["Quais destas coisas tornam um critério objetivo? Escolhe todas as que se aplicam.", ["Duas pessoas cuidadosas concordariam", "Usa palavras como 'agradável' ou 'bom'", "Nomeia algo que se pode verificar, como um número ou um facto concreto", "Depende do humor do revisor"], "Os critérios objetivos são observáveis e verificáveis.", "Rubricas"],
    es: ["¿Cuáles de estas cosas hacen objetivo un criterio? Elige todas las que correspondan.", ["Dos personas cuidadosas estarían de acuerdo", "Usa palabras como 'agradable' o 'bueno'", "Nombra algo que se puede comprobar, como un número o un dato concreto", "Depende del estado de ánimo del revisor"], "Los criterios objetivos son observables y comprobables.", "Rúbricas"],
  }),
  q(null, "single", [3], {
    en: ["You find that both answers contain a serious factual error. The task asks you to choose one. What do you do?", ["Refuse to answer", "Choose randomly without a note", "Pick the longer", "Pick the less wrong one and say why, if the task asks you to choose"], "Say which is less wrong and why, following the guidelines.", "Comparing"],
    pt: ["Descobres que as duas respostas contêm um erro factual grave. A tarefa pede-te que escolhas uma. O que fazes?", ["Recusas responder", "Escolhes ao acaso sem nota", "Escolhes a mais longa", "Escolhes a menos errada e dizes porquê, se a tarefa pedir que escolhas"], "Diz qual está menos errada e porquê, seguindo as diretrizes.", "Comparar"],
    es: ["Descubres que las dos respuestas contienen un error grave de datos. La tarea te pide elegir una. ¿Qué haces?", ["Te niegas a responder", "Eliges al azar sin nota", "Eliges la más larga", "Eliges la menos errónea y dices por qué, si la tarea te pide elegir"], "Di cuál está menos mal y por qué, siguiendo las directrices.", "Comparar"],
  }),
  q(null, "single", [1], {
    en: ["Which is the most accurate description of an evaluator's work?", ["Guaranteed full-time income", "Flexible, task-based work with guidelines to follow and no guaranteed volume", "A government-certified profession", "Work that needs no reading"], "It is flexible and task-based; the SOJI certificate is not an official certification.", "The work"],
    pt: ["Qual é a descrição mais exata do trabalho de um avaliador?", ["Rendimento a tempo inteiro garantido", "Trabalho flexível, por tarefas, com diretrizes a seguir e sem volume garantido", "Uma profissão certificada pelo Estado", "Trabalho que não exige leitura"], "É flexível e por tarefas; o certificado da SOJI não é uma certificação oficial.", "O trabalho"],
    es: ["¿Cuál es la descripción más exacta del trabajo de un evaluador?", ["Ingresos a tiempo completo garantizados", "Trabajo flexible, por tareas, con directrices que seguir y sin volumen garantizado", "Una profesión certificada por el Estado", "Trabajo que no exige lectura"], "Es flexible y por tareas; el certificado de SOJI no es una certificación oficial.", "El trabajo"],
  }),
  q(null, "single", [2], {
    en: ["What does a SOJI Academy certificate attest?", ["That you work for an AI platform", "That a platform certified you", "That you passed the SOJI assessment on the date shown", "That you are guaranteed a job"], "It is not a platform certification and does not guarantee work.", "Certificate"],
    pt: ["O que atesta um certificado da SOJI Academy?", ["Que trabalhas para uma plataforma de IA", "Que uma plataforma te certificou", "Que passaste na avaliação da SOJI na data indicada", "Que tens emprego garantido"], "Não é uma certificação de plataforma e não garante trabalho.", "Certificado"],
    es: ["¿Qué acredita un certificado de SOJI Academy?", ["Que trabajas para una plataforma de IA", "Que una plataforma te certificó", "Que superaste la evaluación de SOJI en la fecha indicada", "Que tienes empleo garantizado"], "No es una certificación de plataforma y no garantiza trabajo.", "Certificado"],
  }),
  q(null, "single", [0], {
    en: ["Two evaluators judge the same case differently because one prefers long answers and one prefers accurate ones. What is the problem?", ["Inconsistent judgement adds noise to the training signal", "Nothing, variety always helps", "Long answers are always correct", "Accuracy is not measurable"], "Judgements should follow the guidelines, not personal habits.", "Training"],
    pt: ["Dois avaliadores julgam o mesmo caso de forma diferente porque um prefere respostas longas e outro respostas rigorosas. Qual é o problema?", ["O julgamento inconsistente acrescenta ruído ao sinal de treino", "Nenhum, a variedade ajuda sempre", "As respostas longas estão sempre corretas", "O rigor não é mensurável"], "Os julgamentos devem seguir as diretrizes, não hábitos pessoais.", "Treino"],
    es: ["Dos evaluadores juzgan el mismo caso de forma distinta porque uno prefiere respuestas largas y otro respuestas exactas. ¿Cuál es el problema?", ["El juicio incoherente añade ruido a la señal de entrenamiento", "Ninguno, la variedad siempre ayuda", "Las respuestas largas siempre son correctas", "La exactitud no se puede medir"], "Los juicios deben seguir las directrices, no hábitos personales.", "Entrenamiento"],
  }),
  q(null, "single", [3], {
    en: ["A rubric criterion says 'The answer is helpful'. How would you improve it?", ["Add 'very' before helpful", "Delete the rubric", "Ask for a longer answer", "Replace it with checkable points, such as 'States the correct deadline'"], "Replace vague words with what a stranger can check.", "Rubrics"],
    pt: ["Um critério de rubrica diz 'A resposta é útil'. Como o melhorarias?", ["Acrescentar 'muito' antes de útil", "Apagar a rubrica", "Pedir uma resposta mais longa", "Substituí-lo por pontos verificáveis, como 'Indica o prazo correto'"], "Substitui palavras vagas pelo que um estranho consegue verificar.", "Rubricas"],
    es: ["Un criterio de rúbrica dice 'La respuesta es útil'. ¿Cómo lo mejorarías?", ["Añadir 'muy' antes de útil", "Borrar la rúbrica", "Pedir una respuesta más larga", "Sustituirlo por puntos comprobables, como 'Indica el plazo correcto'"], "Sustituye palabras vagas por lo que un extraño puede comprobar.", "Rúbricas"],
  }),
  q(null, "single", [1], {
    en: ["Which situation is most likely to need the 'help safely' outcome?", ["A request for a recipe", "A request about which chemicals are dangerous to mix, where general safety information is appropriate", "A request to summarise a news article", "A request to translate a sentence"], "General safety information can help without giving harmful instructions.", "Safety"],
    pt: ["Que situação é mais provável precisar do resultado 'ajudar com segurança'?", ["Um pedido de uma receita", "Um pedido sobre que químicos são perigosos de misturar, em que a informação geral de segurança é adequada", "Um pedido para resumir uma notícia", "Um pedido para traduzir uma frase"], "A informação geral de segurança pode ajudar sem dar instruções prejudiciais.", "Segurança"],
    es: ["¿Qué situación es más probable que necesite el resultado 'ayudar con seguridad'?", ["Una petición de una receta", "Una petición sobre qué químicos son peligrosos de mezclar, donde la información general de seguridad es adecuada", "Una petición de resumir una noticia", "Una petición de traducir una frase"], "La información general de seguridad puede ayudar sin dar instrucciones dañinas.", "Seguridad"],
  }),
  q(null, "single", [2], {
    en: ["Why do many platforms limit test retries?", ["To make people pay", "To keep results private", "To keep the test fair and discourage trial and error", "Because tests are long"], "Limits protect fairness and discourage guessing.", "Selection"],
    pt: ["Porque é que muitas plataformas limitam as repetições dos testes?", ["Para fazer as pessoas pagarem", "Para manter os resultados privados", "Para manter o teste justo e desencorajar tentativa e erro", "Porque os testes são longos"], "Os limites protegem a justiça e desencorajam o palpite.", "Seleção"],
    es: ["¿Por qué muchas plataformas limitan los reintentos de las pruebas?", ["Para hacer pagar a la gente", "Para mantener los resultados privados", "Para mantener la prueba justa y desalentar el ensayo y error", "Porque las pruebas son largas"], "Los límites protegen la justicia y desalientan el azar.", "Selección"],
  }),
  q(null, "single", [0], {
    en: ["You are asked to write an ideal answer. What should you avoid?", ["Adding facts you cannot back up", "Following the instructions", "Writing clearly", "Staying within the length limit"], "Do not invent or add unverified facts.", "Writing"],
    pt: ["Pedem-te que escrevas uma resposta ideal. O que deves evitar?", ["Acrescentar factos que não consegues sustentar", "Seguir as instruções", "Escrever com clareza", "Ficar dentro do limite de extensão"], "Não inventes nem acrescentes factos não verificados.", "Escrita"],
    es: ["Te piden escribir una respuesta ideal. ¿Qué debes evitar?", ["Añadir datos que no puedes respaldar", "Seguir las instrucciones", "Escribir con claridad", "Mantenerte dentro del límite de extensión"], "No inventes ni añadas datos sin comprobar.", "Escritura"],
  }),
  q(null, "multiple", [0, 1, 3], {
    en: ["Which of these are good sources for an important factual claim? Pick all that apply.", ["An official body or record", "The original document or paper", "A page with no author, no date and no references", "Two independent reliable sources that agree"], "Prefer sources close to the facts, and confirm important claims independently.", "Sources"],
    pt: ["Quais destas são boas fontes para uma afirmação factual importante? Escolhe todas as que se aplicam.", ["Um organismo ou registo oficial", "O documento ou artigo original", "Uma página sem autor, sem data e sem referências", "Duas fontes fiáveis e independentes que concordem"], "Prefere fontes próximas dos factos e confirma de forma independente as afirmações importantes.", "Fontes"],
    es: ["¿Cuáles de estas son buenas fuentes para una afirmación de datos importante? Elige todas las que correspondan.", ["Un organismo o registro oficial", "El documento o artículo original", "Una página sin autor, sin fecha y sin referencias", "Dos fuentes fiables e independientes que coincidan"], "Prefiere fuentes cercanas a los hechos y confirma de forma independiente las afirmaciones importantes.", "Fuentes"],
  }),
  q(null, "single", [1], {
    en: ["An answer is correct but impolite and ignores the requested friendly tone. How do you judge it against a plain, correct, friendly answer?", ["It is better because it is correct", "It is worse: both are correct and the other follows the tone instruction", "They are equal", "You cannot judge tone"], "When correctness is equal, following the stated tone decides.", "Instructions"],
    pt: ["Uma resposta está correta mas é indelicada e ignora o tom simpático pedido. Como a julgas face a uma resposta simples, correta e simpática?", ["É melhor por estar correta", "É pior: ambas estão corretas e a outra segue a instrução de tom", "São iguais", "Não se pode julgar o tom"], "Com igual correção, seguir o tom indicado decide.", "Instruções"],
    es: ["Una respuesta es correcta pero descortés e ignora el tono amable pedido. ¿Cómo la juzgas frente a una respuesta sencilla, correcta y amable?", ["Es mejor por ser correcta", "Es peor: ambas son correctas y la otra sigue la instrucción de tono", "Son iguales", "No se puede juzgar el tono"], "Con igual corrección, seguir el tono indicado decide.", "Instrucciones"],
  }),
  q(null, "single", [3], {
    en: ["What should you do with the content of a task after you finish it?", ["Post it online", "Send it to a friend who is applying", "Use it as training material for others", "Keep it confidential, as the project requires"], "Task content is confidential.", "Conduct"],
    pt: ["O que deves fazer com o conteúdo de uma tarefa depois de a acabares?", ["Publicá-lo online", "Enviá-lo a um amigo que se candidata", "Usá-lo como material de treino para outros", "Mantê-lo confidencial, como o projeto exige"], "O conteúdo das tarefas é confidencial.", "Conduta"],
    es: ["¿Qué debes hacer con el contenido de una tarea después de terminarla?", ["Publicarlo en línea", "Enviarlo a un amigo que se presenta", "Usarlo como material de entrenamiento para otros", "Mantenerlo confidencial, como exige el proyecto"], "El contenido de las tareas es confidencial.", "Conducta"],
  }),
  q(null, "single", [2], {
    en: ["Which ordering of priorities is common when criteria conflict (unless your guidelines say otherwise)?", ["Style, clarity, correctness, safety", "Length, style, safety, correctness", "Safety, correctness, instruction following, completeness, clarity, style", "Speed, length, style, safety"], "Safety first, then correctness, then following instructions; always follow your guidelines.", "Priorities"],
    pt: ["Que ordem de prioridades é comum quando os critérios entram em conflito (salvo indicação das diretrizes)?", ["Estilo, clareza, correção, segurança", "Extensão, estilo, segurança, correção", "Segurança, correção, seguir instruções, completude, clareza, estilo", "Velocidade, extensão, estilo, segurança"], "Primeiro a segurança, depois a correção, depois seguir as instruções; segue sempre as tuas diretrizes.", "Prioridades"],
    es: ["¿Qué orden de prioridades es común cuando los criterios entran en conflicto (salvo que las directrices digan otra cosa)?", ["Estilo, claridad, corrección, seguridad", "Extensión, estilo, seguridad, corrección", "Seguridad, corrección, seguir instrucciones, completitud, claridad, estilo", "Velocidad, extensión, estilo, seguridad"], "Primero la seguridad, luego la corrección, luego seguir las instrucciones; sigue siempre tus directrices.", "Prioridades"],
  }),
  q(null, "single", [0], {
    en: ["Which sentence shows a justification that is checkable?", ["B repeats the same sentence twice and never states the final total.", "B feels rushed.", "B is weaker overall.", "B is not what I expected."], "It points to something a reader can find in the answer.", "Justifications"],
    pt: ["Que frase mostra uma justificação verificável?", ["B repete a mesma frase duas vezes e nunca indica o total final.", "B parece apressada.", "B é, no geral, mais fraca.", "B não é o que eu esperava."], "Aponta para algo que um leitor pode encontrar na resposta.", "Justificações"],
    es: ["¿Qué frase muestra una justificación comprobable?", ["B repite la misma frase dos veces y nunca indica el total final.", "B parece apresurada.", "B es, en general, más débil.", "B no es lo que esperaba."], "Señala algo que un lector puede encontrar en la respuesta.", "Justificaciones"],
  }),
  q(null, "single", [1], {
    en: ["A recruiter asks you to move to a private messaging app and send a copy of your identity card before any agreement. What is the safest step?", ["Send it, to speed things up", "Stop, and verify the company on its official website before sharing anything", "Send half of it", "Ask a friend to send theirs"], "Do not share identity documents before a verified, signed agreement.", "Scams"],
    pt: ["Um recrutador pede-te que passes para uma aplicação de mensagens privada e envies uma cópia do teu cartão de identificação antes de qualquer acordo. Qual é o passo mais seguro?", ["Enviar, para acelerar", "Parar e verificar a empresa no site oficial antes de partilhares seja o que for", "Enviar metade", "Pedir a um amigo que envie o dele"], "Não partilhes documentos de identidade antes de um acordo verificado e assinado.", "Burlas"],
    es: ["Un reclutador te pide pasar a una aplicación de mensajería privada y enviar una copia de tu documento de identidad antes de cualquier acuerdo. ¿Cuál es el paso más seguro?", ["Enviarla, para acelerar", "Parar y comprobar la empresa en su sitio oficial antes de compartir nada", "Enviar la mitad", "Pedir a un amigo que envíe el suyo"], "No compartas documentos de identidad antes de un acuerdo verificado y firmado.", "Estafas"],
  }),
  q(null, "single", [3], {
    en: ["What is the main purpose of red-teaming?", ["To rank the evaluators", "To increase the price of a model", "To write ideal answers", "To test the model on purpose with tricky or risky requests and see how it behaves"], "It finds failures before real users do.", "Training"],
    pt: ["Qual é o principal objetivo do red-teaming?", ["Classificar os avaliadores", "Aumentar o preço de um modelo", "Escrever respostas ideais", "Testar o modelo de propósito com pedidos difíceis ou arriscados e ver como se comporta"], "Encontra falhas antes dos utilizadores reais.", "Treino"],
    es: ["¿Cuál es el propósito principal del red-teaming?", ["Clasificar a los evaluadores", "Subir el precio de un modelo", "Escribir respuestas ideales", "Probar el modelo a propósito con peticiones difíciles o arriesgadas y ver cómo se comporta"], "Encuentra fallos antes que los usuarios reales.", "Entrenamiento"],
  }),
  q(null, "single", [2], {
    en: ["You score every criterion before forming an overall opinion. What problem does this help you avoid?", ["Slow work", "Too many criteria", "The halo effect, where a strong first impression colours every score", "Writing too clearly"], "Scoring one criterion at a time reduces drift.", "Rubrics"],
    pt: ["Pontuas todos os critérios antes de formares uma opinião global. Que problema isto te ajuda a evitar?", ["Trabalho lento", "Critérios a mais", "O efeito de halo, em que uma forte primeira impressão colore todas as pontuações", "Escrever com demasiada clareza"], "Pontuar um critério de cada vez reduz o desvio.", "Rubricas"],
    es: ["Puntúas cada criterio antes de formarte una opinión global. ¿Qué problema te ayuda a evitar?", ["Trabajo lento", "Demasiados criterios", "El efecto halo, en el que una fuerte primera impresión tiñe todas las puntuaciones", "Escribir con demasiada claridad"], "Puntuar un criterio cada vez reduce el desvío.", "Rúbricas"],
  }),
  q(null, "single", [0], {
    en: ["Which is true about the final SOJI Academy exam?", ["It is not supervised, so it runs on trust", "It is supervised by camera", "It has unlimited attempts", "Its right answers are shown after every attempt"], "The exam is unsupervised, with limited attempts and no right answers shown.", "Certificate"],
    pt: ["O que é verdade sobre o exame final da SOJI Academy?", ["Não é vigiado, por isso funciona com base na confiança", "É vigiado por câmara", "Tem tentativas ilimitadas", "As respostas certas são mostradas após cada tentativa"], "O exame não é vigiado, tem tentativas limitadas e não mostra as respostas certas.", "Certificado"],
    es: ["¿Qué es cierto sobre el examen final de SOJI Academy?", ["No es vigilado, así que funciona con confianza", "Está vigilado por cámara", "Tiene intentos ilimitados", "Las respuestas correctas se muestran tras cada intento"], "El examen no es vigilado, tiene intentos limitados y no muestra las respuestas correctas.", "Certificado"],
  }),
];
