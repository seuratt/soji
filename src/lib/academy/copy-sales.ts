import type { AcademyLocale } from "./locale";

const en = {
  meta: { title: "SOJI Academy: learn AI evaluation and get a verifiable certificate", description: "A self-paced course on evaluating AI answers, with a final exam, a certificate with a public verification page, and a free CV review. No deadline, no subscription." },
  hero: { kicker: "SOJI Academy", title: "Learn to evaluate AI answers. Prove you passed.", sub: "A self-paced course on comparing answers, writing clear justifications and following rubrics, with an exam and a certificate anyone can verify. Start free; pay once if you want the rest.", ctaFree: "Start free", ctaBuy: "Get the full course", note: "Free modules need no account. The exam is not supervised, and the certificate says exactly what it is.", launch: "Launch price {price} until {date}; then {regular}.", price: "{price} once · VAT included · no subscription" },
  learn: { title: "What you will learn", items: [
    ["Compare two answers", "Judge which answer is better against a clear standard, and say why."],
    ["Write a justification", "A short, specific reason another person can check, in a structure you can reuse."],
    ["Use a rubric", "Apply criteria one at a time: atomic, objective and specific."],
    ["Spot errors", "Name the kind of mistake: wrong fact, missing step, unsafe content, bad source."],
    ["Stay safe and fair", "Handle sensitive content and policy limits without guessing."],
    ["Work well, avoid scams", "Be productive and consistent, and recognise fake recruitment."],
  ] },
  program: { title: "The course, module by module", intro: "Each module has three steps: read, worked examples and a short quiz. Do them when you want; your progress is saved with no deadline.", free: "Free", paid: "Included in the course", minutes: "{n} min", open: "Open the free modules", total: "{n} modules · about {h} hours" },
  sample: { title: "Try an exam-style question", intro: "This is a sample of the format. The real exam has {q} questions in {m} minutes.", question: "A reviewer must explain why answer A is better than answer B. Which justification is best?", options: ["A is better because it is longer.", "A is better because it states the final figure correctly and shows the step where B makes a mistake.", "I prefer A.", "Both are fine."], right: 1, correct: "Right. A specific reason that points to evidence can be checked by someone else.", wrong: "Not quite. A good justification is specific and checkable.", again: "Try again" },
  get: { title: "What you get", items: [
    ["All modules and quizzes", "Read, practise, repeat. Come back any time."],
    ["A final exam", "{q} questions, {m} minutes, {p}% to pass, {a} attempts."],
    ["A certificate", "A PDF and a public verification page with its own link, ready to add to LinkedIn."],
    ["A free CV review", "A code for the CV Review with Market Match (valued at {value} at its normal price)."],
  ] },
  cert: { title: "The certificate", intro: "Each certificate has a unique code and a public page that shows whether it is valid. The page shows initials by default; you choose whether to show your full name.", example: "Example, not a real credential", pageTitle: "Valid credential", holder: "Holder", honest: "It attests that you passed the SOJI assessment on that date. It is not a certification from any platform and does not guarantee work." },
  who: { title: "Who is behind it", body: "SOJI is an independent job board for remote AI-training and evaluation work. We write the modules ourselves and a person reviews every one before it goes live. We are not affiliated with any platform, and nothing here promises income or a job." },
  faq: { title: "Questions", items: [
    ["Is the exam supervised?", "No. It runs on trust, with a timer. The certificate states that it is an unsupervised assessment."],
    ["Does the certificate guarantee a job?", "No. It is not a certification from any platform and does not guarantee work or income. It shows that you passed our assessment."],
    ["How long does it take?", "About {h} hours of material. There is no deadline: do a step today and the next one next week."],
    ["Do I need an account?", "Not to read the free modules. You need one to save progress, buy the course and take the exam."],
    ["What if I fail the exam?", "You have {a} attempts. A failed attempt shows your score and the topics to review, not the right answers."],
    ["Can I get a refund?", "Yes, within 14 days if you have not started the exam and have not used the CV review code. Once you have, the access and the CV review have been delivered."],
    ["What is the free CV review?", "A code for the SOJI CV Review. It works once, only with the e-mail of your account, for {days} days."],
    ["Can I share my account?", "No. Access is personal. We limit active devices, and the certificate carries your name."],
  ] },
  final: { title: "Start with a free module", body: "See how it works before you pay anything.", cta: "Start free" },
};
export type SalesCopy = typeof en;

const annEn = { badge: "New", text: "SOJI Academy: learn AI evaluation, get a verifiable certificate.", textLaunch: "SOJI Academy: launch price {price} until {date}.", cta: "See the course" };
const annPt = { badge: "Novo", text: "SOJI Academy: aprende a avaliar IA e obtém um certificado verificável.", textLaunch: "SOJI Academy: preço de lançamento {price} até {date}.", cta: "Ver o curso" };
const annEs = { badge: "Nuevo", text: "SOJI Academy: aprende a evaluar IA y obtén un certificado verificable.", textLaunch: "SOJI Academy: precio de lanzamiento {price} hasta {date}.", cta: "Ver el curso" };
export const ANNOUNCE_COPY: Record<AcademyLocale, typeof annEn> = { en: annEn, pt: annPt, es: annEs };

const promoEn = { cv: { title: "Turn your score into a skill", body: "SOJI Academy teaches AI evaluation step by step, with a certificate you can verify. The first modules are free.", cta: "See the Academy" }, blog: { title: "Learn the skill behind this work", body: "A self-paced course on evaluating AI answers, with an exam and a verifiable certificate. Start with the free modules.", cta: "Start free" }, job: { title: "Want to prepare for roles like this?", body: "Learn how AI answers are evaluated, at your own pace. The first modules are free.", cta: "Start free" }, home: { title: "SOJI Academy", body: "Learn AI evaluation and get a certificate anyone can verify. Free modules, no deadline.", cta: "See the Academy" } };
const promoPt = { cv: { title: "Transforma a tua nota numa competência", body: "A SOJI Academy ensina avaliação de IA passo a passo, com um certificado verificável. Os primeiros módulos são grátis.", cta: "Ver a Academy" }, blog: { title: "Aprende a competência por trás deste trabalho", body: "Um curso ao teu ritmo sobre avaliar respostas de IA, com exame e certificado verificável. Começa pelos módulos grátis.", cta: "Começar grátis" }, job: { title: "Queres preparar-te para funções como esta?", body: "Aprende como se avaliam respostas de IA, ao teu ritmo. Os primeiros módulos são grátis.", cta: "Começar grátis" }, home: { title: "SOJI Academy", body: "Aprende a avaliar IA e obtém um certificado que qualquer pessoa pode verificar. Módulos grátis, sem prazo.", cta: "Ver a Academy" } };
const promoEs = { cv: { title: "Convierte tu nota en una habilidad", body: "SOJI Academy enseña evaluación de IA paso a paso, con un certificado verificable. Los primeros módulos son gratis.", cta: "Ver la Academy" }, blog: { title: "Aprende la habilidad detrás de este trabajo", body: "Un curso a tu ritmo sobre evaluar respuestas de IA, con examen y certificado verificable. Empieza por los módulos gratis.", cta: "Empezar gratis" }, job: { title: "¿Quieres prepararte para puestos como este?", body: "Aprende cómo se evalúan las respuestas de IA, a tu ritmo. Los primeros módulos son gratis.", cta: "Empezar gratis" }, home: { title: "SOJI Academy", body: "Aprende a evaluar IA y obtén un certificado que cualquiera puede verificar. Módulos gratis, sin plazo.", cta: "Ver la Academy" } };
export const PROMO_COPY: Record<AcademyLocale, typeof promoEn> = { en: promoEn, pt: promoPt, es: promoEs };

const pt: SalesCopy = {
  meta: { title: "SOJI Academy: aprende a avaliar IA e obtém um certificado verificável", description: "Um curso ao teu ritmo sobre avaliar respostas de IA, com exame final, certificado com página pública de verificação e uma análise de CV grátis. Sem prazo, sem subscrição." },
  hero: { kicker: "SOJI Academy", title: "Aprende a avaliar respostas de IA. Prova que passaste.", sub: "Um curso ao teu ritmo sobre comparar respostas, escrever justificações claras e seguir rubricas, com exame e um certificado que qualquer pessoa pode verificar. Começa grátis; paga uma vez se quiseres o resto.", ctaFree: "Começar grátis", ctaBuy: "Ter o curso completo", note: "Os módulos grátis não precisam de conta. O exame não é vigiado, e o certificado diz exatamente o que é.", launch: "Preço de lançamento {price} até {date}; depois {regular}.", price: "{price} uma vez · IVA incluído · sem subscrição" },
  learn: { title: "O que vais aprender", items: [
    ["Comparar duas respostas", "Julgar qual é melhor com base num critério claro, e dizer porquê."],
    ["Escrever uma justificação", "Uma razão curta e específica que outra pessoa pode verificar, numa estrutura reutilizável."],
    ["Usar uma rubrica", "Aplicar critérios um a um: atómicos, objetivos e específicos."],
    ["Detetar erros", "Nomear o tipo de erro: facto errado, passo em falta, conteúdo inseguro, fonte fraca."],
    ["Manter segurança e justiça", "Lidar com conteúdo sensível e limites de política sem adivinhar."],
    ["Trabalhar bem, evitar burlas", "Ser produtivo e consistente, e reconhecer recrutamento falso."],
  ] },
  program: { title: "O curso, módulo a módulo", intro: "Cada módulo tem três passos: ler, exemplos resolvidos e um quiz curto. Faz quando quiseres; o progresso fica guardado, sem prazo.", free: "Grátis", paid: "Incluído no curso", minutes: "{n} min", open: "Abrir os módulos grátis", total: "{n} módulos · cerca de {h} horas" },
  sample: { title: "Experimenta uma pergunta de exame", intro: "Isto é uma amostra do formato. O exame real tem {q} perguntas em {m} minutos.", question: "Um revisor tem de explicar porque é que a resposta A é melhor do que a B. Qual é a melhor justificação?", options: ["A é melhor porque é mais longa.", "A é melhor porque indica corretamente o valor final e mostra o passo em que B se engana.", "Prefiro a A.", "Ambas servem."], right: 1, correct: "Certo. Uma razão específica que aponta provas pode ser verificada por outra pessoa.", wrong: "Não exatamente. Uma boa justificação é específica e verificável.", again: "Tentar outra vez" },
  get: { title: "O que recebes", items: [
    ["Todos os módulos e quizzes", "Lê, pratica, repete. Volta quando quiseres."],
    ["Um exame final", "{q} perguntas, {m} minutos, {p}% para passar, {a} tentativas."],
    ["Um certificado", "Um PDF e uma página pública de verificação com link próprio, pronto para pôr no LinkedIn."],
    ["Uma análise de CV grátis", "Um código para o CV Review com Market Match (valor de {value} ao preço normal)."],
  ] },
  cert: { title: "O certificado", intro: "Cada certificado tem um código único e uma página pública que mostra se é válido. A página mostra iniciais por omissão; tu escolhes se mostra o nome completo.", example: "Exemplo, não é uma credencial real", pageTitle: "Credencial válida", holder: "Titular", honest: "Atesta que passaste na avaliação da SOJI nessa data. Não é uma certificação de nenhuma plataforma e não garante trabalho." },
  who: { title: "Quem está por trás", body: "A SOJI é uma bolsa de emprego independente para trabalho remoto de treino e avaliação de IA. Escrevemos os módulos nós próprios e uma pessoa revê cada um antes de ficar online. Não temos afiliação com nenhuma plataforma, e nada aqui promete rendimento ou emprego." },
  faq: { title: "Perguntas", items: [
    ["O exame é vigiado?", "Não. Funciona com base na confiança, com um cronómetro. O certificado indica que é uma avaliação não vigiada."],
    ["O certificado garante emprego?", "Não. Não é uma certificação de nenhuma plataforma e não garante trabalho nem rendimento. Mostra que passaste na nossa avaliação."],
    ["Quanto tempo demora?", "Cerca de {h} horas de material. Não há prazo: fazes um passo hoje e o seguinte para a semana."],
    ["Preciso de conta?", "Não para ler os módulos grátis. Precisas para guardar o progresso, comprar o curso e fazer o exame."],
    ["E se chumbar no exame?", "Tens {a} tentativas. Uma tentativa falhada mostra a nota e os temas a rever, não as respostas certas."],
    ["Posso pedir reembolso?", "Sim, nos 14 dias seguintes se não começaste o exame e não usaste o código da análise de CV. Depois disso, o acesso e a análise já foram entregues."],
    ["O que é a análise de CV grátis?", "Um código para o CV Review da SOJI. Vale uma vez, só com o e-mail da tua conta, durante {days} dias."],
    ["Posso partilhar a conta?", "Não. O acesso é pessoal. Limitamos os dispositivos ativos, e o certificado leva o teu nome."],
  ] },
  final: { title: "Começa por um módulo grátis", body: "Vê como funciona antes de pagares seja o que for.", cta: "Começar grátis" },
};

const es: SalesCopy = {
  meta: { title: "SOJI Academy: aprende a evaluar IA y obtén un certificado verificable", description: "Un curso a tu ritmo sobre evaluar respuestas de IA, con examen final, certificado con página pública de verificación y una revisión de CV gratis. Sin plazo, sin suscripción." },
  hero: { kicker: "SOJI Academy", title: "Aprende a evaluar respuestas de IA. Demuestra que aprobaste.", sub: "Un curso a tu ritmo sobre comparar respuestas, escribir justificaciones claras y seguir rúbricas, con examen y un certificado que cualquiera puede verificar. Empieza gratis; paga una vez si quieres el resto.", ctaFree: "Empezar gratis", ctaBuy: "Tener el curso completo", note: "Los módulos gratis no necesitan cuenta. El examen no es vigilado, y el certificado dice exactamente lo que es.", launch: "Precio de lanzamiento {price} hasta {date}; después {regular}.", price: "{price} una vez · IVA incluido · sin suscripción" },
  learn: { title: "Lo que aprenderás", items: [
    ["Comparar dos respuestas", "Juzgar cuál es mejor según un criterio claro, y decir por qué."],
    ["Escribir una justificación", "Una razón corta y específica que otra persona pueda comprobar, con una estructura reutilizable."],
    ["Usar una rúbrica", "Aplicar criterios uno a uno: atómicos, objetivos y específicos."],
    ["Detectar errores", "Nombrar el tipo de error: dato erróneo, paso que falta, contenido inseguro, mala fuente."],
    ["Mantener seguridad y justicia", "Manejar contenido sensible y límites de política sin adivinar."],
    ["Trabajar bien, evitar estafas", "Ser productivo y constante, y reconocer reclutamientos falsos."],
  ] },
  program: { title: "El curso, módulo a módulo", intro: "Cada módulo tiene tres pasos: leer, ejemplos resueltos y un quiz corto. Hazlos cuando quieras; tu progreso queda guardado, sin plazo.", free: "Gratis", paid: "Incluido en el curso", minutes: "{n} min", open: "Abrir los módulos gratis", total: "{n} módulos · unas {h} horas" },
  sample: { title: "Prueba una pregunta de examen", intro: "Esto es una muestra del formato. El examen real tiene {q} preguntas en {m} minutos.", question: "Un revisor debe explicar por qué la respuesta A es mejor que la B. ¿Cuál es la mejor justificación?", options: ["A es mejor porque es más larga.", "A es mejor porque indica correctamente el valor final y muestra el paso en que B se equivoca.", "Prefiero la A.", "Las dos sirven."], right: 1, correct: "Correcto. Una razón específica que señala pruebas puede comprobarla otra persona.", wrong: "No exactamente. Una buena justificación es específica y comprobable.", again: "Intentar otra vez" },
  get: { title: "Lo que recibes", items: [
    ["Todos los módulos y quizzes", "Lee, practica, repite. Vuelve cuando quieras."],
    ["Un examen final", "{q} preguntas, {m} minutos, {p}% para aprobar, {a} intentos."],
    ["Un certificado", "Un PDF y una página pública de verificación con enlace propio, lista para añadir a LinkedIn."],
    ["Una revisión de CV gratis", "Un código para el CV Review con Market Match (valor de {value} a su precio normal)."],
  ] },
  cert: { title: "El certificado", intro: "Cada certificado tiene un código único y una página pública que muestra si es válido. La página muestra iniciales por defecto; tú eliges si muestra el nombre completo.", example: "Ejemplo, no es una credencial real", pageTitle: "Credencial válida", holder: "Titular", honest: "Acredita que aprobaste la evaluación de SOJI en esa fecha. No es una certificación de ninguna plataforma y no garantiza trabajo." },
  who: { title: "Quién está detrás", body: "SOJI es una bolsa de empleo independiente para trabajo remoto de entrenamiento y evaluación de IA. Escribimos los módulos nosotros y una persona revisa cada uno antes de publicarlo. No tenemos afiliación con ninguna plataforma, y nada aquí promete ingresos ni empleo." },
  faq: { title: "Preguntas", items: [
    ["¿El examen es vigilado?", "No. Funciona con confianza, con un cronómetro. El certificado indica que es una evaluación no vigilada."],
    ["¿El certificado garantiza un empleo?", "No. No es una certificación de ninguna plataforma y no garantiza trabajo ni ingresos. Muestra que aprobaste nuestra evaluación."],
    ["¿Cuánto tarda?", "Unas {h} horas de material. No hay plazo: haces un paso hoy y el siguiente la semana que viene."],
    ["¿Necesito una cuenta?", "No para leer los módulos gratis. La necesitas para guardar el progreso, comprar el curso y hacer el examen."],
    ["¿Y si suspendo el examen?", "Tienes {a} intentos. Un intento fallido muestra la nota y los temas a repasar, no las respuestas correctas."],
    ["¿Puedo pedir el reembolso?", "Sí, en 14 días si no has empezado el examen y no has usado el código de revisión de CV. Después, el acceso y la revisión ya se han entregado."],
    ["¿Qué es la revisión de CV gratis?", "Un código para el CV Review de SOJI. Vale una vez, solo con el correo de tu cuenta, durante {days} días."],
    ["¿Puedo compartir la cuenta?", "No. El acceso es personal. Limitamos los dispositivos activos, y el certificado lleva tu nombre."],
  ] },
  final: { title: "Empieza con un módulo gratis", body: "Mira cómo funciona antes de pagar nada.", cta: "Empezar gratis" },
};

export const SALES_COPY: Record<AcademyLocale, SalesCopy> = { en, pt, es };

const popEn = { badge: "SOJI Academy", title: "Learn the skill behind AI evaluation work", body: "A self-paced course on judging AI answers, with an exam and a certificate anyone can verify. The first modules are free.", b: ["Free modules, no account needed", "No deadline, no subscription", "A verifiable certificate if you pass"], cta: "See the free modules", notNow: "Not now", legal: "The certificate is not a certification from any platform and does not guarantee work.", close: "Close" };
const popPt = { badge: "SOJI Academy", title: "Aprende a competência por trás da avaliação de IA", body: "Um curso ao teu ritmo sobre julgar respostas de IA, com exame e um certificado que qualquer pessoa pode verificar. Os primeiros módulos são grátis.", b: ["Módulos grátis, sem conta", "Sem prazo e sem subscrição", "Um certificado verificável se passares"], cta: "Ver os módulos grátis", notNow: "Agora não", legal: "O certificado não é uma certificação de nenhuma plataforma e não garante trabalho.", close: "Fechar" };
const popEs = { badge: "SOJI Academy", title: "Aprende la habilidad detrás de la evaluación de IA", body: "Un curso a tu ritmo sobre juzgar respuestas de IA, con examen y un certificado que cualquiera puede verificar. Los primeros módulos son gratis.", b: ["Módulos gratis, sin cuenta", "Sin plazo y sin suscripción", "Un certificado verificable si apruebas"], cta: "Ver los módulos gratis", notNow: "Ahora no", legal: "El certificado no es una certificación de ninguna plataforma y no garantiza trabajo.", close: "Cerrar" };
export const POPUP_COPY: Record<AcademyLocale, typeof popEn> = { en: popEn, pt: popPt, es: popEs };
