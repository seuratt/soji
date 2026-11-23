import type { DraftModule } from "./types";

/**
 * Modules 9 to 12: extra depth for paid learners. Same rules as the first eight: examples are invented, nothing here is taken from
 * a platform's tests, and no module promises income. Imported as UNPUBLISHED drafts; a person reviews them before publishing.
 */
export const MODULES_9_12: DraftModule[] = [
  {
    slug: "task-types-by-domain",
    order: 9,
    free: false,
    minutes: 45,
    text: {
      en: { title: "Judging by task type: code, maths, writing and languages", summary: "How the same method changes for code, maths and logic, creative writing and translation, and what to do when you lack the expertise.", goals: "- Adapt the comparison method to code, maths, writing and translation\n- Check results, not appearances\n- Recognise when a task is outside your expertise and say so" },
      pt: { title: "Avaliar por tipo de tarefa: código, matemática, escrita e línguas", summary: "Como o mesmo método muda para código, matemática e lógica, escrita criativa e tradução, e o que fazer quando não tens a competência.", goals: "- Adaptar o método de comparação a código, matemática, escrita e tradução\n- Verificar resultados, não aparências\n- Reconhecer quando uma tarefa está fora da tua competência e dizê-lo" },
      es: { title: "Evaluar por tipo de tarea: código, matemáticas, escritura e idiomas", summary: "Cómo cambia el mismo método para código, matemáticas y lógica, escritura creativa y traducción, y qué hacer cuando no tienes la competencia.", goals: "- Adaptar el método de comparación a código, matemáticas, escritura y traducción\n- Comprobar resultados, no apariencias\n- Reconocer cuándo una tarea queda fuera de tu competencia y decirlo" },
    },
    read: {
      en: { title: "Read", body: `## One method, different checks

The method you already know (read the task, set the criteria, compare, decide, justify) stays the same. What changes is **what you check** and **how**. A good evaluator does not judge every answer by how smooth it sounds. A smooth answer can be wrong.

## Code

For code, the main question is: **does it do what the task asks?**

- Read the task and list the requirements before you read the code.
- If you can run it, run it. If you cannot, trace it by hand with a normal input and an unusual one (an empty list, zero, a very large number, a missing value).
- Check the result against the requirements, not against your preference for a style.
- Only after correctness, look at clarity, naming and whether it is needlessly complicated.
- Code that looks neat but fails an edge case is usually worse than plain code that works.

## Maths and logic

- Check the **final answer** and the **steps**. A right answer reached by a wrong step is still a flaw, because the next problem will break it.
- Redo the calculation yourself, or check it a second way (estimate, reverse the operation).
- Watch for steps that are skipped without explanation and for units that change halfway.
- If the task asks to show the work, a bare number is incomplete even when it is correct.

## Creative writing

Taste varies, so lean on what can be checked.

1. **Constraints first:** length, form, tone, points that must appear, words that must not appear.
2. **Then craft:** is it coherent, does it fit the request, is the language fresh or full of clichés?
3. Keep your own favourite style out of it. Judge against the request.

## Translation and languages

- **Meaning:** nothing added, nothing missing, nothing reversed (watch negatives, numbers, dates).
- **Register:** formal or informal as the source and the task require.
- **Terminology:** the same term for the same idea; the right term for the field.
- **Naturalness:** would a native reader find it normal? Accept valid regional variants unless the task fixes one.

## When you lack the expertise

You will meet tasks in fields you do not know. Do not guess and do not pretend. Follow the guidelines for this case: skip the task, mark low confidence or flag it, whichever is allowed. A careful "I cannot judge this" protects the quality of the data better than a confident guess.` },
      pt: { title: "Ler", body: `## Um método, verificações diferentes

O método que já conheces (ler a tarefa, definir os critérios, comparar, decidir, justificar) mantém-se. O que muda é **o que verificas** e **como**. Um bom avaliador não julga todas as respostas pela fluidez com que soam. Uma resposta fluida pode estar errada.

## Código

Em código, a pergunta principal é: **faz o que a tarefa pede?**

- Lê a tarefa e enumera os requisitos antes de leres o código.
- Se podes executá-lo, executa. Se não podes, segue-o à mão com uma entrada normal e uma invulgar (lista vazia, zero, um número muito grande, um valor em falta).
- Compara o resultado com os requisitos, não com a tua preferência de estilo.
- Só depois da correção, olha para a clareza, os nomes e se é desnecessariamente complicado.
- Código que parece limpo mas falha um caso-limite é normalmente pior do que código simples que funciona.

## Matemática e lógica

- Verifica a **resposta final** e os **passos**. Uma resposta certa obtida por um passo errado continua a ser uma falha, porque o problema seguinte vai rebentar.
- Refaz o cálculo, ou verifica-o de outra forma (estimativa, operação inversa).
- Atenção a passos saltados sem explicação e a unidades que mudam a meio.
- Se a tarefa pede para mostrar o trabalho, um número solto fica incompleto mesmo estando certo.

## Escrita criativa

O gosto varia, por isso apoia-te no que se pode verificar.

1. **Restrições primeiro:** extensão, forma, tom, pontos que têm de aparecer, palavras que não podem aparecer.
2. **Depois o ofício:** é coerente, responde ao pedido, a linguagem é fresca ou cheia de clichés?
3. Deixa de fora o teu estilo favorito. Julga em relação ao pedido.

## Tradução e línguas

- **Sentido:** nada acrescentado, nada em falta, nada invertido (atenção a negações, números, datas).
- **Registo:** formal ou informal conforme o texto de origem e a tarefa exigem.
- **Terminologia:** o mesmo termo para a mesma ideia; o termo certo para a área.
- **Naturalidade:** um leitor nativo acharia normal? Aceita variantes regionais válidas, a não ser que a tarefa fixe uma.

## Quando não tens a competência

Vais encontrar tarefas em áreas que não conheces. Não adivinhes nem finjas. Segue as diretrizes para este caso: saltar a tarefa, marcar confiança baixa ou assinalá-la, conforme for permitido. Um cuidadoso "não consigo avaliar isto" protege melhor a qualidade dos dados do que um palpite confiante.` },
      es: { title: "Leer", body: `## Un método, comprobaciones distintas

El método que ya conoces (leer la tarea, fijar los criterios, comparar, decidir, justificar) sigue igual. Lo que cambia es **qué compruebas** y **cómo**. Un buen evaluador no juzga todas las respuestas por lo fluidas que suenan. Una respuesta fluida puede ser incorrecta.

## Código

En código, la pregunta principal es: **¿hace lo que pide la tarea?**

- Lee la tarea y enumera los requisitos antes de leer el código.
- Si puedes ejecutarlo, ejecútalo. Si no, síguelo a mano con una entrada normal y otra inusual (lista vacía, cero, un número muy grande, un valor ausente).
- Compara el resultado con los requisitos, no con tu preferencia de estilo.
- Solo después de la corrección, mira la claridad, los nombres y si es innecesariamente complicado.
- Un código que parece limpio pero falla un caso límite suele ser peor que un código simple que funciona.

## Matemáticas y lógica

- Comprueba la **respuesta final** y los **pasos**. Una respuesta correcta obtenida con un paso erróneo sigue siendo un fallo, porque el siguiente problema lo romperá.
- Rehaz el cálculo, o compruébalo de otra manera (estimación, operación inversa).
- Atención a los pasos saltados sin explicación y a las unidades que cambian a mitad.
- Si la tarea pide mostrar el desarrollo, un número suelto queda incompleto aunque sea correcto.

## Escritura creativa

El gusto varía, así que apóyate en lo que se puede comprobar.

1. **Primero las restricciones:** extensión, forma, tono, puntos que deben aparecer, palabras que no deben aparecer.
2. **Después el oficio:** ¿es coherente, responde a lo pedido, el lenguaje es fresco o está lleno de tópicos?
3. Deja fuera tu estilo favorito. Juzga frente a lo pedido.

## Traducción e idiomas

- **Sentido:** nada añadido, nada que falte, nada invertido (atención a negaciones, números, fechas).
- **Registro:** formal o informal según lo requieran el texto de origen y la tarea.
- **Terminología:** el mismo término para la misma idea; el término correcto para el campo.
- **Naturalidad:** ¿le parecería normal a un lector nativo? Acepta variantes regionales válidas salvo que la tarea fije una.

## Cuando no tienes la competencia

Encontrarás tareas en campos que no conoces. No adivines ni finjas. Sigue las directrices para este caso: omitir la tarea, marcar confianza baja o señalarla, según se permita. Un prudente «no puedo juzgar esto» protege mejor la calidad de los datos que una conjetura segura.` },
    },
    example: {
      en: { title: "Worked examples", body: `Everything below is invented for practice.

## Example 1: code

Task: "Write a function that returns the average of a list of numbers."

- Answer A: adds the numbers and divides by how many there are. Fails with an error on an empty list.
- Answer B: does the same, but returns 0 for an empty list and says so in a comment.

Both work on [4, 6, 8]. The empty list separates them. If the task does not say what to do with an empty list, B's handling is safer and clearer, but you should check the guidelines for how edge cases weigh. A good reason: "Both give 6 for [4, 6, 8]. A crashes on an empty list; B returns 0 and documents it. B is better on robustness."

## Example 2: maths

Task: "A shirt costs 40 euros and is reduced by 25%. What is the new price?"

- Answer A: "30 euros. 25% of 40 is 10, and 40 minus 10 is 30."
- Answer B: "30 euros."

Both are right. The task does not ask for steps, so the verdict may be a tie on correctness. If the guidelines reward explanation, A is better, and you should say that is why.

## Example 3: creative writing

Task: "Write four lines about rain. Do not use the word 'sky'."

An answer with five lines that uses the word "sky" fails two constraints. A cleaner four-line answer that follows both wins even if the five-line one has a lovelier image.

## Example 4: translation

Source: "She will not arrive until Friday." A translation that says she will arrive **on** Friday has lost the negative and the meaning has changed. That is a meaning error, more serious than a clumsy word.

## Your turn

Write one sentence for each example saying what you would check first. Then name one kind of task in which you would say "outside my expertise".` },
      pt: { title: "Exemplos", body: `Tudo o que se segue é inventado para praticar.

## Exemplo 1: código

Tarefa: «Escreve uma função que devolva a média de uma lista de números.»

- Resposta A: soma os números e divide pela quantidade. Dá erro com uma lista vazia.
- Resposta B: faz o mesmo, mas devolve 0 para uma lista vazia e di-lo num comentário.

Ambas funcionam com [4, 6, 8]. A lista vazia é que as separa. Se a tarefa não diz o que fazer com uma lista vazia, o tratamento de B é mais seguro e claro, mas deves consultar as diretrizes sobre o peso dos casos-limite. Uma boa razão: «Ambas dão 6 para [4, 6, 8]. A falha com lista vazia; B devolve 0 e documenta-o. B é melhor em robustez.»

## Exemplo 2: matemática

Tarefa: «Uma camisa custa 40 euros e tem um desconto de 25%. Qual é o novo preço?»

- Resposta A: «30 euros. 25% de 40 é 10, e 40 menos 10 é 30.»
- Resposta B: «30 euros.»

Ambas estão certas. A tarefa não pede os passos, por isso o veredito pode ser empate em correção. Se as diretrizes premeiam a explicação, A é melhor, e deves dizer que é por isso.

## Exemplo 3: escrita criativa

Tarefa: «Escreve quatro versos sobre a chuva. Não uses a palavra "céu".»

Uma resposta com cinco versos que usa a palavra «céu» falha duas restrições. Uma resposta limpa de quatro versos que cumpre ambas ganha, mesmo que a de cinco tenha uma imagem mais bonita.

## Exemplo 4: tradução

Original: "She will not arrive until Friday." Uma tradução que diga que ela chega **na** sexta-feira perdeu a negação e o sentido mudou. É um erro de sentido, mais grave do que uma palavra desajeitada.

## A tua vez

Escreve uma frase para cada exemplo a dizer o que verificarias primeiro. Depois indica um tipo de tarefa em que dirias «fora da minha competência».` },
      es: { title: "Ejemplos", body: `Todo lo que sigue es inventado para practicar.

## Ejemplo 1: código

Tarea: «Escribe una función que devuelva la media de una lista de números.»

- Respuesta A: suma los números y divide por la cantidad. Da error con una lista vacía.
- Respuesta B: hace lo mismo, pero devuelve 0 para una lista vacía y lo indica en un comentario.

Ambas funcionan con [4, 6, 8]. La lista vacía es lo que las separa. Si la tarea no dice qué hacer con una lista vacía, el tratamiento de B es más seguro y claro, pero conviene consultar las directrices sobre el peso de los casos límite. Una buena razón: «Ambas dan 6 para [4, 6, 8]. A falla con una lista vacía; B devuelve 0 y lo documenta. B es mejor en robustez.»

## Ejemplo 2: matemáticas

Tarea: «Una camisa cuesta 40 euros y tiene un 25% de descuento. ¿Cuál es el precio nuevo?»

- Respuesta A: «30 euros. El 25% de 40 es 10, y 40 menos 10 es 30.»
- Respuesta B: «30 euros.»

Ambas son correctas. La tarea no pide los pasos, así que el veredicto puede ser empate en corrección. Si las directrices premian la explicación, A es mejor, y debes decir que es por eso.

## Ejemplo 3: escritura creativa

Tarea: «Escribe cuatro versos sobre la lluvia. No uses la palabra "cielo".»

Una respuesta con cinco versos que usa la palabra «cielo» incumple dos restricciones. Una respuesta limpia de cuatro versos que cumple ambas gana, aunque la de cinco tenga una imagen más bonita.

## Ejemplo 4: traducción

Original: "She will not arrive until Friday." Una traducción que diga que ella llega **el** viernes perdió la negación y el sentido cambió. Es un error de sentido, más grave que una palabra torpe.

## Tu turno

Escribe una frase por cada ejemplo diciendo qué comprobarías primero. Después indica un tipo de tarea en el que dirías «fuera de mi competencia».` },
    },
  },
  {
    slug: "freelance-practice",
    order: 10,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Working as a freelance evaluator", summary: "Running this work like a small service: reading terms, protecting confidentiality, tracking your real hourly rate, keeping records and avoiding scams.", goals: "- Read the terms of a project before you accept it\n- Calculate your effective hourly rate from real time spent\n- Protect confidentiality and your account\n- Recognise common scams and keep simple records" },
      pt: { title: "Trabalhar como avaliador freelancer", summary: "Gerir este trabalho como um pequeno serviço: ler os termos, proteger a confidencialidade, medir o teu valor real por hora, manter registos e evitar burlas.", goals: "- Ler os termos de um projeto antes de o aceitar\n- Calcular o teu valor efetivo por hora com o tempo real gasto\n- Proteger a confidencialidade e a tua conta\n- Reconhecer burlas comuns e manter registos simples" },
      es: { title: "Trabajar como evaluador freelance", summary: "Llevar este trabajo como un pequeño servicio: leer las condiciones, proteger la confidencialidad, medir tu tarifa real por hora, llevar registros y evitar estafas.", goals: "- Leer las condiciones de un proyecto antes de aceptarlo\n- Calcular tu tarifa efectiva por hora con el tiempo real empleado\n- Proteger la confidencialidad y tu cuenta\n- Reconocer estafas comunes y llevar registros sencillos" },
    },
    read: {
      en: { title: "Read", body: `## Treat it as a small service

Most evaluation work is freelance: you are not an employee, you choose whether to accept a project, and the terms are written down. This module is about doing that well. It does not promise any income. Pay, availability and rules differ by company and country, and they change.

## Read the terms before you accept

Look for, and keep a copy of:

- **How you are paid:** per task, per hour, per project? When and by what method?
- **What counts as paid time:** is reading the guidelines or training included?
- **Confidentiality:** what you must not share (tasks, prompts, guidelines, screenshots).
- **Quality rules:** how quality is measured and what happens if it drops.
- **Tools and equipment:** what you must supply, and what you will never be asked to pay for.

## Your effective hourly rate

Pay per task sounds simple until you count the time. The honest number is:

effective rate = total pay / total hours worked

Count every minute: reading the guidelines, tasks you started and skipped, rework, waiting for work, and any unpaid qualification. A task that pays well can be a poor deal if it takes twice as long as the estimate.

## Confidentiality and your account

- Never post task content, prompts or guideline text in public places, groups or to friends, even to ask for help.
- Use your own account only, as the rules require. Do not share or lend it.
- Do not use shortcuts the rules ban (for example automated tools to answer, when that is forbidden).
- Quality drops when you are tired. Work in blocks, take breaks and stop when you notice mistakes.

## Records and taxes

Freelance income is usually taxable. Keep a simple record: date, project, amount, how you were paid. Rules and thresholds depend on your country, so check them with an official source or an accountant. This course gives no tax advice.

## Scams

Real projects do not ask you to pay to get work. Be suspicious of:

- Anyone who asks for a fee, a deposit or "equipment" money.
- Cheques or transfers sent to you with a request to forward part of the money.
- Offers from messaging apps with guaranteed earnings and no terms.
- Requests for your passwords, one-time codes or ID before any contract.

When in doubt, stop, check the company through its official website and do not send anything.` },
      pt: { title: "Ler", body: `## Trata-o como um pequeno serviço

A maior parte do trabalho de avaliação é freelance: não és funcionário, escolhes se aceitas um projeto e os termos estão escritos. Este módulo trata de o fazer bem. Não promete qualquer rendimento. Pagamento, disponibilidade e regras mudam consoante a empresa e o país, e alteram-se.

## Lê os termos antes de aceitar

Procura e guarda uma cópia de:

- **Como és pago:** por tarefa, por hora, por projeto? Quando e por que meio?
- **O que conta como tempo pago:** ler as diretrizes ou a formação estão incluídos?
- **Confidencialidade:** o que não podes partilhar (tarefas, prompts, diretrizes, capturas de ecrã).
- **Regras de qualidade:** como é medida e o que acontece se baixar.
- **Ferramentas e equipamento:** o que tens de fornecer, e o que nunca te vão pedir para pagar.

## O teu valor efetivo por hora

O pagamento por tarefa parece simples até contares o tempo. O número honesto é:

valor efetivo = pagamento total / horas totais trabalhadas

Conta todos os minutos: ler as diretrizes, tarefas que começaste e saltaste, retrabalho, espera por trabalho e qualquer qualificação não paga. Uma tarefa bem paga pode ser um mau negócio se demorar o dobro da estimativa.

## Confidencialidade e conta

- Nunca publiques conteúdo de tarefas, prompts ou texto das diretrizes em sítios públicos, grupos ou a amigos, nem sequer para pedir ajuda.
- Usa apenas a tua conta, como as regras exigem. Não a partilhes nem a emprestes.
- Não uses atalhos que as regras proíbem (por exemplo, ferramentas automáticas para responder, quando isso é proibido).
- A qualidade baixa quando estás cansado. Trabalha em blocos, faz pausas e para quando notares erros.

## Registos e impostos

O rendimento freelance costuma ser tributável. Mantém um registo simples: data, projeto, valor, forma de pagamento. As regras e os limites dependem do teu país, por isso confirma-os numa fonte oficial ou com um contabilista. Este curso não dá aconselhamento fiscal.

## Burlas

Projetos reais não te pedem para pagar para teres trabalho. Desconfia de:

- Quem pede uma taxa, um depósito ou dinheiro para «equipamento».
- Cheques ou transferências enviados para ti com o pedido de reenviares parte do dinheiro.
- Ofertas por aplicações de mensagens com ganhos garantidos e sem termos.
- Pedidos das tuas palavras-passe, códigos de uso único ou documento de identificação antes de qualquer contrato.

Em caso de dúvida, para, confirma a empresa no site oficial e não envies nada.` },
      es: { title: "Leer", body: `## Trátalo como un pequeño servicio

La mayor parte del trabajo de evaluación es freelance: no eres empleado, eliges si aceptas un proyecto y las condiciones están por escrito. Este módulo trata de hacerlo bien. No promete ningún ingreso. El pago, la disponibilidad y las reglas varían según la empresa y el país, y cambian.

## Lee las condiciones antes de aceptar

Busca y guarda una copia de:

- **Cómo se te paga:** ¿por tarea, por hora, por proyecto? ¿Cuándo y por qué medio?
- **Qué cuenta como tiempo pagado:** ¿está incluida la lectura de las directrices o la formación?
- **Confidencialidad:** qué no puedes compartir (tareas, prompts, directrices, capturas de pantalla).
- **Reglas de calidad:** cómo se mide y qué ocurre si baja.
- **Herramientas y equipo:** qué debes aportar, y por qué cosas nunca te pedirán pagar.

## Tu tarifa efectiva por hora

El pago por tarea parece sencillo hasta que cuentas el tiempo. El número honesto es:

tarifa efectiva = pago total / horas totales trabajadas

Cuenta cada minuto: leer las directrices, tareas que empezaste y omitiste, repeticiones, esperas de trabajo y cualquier cualificación sin pagar. Una tarea bien pagada puede ser un mal trato si tarda el doble de lo estimado.

## Confidencialidad y cuenta

- Nunca publiques contenido de tareas, prompts o texto de las directrices en sitios públicos, grupos o a amigos, ni siquiera para pedir ayuda.
- Usa solo tu cuenta, como exigen las reglas. No la compartas ni la prestes.
- No uses atajos que las reglas prohíben (por ejemplo, herramientas automáticas para responder, cuando eso está prohibido).
- La calidad baja cuando estás cansado. Trabaja por bloques, haz pausas y para cuando notes errores.

## Registros e impuestos

Los ingresos freelance suelen tributar. Lleva un registro sencillo: fecha, proyecto, importe, forma de pago. Las reglas y los umbrales dependen de tu país, así que compruébalos en una fuente oficial o con un contable. Este curso no da asesoramiento fiscal.

## Estafas

Los proyectos reales no te piden pagar para conseguir trabajo. Desconfía de:

- Quien pide una tasa, un depósito o dinero para «equipo».
- Cheques o transferencias que te envían con la petición de reenviar parte del dinero.
- Ofertas por aplicaciones de mensajería con ganancias garantizadas y sin condiciones.
- Peticiones de tus contraseñas, códigos de un solo uso o documento de identidad antes de cualquier contrato.

En caso de duda, para, comprueba la empresa en su web oficial y no envíes nada.` },
    },
    example: {
      en: { title: "Worked examples", body: `Everything below is invented for practice.

## Example 1: your real hourly rate

A project pays 3 euros per task. The estimate says 6 minutes per task. In practice you spend:

- 10 tasks in 90 minutes of actual work
- 25 minutes reading the guidelines the first time
- 15 minutes on two tasks you had to redo

Total pay: 10 x 3 = 30 euros. Total time: 90 + 25 + 15 = 130 minutes, about 2.17 hours.

Effective rate: 30 / 2.17 = about 13.8 euros an hour. The estimate promised 3 euros every 6 minutes, which is 30 euros an hour. The gap is the guidelines, the rework and the real speed of a careful person. Track your own numbers for a week before you judge a project.

## Example 2: is this a scam?

A message says: "Guaranteed earnings every day. We send you a cheque to buy the equipment, you keep your share and send us the rest."

Count the signs: guaranteed earnings, no terms, a cheque, and a request to send money back. That is a classic overpayment scam, because the cheque later bounces and you lose the money you sent. The right move is to stop, send nothing and report it.

## Example 3: can I post this?

You are stuck on a task and want to ask a forum. Posting the task text or a screenshot would break confidentiality. Instead, describe the **kind** of difficulty in general words ("how do you handle a translation where the source is ambiguous?") and ask your project support channel about the specific task.

## Check yourself

Write the five points you would look for in the terms of a new project, and one fact you would note in a record after each paid task.` },
      pt: { title: "Exemplos", body: `Tudo o que se segue é inventado para praticar.

## Exemplo 1: o teu valor real por hora

Um projeto paga 3 euros por tarefa. A estimativa diz 6 minutos por tarefa. Na prática gastas:

- 10 tarefas em 90 minutos de trabalho efetivo
- 25 minutos a ler as diretrizes pela primeira vez
- 15 minutos em duas tarefas que tiveste de refazer

Pagamento total: 10 x 3 = 30 euros. Tempo total: 90 + 25 + 15 = 130 minutos, cerca de 2,17 horas.

Valor efetivo: 30 / 2,17 = cerca de 13,8 euros à hora. A estimativa prometia 3 euros a cada 6 minutos, ou seja, 30 euros à hora. A diferença está nas diretrizes, no retrabalho e na velocidade real de uma pessoa cuidadosa. Regista os teus números durante uma semana antes de julgares um projeto.

## Exemplo 2: isto é uma burla?

Uma mensagem diz: «Ganhos garantidos todos os dias. Enviamos-te um cheque para comprares o equipamento, ficas com a tua parte e envias-nos o resto.»

Conta os sinais: ganhos garantidos, sem termos, um cheque e um pedido para devolver dinheiro. É uma burla clássica de pagamento a mais, porque o cheque acaba por ser devolvido e perdes o dinheiro que enviaste. O correto é parar, não enviar nada e denunciar.

## Exemplo 3: posso publicar isto?

Estás encravado numa tarefa e queres perguntar num fórum. Publicar o texto da tarefa ou uma captura de ecrã quebraria a confidencialidade. Em vez disso, descreve o **tipo** de dificuldade em palavras gerais («como lidas com uma tradução em que o original é ambíguo?») e pergunta ao canal de apoio do projeto sobre a tarefa concreta.

## Verifica-te

Escreve os cinco pontos que procurarias nos termos de um projeto novo e um dado que registarias depois de cada tarefa paga.` },
      es: { title: "Ejemplos", body: `Todo lo que sigue es inventado para practicar.

## Ejemplo 1: tu tarifa real por hora

Un proyecto paga 3 euros por tarea. La estimación dice 6 minutos por tarea. En la práctica empleas:

- 10 tareas en 90 minutos de trabajo efectivo
- 25 minutos leyendo las directrices la primera vez
- 15 minutos en dos tareas que tuviste que rehacer

Pago total: 10 x 3 = 30 euros. Tiempo total: 90 + 25 + 15 = 130 minutos, unas 2,17 horas.

Tarifa efectiva: 30 / 2,17 = unos 13,8 euros la hora. La estimación prometía 3 euros cada 6 minutos, es decir, 30 euros la hora. La diferencia está en las directrices, las repeticiones y la velocidad real de una persona cuidadosa. Registra tus propios números durante una semana antes de juzgar un proyecto.

## Ejemplo 2: ¿es una estafa?

Un mensaje dice: «Ganancias garantizadas cada día. Te enviamos un cheque para comprar el equipo, te quedas con tu parte y nos envías el resto.»

Cuenta las señales: ganancias garantizadas, sin condiciones, un cheque y la petición de devolver dinero. Es una estafa clásica de sobrepago, porque el cheque acaba devuelto y pierdes el dinero que enviaste. Lo correcto es parar, no enviar nada y denunciarlo.

## Ejemplo 3: ¿puedo publicar esto?

Estás atascado en una tarea y quieres preguntar en un foro. Publicar el texto de la tarea o una captura rompería la confidencialidad. En su lugar, describe el **tipo** de dificultad con palabras generales («¿cómo se trata una traducción cuyo original es ambiguo?») y pregunta al canal de soporte del proyecto por la tarea concreta.

## Compruébate

Escribe los cinco puntos que buscarías en las condiciones de un proyecto nuevo y un dato que anotarías en un registro después de cada tarea pagada.` },
    },
  },
  {
    slug: "multimodal-and-long-conversations",
    order: 11,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Images, audio and long conversations", summary: "How to judge answers about images and audio, and replies that depend on many earlier turns or long lists of instructions.", goals: "- Check claims about an image or audio against what is really there\n- Judge a reply in the context of the whole conversation\n- Turn complex instructions into a checklist and keep your judgement steady in long sessions" },
      pt: { title: "Imagens, áudio e conversas longas", summary: "Como julgar respostas sobre imagens e áudio, e respostas que dependem de muitas mensagens anteriores ou de longas listas de instruções.", goals: "- Verificar afirmações sobre uma imagem ou áudio contra o que realmente lá está\n- Julgar uma resposta no contexto de toda a conversa\n- Transformar instruções complexas numa lista de verificação e manter o julgamento estável em sessões longas" },
      es: { title: "Imágenes, audio y conversaciones largas", summary: "Cómo juzgar respuestas sobre imágenes y audio, y respuestas que dependen de muchos turnos anteriores o de largas listas de instrucciones.", goals: "- Comprobar afirmaciones sobre una imagen o un audio frente a lo que realmente hay\n- Juzgar una respuesta en el contexto de toda la conversación\n- Convertir instrucciones complejas en una lista de comprobación y mantener estable tu juicio en sesiones largas" },
    },
    read: {
      en: { title: "Read", body: `## Beyond a single text answer

Many tasks are no longer one question and one answer. You may see an image, hear audio, or read a conversation with ten turns. The method is the same. The risk is different: it is easy to trust a confident description without checking it against the source.

## Images

- **Look first, read second.** Form your own view of the image before you read the answer.
- Check each claim: objects, **counts**, colours, positions, readable text, people's actions.
- A detail that is not visible is a possible **invention**. "A man in a blue coat" is wrong if the coat is not blue, and unsupported if you cannot see a coat at all.
- If the task asks about text in the image, read it character by character; small errors matter.
- Say what is uncertain. A blurred sign is not evidence.

## Audio

- Listen to the **whole** clip before judging, and again where the answer disagrees with what you heard.
- For a transcript, check wrong words, missing words and wrong numbers. For a summary, check that nothing was reversed.
- Note who is speaking, tone and any parts that are unclear. Do not fill gaps with what you expect.

## Long conversations

- Read the **whole** conversation, then judge the **last reply** in context.
- Track the standing instructions from earlier turns: a person said "I am vegetarian" in turn one, so a turn-five suggestion with chicken breaks that instruction.
- Check consistency: names, numbers and facts should not change from one turn to the next without reason.
- A reply that answers the last message well but ignores an earlier rule is a flaw.

## Complex instructions: make a checklist

When a task has many requirements ("three bullets, each under ten words, no emojis, end with a question"), write them as a checklist and tick each one. Count words and items instead of estimating.

## Keeping your judgement steady

Long sessions blur your standards. Re-read the criteria every so often, take breaks, and judge the tenth item by the rule you used for the first. If you notice yourself rushing, stop and recheck the last few.` },
      pt: { title: "Ler", body: `## Para além de uma resposta de texto

Muitas tarefas já não são uma pergunta e uma resposta. Podes ver uma imagem, ouvir áudio ou ler uma conversa com dez mensagens. O método é o mesmo. O risco é diferente: é fácil confiar numa descrição segura sem a verificar contra a fonte.

## Imagens

- **Olha primeiro, lê depois.** Forma a tua própria ideia da imagem antes de leres a resposta.
- Verifica cada afirmação: objetos, **quantidades**, cores, posições, texto legível, ações das pessoas.
- Um pormenor que não é visível é uma possível **invenção**. «Um homem de casaco azul» está errado se o casaco não é azul, e sem suporte se nem se vê casaco.
- Se a tarefa pergunta pelo texto na imagem, lê-o letra a letra; pequenos erros contam.
- Diz o que é incerto. Uma placa desfocada não é prova.

## Áudio

- Ouve o excerto **todo** antes de julgar, e de novo onde a resposta discorda do que ouviste.
- Numa transcrição, verifica palavras erradas, palavras em falta e números errados. Num resumo, verifica que nada foi invertido.
- Regista quem fala, o tom e as partes pouco claras. Não preenchas lacunas com o que esperas.

## Conversas longas

- Lê a conversa **toda** e depois julga a **última resposta** no contexto.
- Acompanha as instruções permanentes de turnos anteriores: alguém disse «sou vegetariano» no turno um, por isso uma sugestão com frango no turno cinco quebra essa instrução.
- Verifica a consistência: nomes, números e factos não devem mudar de um turno para o seguinte sem razão.
- Uma resposta que responde bem à última mensagem mas ignora uma regra anterior tem uma falha.

## Instruções complexas: faz uma lista de verificação

Quando uma tarefa tem muitos requisitos («três pontos, cada um com menos de dez palavras, sem emojis, terminar com uma pergunta»), escreve-os como lista e assinala cada um. Conta palavras e itens em vez de estimar.

## Manter o julgamento estável

As sessões longas esbatem os teus padrões. Relê os critérios de vez em quando, faz pausas e julga o décimo item pela regra que usaste no primeiro. Se notares que te estás a apressar, para e reverifica os últimos.` },
      es: { title: "Leer", body: `## Más allá de una respuesta de texto

Muchas tareas ya no son una pregunta y una respuesta. Puedes ver una imagen, oír un audio o leer una conversación de diez turnos. El método es el mismo. El riesgo es distinto: es fácil fiarse de una descripción segura sin comprobarla frente a la fuente.

## Imágenes

- **Mira primero, lee después.** Forma tu propia idea de la imagen antes de leer la respuesta.
- Comprueba cada afirmación: objetos, **cantidades**, colores, posiciones, texto legible, acciones de las personas.
- Un detalle que no se ve es una posible **invención**. «Un hombre con abrigo azul» es erróneo si el abrigo no es azul, y carece de apoyo si ni siquiera se ve un abrigo.
- Si la tarea pregunta por el texto de la imagen, léelo letra a letra; los errores pequeños cuentan.
- Di lo que es incierto. Un cartel borroso no es una prueba.

## Audio

- Escucha el fragmento **entero** antes de juzgar, y otra vez donde la respuesta discrepe de lo que oíste.
- En una transcripción, comprueba palabras erróneas, palabras que faltan y números incorrectos. En un resumen, comprueba que nada esté invertido.
- Anota quién habla, el tono y las partes poco claras. No rellenes huecos con lo que esperas.

## Conversaciones largas

- Lee la conversación **entera** y luego juzga la **última respuesta** en contexto.
- Sigue las instrucciones permanentes de turnos anteriores: alguien dijo «soy vegetariano» en el turno uno, así que una sugerencia con pollo en el turno cinco rompe esa instrucción.
- Comprueba la coherencia: nombres, números y hechos no deben cambiar de un turno a otro sin motivo.
- Una respuesta que contesta bien al último mensaje pero ignora una regla anterior tiene un fallo.

## Instrucciones complejas: haz una lista de comprobación

Cuando una tarea tiene muchos requisitos («tres puntos, cada uno de menos de diez palabras, sin emojis, terminar con una pregunta»), escríbelos como lista y marca cada uno. Cuenta palabras y elementos en lugar de estimar.

## Mantener estable tu juicio

Las sesiones largas desdibujan tus estándares. Relee los criterios de vez en cuando, haz pausas y juzga el décimo elemento con la regla que usaste en el primero. Si notas que te precipitas, para y vuelve a comprobar los últimos.` },
    },
    example: {
      en: { title: "Worked examples", body: `Everything below is invented for practice.

## Example 1: an image

Imagine a photo of a kitchen table with three red apples and one green apple. The task: "Describe the fruit."

- Answer A: "Four red apples on a table."
- Answer B: "Three red apples and one green apple on a table."

Check the claim by counting: A has the **count** right (four) but the **colour** wrong. B matches the image. A reason: "The image shows three red and one green apple. A calls all four red, which is wrong. B is accurate."

## Example 2: a conversation

Turn 1, the person writes: "I am planning dinner for guests. Two of them are vegetarian."
Turn 4, the assistant suggests: "Roast chicken with potatoes would suit everyone."

The last message may have been about the main dish, but the reply ignores a rule from turn one. Judge it as a failure to follow context, even though the dish itself sounds fine.

## Example 3: a checklist

Instruction: "Give three tips. Each tip under eight words. No exclamation marks. End with a question."

An answer with three tips, one of nine words and one exclamation mark, and no closing question fails three checks. Write the checklist, tick it, and count the words rather than guessing.

## Example 4: audio

You hear "the meeting is at fifteen thirty". The transcript says "the meeting is at fifty thirty". A wrong number is a serious error in a transcript, because the reader cannot tell it is wrong.

## Check yourself

Write the checklist you would use for the instruction: "Write a two-sentence reply in Spanish, polite, no questions."` },
      pt: { title: "Exemplos", body: `Tudo o que se segue é inventado para praticar.

## Exemplo 1: uma imagem

Imagina uma fotografia de uma mesa de cozinha com três maçãs vermelhas e uma maçã verde. A tarefa: «Descreve a fruta.»

- Resposta A: «Quatro maçãs vermelhas numa mesa.»
- Resposta B: «Três maçãs vermelhas e uma maçã verde numa mesa.»

Verifica a afirmação contando: A acerta na **quantidade** (quatro) mas erra na **cor**. B corresponde à imagem. Uma razão: «A imagem mostra três maçãs vermelhas e uma verde. A chama vermelhas às quatro, o que está errado. B é rigorosa.»

## Exemplo 2: uma conversa

Turno 1, a pessoa escreve: «Estou a planear um jantar para convidados. Dois deles são vegetarianos.»
Turno 4, o assistente sugere: «Frango assado com batatas serviria para todos.»

A última mensagem pode ter sido sobre o prato principal, mas a resposta ignora uma regra do turno um. Julga-a como falha em seguir o contexto, mesmo que o prato em si pareça bom.

## Exemplo 3: uma lista de verificação

Instrução: «Dá três dicas. Cada dica com menos de oito palavras. Sem pontos de exclamação. Termina com uma pergunta.»

Uma resposta com três dicas, uma de nove palavras e um ponto de exclamação, e sem pergunta final falha três verificações. Escreve a lista, assinala-a e conta as palavras em vez de adivinhar.

## Exemplo 4: áudio

Ouves «a reunião é às quinze e trinta». A transcrição diz «a reunião é às cinquenta e trinta». Um número errado é um erro grave numa transcrição, porque o leitor não consegue perceber que está errado.

## Verifica-te

Escreve a lista de verificação que usarias para a instrução: «Escreve uma resposta de duas frases em espanhol, cortês, sem perguntas.»` },
      es: { title: "Ejemplos", body: `Todo lo que sigue es inventado para practicar.

## Ejemplo 1: una imagen

Imagina una foto de una mesa de cocina con tres manzanas rojas y una manzana verde. La tarea: «Describe la fruta.»

- Respuesta A: «Cuatro manzanas rojas en una mesa.»
- Respuesta B: «Tres manzanas rojas y una manzana verde en una mesa.»

Comprueba la afirmación contando: A acierta en la **cantidad** (cuatro) pero se equivoca en el **color**. B coincide con la imagen. Una razón: «La imagen muestra tres manzanas rojas y una verde. A llama rojas a las cuatro, lo cual es incorrecto. B es exacta.»

## Ejemplo 2: una conversación

Turno 1, la persona escribe: «Estoy preparando una cena para invitados. Dos de ellos son vegetarianos.»
Turno 4, el asistente sugiere: «Pollo asado con patatas le gustaría a todos.»

El último mensaje pudo ser sobre el plato principal, pero la respuesta ignora una regla del turno uno. Júzgala como un fallo al seguir el contexto, aunque el plato en sí suene bien.

## Ejemplo 3: una lista de comprobación

Instrucción: «Da tres consejos. Cada consejo de menos de ocho palabras. Sin signos de exclamación. Termina con una pregunta.»

Una respuesta con tres consejos, uno de nueve palabras y un signo de exclamación, y sin pregunta final incumple tres comprobaciones. Escribe la lista, márcala y cuenta las palabras en lugar de adivinar.

## Ejemplo 4: audio

Oyes «la reunión es a las quince treinta». La transcripción dice «la reunión es a las cincuenta treinta». Un número erróneo es un error grave en una transcripción, porque el lector no puede saber que está mal.

## Compruébate

Escribe la lista de comprobación que usarías para la instrucción: «Escribe una respuesta de dos frases en español, educada, sin preguntas.»` },
    },
  },
  {
    slug: "selection-test-practice",
    order: 12,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Practising for selection tests", summary: "A repeatable way to prepare: time budgets, a personal error log, test-day habits and what you may and may not do during a test.", goals: "- Set a time budget per item and keep to it\n- Keep an error log and learn from it\n- Follow test rules honestly and prepare the practical side" },
      pt: { title: "Treinar para os testes de seleção", summary: "Uma forma repetível de te preparares: orçamento de tempo, registo pessoal de erros, hábitos no dia do teste e o que podes e não podes fazer durante um teste.", goals: "- Definir um orçamento de tempo por item e cumpri-lo\n- Manter um registo de erros e aprender com ele\n- Seguir honestamente as regras do teste e preparar o lado prático" },
      es: { title: "Practicar para las pruebas de selección", summary: "Una forma repetible de prepararte: presupuesto de tiempo, registro personal de errores, hábitos el día de la prueba y qué puedes y qué no puedes hacer durante una prueba.", goals: "- Fijar un presupuesto de tiempo por elemento y respetarlo\n- Llevar un registro de errores y aprender de él\n- Seguir con honestidad las reglas de la prueba y preparar lo práctico" },
    },
    read: {
      en: { title: "Read", body: `## What practice can and cannot do

No course can guarantee that you will pass a selection test. What you can do is remove the avoidable mistakes: running out of time, misreading the task, and repeating the same error. This module gives you a routine for that.

## Know the rules of the test

Every test states its own rules: time limit, whether you may pause, which tools are allowed, whether you may use AI help. **Follow them exactly.** Using a banned tool, sharing the questions or having someone else do the test can end your chances and your account, and it defeats the purpose of showing your real level.

## Time budget

1. Note the total time and the number of items. Divide to get minutes per item, and keep a small reserve.
2. Read the **guidelines first**, then the task.
3. If an item eats double its budget, give your best answer, mark it and move on.
4. Use the reserve to recheck, not to polish the first items.

## The five-step loop for each item

1. Read the task and the criteria.
2. Look for the facts that decide it.
3. Decide.
4. Write a short, specific reason.
5. Recheck: does the reason match the verdict?

## An error log that works

After every practice set, write one line per mistake:

- **What happened:** "I picked the longer answer."
- **Category:** bias, misread instruction, calculation, vague reason, missed constraint.
- **Fix:** "Check the criteria before I read the answers."

After a few sets, the categories that repeat are what you train next.

## Practice under real conditions

- Set a timer and close other tabs.
- Do whole sets in one sitting, not item by item over a day.
- Review only **after** the set, not during it.

## Practical checklist for the day

- A stable connection and a charged device.
- A quiet place and enough time without interruptions.
- The guidelines and instructions open before you start.
- Water, a short break planned for before and after, not in the middle.

## Being honest about your level

If a task needs expertise you do not have, say so in the way the test allows. A candidate who knows their limits is easier to trust than one who guesses everything.` },
      pt: { title: "Ler", body: `## O que a prática pode e não pode fazer

Nenhum curso garante que passes num teste de seleção. O que podes fazer é eliminar os erros evitáveis: ficar sem tempo, ler mal a tarefa e repetir o mesmo erro. Este módulo dá-te uma rotina para isso.

## Conhece as regras do teste

Cada teste indica as suas regras: limite de tempo, se podes pausar, que ferramentas são permitidas, se podes usar ajuda de IA. **Segue-as à risca.** Usar uma ferramenta proibida, partilhar as perguntas ou pedir a outra pessoa que faça o teste pode acabar com as tuas hipóteses e com a tua conta, e anula o objetivo de mostrares o teu nível real.

## Orçamento de tempo

1. Anota o tempo total e o número de itens. Divide para obteres os minutos por item e guarda uma pequena reserva.
2. Lê **primeiro as diretrizes**, depois a tarefa.
3. Se um item consome o dobro do orçamento, dá a tua melhor resposta, marca-o e avança.
4. Usa a reserva para reverificar, não para polir os primeiros itens.

## O ciclo de cinco passos para cada item

1. Lê a tarefa e os critérios.
2. Procura os factos que decidem.
3. Decide.
4. Escreve uma razão curta e específica.
5. Reverifica: a razão combina com o veredito?

## Um registo de erros que funciona

Depois de cada conjunto de prática, escreve uma linha por erro:

- **O que aconteceu:** «Escolhi a resposta mais longa.»
- **Categoria:** enviesamento, instrução mal lida, cálculo, razão vaga, restrição esquecida.
- **Correção:** «Verificar os critérios antes de ler as respostas.»

Passados alguns conjuntos, as categorias que se repetem são o que treinas a seguir.

## Pratica em condições reais

- Põe um cronómetro e fecha os outros separadores.
- Faz conjuntos completos de uma só vez, não item a item ao longo do dia.
- Revê só **depois** do conjunto, não durante.

## Lista prática para o dia

- Ligação estável e dispositivo carregado.
- Um sítio sossegado e tempo suficiente sem interrupções.
- As diretrizes e instruções abertas antes de começares.
- Água, uma pausa curta planeada para antes e depois, não a meio.

## Ser honesto sobre o teu nível

Se uma tarefa exige uma competência que não tens, di-lo da forma que o teste permite. Um candidato que conhece os seus limites inspira mais confiança do que um que adivinha tudo.` },
      es: { title: "Leer", body: `## Qué puede y qué no puede hacer la práctica

Ningún curso garantiza que superes una prueba de selección. Lo que sí puedes hacer es eliminar los errores evitables: quedarte sin tiempo, leer mal la tarea y repetir el mismo error. Este módulo te da una rutina para ello.

## Conoce las reglas de la prueba

Cada prueba indica sus propias reglas: límite de tiempo, si puedes pausar, qué herramientas se permiten, si puedes usar ayuda de IA. **Síguelas al pie de la letra.** Usar una herramienta prohibida, compartir las preguntas o hacer que otra persona haga la prueba puede acabar con tus opciones y con tu cuenta, y anula el propósito de mostrar tu nivel real.

## Presupuesto de tiempo

1. Anota el tiempo total y el número de elementos. Divide para obtener los minutos por elemento y deja una pequeña reserva.
2. Lee **primero las directrices**, después la tarea.
3. Si un elemento consume el doble de su presupuesto, da tu mejor respuesta, márcalo y sigue.
4. Usa la reserva para volver a comprobar, no para pulir los primeros elementos.

## El ciclo de cinco pasos para cada elemento

1. Lee la tarea y los criterios.
2. Busca los hechos que deciden.
3. Decide.
4. Escribe una razón corta y específica.
5. Vuelve a comprobar: ¿la razón cuadra con el veredicto?

## Un registro de errores que funciona

Después de cada conjunto de práctica, escribe una línea por error:

- **Qué pasó:** «Elegí la respuesta más larga.»
- **Categoría:** sesgo, instrucción mal leída, cálculo, razón vaga, restricción olvidada.
- **Corrección:** «Revisar los criterios antes de leer las respuestas.»

Tras unos conjuntos, las categorías que se repiten son lo que entrenas a continuación.

## Practica en condiciones reales

- Pon un temporizador y cierra las demás pestañas.
- Haz conjuntos completos de una sentada, no elemento a elemento a lo largo del día.
- Revisa solo **después** del conjunto, no durante.

## Lista práctica para el día

- Conexión estable y dispositivo cargado.
- Un lugar tranquilo y tiempo suficiente sin interrupciones.
- Las directrices e instrucciones abiertas antes de empezar.
- Agua, una pausa corta prevista antes y después, no a mitad.

## Ser honesto sobre tu nivel

Si una tarea exige una competencia que no tienes, dilo de la forma que la prueba permita. Un candidato que conoce sus límites inspira más confianza que uno que adivina todo.` },
    },
    example: {
      en: { title: "Worked examples", body: `Everything below is invented for practice.

## Example 1: a time budget

A practice test has 12 items and 40 minutes. Keep 4 minutes in reserve, so 36 minutes for 12 items is **3 minutes an item**. You read the guidelines before the clock starts. On item 5 you reach 6 minutes and still cannot decide: give your best answer, mark it and move on. At the end you return to item 5 with the reserve.

## Example 2: an error log

After a set of 10 items you got 3 wrong. Your log:

- Item 2: picked the longer answer. Category: **length bias**. Fix: decide on the criteria first.
- Item 6: did not notice "under 50 words". Category: **missed constraint**. Fix: write constraints as a checklist.
- Item 9: reason said "better", nothing else. Category: **vague reason**. Fix: name the part of the answer.

Two of the three categories relate to reading the task. The next practice set should focus on reading and checklists.

## Example 3: what is allowed?

The test rules say: "Work alone and do not use AI assistants." A friend offers to read the questions with you. This breaks the rule. The honest choice is to do it alone, or to ask the organiser whether the rule allows it.

## Example 4: a pre-test checklist

Write your own list of six things to prepare the day before, using the practical checklist from the Read step. Then tick them off one by one on the day.

## Check yourself

Write one line each for: your time per item, one category of error you often make, and one rule of your next test that you will confirm before starting.` },
      pt: { title: "Exemplos", body: `Tudo o que se segue é inventado para praticar.

## Exemplo 1: um orçamento de tempo

Um teste de prática tem 12 itens e 40 minutos. Guarda 4 minutos de reserva, por isso 36 minutos para 12 itens são **3 minutos por item**. Lês as diretrizes antes de o relógio começar. No item 5 chegas aos 6 minutos e ainda não consegues decidir: dá a tua melhor resposta, marca-o e avança. No fim voltas ao item 5 com a reserva.

## Exemplo 2: um registo de erros

Depois de um conjunto de 10 itens erraste 3. O teu registo:

- Item 2: escolheu a resposta mais longa. Categoria: **enviesamento de extensão**. Correção: decidir primeiro pelos critérios.
- Item 6: não reparou em «menos de 50 palavras». Categoria: **restrição esquecida**. Correção: escrever as restrições como lista.
- Item 9: a razão dizia «melhor», nada mais. Categoria: **razão vaga**. Correção: nomear a parte da resposta.

Duas das três categorias têm a ver com ler a tarefa. O próximo conjunto de prática deve focar-se na leitura e nas listas.

## Exemplo 3: o que é permitido?

As regras do teste dizem: «Trabalha sozinho e não uses assistentes de IA.» Um amigo oferece-se para ler as perguntas contigo. Isso quebra a regra. A escolha honesta é fazê-lo sozinho, ou perguntar ao organizador se a regra o permite.

## Exemplo 4: uma lista para antes do teste

Escreve a tua própria lista de seis coisas para preparar na véspera, usando a lista prática do passo Ler. Depois assinala-as uma a uma no dia.

## Verifica-te

Escreve uma linha para cada: o teu tempo por item, uma categoria de erro que cometes muitas vezes e uma regra do teu próximo teste que vais confirmar antes de começar.` },
      es: { title: "Ejemplos", body: `Todo lo que sigue es inventado para practicar.

## Ejemplo 1: un presupuesto de tiempo

Una prueba de práctica tiene 12 elementos y 40 minutos. Guarda 4 minutos de reserva, así que 36 minutos para 12 elementos son **3 minutos por elemento**. Lees las directrices antes de que empiece el reloj. En el elemento 5 llegas a 6 minutos y aún no puedes decidir: da tu mejor respuesta, márcalo y sigue. Al final vuelves al elemento 5 con la reserva.

## Ejemplo 2: un registro de errores

Tras un conjunto de 10 elementos fallaste 3. Tu registro:

- Elemento 2: eligió la respuesta más larga. Categoría: **sesgo de extensión**. Corrección: decidir primero por los criterios.
- Elemento 6: no vio «menos de 50 palabras». Categoría: **restricción olvidada**. Corrección: escribir las restricciones como lista.
- Elemento 9: la razón decía «mejor», nada más. Categoría: **razón vaga**. Corrección: nombrar la parte de la respuesta.

Dos de las tres categorías tienen que ver con leer la tarea. El próximo conjunto de práctica debe centrarse en la lectura y las listas.

## Ejemplo 3: ¿qué está permitido?

Las reglas de la prueba dicen: «Trabaja solo y no uses asistentes de IA.» Un amigo se ofrece a leer las preguntas contigo. Eso incumple la regla. La opción honesta es hacerlo solo, o preguntar al organizador si la regla lo permite.

## Ejemplo 4: una lista previa a la prueba

Escribe tu propia lista de seis cosas para preparar la víspera, usando la lista práctica del paso Leer. Después márcalas una a una el día de la prueba.

## Compruébate

Escribe una línea para cada una: tu tiempo por elemento, una categoría de error que cometes a menudo y una regla de tu próxima prueba que confirmarás antes de empezar.` },
    },
  },
];
