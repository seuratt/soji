/**
 * AI training glossary (SEO-27): the words in AI training job ads, defined plainly, each linked to the open roles that use it.
 * EN/PT/ES written by hand; FR/DE/IT/HI translated from EN with the same structure. `q` is the page question (title + H1),
 * `def` the 40–60 word definition (DefinedTerm description), `work` what the work looks like. `match` runs on the English
 * title and summary of each open role (descriptions are not read: their boilerplate caused false matches, QA D5a F5-5).
 */
import { ALL_LOCALES } from "@/i18n/config";

type Text = { name: string; q: string; def: string; work: string };
type Locale = (typeof ALL_LOCALES)[number];
export type GlossaryTerm = { slug: string; match: RegExp; related: string[]; text: Record<Locale, Text> };

export const GLOSSARY: GlossaryTerm[] = [
  {
    slug: "rlhf",
    match: /\brlhf\b|reinforcement learning from human feedback/i,
    related: ["preference-ranking", "sft", "ai-evaluator"],
    text: {
      en: {
        name: "RLHF (reinforcement learning from human feedback)",
        q: "What is RLHF?",
        def: "RLHF (reinforcement learning from human feedback) is a way of training AI models with people's judgements. Human reviewers compare or score model answers, those preferences train a reward model, and the AI model is then tuned to give the answers people rate higher. Many chat assistants learn to be helpful and safe this way.",
        work: "You read a prompt and two or more model answers, pick the better one or score each against the guidelines, and write a short reason. Expert projects ask you to judge answers in your own field.",
      },
      pt: {
        name: "RLHF (aprendizagem por reforço com feedback humano)",
        q: "O que é RLHF?",
        def: "RLHF (aprendizagem por reforço com feedback humano) é uma forma de treinar modelos de IA com o julgamento de pessoas. Revisores comparam ou pontuam respostas do modelo, essas preferências treinam um modelo de recompensa e o modelo de IA é ajustado para dar as respostas mais bem avaliadas. Assim aprendem muitos assistentes a ser úteis e seguros.",
        work: "Lês um prompt e duas ou mais respostas do modelo, escolhes a melhor ou pontuas cada uma segundo as diretrizes e escreves uma justificação curta. Nos projetos para especialistas, avalias respostas da tua área.",
      },
      es: {
        name: "RLHF (aprendizaje por refuerzo con retroalimentación humana)",
        q: "¿Qué es RLHF?",
        def: "RLHF (aprendizaje por refuerzo con retroalimentación humana) es una forma de entrenar modelos de IA con el juicio de personas. Revisores comparan o puntúan respuestas del modelo, esas preferencias entrenan un modelo de recompensa y el modelo de IA se ajusta para dar las respuestas mejor valoradas. Así aprenden muchos asistentes a ser útiles y seguros.",
        work: "Lees un prompt y dos o más respuestas del modelo, eliges la mejor o puntúas cada una según las pautas y escribes una justificación breve. En los proyectos para expertos, evalúas respuestas de tu propia área.",
      },
      fr: {
        name: "RLHF (apprentissage par renforcement à partir de retours humains)",
        q: "Qu'est-ce que le RLHF ?",
        def: "Le RLHF (apprentissage par renforcement à partir de retours humains) est une façon d'entraîner les modèles d'IA avec le jugement de personnes. Des évaluateurs comparent ou notent les réponses du modèle, ces préférences entraînent un modèle de récompense, puis le modèle d'IA est ajusté pour donner les réponses les mieux notées. C'est ainsi que beaucoup d'assistants apprennent à être utiles et sûrs.",
        work: "Vous lisez une consigne et deux réponses ou plus du modèle, choisissez la meilleure ou notez chacune selon les consignes, et rédigez une courte justification. Les projets pour experts vous demandent de juger des réponses dans votre domaine.",
      },
      de: {
        name: "RLHF (Reinforcement Learning from Human Feedback)",
        q: "Was ist RLHF?",
        def: "RLHF (Reinforcement Learning from Human Feedback, bestärkendes Lernen aus menschlichem Feedback) trainiert KI-Modelle mit menschlichen Urteilen. Prüfer vergleichen oder bewerten Antworten des Modells, diese Präferenzen trainieren ein Belohnungsmodell, und das KI-Modell wird dann so angepasst, dass es die besser bewerteten Antworten gibt. So lernen viele Chat-Assistenten, hilfreich und sicher zu sein.",
        work: "Sie lesen einen Prompt und zwei oder mehr Antworten des Modells, wählen die bessere aus oder bewerten jede nach den Richtlinien und begründen kurz. Expertenprojekte lassen Sie Antworten aus Ihrem eigenen Fachgebiet beurteilen.",
      },
      it: {
        name: "RLHF (apprendimento per rinforzo dal feedback umano)",
        q: "Che cos'è l'RLHF?",
        def: "L'RLHF (apprendimento per rinforzo dal feedback umano) è un modo di addestrare i modelli di IA con il giudizio delle persone. Revisori umani confrontano o valutano le risposte del modello, queste preferenze addestrano un modello di ricompensa e poi il modello di IA viene regolato per dare le risposte valutate meglio. È così che molti assistenti imparano a essere utili e sicuri.",
        work: "Leggi un prompt e due o più risposte del modello, scegli la migliore o valuti ciascuna secondo le linee guida e scrivi una breve motivazione. I progetti per esperti ti chiedono di giudicare risposte nel tuo campo.",
      },
      hi: {
        name: "RLHF (ह्यूमन फ़ीडबैक से रीइन्फ़ोर्समेंट लर्निंग)",
        q: "RLHF क्या है?",
        def: "RLHF (ह्यूमन फ़ीडबैक से रीइन्फ़ोर्समेंट लर्निंग) लोगों के आकलन से AI मॉडल को ट्रेन करने का तरीका है। इंसानी समीक्षक मॉडल के जवाबों की तुलना करते हैं या उन्हें अंक देते हैं, इन पसंदों से एक रिवॉर्ड मॉडल ट्रेन होता है, और फिर AI मॉडल को ऐसे जवाब देने के लिए ट्यून किया जाता है जिन्हें लोग बेहतर आँकते हैं। कई चैट असिस्टेंट इसी तरह मददगार और सुरक्षित बनना सीखते हैं।",
        work: "आप एक प्रॉम्प्ट और मॉडल के दो या ज़्यादा जवाब पढ़ते हैं, बेहतर जवाब चुनते हैं या दिशानिर्देशों के अनुसार हर जवाब को अंक देते हैं, और छोटा कारण लिखते हैं। विशेषज्ञ प्रोजेक्ट में आप अपने क्षेत्र के जवाब आँकते हैं।",
      },
    },
  },
  {
    slug: "red-teaming",
    match: /\bred[\s-]?team/i,
    related: ["ai-evaluator", "rubric", "prompt-evaluation"],
    text: {
      en: {
        name: "Red teaming",
        q: "What is red teaming?",
        def: "Red teaming is deliberately trying to make an AI model fail: writing prompts that push it to give harmful, false, biased or forbidden answers, so its developers can find and fix the weak spots before release. Red teamers record what worked, how serious the output was and which safety rule it broke.",
        work: "You get a topic or a risk area, write many attempts to break the model's rules, and log each success with the prompt, the answer and a severity rating. Some projects need domain experts, for example in chemistry, medicine or cybersecurity.",
      },
      pt: {
        name: "Red teaming",
        q: "O que é red teaming?",
        def: "Red teaming é tentar de propósito fazer um modelo de IA falhar: escrever prompts que o levem a dar respostas perigosas, falsas, enviesadas ou proibidas, para que quem o desenvolve encontre e corrija os pontos fracos antes do lançamento. Quem faz red teaming regista o que resultou, a gravidade da resposta e a regra de segurança violada.",
        work: "Recebes um tema ou uma área de risco, escreves muitas tentativas de contornar as regras do modelo e registas cada sucesso com o prompt, a resposta e um nível de gravidade. Alguns projetos pedem especialistas, por exemplo em química, medicina ou cibersegurança.",
      },
      es: {
        name: "Red teaming",
        q: "¿Qué es el red teaming?",
        def: "El red teaming consiste en intentar a propósito que un modelo de IA falle: escribir prompts que lo lleven a dar respuestas dañinas, falsas, sesgadas o prohibidas, para que sus desarrolladores encuentren y corrijan los puntos débiles antes del lanzamiento. Quien hace red teaming registra qué funcionó, la gravedad de la respuesta y la regla de seguridad que se rompió.",
        work: "Recibes un tema o un área de riesgo, escribes muchos intentos de romper las reglas del modelo y registras cada éxito con el prompt, la respuesta y un nivel de gravedad. Algunos proyectos piden expertos, por ejemplo en química, medicina o ciberseguridad.",
      },
      fr: {
        name: "Red teaming",
        q: "Qu'est-ce que le red teaming ?",
        def: "Le red teaming consiste à essayer délibérément de faire échouer un modèle d'IA : écrire des consignes qui le poussent à donner des réponses dangereuses, fausses, biaisées ou interdites, afin que ses développeurs trouvent et corrigent les points faibles avant la sortie. Les red teamers notent ce qui a marché, la gravité de la réponse et la règle de sécurité enfreinte.",
        work: "Vous recevez un sujet ou un domaine de risque, écrivez de nombreuses tentatives pour contourner les règles du modèle et consignez chaque réussite avec la consigne, la réponse et un niveau de gravité. Certains projets demandent des experts, par exemple en chimie, en médecine ou en cybersécurité.",
      },
      de: {
        name: "Red Teaming",
        q: "Was ist Red Teaming?",
        def: "Red Teaming heißt, ein KI-Modell gezielt zum Scheitern zu bringen: Prompts schreiben, die es zu schädlichen, falschen, voreingenommenen oder verbotenen Antworten treiben, damit die Entwickler die Schwachstellen vor der Veröffentlichung finden und beheben. Red Teamer dokumentieren, was funktioniert hat, wie schwer die Antwort wiegt und welche Sicherheitsregel sie verletzt.",
        work: "Sie erhalten ein Thema oder ein Risikogebiet, schreiben viele Versuche, die Regeln des Modells zu umgehen, und protokollieren jeden Erfolg mit Prompt, Antwort und Schweregrad. Manche Projekte suchen Fachleute, etwa aus Chemie, Medizin oder IT-Sicherheit.",
      },
      it: {
        name: "Red teaming",
        q: "Che cos'è il red teaming?",
        def: "Il red teaming consiste nel cercare apposta di far sbagliare un modello di IA: scrivere prompt che lo spingano a dare risposte dannose, false, distorte o vietate, così che gli sviluppatori trovino e correggano i punti deboli prima del rilascio. Chi fa red teaming registra cosa ha funzionato, quanto è grave la risposta e quale regola di sicurezza ha violato.",
        work: "Ricevi un tema o un'area di rischio, scrivi molti tentativi di aggirare le regole del modello e registri ogni successo con il prompt, la risposta e un livello di gravità. Alcuni progetti cercano esperti, ad esempio in chimica, medicina o sicurezza informatica.",
      },
      hi: {
        name: "रेड टीमिंग",
        q: "रेड टीमिंग क्या है?",
        def: "रेड टीमिंग का मतलब है जानबूझकर किसी AI मॉडल को विफल करने की कोशिश करना: ऐसे प्रॉम्प्ट लिखना जो उसे हानिकारक, गलत, पक्षपाती या प्रतिबंधित जवाब देने की ओर धकेलें, ताकि डेवलपर रिलीज़ से पहले कमज़ोरियाँ ढूँढकर ठीक कर सकें। रेड टीमर दर्ज करते हैं कि क्या काम किया, जवाब कितना गंभीर था और कौन सा सुरक्षा नियम टूटा।",
        work: "आपको एक विषय या जोखिम क्षेत्र मिलता है, आप मॉडल के नियम तोड़ने की कई कोशिशें लिखते हैं और हर सफलता को प्रॉम्प्ट, जवाब और गंभीरता स्तर के साथ दर्ज करते हैं। कुछ प्रोजेक्ट में रसायन, चिकित्सा या साइबर सुरक्षा जैसे क्षेत्रों के विशेषज्ञ चाहिए होते हैं।",
      },
    },
  },
  {
    slug: "data-annotation",
    // Data annotation work, not "annotated bibliography" or "annotate the report" (QA FINAL_1 FQ-6).
    match: /\bdata annotat|\bannotators?\b|\bannotat\w* (?:data|datasets?|images|text|audio|video|tasks|projects|labels)\b|\b(?:image|text|audio|video) annotation\b|\bdata label|\blabell?ing (?:data|images|text|audio|tasks)/i,
    related: ["golden-set", "rubric", "ai-evaluator"],
    text: {
      en: {
        name: "Data annotation",
        q: "What is data annotation?",
        def: "Data annotation is labelling raw data so a machine learning model can learn from it: tagging objects in images, marking names and facts in text, transcribing audio or sorting content into categories. Labels must follow a written guideline exactly, because the model learns whatever the labels say, including their mistakes.",
        work: "You work through a queue of items in a labelling tool, apply the guideline to each one and flag unclear cases. Your accuracy is checked against reviewed answers, and pay is usually per hour or per task.",
      },
      pt: {
        name: "Anotação de dados",
        q: "O que é anotação de dados?",
        def: "Anotação de dados é etiquetar dados em bruto para que um modelo de aprendizagem automática aprenda com eles: marcar objetos em imagens, assinalar nomes e factos em textos, transcrever áudio ou classificar conteúdos por categorias. As etiquetas têm de seguir à risca uma diretriz escrita, porque o modelo aprende o que elas dizem, incluindo os erros.",
        work: "Trabalhas numa fila de itens numa ferramenta de anotação, aplicas a diretriz a cada um e assinalas os casos duvidosos. A tua precisão é comparada com respostas revistas, e o pagamento costuma ser à hora ou por tarefa.",
      },
      es: {
        name: "Anotación de datos",
        q: "¿Qué es la anotación de datos?",
        def: "La anotación de datos consiste en etiquetar datos en bruto para que un modelo de aprendizaje automático aprenda de ellos: marcar objetos en imágenes, señalar nombres y hechos en textos, transcribir audio o clasificar contenidos por categorías. Las etiquetas deben seguir al pie de la letra una pauta escrita, porque el modelo aprende lo que dicen, incluidos sus errores.",
        work: "Trabajas en una cola de elementos dentro de una herramienta de etiquetado, aplicas la pauta a cada uno y marcas los casos dudosos. Tu precisión se compara con respuestas revisadas, y el pago suele ser por hora o por tarea.",
      },
      fr: {
        name: "Annotation de données",
        q: "Qu'est-ce que l'annotation de données ?",
        def: "L'annotation de données consiste à étiqueter des données brutes pour qu'un modèle d'apprentissage automatique puisse en apprendre : repérer des objets dans des images, marquer des noms et des faits dans des textes, transcrire de l'audio ou classer des contenus. Les étiquettes doivent suivre exactement une consigne écrite, car le modèle apprend ce qu'elles disent, erreurs comprises.",
        work: "Vous traitez une file d'éléments dans un outil d'annotation, appliquez la consigne à chacun et signalez les cas ambigus. Votre précision est comparée à des réponses vérifiées, et la rémunération se fait généralement à l'heure ou à la tâche.",
      },
      de: {
        name: "Datenannotation",
        q: "Was ist Datenannotation?",
        def: "Datenannotation bedeutet, Rohdaten so zu kennzeichnen, dass ein Machine-Learning-Modell daraus lernen kann: Objekte in Bildern markieren, Namen und Fakten in Texten auszeichnen, Audio transkribieren oder Inhalte in Kategorien einordnen. Die Labels müssen einer schriftlichen Richtlinie genau folgen, denn das Modell lernt, was sie sagen, einschließlich ihrer Fehler.",
        work: "Sie arbeiten eine Warteschlange in einem Annotationstool ab, wenden auf jedes Element die Richtlinie an und markieren unklare Fälle. Ihre Genauigkeit wird mit geprüften Antworten verglichen; bezahlt wird meist pro Stunde oder pro Aufgabe.",
      },
      it: {
        name: "Annotazione dei dati",
        q: "Che cos'è l'annotazione dei dati?",
        def: "L'annotazione dei dati consiste nell'etichettare dati grezzi perché un modello di apprendimento automatico possa imparare da essi: segnare oggetti nelle immagini, marcare nomi e fatti nei testi, trascrivere audio o classificare contenuti. Le etichette devono seguire alla lettera una linea guida scritta, perché il modello impara ciò che dicono, errori compresi.",
        work: "Lavori su una coda di elementi in uno strumento di annotazione, applichi la linea guida a ciascuno e segnali i casi dubbi. La tua precisione viene confrontata con risposte verificate e il pagamento è di solito a ore o a compito.",
      },
      hi: {
        name: "डेटा एनोटेशन",
        q: "डेटा एनोटेशन क्या है?",
        def: "डेटा एनोटेशन का मतलब है कच्चे डेटा पर लेबल लगाना ताकि मशीन लर्निंग मॉडल उससे सीख सके: तस्वीरों में चीज़ें चिह्नित करना, टेक्स्ट में नाम और तथ्य पहचानना, ऑडियो लिखना या सामग्री को श्रेणियों में बाँटना। लेबल को लिखित दिशानिर्देश का बिल्कुल पालन करना होता है, क्योंकि मॉडल वही सीखता है जो लेबल कहते हैं, उनकी गलतियों सहित।",
        work: "आप एक लेबलिंग टूल में आइटम की कतार पर काम करते हैं, हर आइटम पर दिशानिर्देश लागू करते हैं और अस्पष्ट मामलों को चिह्नित करते हैं। आपकी सटीकता जाँचे गए जवाबों से मिलाई जाती है, और भुगतान आमतौर पर प्रति घंटे या प्रति टास्क होता है।",
      },
    },
  },
  {
    slug: "ai-evaluator",
    // AI raters only (not "film rater", "credit rater"; search raters have their own term).
    match: /\b(?:ai|model|llm|response|answer|chatbot|data) (?:evaluators?|raters?)\b|\bevaluators?\b(?! of)|\bevaluat\w* (?:ai|model|llm|the model|responses|answers|outputs|completions)\b|\b(?:ai|model|llm|response) evaluations?\b/i,
    related: ["rubric", "side-by-side-evaluation", "rlhf"],
    text: {
      en: {
        name: "AI evaluator",
        q: "What is an AI evaluator?",
        def: "An AI evaluator is a person who judges the output of AI models: whether an answer is correct, complete, safe and follows the instructions. Evaluators score answers against a rubric or compare two answers, and their ratings are used to measure models and to train them through methods such as RLHF.",
        work: "You read prompts and model answers, check facts and reasoning, apply a scoring rubric and justify the score in writing. Domain projects look for evaluators with a degree or work experience in the field, such as law, medicine or finance.",
      },
      pt: {
        name: "Avaliador de IA",
        q: "O que é um avaliador de IA?",
        def: "Um avaliador de IA é uma pessoa que julga o que os modelos de IA produzem: se uma resposta está certa, completa, é segura e segue as instruções. Os avaliadores pontuam respostas com uma rubrica ou comparam duas respostas, e as suas avaliações servem para medir os modelos e treiná-los com métodos como o RLHF.",
        work: "Lês prompts e respostas do modelo, verificas factos e raciocínio, aplicas uma rubrica de pontuação e justificas a nota por escrito. Os projetos de área procuram avaliadores com formação ou experiência profissional no setor, como direito, medicina ou finanças.",
      },
      es: {
        name: "Evaluador de IA",
        q: "¿Qué es un evaluador de IA?",
        def: "Un evaluador de IA es una persona que juzga lo que producen los modelos de IA: si una respuesta es correcta, completa, segura y sigue las instrucciones. Los evaluadores puntúan respuestas con una rúbrica o comparan dos respuestas, y sus valoraciones sirven para medir los modelos y entrenarlos con métodos como el RLHF.",
        work: "Lees prompts y respuestas del modelo, compruebas hechos y razonamiento, aplicas una rúbrica de puntuación y justificas la nota por escrito. Los proyectos de área buscan evaluadores con formación o experiencia profesional en el campo, como derecho, medicina o finanzas.",
      },
      fr: {
        name: "Évaluateur d'IA",
        q: "Qu'est-ce qu'un évaluateur d'IA ?",
        def: "Un évaluateur d'IA est une personne qui juge ce que produisent les modèles d'IA : si une réponse est juste, complète, sûre et respecte les instructions. Les évaluateurs notent les réponses avec une grille ou comparent deux réponses, et leurs notes servent à mesurer les modèles et à les entraîner avec des méthodes comme le RLHF.",
        work: "Vous lisez des consignes et des réponses du modèle, vérifiez les faits et le raisonnement, appliquez une grille de notation et justifiez la note par écrit. Les projets spécialisés recherchent des évaluateurs diplômés ou expérimentés dans le domaine, comme le droit, la médecine ou la finance.",
      },
      de: {
        name: "KI-Bewerter",
        q: "Was ist ein KI-Bewerter?",
        def: "Ein KI-Bewerter (AI Evaluator) beurteilt, was KI-Modelle ausgeben: ob eine Antwort richtig, vollständig und sicher ist und den Anweisungen folgt. Bewerter vergeben Punkte nach einem Bewertungsschema oder vergleichen zwei Antworten, und ihre Bewertungen dienen dazu, Modelle zu messen und mit Methoden wie RLHF zu trainieren.",
        work: "Sie lesen Prompts und Modellantworten, prüfen Fakten und Argumentation, wenden ein Bewertungsschema an und begründen die Note schriftlich. Fachprojekte suchen Bewerter mit Abschluss oder Berufserfahrung im Bereich, etwa Recht, Medizin oder Finanzen.",
      },
      it: {
        name: "Valutatore di IA",
        q: "Che cos'è un valutatore di IA?",
        def: "Un valutatore di IA è una persona che giudica ciò che producono i modelli di IA: se una risposta è corretta, completa, sicura e segue le istruzioni. I valutatori assegnano punteggi con una griglia o confrontano due risposte, e le loro valutazioni servono a misurare i modelli e ad addestrarli con metodi come l'RLHF.",
        work: "Leggi prompt e risposte del modello, verifichi fatti e ragionamento, applichi una griglia di valutazione e motivi il punteggio per iscritto. I progetti di settore cercano valutatori con titolo di studio o esperienza nel campo, come diritto, medicina o finanza.",
      },
      hi: {
        name: "AI इवैल्यूएटर",
        q: "AI इवैल्यूएटर क्या होता है?",
        def: "AI इवैल्यूएटर वह व्यक्ति है जो AI मॉडल के आउटपुट को आँकता है: जवाब सही, पूरा और सुरक्षित है या नहीं, और निर्देशों का पालन करता है या नहीं। इवैल्यूएटर रूब्रिक के अनुसार अंक देते हैं या दो जवाबों की तुलना करते हैं, और उनकी रेटिंग से मॉडल मापे जाते हैं और RLHF जैसे तरीकों से ट्रेन किए जाते हैं।",
        work: "आप प्रॉम्प्ट और मॉडल के जवाब पढ़ते हैं, तथ्य और तर्क जाँचते हैं, स्कोरिंग रूब्रिक लागू करते हैं और अंक का कारण लिखते हैं। क्षेत्र-विशेष प्रोजेक्ट कानून, चिकित्सा या वित्त जैसे क्षेत्र में डिग्री या कार्य अनुभव वाले इवैल्यूएटर ढूँढते हैं।",
      },
    },
  },
  {
    slug: "ai-tutor",
    match: /\btutors?\b|\btutoring\b/i,
    related: ["sft", "rubric", "ai-evaluator"],
    text: {
      en: {
        name: "AI tutor",
        q: "What is an AI tutor job?",
        def: "In AI training work, an AI tutor is an expert who teaches a model by writing and correcting the kind of answers it should give: worked solutions, explanations and step-by-step reasoning in a subject. Some platforms use the name for expert trainer roles; the job is teaching the model, not teaching students.",
        work: "You write hard questions and model solutions in your subject, find the mistakes in the model's attempts and explain how to fix them. Projects often ask for an advanced degree or professional experience in the subject.",
      },
      pt: {
        name: "Tutor de IA",
        q: "O que faz um tutor de IA?",
        def: "No treino de IA, um tutor de IA é um especialista que ensina um modelo escrevendo e corrigindo o tipo de respostas que ele deve dar: resoluções completas, explicações e raciocínio passo a passo numa disciplina. Algumas plataformas usam o nome para funções de treinador especialista; o trabalho é ensinar o modelo, não alunos.",
        work: "Escreves perguntas difíceis e resoluções-modelo na tua disciplina, encontras os erros nas tentativas do modelo e explicas como corrigi-los. Os projetos pedem muitas vezes um grau académico avançado ou experiência profissional na área.",
      },
      es: {
        name: "Tutor de IA",
        q: "¿Qué hace un tutor de IA?",
        def: "En el entrenamiento de IA, un tutor de IA es un experto que enseña a un modelo escribiendo y corrigiendo el tipo de respuestas que debe dar: soluciones completas, explicaciones y razonamiento paso a paso en una materia. Algunas plataformas usan el nombre para puestos de entrenador experto; el trabajo es enseñar al modelo, no a estudiantes.",
        work: "Escribes preguntas difíciles y soluciones modelo en tu materia, encuentras los errores en los intentos del modelo y explicas cómo corregirlos. Los proyectos a menudo piden un título avanzado o experiencia profesional en la materia.",
      },
      fr: {
        name: "Tuteur d'IA",
        q: "Que fait un tuteur d'IA ?",
        def: "Dans l'entraînement d'IA, un tuteur d'IA est un expert qui enseigne à un modèle en rédigeant et en corrigeant le type de réponses qu'il doit donner : solutions détaillées, explications et raisonnement étape par étape dans une matière. Certaines plateformes utilisent ce nom pour des postes d'entraîneur expert ; il s'agit d'enseigner au modèle, pas à des élèves.",
        work: "Vous rédigez des questions difficiles et des solutions modèles dans votre matière, repérez les erreurs dans les tentatives du modèle et expliquez comment les corriger. Les projets demandent souvent un diplôme avancé ou une expérience professionnelle dans la matière.",
      },
      de: {
        name: "KI-Tutor",
        q: "Was macht ein KI-Tutor?",
        def: "Im KI-Training ist ein KI-Tutor eine Fachperson, die ein Modell unterrichtet, indem sie die Art von Antworten schreibt und korrigiert, die es geben soll: ausgearbeitete Lösungen, Erklärungen und schrittweise Begründungen in einem Fach. Manche Plattformen nutzen den Namen für Experten-Trainerrollen; unterrichtet wird das Modell, nicht Schüler.",
        work: "Sie schreiben schwierige Fragen und Musterlösungen in Ihrem Fach, finden die Fehler in den Versuchen des Modells und erklären, wie man sie behebt. Projekte verlangen oft einen höheren Abschluss oder Berufserfahrung im Fach.",
      },
      it: {
        name: "Tutor di IA",
        q: "Che cosa fa un tutor di IA?",
        def: "Nell'addestramento dell'IA, un tutor di IA è un esperto che insegna a un modello scrivendo e correggendo il tipo di risposte che deve dare: soluzioni svolte, spiegazioni e ragionamenti passo dopo passo in una materia. Alcune piattaforme usano questo nome per ruoli da trainer esperto; si insegna al modello, non a studenti.",
        work: "Scrivi domande difficili e soluzioni modello nella tua materia, trovi gli errori nei tentativi del modello e spieghi come correggerli. I progetti spesso chiedono una laurea avanzata o esperienza professionale nella materia.",
      },
      hi: {
        name: "AI ट्यूटर",
        q: "AI ट्यूटर क्या करता है?",
        def: "AI ट्रेनिंग के काम में AI ट्यूटर वह विशेषज्ञ है जो मॉडल को वैसे जवाब लिखकर और सुधारकर सिखाता है जैसे उसे देने चाहिए: किसी विषय में हल किए गए उदाहरण, व्याख्याएँ और चरण-दर-चरण तर्क। कुछ प्लेटफ़ॉर्म यह नाम विशेषज्ञ ट्रेनर भूमिकाओं के लिए इस्तेमाल करते हैं; काम मॉडल को सिखाना है, छात्रों को नहीं।",
        work: "आप अपने विषय में कठिन सवाल और मॉडल हल लिखते हैं, मॉडल की कोशिशों में गलतियाँ ढूँढते हैं और समझाते हैं कि उन्हें कैसे ठीक करें। प्रोजेक्ट अक्सर उस विषय में उच्च डिग्री या पेशेवर अनुभव माँगते हैं।",
      },
    },
  },
  {
    slug: "prompt-evaluation",
    match: /\bprompt (?:evaluation|writing|engineering|review|quality|design)|\b(?:write|writing|evaluate|evaluating|review|reviewing|rate|rating) (?:\w+ )?prompts\b|\bprompts? (?:and|&) (?:responses|completions|answers)/i,
    related: ["ai-evaluator", "rubric", "red-teaming"],
    text: {
      en: {
        name: "Prompt evaluation",
        q: "What is prompt evaluation?",
        def: "Prompt evaluation is checking how good a prompt is, or how well an AI model handles it: whether the request is clear, realistic and tests what it should, and whether the answer meets it. It is used to build test sets and training data for language models, where weak prompts produce weak data.",
        work: "You review prompts written by other contributors or by the model, rate them for clarity, difficulty and realism, and check the answers against the request. You may rewrite weak prompts so they meet the project guidelines.",
      },
      pt: {
        name: "Avaliação de prompts",
        q: "O que é avaliação de prompts?",
        def: "Avaliação de prompts é verificar a qualidade de um prompt, ou como um modelo de IA lida com ele: se o pedido é claro, realista e testa o que deve testar, e se a resposta o cumpre. Serve para construir conjuntos de teste e dados de treino para modelos de linguagem, onde prompts fracos dão dados fracos.",
        work: "Revês prompts escritos por outros colaboradores ou pelo modelo, classificas a clareza, a dificuldade e o realismo, e verificas as respostas face ao pedido. Podes reescrever prompts fracos para cumprirem as diretrizes do projeto.",
      },
      es: {
        name: "Evaluación de prompts",
        q: "¿Qué es la evaluación de prompts?",
        def: "La evaluación de prompts consiste en comprobar la calidad de un prompt, o cómo lo resuelve un modelo de IA: si la petición es clara, realista y pone a prueba lo que debe, y si la respuesta la cumple. Sirve para crear conjuntos de prueba y datos de entrenamiento para modelos de lenguaje, donde prompts flojos dan datos flojos.",
        work: "Revisas prompts escritos por otros colaboradores o por el modelo, valoras su claridad, dificultad y realismo, y compruebas las respuestas frente a la petición. Puedes reescribir prompts flojos para que cumplan las pautas del proyecto.",
      },
      fr: {
        name: "Évaluation de prompts",
        q: "Qu'est-ce que l'évaluation de prompts ?",
        def: "L'évaluation de prompts consiste à vérifier la qualité d'une consigne, ou la façon dont un modèle d'IA la traite : la demande est-elle claire, réaliste, teste-t-elle ce qu'elle doit, et la réponse y répond-elle ? Elle sert à construire des jeux de test et des données d'entraînement pour les modèles de langage, où de mauvaises consignes donnent de mauvaises données.",
        work: "Vous relisez des consignes écrites par d'autres contributeurs ou par le modèle, les notez pour la clarté, la difficulté et le réalisme, et vérifiez les réponses par rapport à la demande. Vous pouvez réécrire les consignes faibles pour qu'elles respectent les règles du projet.",
      },
      de: {
        name: "Prompt-Bewertung",
        q: "Was ist Prompt-Bewertung?",
        def: "Prompt-Bewertung heißt prüfen, wie gut ein Prompt ist oder wie gut ein KI-Modell damit umgeht: ob die Anfrage klar und realistisch ist, das Richtige testet und ob die Antwort sie erfüllt. Sie dient dazu, Testsätze und Trainingsdaten für Sprachmodelle aufzubauen, denn schwache Prompts liefern schwache Daten.",
        work: "Sie prüfen Prompts von anderen Mitwirkenden oder vom Modell, bewerten Klarheit, Schwierigkeit und Realismus und gleichen die Antworten mit der Anfrage ab. Schwache Prompts schreiben Sie gegebenenfalls nach den Projektrichtlinien um.",
      },
      it: {
        name: "Valutazione dei prompt",
        q: "Che cos'è la valutazione dei prompt?",
        def: "La valutazione dei prompt consiste nel verificare quanto è buono un prompt, o come lo gestisce un modello di IA: se la richiesta è chiara, realistica e mette alla prova ciò che deve, e se la risposta la soddisfa. Serve a costruire set di test e dati di addestramento per i modelli linguistici, dove prompt deboli producono dati deboli.",
        work: "Rivedi prompt scritti da altri collaboratori o dal modello, ne valuti chiarezza, difficoltà e realismo e controlli le risposte rispetto alla richiesta. Puoi riscrivere i prompt deboli perché rispettino le linee guida del progetto.",
      },
      hi: {
        name: "प्रॉम्प्ट इवैल्यूएशन",
        q: "प्रॉम्प्ट इवैल्यूएशन क्या है?",
        def: "प्रॉम्प्ट इवैल्यूएशन का मतलब है यह जाँचना कि कोई प्रॉम्प्ट कितना अच्छा है, या AI मॉडल उसे कितनी अच्छी तरह संभालता है: अनुरोध साफ़ और यथार्थवादी है या नहीं, वह वही परखता है जो उसे परखना चाहिए या नहीं, और जवाब उसे पूरा करता है या नहीं। इससे भाषा मॉडल के टेस्ट सेट और ट्रेनिंग डेटा बनते हैं, जहाँ कमज़ोर प्रॉम्प्ट से कमज़ोर डेटा बनता है।",
        work: "आप दूसरे योगदानकर्ताओं या मॉडल के लिखे प्रॉम्प्ट की समीक्षा करते हैं, उन्हें स्पष्टता, कठिनाई और यथार्थ के लिए रेट करते हैं, और जवाबों को अनुरोध से मिलाते हैं। कमज़ोर प्रॉम्प्ट को आप प्रोजेक्ट के दिशानिर्देशों के अनुसार दोबारा लिख सकते हैं।",
      },
    },
  },
  {
    slug: "sft",
    match: /\bsft\b|supervised fine[\s-]?tun/i,
    related: ["rlhf", "ai-tutor", "preference-ranking"],
    text: {
      en: {
        name: "SFT (supervised fine-tuning)",
        q: "What is SFT?",
        def: "SFT (supervised fine-tuning) is training an AI model on examples of prompts paired with ideal answers written or approved by people. The model learns to imitate those answers, so the quality of every human-written example matters. SFT usually comes before preference methods such as RLHF.",
        work: "You write prompts and complete, accurate answers that follow a style guide, or edit model answers until they are good enough to serve as examples. Expert projects need answers that show your reasoning in your own field.",
      },
      pt: {
        name: "SFT (ajuste fino supervisionado)",
        q: "O que é SFT?",
        def: "SFT (ajuste fino supervisionado) é treinar um modelo de IA com exemplos de prompts acompanhados de respostas ideais escritas ou aprovadas por pessoas. O modelo aprende a imitar essas respostas, por isso a qualidade de cada exemplo escrito por humanos conta. O SFT costuma vir antes de métodos de preferência como o RLHF.",
        work: "Escreves prompts e respostas completas e corretas que seguem um guia de estilo, ou editas respostas do modelo até estarem boas o suficiente para servirem de exemplo. Os projetos para especialistas pedem respostas que mostrem o teu raciocínio na tua área.",
      },
      es: {
        name: "SFT (ajuste fino supervisado)",
        q: "¿Qué es SFT?",
        def: "SFT (ajuste fino supervisado) es entrenar un modelo de IA con ejemplos de prompts acompañados de respuestas ideales escritas o aprobadas por personas. El modelo aprende a imitar esas respuestas, así que importa la calidad de cada ejemplo escrito por humanos. El SFT suele ir antes de métodos de preferencia como el RLHF.",
        work: "Escribes prompts y respuestas completas y correctas que siguen una guía de estilo, o editas respuestas del modelo hasta que sirvan como ejemplo. Los proyectos para expertos piden respuestas que muestren tu razonamiento en tu área.",
      },
      fr: {
        name: "SFT (affinage supervisé)",
        q: "Qu'est-ce que le SFT ?",
        def: "Le SFT (supervised fine-tuning, affinage supervisé) consiste à entraîner un modèle d'IA sur des exemples de consignes associées à des réponses idéales rédigées ou validées par des personnes. Le modèle apprend à imiter ces réponses, donc la qualité de chaque exemple humain compte. Le SFT vient généralement avant les méthodes de préférence comme le RLHF.",
        work: "Vous rédigez des consignes et des réponses complètes et exactes qui suivent un guide de style, ou retouchez les réponses du modèle jusqu'à ce qu'elles puissent servir d'exemples. Les projets pour experts demandent des réponses qui montrent votre raisonnement dans votre domaine.",
      },
      de: {
        name: "SFT (Supervised Fine-Tuning)",
        q: "Was ist SFT?",
        def: "SFT (Supervised Fine-Tuning, überwachtes Feintuning) trainiert ein KI-Modell mit Beispielen aus Prompts und idealen Antworten, die Menschen geschrieben oder freigegeben haben. Das Modell lernt, diese Antworten nachzuahmen, daher zählt die Qualität jedes menschlichen Beispiels. SFT kommt meist vor Präferenzmethoden wie RLHF.",
        work: "Sie schreiben Prompts und vollständige, korrekte Antworten nach einem Styleguide oder überarbeiten Modellantworten, bis sie als Beispiel taugen. Expertenprojekte verlangen Antworten, die Ihre Argumentation im eigenen Fach zeigen.",
      },
      it: {
        name: "SFT (fine-tuning supervisionato)",
        q: "Che cos'è l'SFT?",
        def: "L'SFT (supervised fine-tuning, fine-tuning supervisionato) consiste nell'addestrare un modello di IA su esempi di prompt abbinati a risposte ideali scritte o approvate da persone. Il modello impara a imitare quelle risposte, quindi conta la qualità di ogni esempio scritto da umani. L'SFT di solito precede metodi basati sulle preferenze come l'RLHF.",
        work: "Scrivi prompt e risposte complete e accurate che seguono una guida di stile, oppure modifichi le risposte del modello finché non sono abbastanza buone da fare da esempio. I progetti per esperti chiedono risposte che mostrino il tuo ragionamento nel tuo campo.",
      },
      hi: {
        name: "SFT (सुपरवाइज़्ड फ़ाइन-ट्यूनिंग)",
        q: "SFT क्या है?",
        def: "SFT (सुपरवाइज़्ड फ़ाइन-ट्यूनिंग) का मतलब है AI मॉडल को ऐसे उदाहरणों पर ट्रेन करना जिनमें प्रॉम्प्ट के साथ लोगों द्वारा लिखे या मंज़ूर किए गए आदर्श जवाब होते हैं। मॉडल उन जवाबों की नकल करना सीखता है, इसलिए इंसानों के लिखे हर उदाहरण की गुणवत्ता मायने रखती है। SFT आमतौर पर RLHF जैसे पसंद-आधारित तरीकों से पहले आता है।",
        work: "आप स्टाइल गाइड के अनुसार प्रॉम्प्ट और पूरे, सटीक जवाब लिखते हैं, या मॉडल के जवाबों को तब तक सुधारते हैं जब तक वे उदाहरण बनने लायक न हो जाएँ। विशेषज्ञ प्रोजेक्ट ऐसे जवाब चाहते हैं जो आपके क्षेत्र में आपका तर्क दिखाएँ।",
      },
    },
  },
  {
    slug: "preference-ranking",
    match: /\bpreference (?:ranking|data|judg\w*|pairs?|label\w*|annotation)|\brank(?:ing)? (?:\w+ )?(?:responses|answers|outputs|completions)\b/i,
    related: ["rlhf", "side-by-side-evaluation", "rubric"],
    text: {
      en: {
        name: "Preference ranking",
        q: "What is preference ranking?",
        def: "Preference ranking is ordering two or more AI answers to the same prompt from best to worst, following guidelines on accuracy, helpfulness, safety and style. The rankings become training data that teaches a model which kinds of answer people prefer; it is a core task behind RLHF.",
        work: "You read the prompt and each answer, rank them, and often rate how strong the preference is and explain it in a sentence or two. Following the guidelines consistently matters more than speed.",
      },
      pt: {
        name: "Classificação de preferências",
        q: "O que é classificação de preferências?",
        def: "Classificação de preferências é ordenar duas ou mais respostas de IA ao mesmo prompt, da melhor para a pior, segundo diretrizes de exatidão, utilidade, segurança e estilo. Essas classificações tornam-se dados de treino que ensinam ao modelo que tipo de resposta as pessoas preferem; é uma tarefa central do RLHF.",
        work: "Lês o prompt e cada resposta, ordena-las e muitas vezes indicas quão forte é a preferência e explicas numa ou duas frases. Seguir as diretrizes de forma consistente conta mais do que a rapidez.",
      },
      es: {
        name: "Clasificación por preferencias",
        q: "¿Qué es la clasificación por preferencias?",
        def: "La clasificación por preferencias consiste en ordenar dos o más respuestas de IA al mismo prompt, de la mejor a la peor, según pautas de exactitud, utilidad, seguridad y estilo. Esas clasificaciones se convierten en datos de entrenamiento que enseñan al modelo qué respuestas prefieren las personas; es una tarea central del RLHF.",
        work: "Lees el prompt y cada respuesta, las ordenas y a menudo indicas cuán fuerte es la preferencia y la explicas en una o dos frases. Seguir las pautas con coherencia importa más que la rapidez.",
      },
      fr: {
        name: "Classement par préférence",
        q: "Qu'est-ce que le classement par préférence ?",
        def: "Le classement par préférence consiste à ordonner deux réponses d'IA ou plus à la même consigne, de la meilleure à la moins bonne, selon des règles d'exactitude, d'utilité, de sécurité et de style. Ces classements deviennent des données d'entraînement qui apprennent au modèle quelles réponses les gens préfèrent ; c'est une tâche centrale du RLHF.",
        work: "Vous lisez la consigne et chaque réponse, les classez, et indiquez souvent la force de votre préférence en l'expliquant en une ou deux phrases. Appliquer les règles avec constance compte plus que la vitesse.",
      },
      de: {
        name: "Präferenz-Ranking",
        q: "Was ist Präferenz-Ranking?",
        def: "Präferenz-Ranking heißt, zwei oder mehr KI-Antworten auf denselben Prompt von der besten zur schlechtesten zu ordnen, nach Richtlinien zu Richtigkeit, Nützlichkeit, Sicherheit und Stil. Die Rankings werden zu Trainingsdaten, die einem Modell zeigen, welche Antworten Menschen bevorzugen; es ist eine Kernaufgabe hinter RLHF.",
        work: "Sie lesen den Prompt und jede Antwort, ordnen sie und geben oft an, wie deutlich die Präferenz ist, mit einer Begründung in ein, zwei Sätzen. Konsequentes Befolgen der Richtlinien zählt mehr als Tempo.",
      },
      it: {
        name: "Classificazione per preferenza",
        q: "Che cos'è la classificazione per preferenza?",
        def: "La classificazione per preferenza consiste nell'ordinare due o più risposte di IA allo stesso prompt dalla migliore alla peggiore, secondo linee guida su correttezza, utilità, sicurezza e stile. Le classifiche diventano dati di addestramento che insegnano al modello quali risposte le persone preferiscono; è un compito centrale dell'RLHF.",
        work: "Leggi il prompt e ogni risposta, le ordini e spesso indichi quanto è forte la preferenza, spiegandola in una o due frasi. Seguire le linee guida con coerenza conta più della velocità.",
      },
      hi: {
        name: "प्रेफ़रेंस रैंकिंग",
        q: "प्रेफ़रेंस रैंकिंग क्या है?",
        def: "प्रेफ़रेंस रैंकिंग का मतलब है एक ही प्रॉम्प्ट पर AI के दो या ज़्यादा जवाबों को सबसे अच्छे से सबसे कमज़ोर तक क्रम में लगाना, सटीकता, उपयोगिता, सुरक्षा और शैली के दिशानिर्देशों के अनुसार। ये रैंकिंग ट्रेनिंग डेटा बनती हैं जो मॉडल को सिखाती हैं कि लोग किस तरह के जवाब पसंद करते हैं; यह RLHF का एक मुख्य काम है।",
        work: "आप प्रॉम्प्ट और हर जवाब पढ़ते हैं, उन्हें रैंक करते हैं, और अक्सर बताते हैं कि पसंद कितनी मज़बूत है और एक-दो वाक्यों में कारण लिखते हैं। रफ़्तार से ज़्यादा दिशानिर्देशों का लगातार पालन मायने रखता है।",
      },
    },
  },
  {
    slug: "rubric",
    match: /rubric|grading criteria/i,
    related: ["ai-evaluator", "golden-set", "ai-tutor"],
    text: {
      en: {
        name: "Rubric",
        q: "What is a rubric in AI training?",
        def: "In AI evaluation, a rubric is a written list of criteria for scoring an AI answer, such as correctness, completeness, following instructions, safety and tone, each with what earns full, partial or no credit. Rubrics make ratings from different people comparable, and domain experts often write them.",
        work: "You either apply a project rubric to score answers, or write rubrics for prompts in your field: the points an expert answer must contain and the mistakes that lose credit.",
      },
      pt: {
        name: "Rubrica",
        q: "O que é uma rubrica no treino de IA?",
        def: "Na avaliação de IA, uma rubrica é uma lista escrita de critérios para pontuar uma resposta de IA, como exatidão, completude, cumprimento das instruções, segurança e tom, cada um com o que vale nota total, parcial ou nenhuma. As rubricas tornam comparáveis as avaliações de pessoas diferentes e são muitas vezes escritas por especialistas.",
        work: "Ou aplicas a rubrica do projeto para pontuar respostas, ou escreves rubricas para prompts da tua área: os pontos que uma resposta de especialista tem de conter e os erros que fazem perder nota.",
      },
      es: {
        name: "Rúbrica",
        q: "¿Qué es una rúbrica en el entrenamiento de IA?",
        def: "En la evaluación de IA, una rúbrica es una lista escrita de criterios para puntuar una respuesta de IA, como exactitud, integridad, cumplimiento de instrucciones, seguridad y tono, cada uno con lo que merece puntuación completa, parcial o nula. Las rúbricas hacen comparables las valoraciones de distintas personas y a menudo las escriben expertos.",
        work: "O aplicas la rúbrica del proyecto para puntuar respuestas, o escribes rúbricas para prompts de tu área: los puntos que debe contener una respuesta experta y los errores que restan puntos.",
      },
      fr: {
        name: "Grille d'évaluation (rubric)",
        q: "Qu'est-ce qu'une grille d'évaluation en entraînement d'IA ?",
        def: "En évaluation d'IA, une grille (rubric) est une liste écrite de critères pour noter une réponse d'IA, comme l'exactitude, l'exhaustivité, le respect des instructions, la sécurité et le ton, chacun avec ce qui vaut la note complète, partielle ou nulle. Les grilles rendent comparables les notes de personnes différentes et sont souvent rédigées par des experts.",
        work: "Soit vous appliquez la grille du projet pour noter des réponses, soit vous rédigez des grilles pour des consignes de votre domaine : les points qu'une réponse d'expert doit contenir et les erreurs qui font perdre des points.",
      },
      de: {
        name: "Bewertungsschema (Rubric)",
        q: "Was ist ein Bewertungsschema im KI-Training?",
        def: "In der KI-Bewertung ist ein Bewertungsschema (Rubric) eine schriftliche Liste von Kriterien, nach denen eine KI-Antwort bewertet wird, etwa Richtigkeit, Vollständigkeit, Befolgen der Anweisungen, Sicherheit und Ton, jeweils mit dem, was volle, teilweise oder keine Punkte bringt. Schemata machen Bewertungen verschiedener Personen vergleichbar und werden oft von Fachleuten geschrieben.",
        work: "Entweder wenden Sie das Schema des Projekts an, um Antworten zu bewerten, oder Sie schreiben Schemata für Prompts aus Ihrem Fach: die Punkte, die eine Expertenantwort enthalten muss, und die Fehler, die Punkte kosten.",
      },
      it: {
        name: "Griglia di valutazione (rubric)",
        q: "Che cos'è una griglia di valutazione nell'addestramento IA?",
        def: "Nella valutazione dell'IA, una griglia (rubric) è un elenco scritto di criteri per valutare una risposta di IA, come correttezza, completezza, rispetto delle istruzioni, sicurezza e tono, ciascuno con ciò che vale punteggio pieno, parziale o nullo. Le griglie rendono confrontabili le valutazioni di persone diverse e spesso le scrivono esperti del settore.",
        work: "O applichi la griglia del progetto per valutare le risposte, oppure scrivi griglie per prompt del tuo campo: i punti che una risposta da esperto deve contenere e gli errori che fanno perdere punti.",
      },
      hi: {
        name: "रूब्रिक",
        q: "AI ट्रेनिंग में रूब्रिक क्या होता है?",
        def: "AI इवैल्यूएशन में रूब्रिक किसी AI जवाब को अंक देने के मानदंडों की लिखित सूची है, जैसे सटीकता, पूर्णता, निर्देशों का पालन, सुरक्षा और लहजा, और हर मानदंड के साथ यह कि पूरे, आंशिक या शून्य अंक किस पर मिलते हैं। रूब्रिक अलग-अलग लोगों की रेटिंग को तुलनीय बनाते हैं और अक्सर विशेषज्ञ इन्हें लिखते हैं।",
        work: "या तो आप जवाबों को अंक देने के लिए प्रोजेक्ट का रूब्रिक लागू करते हैं, या अपने क्षेत्र के प्रॉम्प्ट के लिए रूब्रिक लिखते हैं: विशेषज्ञ जवाब में कौन से बिंदु होने चाहिए और किन गलतियों पर अंक कटते हैं।",
      },
    },
  },
  {
    slug: "golden-set",
    match: /\bgolden (?:set|answer|data|task)s?\b/i,
    related: ["data-annotation", "rubric", "ai-evaluator"],
    text: {
      en: {
        name: "Golden set",
        q: "What is a golden set?",
        def: "A golden set is a group of tasks whose correct answers are already known and checked in advance. Many platforms mix these tasks into a contributor's normal work, without saying which they are, to measure accuracy. Golden sets are also used to test AI models against reliable reference answers.",
        work: "You may meet golden tasks in qualification tests and inside your normal queue: your answers on them decide your quality score and your access to more work. Experienced contributors are sometimes paid to write and review golden answers.",
      },
      pt: {
        name: "Golden set (conjunto de referência)",
        q: "O que é um golden set?",
        def: "Um golden set é um grupo de tarefas cujas respostas certas já são conhecidas e foram verificadas antes. Muitas plataformas misturam essas tarefas no trabalho normal de um colaborador, sem dizer quais são, para medir a precisão. Os golden sets também servem para testar modelos de IA com respostas de referência fiáveis.",
        work: "Podes encontrar tarefas de referência nos testes de qualificação e na tua fila normal: as tuas respostas nelas decidem a tua nota de qualidade e o acesso a mais trabalho. Colaboradores experientes são por vezes pagos para escrever e rever respostas de referência.",
      },
      es: {
        name: "Golden set (conjunto de referencia)",
        q: "¿Qué es un golden set?",
        def: "Un golden set es un grupo de tareas cuyas respuestas correctas ya se conocen y se verificaron de antemano. Muchas plataformas mezclan esas tareas en el trabajo normal de un colaborador, sin decir cuáles son, para medir su precisión. Los golden sets también sirven para probar modelos de IA con respuestas de referencia fiables.",
        work: "Puedes encontrar tareas de referencia en las pruebas de calificación y en tu cola normal: tus respuestas en ellas deciden tu nota de calidad y tu acceso a más trabajo. A veces se paga a colaboradores con experiencia por escribir y revisar respuestas de referencia.",
      },
      fr: {
        name: "Golden set (jeu de référence)",
        q: "Qu'est-ce qu'un golden set ?",
        def: "Un golden set est un ensemble de tâches dont les bonnes réponses sont déjà connues et vérifiées à l'avance. Beaucoup de plateformes les mélangent au travail normal d'un contributeur, sans dire lesquelles, pour mesurer sa précision. Les golden sets servent aussi à tester les modèles d'IA face à des réponses de référence fiables.",
        work: "Vous pouvez rencontrer ces tâches de référence dans les tests de qualification et dans votre file habituelle : vos réponses décident de votre score de qualité et de votre accès à plus de travail. Des contributeurs expérimentés sont parfois payés pour rédiger et relire des réponses de référence.",
      },
      de: {
        name: "Golden Set (Referenzsatz)",
        q: "Was ist ein Golden Set?",
        def: "Ein Golden Set ist eine Gruppe von Aufgaben, deren richtige Antworten bereits bekannt und vorab geprüft sind. Viele Plattformen mischen diese Aufgaben unangekündigt in die normale Arbeit eines Mitwirkenden, um die Genauigkeit zu messen. Golden Sets dienen auch dazu, KI-Modelle an verlässlichen Referenzantworten zu testen.",
        work: "Referenzaufgaben begegnen Ihnen in Qualifikationstests und in Ihrer normalen Warteschlange: Ihre Antworten darauf bestimmen Ihren Qualitätswert und den Zugang zu weiterer Arbeit. Erfahrene Mitwirkende werden manchmal dafür bezahlt, Referenzantworten zu schreiben und zu prüfen.",
      },
      it: {
        name: "Golden set (set di riferimento)",
        q: "Che cos'è un golden set?",
        def: "Un golden set è un gruppo di compiti le cui risposte corrette sono già note e verificate in anticipo. Molte piattaforme li mescolano al lavoro normale di un collaboratore, senza dire quali siano, per misurarne la precisione. I golden set servono anche a testare i modelli di IA con risposte di riferimento affidabili.",
        work: "Puoi trovare compiti di riferimento nei test di qualificazione e nella tua coda abituale: le tue risposte decidono il tuo punteggio di qualità e l'accesso a più lavoro. A volte i collaboratori esperti vengono pagati per scrivere e rivedere risposte di riferimento.",
      },
      hi: {
        name: "गोल्डन सेट",
        q: "गोल्डन सेट क्या है?",
        def: "गोल्डन सेट ऐसे टास्क का समूह है जिनके सही जवाब पहले से पता हैं और पहले से जाँचे गए हैं। कई प्लेटफ़ॉर्म इन टास्क को बिना बताए किसी योगदानकर्ता के सामान्य काम में मिला देते हैं ताकि उसकी सटीकता मापी जा सके। गोल्डन सेट से AI मॉडल को भरोसेमंद संदर्भ जवाबों पर परखा भी जाता है।",
        work: "आपको क्वालिफ़िकेशन टेस्ट और सामान्य कतार में ऐसे टास्क मिल सकते हैं: उन पर आपके जवाब आपका क्वालिटी स्कोर और आगे के काम तक पहुँच तय करते हैं। अनुभवी योगदानकर्ताओं को कभी-कभी गोल्डन जवाब लिखने और जाँचने के लिए भुगतान मिलता है।",
      },
    },
  },
  {
    slug: "side-by-side-evaluation",
    match: /\bside[\s-]by[\s-]side (?:evaluation|comparison|rating|review)s?|\bsxs\b|\bpairwise (?:comparison|evaluation|preference|rating)s?/i,
    related: ["preference-ranking", "ai-evaluator", "rlhf"],
    text: {
      en: {
        name: "Side-by-side evaluation",
        q: "What is side-by-side evaluation?",
        def: "Side-by-side evaluation is comparing two AI answers to the same prompt, shown next to each other, and deciding which is better, usually on a scale from much better to much worse. It is used to compare model versions and to collect preference data for training.",
        work: "You read both answers, check them against the prompt and the guidelines, choose the better one and say by how much, and explain the main reason. Projects often ask for a specific language or field.",
      },
      pt: {
        name: "Avaliação lado a lado",
        q: "O que é avaliação lado a lado?",
        def: "Avaliação lado a lado é comparar duas respostas de IA ao mesmo prompt, mostradas uma ao lado da outra, e decidir qual é melhor, normalmente numa escala de muito melhor a muito pior. Serve para comparar versões de modelos e recolher dados de preferência para treino.",
        work: "Lês as duas respostas, verificas cada uma face ao prompt e às diretrizes, escolhes a melhor e por quanto, e explicas a razão principal. Os projetos pedem muitas vezes uma língua ou área específica.",
      },
      es: {
        name: "Evaluación lado a lado",
        q: "¿Qué es la evaluación lado a lado?",
        def: "La evaluación lado a lado consiste en comparar dos respuestas de IA al mismo prompt, mostradas una junto a otra, y decidir cuál es mejor, normalmente en una escala de mucho mejor a mucho peor. Sirve para comparar versiones de modelos y reunir datos de preferencia para el entrenamiento.",
        work: "Lees las dos respuestas, compruebas cada una frente al prompt y las pautas, eliges la mejor y por cuánto, y explicas el motivo principal. Los proyectos suelen pedir un idioma o un área concretos.",
      },
      fr: {
        name: "Évaluation côte à côte",
        q: "Qu'est-ce que l'évaluation côte à côte ?",
        def: "L'évaluation côte à côte consiste à comparer deux réponses d'IA à la même consigne, affichées l'une à côté de l'autre, et à décider laquelle est meilleure, généralement sur une échelle de bien meilleure à bien moins bonne. Elle sert à comparer des versions de modèles et à recueillir des données de préférence pour l'entraînement.",
        work: "Vous lisez les deux réponses, les vérifiez par rapport à la consigne et aux règles, choisissez la meilleure et dans quelle mesure, puis expliquez la raison principale. Les projets demandent souvent une langue ou un domaine précis.",
      },
      de: {
        name: "Side-by-Side-Bewertung",
        q: "Was ist eine Side-by-Side-Bewertung?",
        def: "Bei der Side-by-Side-Bewertung werden zwei KI-Antworten auf denselben Prompt nebeneinander verglichen, und man entscheidet, welche besser ist, meist auf einer Skala von viel besser bis viel schlechter. Sie dient dazu, Modellversionen zu vergleichen und Präferenzdaten fürs Training zu sammeln.",
        work: "Sie lesen beide Antworten, prüfen sie gegen Prompt und Richtlinien, wählen die bessere, geben an, um wie viel, und nennen den Hauptgrund. Projekte verlangen oft eine bestimmte Sprache oder ein Fachgebiet.",
      },
      it: {
        name: "Valutazione affiancata (side-by-side)",
        q: "Che cos'è la valutazione side-by-side?",
        def: "La valutazione side-by-side consiste nel confrontare due risposte di IA allo stesso prompt, mostrate una accanto all'altra, e decidere quale sia migliore, di solito su una scala da molto migliore a molto peggiore. Serve a confrontare versioni dei modelli e a raccogliere dati di preferenza per l'addestramento.",
        work: "Leggi entrambe le risposte, le verifichi rispetto al prompt e alle linee guida, scegli la migliore e di quanto, e spieghi il motivo principale. I progetti spesso chiedono una lingua o un campo specifico.",
      },
      hi: {
        name: "साइड-बाय-साइड इवैल्यूएशन",
        q: "साइड-बाय-साइड इवैल्यूएशन क्या है?",
        def: "साइड-बाय-साइड इवैल्यूएशन का मतलब है एक ही प्रॉम्प्ट पर AI के दो जवाबों को अगल-बगल रखकर तुलना करना और तय करना कि कौन बेहतर है, आमतौर पर 'बहुत बेहतर' से 'बहुत खराब' तक के पैमाने पर। इससे मॉडल के संस्करणों की तुलना होती है और ट्रेनिंग के लिए पसंद का डेटा जुटाया जाता है।",
        work: "आप दोनों जवाब पढ़ते हैं, उन्हें प्रॉम्प्ट और दिशानिर्देशों से जाँचते हैं, बेहतर जवाब और कितना बेहतर है चुनते हैं, और मुख्य कारण लिखते हैं। प्रोजेक्ट अक्सर कोई खास भाषा या क्षेत्र माँगते हैं।",
      },
    },
  },
  {
    slug: "search-quality-rater",
    match: /search (quality|engine) (rater|evaluator)|search rater|ads? quality rater|internet (assessor|analyst)/i,
    related: ["ai-evaluator", "rubric", "side-by-side-evaluation"],
    text: {
      en: {
        name: "Search quality rater",
        q: "What is a search quality rater?",
        def: "A search quality rater checks how useful and trustworthy search results, ads or AI answers are for a given query, following detailed rating guidelines. Companies use these ratings to measure the quality of their search engines and AI systems and to test changes before they release them.",
        work: "You get a query and a result or answer, research it, and rate it for relevance, accuracy and trust, often part-time, with a weekly hour limit. Roles usually require living in the market and knowing its language and culture.",
      },
      pt: {
        name: "Avaliador de qualidade de pesquisa",
        q: "O que faz um avaliador de qualidade de pesquisa?",
        def: "Um avaliador de qualidade de pesquisa verifica quão úteis e fiáveis são os resultados de pesquisa, anúncios ou respostas de IA para uma dada consulta, seguindo diretrizes de avaliação detalhadas. As empresas usam estas avaliações para medir a qualidade dos seus motores de pesquisa e sistemas de IA e testar alterações antes de as lançar.",
        work: "Recebes uma consulta e um resultado ou resposta, pesquisas e avalias a relevância, a exatidão e a fiabilidade, muitas vezes a tempo parcial, com um limite de horas semanal. As funções costumam exigir viver no mercado e conhecer a sua língua e cultura.",
      },
      es: {
        name: "Evaluador de calidad de búsqueda",
        q: "¿Qué hace un evaluador de calidad de búsqueda?",
        def: "Un evaluador de calidad de búsqueda comprueba lo útiles y fiables que son los resultados de búsqueda, anuncios o respuestas de IA para una consulta, siguiendo pautas de evaluación detalladas. Las empresas usan estas valoraciones para medir la calidad de sus buscadores y sistemas de IA y probar cambios antes de lanzarlos.",
        work: "Recibes una consulta y un resultado o respuesta, investigas y valoras la relevancia, la exactitud y la fiabilidad, a menudo a tiempo parcial, con un límite de horas semanal. Los puestos suelen exigir vivir en el mercado y conocer su idioma y su cultura.",
      },
      fr: {
        name: "Évaluateur de la qualité des recherches",
        q: "Que fait un évaluateur de la qualité des recherches ?",
        def: "Un évaluateur de la qualité des recherches vérifie à quel point des résultats de recherche, des annonces ou des réponses d'IA sont utiles et fiables pour une requête donnée, en suivant des consignes de notation détaillées. Les entreprises utilisent ces notes pour mesurer la qualité de leurs moteurs de recherche et systèmes d'IA et tester des changements avant de les lancer.",
        work: "Vous recevez une requête et un résultat ou une réponse, faites des recherches et notez la pertinence, l'exactitude et la fiabilité, souvent à temps partiel, avec un plafond d'heures hebdomadaire. Les postes exigent généralement de vivre dans le marché concerné et d'en connaître la langue et la culture.",
      },
      de: {
        name: "Suchqualitätsbewerter",
        q: "Was macht ein Suchqualitätsbewerter?",
        def: "Ein Suchqualitätsbewerter (Search Quality Rater) prüft, wie nützlich und vertrauenswürdig Suchergebnisse, Anzeigen oder KI-Antworten für eine bestimmte Suchanfrage sind, nach ausführlichen Bewertungsrichtlinien. Unternehmen nutzen diese Bewertungen, um die Qualität ihrer Suchmaschinen und KI-Systeme zu messen und Änderungen vor der Einführung zu testen.",
        work: "Sie erhalten eine Suchanfrage und ein Ergebnis oder eine Antwort, recherchieren und bewerten Relevanz, Richtigkeit und Vertrauenswürdigkeit, oft in Teilzeit mit einer wöchentlichen Stundenobergrenze. Meist muss man im jeweiligen Markt leben und dessen Sprache und Kultur kennen.",
      },
      it: {
        name: "Valutatore della qualità della ricerca",
        q: "Che cosa fa un valutatore della qualità della ricerca?",
        def: "Un valutatore della qualità della ricerca verifica quanto sono utili e affidabili risultati di ricerca, annunci o risposte di IA per una determinata query, seguendo linee guida di valutazione dettagliate. Le aziende usano queste valutazioni per misurare la qualità dei loro motori di ricerca e sistemi di IA e testare modifiche prima di rilasciarle.",
        work: "Ricevi una query e un risultato o una risposta, fai ricerche e valuti pertinenza, accuratezza e affidabilità, spesso part-time, con un limite di ore settimanali. I ruoli di solito richiedono di vivere nel mercato e di conoscerne lingua e cultura.",
      },
      hi: {
        name: "सर्च क्वालिटी रेटर",
        q: "सर्च क्वालिटी रेटर क्या करता है?",
        def: "सर्च क्वालिटी रेटर विस्तृत रेटिंग दिशानिर्देशों के अनुसार जाँचता है कि किसी सर्च क्वेरी के लिए सर्च नतीजे, विज्ञापन या AI जवाब कितने उपयोगी और भरोसेमंद हैं। कंपनियाँ इन रेटिंग से अपने सर्च इंजन और AI सिस्टम की गुणवत्ता मापती हैं और बदलावों को लॉन्च से पहले परखती हैं।",
        work: "आपको एक क्वेरी और एक नतीजा या जवाब मिलता है, आप उसकी पड़ताल करते हैं और प्रासंगिकता, सटीकता और भरोसे के लिए रेटिंग देते हैं, अक्सर पार्ट-टाइम, हफ़्ते के घंटों की सीमा के साथ। भूमिकाओं के लिए आमतौर पर उस बाज़ार में रहना और उसकी भाषा व संस्कृति जानना ज़रूरी होता है।",
      },
    },
  },
];

export const getGlossaryTerm = (slug: string) => GLOSSARY.find((t) => t.slug === slug);

export const termText = (term: GlossaryTerm, locale: string): Text => term.text[locale as Locale] ?? term.text.en;

type MatchJob = { translations: { locale: string; title: string; summary?: string | null; description?: string | null }[] };

/** The open roles whose English title, summary or description uses the term. */
export function rolesUsing<J extends MatchJob>(term: GlossaryTerm, jobs: J[]): J[] {
  return jobs.filter((j) => {
    const en = j.translations.find((t) => t.locale === "en") ?? j.translations[0];
    return !!en && term.match.test(`${en.title}\n${en.summary ?? ""}`);
  });
}

/**
 * The term inside a sentence ("Open roles that mention red teaming"): the name without its parenthetical, first letter in lower
 * case for languages that write common nouns that way, unless the word is an acronym or proper noun ("RLHF", "AI evaluator",
 * "SFT"). German keeps its capitalised nouns; Hindi has no case (QA D5a F5-10).
 */
export function termInSentence(name: string, locale: string): string {
  const s = name.replace(/\s*\(.*\)$/, "");
  if (locale === "de" || locale === "hi") return s;
  const first = s.split(/\s+/)[0];
  if (first.length > 1 && first === first.toUpperCase()) return s;
  return s.charAt(0).toLocaleLowerCase(locale) + s.slice(1);
}

/** Word count used by the 40–60 word rule for definitions (tested for EN/PT/ES). */
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
