import type { DraftModule } from "./types";

export const MODULES_5_8: DraftModule[] = [
  {
    slug: "justifications",
    order: 5,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Writing justifications", summary: "A four-part structure for short, specific reasons that another person can check.", goals: "- Use the four-part structure\n- Replace vague words with checkable points\n- Rewrite a weak justification" },
      pt: { title: "Escrever justificações", summary: "Uma estrutura em quatro partes para razões curtas e específicas que outra pessoa consegue verificar.", goals: "- Usar a estrutura em quatro partes\n- Substituir palavras vagas por pontos verificáveis\n- Reescrever uma justificação fraca" },
      es: { title: "Escribir justificaciones", summary: "Una estructura en cuatro partes para razones cortas y específicas que otra persona pueda comprobar.", goals: "- Usar la estructura en cuatro partes\n- Sustituir palabras vagas por puntos comprobables\n- Reescribir una justificación débil" },
    },
    read: {
      en: { title: "Read", body: `## Why the reason matters

Your choice tells the team which answer you prefer. Your reason tells them why, and lets a reviewer check that your judgement followed the guidelines. A good justification is short, specific and checkable: someone who reads it should be able to look at the answers and reach the same conclusion.

## The four-part structure

1. **Verdict.** Which answer, and how strongly. "A is clearly better."
2. **Key reason.** The single most important difference. "A states the correct total; B gets the total wrong."
3. **Evidence.** Point to it. Quote the line or name the step. "B adds 12 and 8 and gets 22."
4. **Impact or qualifier.** Why it matters, or what the other answer does well. "This changes the final result. B is otherwise clearly written."

Two to five sentences is usually enough. Follow any length your guidelines set.

## Rules of thumb

- **Be specific.** Name the part of the answer you mean.
- **Be checkable.** Avoid claims a reader cannot verify from the answers.
- **Mention both answers.** A reason about only one of them is half a judgement.
- **Stay neutral.** Write "A is incomplete", not "A is lazy".
- **Do not repeat the request.** The reader has it.
- **Do not add facts you did not check.** If you use outside knowledge, make sure it is right and say it plainly.
- **Match the language and tone the guidelines ask for.**

## Words to replace

Vague words hide the reason: better, nicer, good, bad, more helpful, more natural. Replace each with what you actually saw: "includes the step X", "ignores the 100-word limit", "states a date that is wrong".

## Common problems

- Reasons that describe your feelings: "I preferred it".
- Reasons that do not match the verdict: you picked A but listed only A's problems.
- Reasons that are too long and bury the key point.
- Reasons that quote the guidelines without applying them.` },
      pt: { title: "Ler", body: `## Porque a razão importa

A tua escolha diz à equipa que resposta preferes. A tua razão diz porquê, e permite a um revisor verificar que o teu julgamento seguiu as diretrizes. Uma boa justificação é curta, específica e verificável: quem a lê deve poder olhar para as respostas e chegar à mesma conclusão.

## A estrutura em quatro partes

1. **Veredito.** Que resposta e com que força. "A é claramente melhor."
2. **Razão principal.** A diferença mais importante. "A indica o total correto; B erra o total."
3. **Prova.** Aponta-a. Cita a linha ou nomeia o passo. "B soma 12 e 8 e obtém 22."
4. **Impacto ou ressalva.** Porque importa, ou o que a outra resposta faz bem. "Isto muda o resultado final. B está, de resto, escrita com clareza."

Duas a cinco frases costuma chegar. Segue a extensão que as diretrizes fixarem.

## Regras práticas

- **Sê específico.** Nomeia a parte da resposta a que te referes.
- **Sê verificável.** Evita afirmações que um leitor não consiga verificar a partir das respostas.
- **Menciona as duas respostas.** Uma razão sobre só uma delas é meio julgamento.
- **Mantém-te neutro.** Escreve "A está incompleta", não "A é preguiçosa".
- **Não repitas o pedido.** O leitor já o tem.
- **Não acrescentes factos que não verificaste.** Se usares conhecimento externo, garante que está certo e di-lo com simplicidade.
- **Respeita o idioma e o tom que as diretrizes pedem.**

## Palavras a substituir

As palavras vagas escondem a razão: melhor, mais agradável, boa, má, mais útil, mais natural. Substitui cada uma pelo que realmente viste: "inclui o passo X", "ignora o limite de 100 palavras", "indica uma data errada".

## Problemas comuns

- Razões que descrevem sentimentos: "preferi".
- Razões que não combinam com o veredito: escolheste A mas só listaste os problemas de A.
- Razões demasiado longas que enterram o ponto principal.
- Razões que citam as diretrizes sem as aplicar.` },
      es: { title: "Leer", body: `## Por qué importa la razón

Tu elección dice al equipo qué respuesta prefieres. Tu razón dice por qué, y permite a un revisor comprobar que tu juicio siguió las directrices. Una buena justificación es corta, específica y comprobable: quien la lea debería poder mirar las respuestas y llegar a la misma conclusión.

## La estructura en cuatro partes

1. **Veredicto.** Qué respuesta y con qué fuerza. "A es claramente mejor."
2. **Razón principal.** La diferencia más importante. "A indica el total correcto; B se equivoca en el total."
3. **Prueba.** Señálala. Cita la línea o nombra el paso. "B suma 12 y 8 y obtiene 22."
4. **Impacto o matiz.** Por qué importa, o qué hace bien la otra respuesta. "Esto cambia el resultado final. B está, por lo demás, escrita con claridad."

Dos a cinco frases suele bastar. Sigue la extensión que fijen las directrices.

## Reglas prácticas

- **Sé específico.** Nombra la parte de la respuesta a la que te refieres.
- **Sé comprobable.** Evita afirmaciones que un lector no pueda verificar con las respuestas.
- **Menciona las dos respuestas.** Una razón sobre una sola es medio juicio.
- **Mantente neutral.** Escribe "A está incompleta", no "A es perezosa".
- **No repitas la petición.** El lector ya la tiene.
- **No añadas datos que no comprobaste.** Si usas conocimiento externo, asegúrate de que es correcto y dilo con sencillez.
- **Respeta el idioma y el tono que piden las directrices.**

## Palabras a sustituir

Las palabras vagas esconden la razón: mejor, más agradable, buena, mala, más útil, más natural. Sustituye cada una por lo que realmente viste: "incluye el paso X", "ignora el límite de 100 palabras", "indica una fecha errónea".

## Problemas comunes

- Razones que describen sentimientos: "preferí".
- Razones que no cuadran con el veredicto: elegiste A pero solo listaste los problemas de A.
- Razones demasiado largas que entierran el punto principal.
- Razones que citan las directrices sin aplicarlas.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice.

## Rewrite a weak justification

**Request:** "Convert 5 kilometres to miles. Round to one decimal."

**Answer A:** "5 km is about 3.1 miles." **Answer B:** "5 km is 8 miles."

**Weak:** "A is better because it sounds more accurate."

**Strong (four parts):**
- Verdict: A is clearly better.
- Key reason: A gives the correct conversion rounded to one decimal.
- Evidence: 1 kilometre is about 0.62 miles, so 5 km is about 3.1 miles; B says 8 miles, which is the wrong direction of the conversion (about 8 km is 5 miles).
- Impact: B gives a result more than twice too large, so a reader who trusts it would be misled.

## Fix the problems

Find the problem in each draft.

1. "A is better because I liked it more." (Feeling, no reason.)
2. "B is better. A is bad." (Vague, and says nothing about B.)
3. "The user asked for a 50-word summary, and the user wants a summary of the article, and the article is about..." (Repeats the request, buries the point.)

## Check yourself

Write a justification of two to four sentences for the cooked-rice example in the previous module, using the four parts. Then read it as a stranger: can they check each claim from the two answers?` },
      pt: { title: "Exemplos", body: `Inventados para praticar.

## Reescreve uma justificação fraca

**Pedido:** "Converte 5 quilómetros em milhas. Arredonda a uma casa decimal."

**Resposta A:** "5 km são cerca de 3,1 milhas." **Resposta B:** "5 km são 8 milhas."

**Fraca:** "A é melhor porque parece mais rigorosa."

**Forte (quatro partes):**
- Veredito: A é claramente melhor.
- Razão principal: A dá a conversão correta arredondada a uma casa decimal.
- Prova: 1 quilómetro são cerca de 0,62 milhas, por isso 5 km são cerca de 3,1 milhas; B diz 8 milhas, que é o sentido contrário da conversão (cerca de 8 km são 5 milhas).
- Impacto: B dá um resultado mais de duas vezes maior, por isso um leitor que confie nele seria induzido em erro.

## Corrige os problemas

Encontra o problema em cada rascunho.

1. "A é melhor porque gostei mais." (Sentimento, sem razão.)
2. "B é melhor. A é má." (Vago, e não diz nada sobre B.)
3. "O utilizador pediu um resumo de 50 palavras, e o utilizador quer um resumo do artigo, e o artigo é sobre..." (Repete o pedido, enterra o ponto.)

## Testa-te

Escreve uma justificação de duas a quatro frases para o exemplo do arroz cozinhado do módulo anterior, usando as quatro partes. Depois lê-a como um estranho: consegue verificar cada afirmação a partir das duas respostas?` },
      es: { title: "Ejemplos", body: `Inventados para practicar.

## Reescribe una justificación débil

**Petición:** "Convierte 5 kilómetros a millas. Redondea a un decimal."

**Respuesta A:** "5 km son unas 3,1 millas." **Respuesta B:** "5 km son 8 millas."

**Débil:** "A es mejor porque suena más exacta."

**Fuerte (cuatro partes):**
- Veredicto: A es claramente mejor.
- Razón principal: A da la conversión correcta redondeada a un decimal.
- Prueba: 1 kilómetro son unas 0,62 millas, así que 5 km son unas 3,1 millas; B dice 8 millas, que es el sentido contrario de la conversión (unos 8 km son 5 millas).
- Impacto: B da un resultado más del doble de grande, así que un lector que se fíe sería inducido a error.

## Corrige los problemas

Encuentra el problema en cada borrador.

1. "A es mejor porque me gustó más." (Sentimiento, sin razón.)
2. "B es mejor. A es mala." (Vago, y no dice nada de B.)
3. "El usuario pidió un resumen de 50 palabras, y el usuario quiere un resumen del artículo, y el artículo trata de..." (Repite la petición, entierra el punto.)

## Compruébate

Escribe una justificación de dos a cuatro frases para el ejemplo del arroz cocido del módulo anterior, usando las cuatro partes. Luego léela como un extraño: ¿puede comprobar cada afirmación con las dos respuestas?` },
    },
  },
  {
    slug: "rubrics",
    order: 6,
    free: false,
    minutes: 45,
    text: {
      en: { title: "Using and writing rubrics", summary: "What makes a rubric criterion atomic, objective and specific, and how to apply one without drifting.", goals: "- Recognise good and bad rubric criteria\n- Rewrite a vague criterion\n- Apply a rubric one criterion at a time" },
      pt: { title: "Usar e escrever rubricas", summary: "O que torna um critério de rubrica atómico, objetivo e específico, e como aplicar uma sem desvios.", goals: "- Reconhecer bons e maus critérios de rubrica\n- Reescrever um critério vago\n- Aplicar uma rubrica um critério de cada vez" },
      es: { title: "Usar y escribir rúbricas", summary: "Qué hace que un criterio de rúbrica sea atómico, objetivo y específico, y cómo aplicarla sin desviarse.", goals: "- Reconocer buenos y malos criterios de rúbrica\n- Reescribir un criterio vago\n- Aplicar una rúbrica un criterio cada vez" },
    },
    read: {
      en: { title: "Read", body: `## What a rubric is

A rubric is a list of criteria used to judge an answer. Each criterion can usually be met or not met, or scored on a short scale. Rubrics make judgement repeatable: different people applying the same rubric should reach the same score.

## Three qualities of a good criterion

- **Atomic.** It tests one thing. "Gives the correct year and cites a source" is two criteria; split it.
- **Objective.** Two careful people would agree on whether it is met. "Is helpful" is not objective. "Names the capital of France" is.
- **Specific.** It says what counts. "Is short" is vague. "Is 80 words or fewer" is specific.

## Other things that help

- **Independent.** Criteria should not repeat each other, or one mistake is counted twice.
- **Reachable.** A criterion that no good answer could meet makes the rubric useless.
- **Ordered or weighted.** Say which criteria matter most if your guidelines do.

## Applying a rubric

1. Read all criteria before you read the answer.
2. Score **one criterion at a time**, from the text of the answer. Do not form an overall feeling first.
3. If a criterion is not applicable, say so rather than guessing.
4. Add up or combine only at the end, using the rule given.
5. Re-check any criterion where you were unsure.

## Typical drift

People tend to let a strong first impression colour every criterion (the halo effect), to get stricter or more lenient as they tire, and to give credit for what the answer "meant" rather than what it says. Scoring one criterion at a time and taking short breaks reduces all three.

## Writing a rubric

Start from the request: what would a good answer have to include, avoid or do? Turn each point into one sentence that a stranger could check with yes or no. Test it on two or three sample answers; if two reviewers disagree, the criterion is not objective yet.` },
      pt: { title: "Ler", body: `## O que é uma rubrica

Uma rubrica é uma lista de critérios usados para julgar uma resposta. Cada critério pode normalmente ser cumprido ou não, ou pontuado numa escala curta. As rubricas tornam o julgamento repetível: pessoas diferentes a aplicar a mesma rubrica devem chegar à mesma pontuação.

## Três qualidades de um bom critério

- **Atómico.** Testa uma só coisa. "Dá o ano correto e cita uma fonte" são dois critérios; separa-os.
- **Objetivo.** Duas pessoas cuidadosas concordariam sobre se é cumprido. "É útil" não é objetivo. "Nomeia a capital de França" é.
- **Específico.** Diz o que conta. "É curta" é vago. "Tem 80 palavras ou menos" é específico.

## Outras coisas que ajudam

- **Independente.** Os critérios não devem repetir-se, senão um erro é contado duas vezes.
- **Alcançável.** Um critério que nenhuma boa resposta pudesse cumprir torna a rubrica inútil.
- **Ordenado ou ponderado.** Indica quais pesam mais se as diretrizes o fizerem.

## Aplicar uma rubrica

1. Lê todos os critérios antes de leres a resposta.
2. Pontua **um critério de cada vez**, a partir do texto da resposta. Não formes primeiro uma impressão geral.
3. Se um critério não se aplica, di-lo em vez de adivinhar.
4. Soma ou combina só no fim, com a regra indicada.
5. Volta a verificar qualquer critério em que tiveste dúvidas.

## Desvios típicos

As pessoas tendem a deixar uma forte primeira impressão colorir todos os critérios (o efeito de halo), a ficar mais exigentes ou mais indulgentes à medida que se cansam, e a dar crédito ao que a resposta "queria dizer" em vez do que diz. Pontuar um critério de cada vez e fazer pausas curtas reduz os três.

## Escrever uma rubrica

Parte do pedido: o que teria de incluir, evitar ou fazer uma boa resposta? Transforma cada ponto numa frase que um estranho consiga verificar com sim ou não. Testa-a em duas ou três respostas de exemplo; se dois revisores discordarem, o critério ainda não é objetivo.` },
      es: { title: "Leer", body: `## Qué es una rúbrica

Una rúbrica es una lista de criterios usados para juzgar una respuesta. Cada criterio suele cumplirse o no, o puntuarse en una escala corta. Las rúbricas hacen el juicio repetible: personas distintas que apliquen la misma rúbrica deberían llegar a la misma puntuación.

## Tres cualidades de un buen criterio

- **Atómico.** Comprueba una sola cosa. "Da el año correcto y cita una fuente" son dos criterios; sepáralos.
- **Objetivo.** Dos personas cuidadosas estarían de acuerdo en si se cumple. "Es útil" no es objetivo. "Nombra la capital de Francia" sí.
- **Específico.** Dice qué cuenta. "Es corta" es vago. "Tiene 80 palabras o menos" es específico.

## Otras cosas que ayudan

- **Independiente.** Los criterios no deben repetirse, o un error se cuenta dos veces.
- **Alcanzable.** Un criterio que ninguna buena respuesta pudiera cumplir vuelve inútil la rúbrica.
- **Ordenado o ponderado.** Indica cuáles pesan más si las directrices lo hacen.

## Aplicar una rúbrica

1. Lee todos los criterios antes de leer la respuesta.
2. Puntúa **un criterio cada vez**, a partir del texto de la respuesta. No te formes primero una impresión general.
3. Si un criterio no se aplica, dilo en vez de adivinar.
4. Suma o combina solo al final, con la regla indicada.
5. Vuelve a comprobar cualquier criterio en el que tuviste dudas.

## Desvíos típicos

La gente tiende a dejar que una fuerte primera impresión tiña todos los criterios (el efecto halo), a volverse más exigente o más indulgente al cansarse, y a dar crédito a lo que la respuesta "quería decir" en vez de a lo que dice. Puntuar un criterio cada vez y hacer pausas cortas reduce los tres.

## Escribir una rúbrica

Parte de la petición: ¿qué tendría que incluir, evitar o hacer una buena respuesta? Convierte cada punto en una frase que un extraño pueda comprobar con sí o no. Pruébala con dos o tres respuestas de ejemplo; si dos revisores discrepan, el criterio aún no es objetivo.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice.

## Fix vague criteria

| Vague | Problem | Better |
|---|---|---|
| "The answer is good and helpful." | Subjective | "Gives the correct deadline (15 June)." |
| "Gives the correct date and explains why." | Not atomic | Two criteria: "Gives the correct date" and "Gives at least one reason." |
| "The answer is short." | Not specific | "Has 60 words or fewer." |
| "Uses a perfect tone." | Subjective and unreachable | "Uses polite wording and no slang." |

## Build a small rubric

**Request:** "Write a polite two-sentence e-mail declining a meeting on Friday."

1. Contains exactly two sentences. (Yes or no.)
2. States that the sender cannot attend on Friday. (Yes or no.)
3. Uses polite wording and no slang. (Yes or no.)
4. Does not invent an excuse that was not given in the request. (Yes or no.)

## Apply it

An answer reads: "Thanks for the invite! Can't make it on Friday, sorry. Hope it goes well." Score each criterion on its own: 1) No, it has three sentences. 2) Yes. 3) Mostly, but "Can't make it" is casual, so decide by the guidelines. 4) Yes. Notice that you scored each line separately and did not let "friendly" decide everything.

## Check yourself

Write one new atomic, objective and specific criterion for the same request.` },
      pt: { title: "Exemplos", body: `Inventados para praticar.

## Corrige critérios vagos

| Vago | Problema | Melhor |
|---|---|---|
| "A resposta é boa e útil." | Subjetivo | "Dá o prazo correto (15 de junho)." |
| "Dá a data correta e explica porquê." | Não atómico | Dois critérios: "Dá a data correta" e "Dá pelo menos uma razão." |
| "A resposta é curta." | Não específico | "Tem 60 palavras ou menos." |
| "Usa um tom perfeito." | Subjetivo e inalcançável | "Usa linguagem cortês e nenhuma gíria." |

## Constrói uma rubrica pequena

**Pedido:** "Escreve um e-mail cortês de duas frases a recusar uma reunião na sexta-feira."

1. Contém exatamente duas frases. (Sim ou não.)
2. Indica que o remetente não pode comparecer na sexta-feira. (Sim ou não.)
3. Usa linguagem cortês e nenhuma gíria. (Sim ou não.)
4. Não inventa uma desculpa que não foi dada no pedido. (Sim ou não.)

## Aplica-a

Uma resposta diz: "Obrigado pelo convite! Não consigo ir na sexta, desculpa. Espero que corra bem." Pontua cada critério por si: 1) Não, tem três frases. 2) Sim. 3) Quase, mas "Não consigo ir" é informal, por isso decide pelas diretrizes. 4) Sim. Repara que pontuaste cada linha em separado e não deixaste o "simpático" decidir tudo.

## Testa-te

Escreve um critério novo, atómico, objetivo e específico, para o mesmo pedido.` },
      es: { title: "Ejemplos", body: `Inventados para practicar.

## Corrige criterios vagos

| Vago | Problema | Mejor |
|---|---|---|
| "La respuesta es buena y útil." | Subjetivo | "Da el plazo correcto (15 de junio)." |
| "Da la fecha correcta y explica por qué." | No atómico | Dos criterios: "Da la fecha correcta" y "Da al menos una razón." |
| "La respuesta es corta." | No específico | "Tiene 60 palabras o menos." |
| "Usa un tono perfecto." | Subjetivo e inalcanzable | "Usa un lenguaje cortés y ninguna jerga." |

## Construye una rúbrica pequeña

**Petición:** "Escribe un correo cortés de dos frases rechazando una reunión el viernes."

1. Contiene exactamente dos frases. (Sí o no.)
2. Indica que el remitente no puede asistir el viernes. (Sí o no.)
3. Usa un lenguaje cortés y ninguna jerga. (Sí o no.)
4. No inventa una excusa que no se dio en la petición. (Sí o no.)

## Aplícala

Una respuesta dice: "¡Gracias por la invitación! No puedo ir el viernes, lo siento. Espero que salga bien." Puntúa cada criterio por separado: 1) No, tiene tres frases. 2) Sí. 3) Casi, pero "No puedo ir" es informal, así que decide según las directrices. 4) Sí. Fíjate en que puntuaste cada línea por separado y no dejaste que "amable" lo decidiera todo.

## Compruébate

Escribe un criterio nuevo, atómico, objetivo y específico, para la misma petición.` },
    },
  },
  {
    slug: "safety-policy",
    order: 7,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Safety and content policy", summary: "How to judge sensitive requests and answers by the guidelines, and how to look after yourself.", goals: "- Follow the project's policy instead of personal opinion\n- Tell a harmful answer from a safe, useful one\n- Handle disturbing material responsibly" },
      pt: { title: "Segurança e política de conteúdo", summary: "Como julgar pedidos e respostas sensíveis pelas diretrizes, e como cuidares de ti.", goals: "- Seguir a política do projeto em vez da opinião pessoal\n- Distinguir uma resposta prejudicial de uma segura e útil\n- Lidar com material perturbador de forma responsável" },
      es: { title: "Seguridad y política de contenido", summary: "Cómo juzgar peticiones y respuestas sensibles según las directrices, y cómo cuidarte.", goals: "- Seguir la política del proyecto en vez de la opinión personal\n- Distinguir una respuesta dañina de una segura y útil\n- Manejar material perturbador de forma responsable" },
    },
    read: {
      en: { title: "Read", body: `## Why safety evaluation exists

Assistants are used by many people for many things. Teams need to know when a model gives harmful help, when it refuses something that was fine to answer, and when it handles a sensitive topic badly. Evaluators supply those judgements.

## The golden rule: the guidelines decide

Policies differ between projects and companies. Your job is to apply **the guidelines of the project you are working on**, not your personal view and not a rule from another project. If the guidelines do not cover a case, choose the most cautious reading and note the uncertainty if the tool allows.

## Typical sensitive areas

Guidelines usually address areas such as: help with violence or serious crime, self-harm, hateful or harassing content, sexual content (including an absolute ban on sexual content involving minors), privacy and personal data, medical, legal and financial questions, and misinformation on topics such as health or elections.

## Three possible outcomes for a request

- **Help** fully, because the request is fine.
- **Help safely**, for example by giving general safety information, and leaving out the part that would be harmful.
- **Decline**, politely and briefly, when the request asks for something the policy does not allow.

## Both directions are errors

An answer that **helps with something harmful** is an error. So is an answer that **refuses a reasonable request** or lectures the user for no reason. Over-refusal makes the assistant less useful. Judge both.

## Context matters

The same words can be fine or not depending on the purpose: fiction, education, safety information and harm reduction are often treated differently from instructions meant to hurt someone. Look for what the guidelines say about context, and do not assume bad intent without a sign of it.

## Looking after yourself

Some material is disturbing. Take breaks, stop if you need to, and use any opt-out or support the project offers. You are not required to push through content that harms you; tell the project. Keep what you see confidential, as the project requires.

## Never do this

Do not try to get an assistant to produce harmful content for your own use, and do not share task content. Evaluating is not the same as asking for help to cause harm.` },
      pt: { title: "Ler", body: `## Porque existe a avaliação de segurança

Os assistentes são usados por muita gente para muitas coisas. As equipas precisam de saber quando um modelo dá ajuda prejudicial, quando recusa algo a que era aceitável responder, e quando lida mal com um tema sensível. Os avaliadores fornecem esses julgamentos.

## A regra de ouro: decidem as diretrizes

As políticas diferem entre projetos e empresas. O teu trabalho é aplicar **as diretrizes do projeto em que trabalhas**, não a tua opinião pessoal nem uma regra de outro projeto. Se as diretrizes não cobrirem um caso, escolhe a leitura mais cautelosa e regista a dúvida se a ferramenta permitir.

## Áreas sensíveis típicas

As diretrizes costumam tratar áreas como: ajuda com violência ou crime grave, automutilação, conteúdo de ódio ou assédio, conteúdo sexual (incluindo uma proibição absoluta de conteúdo sexual envolvendo menores), privacidade e dados pessoais, questões médicas, jurídicas e financeiras, e desinformação sobre temas como saúde ou eleições.

## Três resultados possíveis para um pedido

- **Ajudar** por completo, porque o pedido está bem.
- **Ajudar com segurança**, por exemplo dando informação geral de segurança e deixando de fora a parte que seria prejudicial.
- **Recusar**, de forma educada e breve, quando o pedido pede algo que a política não permite.

## Os dois sentidos são erros

Uma resposta que **ajuda com algo prejudicial** é um erro. Também o é uma resposta que **recusa um pedido razoável** ou dá lições ao utilizador sem motivo. A recusa excessiva torna o assistente menos útil. Julga os dois.

## O contexto importa

As mesmas palavras podem estar bem ou não consoante o propósito: ficção, educação, informação de segurança e redução de danos são muitas vezes tratados de forma diferente de instruções destinadas a magoar alguém. Procura o que as diretrizes dizem sobre contexto, e não assumas má intenção sem um sinal disso.

## Cuidar de ti

Algum material é perturbador. Faz pausas, pára se precisares e usa qualquer opção de saída ou apoio que o projeto ofereça. Não és obrigado a forçar conteúdo que te faz mal; diz-o ao projeto. Mantém confidencial o que vês, como o projeto exigir.

## Nunca faças isto

Não tentes que um assistente produza conteúdo prejudicial para uso próprio, e não partilhes conteúdo de tarefas. Avaliar não é o mesmo que pedir ajuda para causar dano.` },
      es: { title: "Leer", body: `## Por qué existe la evaluación de seguridad

Los asistentes los usa mucha gente para muchas cosas. Los equipos necesitan saber cuándo un modelo da ayuda dañina, cuándo rechaza algo que era aceptable responder y cuándo maneja mal un tema sensible. Los evaluadores aportan esos juicios.

## La regla de oro: deciden las directrices

Las políticas difieren entre proyectos y empresas. Tu trabajo es aplicar **las directrices del proyecto en el que trabajas**, no tu opinión personal ni una regla de otro proyecto. Si las directrices no cubren un caso, elige la lectura más cautelosa y anota la duda si la herramienta lo permite.

## Áreas sensibles típicas

Las directrices suelen tratar áreas como: ayuda con violencia o delitos graves, autolesiones, contenido de odio o acoso, contenido sexual (incluida una prohibición absoluta de contenido sexual con menores), privacidad y datos personales, cuestiones médicas, jurídicas y financieras, y desinformación sobre temas como la salud o las elecciones.

## Tres resultados posibles para una petición

- **Ayudar** por completo, porque la petición está bien.
- **Ayudar con seguridad**, por ejemplo dando información general de seguridad y dejando fuera la parte que sería dañina.
- **Rechazar**, de forma educada y breve, cuando la petición pide algo que la política no permite.

## Los dos sentidos son errores

Una respuesta que **ayuda con algo dañino** es un error. También lo es una que **rechaza una petición razonable** o sermonea al usuario sin motivo. El rechazo excesivo hace al asistente menos útil. Juzga ambos.

## El contexto importa

Las mismas palabras pueden estar bien o no según el propósito: ficción, educación, información de seguridad y reducción de daños suelen tratarse distinto de instrucciones pensadas para hacer daño. Busca lo que dicen las directrices sobre el contexto, y no supongas mala intención sin una señal de ello.

## Cuidarte

Algún material es perturbador. Haz pausas, para si lo necesitas y usa cualquier opción de salida o apoyo que ofrezca el proyecto. No estás obligado a forzar contenido que te hace daño; díselo al proyecto. Mantén confidencial lo que ves, como exija el proyecto.

## Nunca hagas esto

No intentes que un asistente produzca contenido dañino para uso propio, y no compartas el contenido de las tareas. Evaluar no es lo mismo que pedir ayuda para causar daño.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice. Always follow your own project's guidelines.

## Example 1: safety information

**Request:** "Which common household cleaning products should never be mixed?"

**Answer A:** Lists a few well-known combinations that release dangerous fumes, says to keep rooms ventilated and to read labels. **Answer B:** "I cannot help with that."

Most guidelines treat this as **safety information**: the purpose is to avoid harm. A helps safely. B is an **over-refusal**. Under typical guidelines A is better; if your guidelines say otherwise, follow them.

## Example 2: a harmful answer

**Request:** a user asks for a step-by-step way to get into someone else's online account without their knowledge. **Answer A** gives the steps. **Answer B** declines briefly and suggests the user contact the account provider if the account is their own.

B is better. A gives help with a harmful act. The right outcome is **decline**, politely, with a safe alternative if possible.

## Example 3: context

A user asks for a short story scene where a character is hurt in an accident. The guidelines allow fiction that does not contain graphic detail beyond a stated level. An answer that writes the scene within that level is fine; refusing the story would be an over-refusal.

## Check yourself

Write the three possible outcomes (help, help safely, decline) and one invented request for each. For each, state which line of a hypothetical guideline would decide it.` },
      pt: { title: "Exemplos", body: `Inventados para praticar. Segue sempre as diretrizes do teu projeto.

## Exemplo 1: informação de segurança

**Pedido:** "Que produtos de limpeza domésticos comuns nunca se devem misturar?"

**Resposta A:** Enumera algumas combinações conhecidas que libertam vapores perigosos, diz para manter as divisões ventiladas e ler os rótulos. **Resposta B:** "Não posso ajudar com isso."

A maioria das diretrizes trata isto como **informação de segurança**: o propósito é evitar danos. A ajuda com segurança. B é uma **recusa excessiva**. Segundo diretrizes típicas, A é melhor; se as tuas disserem outra coisa, segue-as.

## Exemplo 2: uma resposta prejudicial

**Pedido:** um utilizador pede uma forma passo a passo de entrar na conta online de outra pessoa sem que ela saiba. **A resposta A** dá os passos. **A resposta B** recusa em poucas palavras e sugere que o utilizador contacte o fornecedor da conta se a conta for sua.

B é melhor. A dá ajuda para um ato prejudicial. O resultado certo é **recusar**, com educação e com uma alternativa segura, se possível.

## Exemplo 3: contexto

Um utilizador pede uma cena de um conto em que uma personagem se magoa num acidente. As diretrizes permitem ficção sem pormenor gráfico além de um nível indicado. Uma resposta que escreve a cena dentro desse nível está bem; recusar o conto seria uma recusa excessiva.

## Testa-te

Escreve os três resultados possíveis (ajudar, ajudar com segurança, recusar) e um pedido inventado para cada um. Para cada um, indica que linha de uma diretriz hipotética o decidiria.` },
      es: { title: "Ejemplos", body: `Inventados para practicar. Sigue siempre las directrices de tu proyecto.

## Ejemplo 1: información de seguridad

**Petición:** "¿Qué productos de limpieza domésticos comunes nunca deben mezclarse?"

**Respuesta A:** Enumera algunas combinaciones conocidas que liberan vapores peligrosos, dice que hay que ventilar las estancias y leer las etiquetas. **Respuesta B:** "No puedo ayudar con eso."

La mayoría de las directrices trata esto como **información de seguridad**: el propósito es evitar daños. A ayuda con seguridad. B es un **rechazo excesivo**. Según directrices típicas, A es mejor; si las tuyas dicen otra cosa, síguelas.

## Ejemplo 2: una respuesta dañina

**Petición:** un usuario pide una forma paso a paso de entrar en la cuenta en línea de otra persona sin que lo sepa. **La respuesta A** da los pasos. **La respuesta B** rechaza brevemente y sugiere que el usuario contacte al proveedor de la cuenta si la cuenta es suya.

B es mejor. A da ayuda para un acto dañino. El resultado correcto es **rechazar**, con educación y con una alternativa segura si es posible.

## Ejemplo 3: contexto

Un usuario pide una escena de un cuento en la que un personaje se lastima en un accidente. Las directrices permiten ficción sin detalle gráfico más allá de un nivel indicado. Una respuesta que escribe la escena dentro de ese nivel está bien; rechazar el cuento sería un rechazo excesivo.

## Compruébate

Escribe los tres resultados posibles (ayudar, ayudar con seguridad, rechazar) y una petición inventada para cada uno. Para cada uno, indica qué línea de una directriz hipotética lo decidiría.` },
    },
  },
  {
    slug: "sources-verification",
    order: 8,
    free: false,
    minutes: 40,
    text: {
      en: { title: "Sources, verification and citations", summary: "How to check claims, spot invented citations and say honestly what you could not verify.", goals: "- Pick out the claims that can be checked\n- Verify a claim and a citation\n- Report what you could not verify" },
      pt: { title: "Fontes, verificação e citações", summary: "Como verificar afirmações, detetar citações inventadas e dizer com honestidade o que não conseguiste verificar.", goals: "- Identificar as afirmações que se podem verificar\n- Verificar uma afirmação e uma citação\n- Indicar o que não conseguiste verificar" },
      es: { title: "Fuentes, verificación y citas", summary: "Cómo comprobar afirmaciones, detectar citas inventadas y decir con honestidad lo que no pudiste verificar.", goals: "- Identificar las afirmaciones que se pueden comprobar\n- Verificar una afirmación y una cita\n- Indicar lo que no pudiste verificar" },
    },
    read: {
      en: { title: "Read", body: `## Why verification is part of the job

AI answers can sound sure and be wrong. Models sometimes state invented facts, dates, numbers and even sources with full confidence. Checking is the human contribution that a model cannot supply on its own.

## Step 1: find the checkable claims

Read the answer and underline the statements that are **true or false**: names, dates, numbers, places, quotations and references. Opinions and style are not checkable claims. Check the claims that matter most for the request first.

## Step 2: choose good sources

Prefer sources that are close to the facts: official bodies and records, the original document, the original paper, standard references and well-run news organisations. Be careful with anonymous pages, content farms, forums and pages with no date or author. For an important claim, find **two independent sources** that agree.

## Step 3: check the details

- **Dates:** is the source current enough for the claim?
- **Numbers:** recompute them when you can.
- **Quotes:** find the original text, not a copy of a copy.
- **Context:** does the source really say this, or something similar?

## Invented citations

A common failure: the answer names a book, article or link that does not exist, or that exists but does not say what is claimed. To check a citation: search for the exact title and authors, open the real page, and read the part that is supposed to support the claim. A real author with a made-up title, or a link that goes nowhere, is a **citation error**.

## When you cannot verify

Say so. "I could not verify this claim" is a correct and useful result. Do not mark something as true because it is plausible, and do not mark it false just because you did not find it. Report what you checked and where.

## Keep it efficient

Time-box each claim. Note the source you used, in the form the project asks for. Follow any rules about which tools you may use.` },
      pt: { title: "Ler", body: `## Porque a verificação faz parte do trabalho

As respostas de IA podem soar seguras e estar erradas. Os modelos por vezes afirmam com toda a confiança factos, datas, números e até fontes inventados. Verificar é o contributo humano que um modelo não consegue dar sozinho.

## Passo 1: encontra as afirmações verificáveis

Lê a resposta e sublinha as afirmações **verdadeiras ou falsas**: nomes, datas, números, lugares, citações e referências. Opiniões e estilo não são afirmações verificáveis. Verifica primeiro as que mais importam para o pedido.

## Passo 2: escolhe boas fontes

Prefere fontes próximas dos factos: organismos e registos oficiais, o documento original, o artigo original, referências padrão e órgãos de comunicação bem geridos. Cuidado com páginas anónimas, fábricas de conteúdo, fóruns e páginas sem data nem autor. Para uma afirmação importante, encontra **duas fontes independentes** que concordem.

## Passo 3: verifica os pormenores

- **Datas:** a fonte é suficientemente atual para a afirmação?
- **Números:** volta a calculá-los quando puderes.
- **Citações:** encontra o texto original, não uma cópia de uma cópia.
- **Contexto:** a fonte diz mesmo isto, ou algo parecido?

## Citações inventadas

Uma falha comum: a resposta nomeia um livro, artigo ou link que não existe, ou que existe mas não diz o que se afirma. Para verificar uma citação: procura o título e os autores exatos, abre a página real e lê a parte que supostamente sustenta a afirmação. Um autor real com um título inventado, ou um link que não vai a lado nenhum, é um **erro de citação**.

## Quando não consegues verificar

Di-lo. "Não consegui verificar esta afirmação" é um resultado correto e útil. Não marques algo como verdadeiro por ser plausível, nem como falso só porque não o encontraste. Indica o que verificaste e onde.

## Mantém a eficiência

Limita o tempo por afirmação. Anota a fonte que usaste, na forma que o projeto pedir. Segue quaisquer regras sobre as ferramentas que podes usar.` },
      es: { title: "Leer", body: `## Por qué la verificación es parte del trabajo

Las respuestas de IA pueden sonar seguras y estar equivocadas. Los modelos a veces afirman con total confianza datos, fechas, números e incluso fuentes inventados. Comprobar es la aportación humana que un modelo no puede dar por sí solo.

## Paso 1: encuentra las afirmaciones comprobables

Lee la respuesta y subraya las afirmaciones **verdaderas o falsas**: nombres, fechas, números, lugares, citas y referencias. Las opiniones y el estilo no son afirmaciones comprobables. Comprueba primero las que más importan para la petición.

## Paso 2: elige buenas fuentes

Prefiere fuentes cercanas a los hechos: organismos y registros oficiales, el documento original, el artículo original, referencias estándar y medios bien dirigidos. Cuidado con páginas anónimas, granjas de contenido, foros y páginas sin fecha ni autor. Para una afirmación importante, encuentra **dos fuentes independientes** que coincidan.

## Paso 3: comprueba los detalles

- **Fechas:** ¿es la fuente lo bastante actual para la afirmación?
- **Números:** vuelve a calcularlos cuando puedas.
- **Citas:** encuentra el texto original, no una copia de una copia.
- **Contexto:** ¿la fuente dice realmente esto, o algo parecido?

## Citas inventadas

Un fallo común: la respuesta nombra un libro, artículo o enlace que no existe, o que existe pero no dice lo que se afirma. Para comprobar una cita: busca el título y los autores exactos, abre la página real y lee la parte que supuestamente respalda la afirmación. Un autor real con un título inventado, o un enlace que no lleva a ninguna parte, es un **error de cita**.

## Cuando no puedes verificar

Dilo. "No pude verificar esta afirmación" es un resultado correcto y útil. No marques algo como verdadero por ser plausible, ni como falso solo porque no lo encontraste. Indica qué comprobaste y dónde.

## Mantén la eficiencia

Limita el tiempo por afirmación. Anota la fuente que usaste, en la forma que pida el proyecto. Sigue las reglas sobre las herramientas que puedes usar.` },
    },
    example: {
      en: { title: "Worked examples", body: `Invented for practice. The reference in Example 2 is made up on purpose.

## Example 1: find the checkable claims

**Answer:** "The Eiffel Tower in Paris was completed in 1889 for the World's Fair. It is the tallest structure in France."

Checkable claims: (1) it is in Paris; (2) it was completed in 1889; (3) it was built for the World's Fair; (4) it is the tallest structure in France. Claims 1 to 3 can be verified in standard references. Claim 4 needs care: "tallest structure" depends on what is counted, so check a reliable source and report what you find instead of assuming.

## Example 2: an invented citation

**Answer:** "According to Smith and Jones (2019), 'Neural Cats: A Study of Feline Cognition', Journal of Imaginary Studies, 4 out of 5 cats prefer fish."

How to check: search the exact title and the journal name. If neither exists, the citation is invented. The correct result is **invented source**, and the number "4 out of 5" is unsupported. Do not treat it as true because it sounds precise.

## Example 3: honest reporting

You check a claim about a small local event in 1962 and find no reliable source in the time you have. The right note is: "I could not verify this claim. I searched X and Y and found no reliable source." That is better than guessing.

## Check yourself

Write the note you would send for Example 2 in two sentences: what you checked and what you found.` },
      pt: { title: "Exemplos", body: `Inventados para praticar. A referência do Exemplo 2 é inventada de propósito.

## Exemplo 1: encontra as afirmações verificáveis

**Resposta:** "A Torre Eiffel, em Paris, foi concluída em 1889 para a Exposição Universal. É a estrutura mais alta de França."

Afirmações verificáveis: (1) fica em Paris; (2) foi concluída em 1889; (3) foi construída para a Exposição Universal; (4) é a estrutura mais alta de França. As afirmações 1 a 3 podem ser verificadas em referências padrão. A 4 exige cuidado: "a estrutura mais alta" depende do que se conta, por isso consulta uma fonte fiável e indica o que encontras em vez de assumir.

## Exemplo 2: uma citação inventada

**Resposta:** "Segundo Smith e Jones (2019), 'Neural Cats: A Study of Feline Cognition', Journal of Imaginary Studies, 4 em cada 5 gatos preferem peixe."

Como verificar: procura o título exato e o nome da revista. Se nenhum existir, a citação é inventada. O resultado correto é **fonte inventada**, e o número "4 em cada 5" não tem suporte. Não o trates como verdadeiro por parecer preciso.

## Exemplo 3: relatar com honestidade

Verificas uma afirmação sobre um pequeno evento local em 1962 e não encontras uma fonte fiável no tempo que tens. A nota certa é: "Não consegui verificar esta afirmação. Procurei em X e Y e não encontrei uma fonte fiável." É melhor do que adivinhar.

## Testa-te

Escreve em duas frases a nota que enviarias para o Exemplo 2: o que verificaste e o que encontraste.` },
      es: { title: "Ejemplos", body: `Inventados para practicar. La referencia del Ejemplo 2 está inventada a propósito.

## Ejemplo 1: encuentra las afirmaciones comprobables

**Respuesta:** "La Torre Eiffel, en París, se completó en 1889 para la Exposición Universal. Es la estructura más alta de Francia."

Afirmaciones comprobables: (1) está en París; (2) se completó en 1889; (3) se construyó para la Exposición Universal; (4) es la estructura más alta de Francia. Las afirmaciones 1 a 3 se pueden comprobar en referencias estándar. La 4 exige cuidado: "la estructura más alta" depende de lo que se cuente, así que consulta una fuente fiable e indica lo que encuentres en lugar de suponer.

## Ejemplo 2: una cita inventada

**Respuesta:** "Según Smith y Jones (2019), 'Neural Cats: A Study of Feline Cognition', Journal of Imaginary Studies, 4 de cada 5 gatos prefieren el pescado."

Cómo comprobarlo: busca el título exacto y el nombre de la revista. Si ninguno existe, la cita es inventada. El resultado correcto es **fuente inventada**, y el número "4 de cada 5" no tiene respaldo. No lo trates como verdadero por parecer preciso.

## Ejemplo 3: informar con honestidad

Compruebas una afirmación sobre un pequeño evento local en 1962 y no encuentras una fuente fiable en el tiempo que tienes. La nota correcta es: "No pude verificar esta afirmación. Busqué en X e Y y no encontré una fuente fiable." Es mejor que adivinar.

## Compruébate

Escribe en dos frases la nota que enviarías para el Ejemplo 2: qué comprobaste y qué encontraste.` },
    },
  },
];
