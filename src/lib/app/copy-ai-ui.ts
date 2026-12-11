import type { AppLocale } from "./copy";

/**
 * APP-557/558 · AI UI copy: the Candidatar dialog (language, trial, no CV), the review (changes, gaps, message, letter),
 * the CV page (upload or create with me, improve with questions, translate) and the cost line every AI action shows
 * first. PT-PT, EN, ES. Honest: SOJI never submits anything; the AI only uses what the person wrote.
 */
type C = {
  cost: { one: string; trial: string; none: string; failed: string; paused: string };
  language: { label: string; hint: string; hintCv: string };
  trial: { included: string; used: string; cta: string };
  noCv: { title: string; body: string; upload: string; uploadDesc: string; create: string; createDesc: string };
  changes: {
    title: string;
    hint: string;
    accept: string;
    decline: string;
    accepted: string;
    declined: string;
    before: string;
    after: string;
    why: string;
    empty: string;
    fields: { headline: string; summary: string; skills: string; bullets: string };
    kind: { headline: string; summary: string; skills: string; bullets: string };
    /** Same, for an improved CV (no role in view). */
    kindCv: { headline: string; summary: string; skills: string; bullets: string };
    score: string;
    saved: string;
    error: string;
    editedWarn: string;
    editedGo: string;
    cancel: string;
    /** I1: another language → decided as a whole. */
    wholeLine: string;
    acceptAll: string;
    declineAll: string;
    usingOriginal: string;
    noScore: string;
    /** M3: announced after the server answered. */
    said: string;
  };
  gaps: {
    title: string;
    hint: string;
    ask: string;
    yes: string;
    no: string;
    where: string;
    wherePlaceholder: string;
    whereNeeded: string;
    /** QA M2: the answer reads like instructions, not where the person used it. */
    injection: string;
    answerName: string;
    /** Shown instead of the "generate again" button when the week's preparations are used up. */
    noCredits: { title: string; body: string; buy: string; pro: string; trial: string; error: string };
    /** Kinds that are not "have you done it, and where": a plain fact, an availability, a link. */
    kinds: Partial<Record<"yesno" | "availability" | "link", { yes?: string; no?: string; where?: string; wherePlaceholder?: string; whereNeeded?: string; answerName?: string }>>;
    saved: string;
    regen: string;
    regenNone: string;
    regenBody: string;
    regenOk: string;
    /** The first run after answering the gaps is free: the questions only exist after the analysis. */
    free: { button: string; body: string; cost: string; ok: string };
    used: string;
  };
  message: { title: string; hint: string; save: string; saved: string; letterTitle: string };
  letter: { cta: string; body: string; ok: string; queued: string; running: string; failed: string; retry: string; copy: string; copied: string; title: string; pdf: string; word: string };
  confirm: { cancel: string; consentNeeded: string };
  /** APP-557/558 · names to confirm (worker soft flags). Never a block. */
  flags: { line: string; mark: string; card: string; ok: string; edit: string; noticeOne: string; noticeMany: string; confirmed: string; error: string; notVerified: string };
  states: { queued: string; running: string; failed: string; retry: string };
  cv: {
    emptyTitle: string;
    emptyBody: string;
    create: {
      title: string;
      body: string;
      steps: { role: string; experience: string; education: string; skills: string; languages: string; review: string };
      stepOf: string;
      targetRole: string;
      targetRoleHint: string;
      years: string;
      company: string;
      jobTitle: string;
      start: string;
      startHint: string;
      dateInvalid: string;
      draftClear: string;
      draftCleared: string;
      end: string;
      endHint: string;
      did: string;
      didHint: string;
      results: string;
      resultsHint: string;
      addExp: string;
      removeExp: string;
      expN: string;
      school: string;
      course: string;
      year: string;
      addEdu: string;
      skills: string;
      skillsHint: string;
      languages: string;
      languagesHint: string;
      reviewHint: string;
      next: string;
      back: string;
      submit: string;
      required: string;
      draftSaved: string;
      draftBack: string;
      queued: string;
      failed: string;
      retry: string;
      ready: string;
      openEditor: string;
      prefilled: string;
      empty: string;
    };
    improve: { title: string; body: string; ok: string };
    translate: { body: string; ok: string };
    questions: { title: string; hint: string; answer: string; regen: string; regenBody: string; none: string };
    reviewTitle: string;
  };
};

export const AI_UI_COPY: Record<AppLocale, C> = {
  pt: {
    cost: {
      one: "Gasta 1 preparação · restam {n} de {limit} esta semana.",
      trial: "Usa a preparação incluída no teste.",
      none: "Não tens preparações livres esta semana. Voltam na segunda-feira.",
      failed: "Se falhar, não conta para o teu limite.",
      paused: "A IA está em pausa por hoje; não gasta o teu limite.",
    },
    language: { label: "Língua do CV e da mensagem", hint: "Língua do anúncio", hintCv: "Língua do teu CV" },
    trial: { included: "1 preparação incluída no teste", used: "Já usaste a preparação incluída no teste. Com o Pro tens 10 por semana, para CV, mensagem, carta e tradução.", cta: "Ver o Pro" },
    noCv: {
      title: "Primeiro, o teu CV",
      body: "A IA ajusta o teu CV a esta vaga, por isso precisa dele. Carrega o que já tens ou cria-o connosco em poucos minutos.",
      upload: "Carregar CV",
      uploadDesc: "PDF ou Word",
      create: "Criar o meu CV",
      createDesc: "Perguntas guiadas, secção a secção",
    },
    changes: {
      title: "O que a IA mudou no CV",
      hint: "Aceita ou recusa cada mudança. Recusar repõe esse campo nesta versão; o teu CV original nunca muda.",
      accept: "Aceitar",
      decline: "Recusar",
      accepted: "Aceite",
      declined: "Recusada",
      before: "Antes",
      after: "Depois",
      why: "Porquê",
      empty: "A IA não mudou nada nesta versão.",
      fields: { headline: "Título", summary: "Resumo", skills: "Competências", bullets: "Pontos · {role}" },
      kind: { headline: "Título reescrito para esta vaga.", summary: "Resumo reescrito para esta vaga.", skills: "Competências reordenadas pela relevância para a vaga.", bullets: "Pontos reescritos e reordenados para a vaga." },
      kindCv: { headline: "Título reescrito com mais clareza.", summary: "Resumo reescrito com mais clareza.", skills: "Competências reordenadas.", bullets: "Pontos reescritos e reordenados." },
      score: "Pontuação do verificador: {from} → {to}",
      saved: "Guardado nesta versão",
      error: "Não conseguimos guardar. Tenta outra vez.",
      editedWarn: "As tuas edições manuais nesta função perdem-se.",
      editedGo: "Continuar",
      cancel: "Cancelar",
      wholeLine: "O CV está noutra língua que o teu original: aceita-se ou recusa-se inteiro, para nunca ficar com duas línguas.",
      acceptAll: "Aceitar tudo",
      declineAll: "Recusar tudo",
      usingOriginal: "Vais usar o teu CV original nesta candidatura.",
      noScore: "Sem nota nesta língua (só PT/EN/ES).",
      said: "{field}: {state}",
    },
    gaps: {
      title: "O que a vaga pede e o teu CV não mostra",
      hint: "Só usamos o que confirmares. Nada muda no teu CV até gerares de novo.",
      ask: "A vaga pede {req} e o teu CV não mostra. Tens?",
      yes: "Sim, onde usei",
      no: "Não",
      where: "Onde usaste? (uma frase)",
      wherePlaceholder: "ex.: Na Acme, relatórios semanais",
      whereNeeded: "Escreve onde usaste.",
      injection: "Esta resposta parece uma instrução, não onde o usaste. Escreve só onde o usaste.",
      answerName: "Tens esta experiência?",
      noCredits: { title: "Já usaste as preparações desta semana", body: "Voltam na segunda-feira. Para gerar de novo já, escolhe:", buy: "{qty} preparações · {price}", pro: "Ver o SOJI Pro", trial: "Começar 7 dias grátis", error: "Não conseguimos abrir o pagamento. Tenta outra vez." },
      kinds: {
        yesno: { yes: "Sim", no: "Não", answerName: "Resposta" },
        availability: { yes: "Sim, estou disponível", no: "Não", answerName: "Disponibilidade" },
        link: { yes: "Sim, tenho", no: "Não tenho", where: "Link", wherePlaceholder: "https://o-teu-portfolio.com", whereNeeded: "Cola um link que comece por https://.", answerName: "Tens um link?" },
      },
      saved: "Resposta guardada",
      regen: "Gerar de novo com isto",
      regenNone: "Responde «Sim» a pelo menos uma para gerar de novo.",
      regenBody: "Fazemos um CV e uma mensagem novos para esta vaga com o que confirmaste. A versão atual fica guardada.",
      regenOk: "Gerar (1 preparação)",
      free: { button: "Gerar de novo com isto (grátis)", body: "Esta primeira vez não gasta nenhuma preparação: estas perguntas só surgiram depois da análise da vaga. Fazemos um CV e uma mensagem novos com o que confirmaste. A versão atual fica guardada.", cost: "Grátis · não conta para o teu limite", ok: "Gerar grátis" },
      used: "Gerado com o que confirmaste: {list}",
    },
    message: { title: "Mensagem curta", hint: "Podes editar. Guardamos as alterações quando saíres da caixa.", save: "Guardar", saved: "Mensagem guardada", letterTitle: "Carta de apresentação" },
    letter: {
      cta: "Fazer carta de apresentação completa",
      body: "Uma carta de 3 a 4 parágrafos para esta vaga, só com factos do teu CV. O teu CV não muda.",
      ok: "Fazer carta (1 preparação)",
      queued: "Carta na fila…",
      running: "A escrever a carta…",
      failed: "Não conseguimos escrever a carta. Não contou para o teu limite.",
      retry: "Tentar outra vez",
      copy: "Copiar carta",
      copied: "Carta copiada",
      title: "Carta de apresentação",
      pdf: "PDF da carta",
      word: "Word da carta",
    },
    confirm: { cancel: "Cancelar", consentNeeded: "Marca a caixa acima para continuar." },
    flags: { line: "Nomes por confirmar:", mark: "nome por confirmar", card: "Confirma: «{x}» não aparece no teu CV. Mantém só se for verdade.", ok: "Está certo", edit: "Editar", noticeOne: "Tens 1 nome por confirmar.", noticeMany: "Tens {n} nomes por confirmar.", confirmed: "Confirmado: «{x}».", error: "Não conseguimos guardar. Tenta outra vez.", notVerified: "Não conseguimos verificar este texto automaticamente; revê-o antes de usar." },
    states: { queued: "Na fila", running: "A trabalhar", failed: "Não contou para o teu limite", retry: "Tentar outra vez" },
    cv: {
      emptyTitle: "Ainda não tens CV",
      emptyBody: "Carrega o que já tens ou cria um connosco, secção a secção. A IA só usa o que escreveres.",
      create: {
        title: "Criar o meu CV",
        body: "Responde por secções. A IA transforma as respostas em pontos claros, só com o que escreveres, e depois podes editar tudo.",
        steps: { role: "Função", experience: "Experiência", education: "Formação", skills: "Competências", languages: "Línguas", review: "Rever" },
        stepOf: "Passo {n} de {total} · {name}",
        targetRole: "Que trabalho procuras?",
        targetRoleHint: "ex.: Apoio ao cliente remoto",
        years: "Anos de experiência nessa área",
        company: "Empresa",
        jobTitle: "Cargo",
        start: "Início",
        startHint: "MM/AAAA, por exemplo 03/2021",
        dateInvalid: "Usa o formato MM/AAAA, por exemplo 03/2021.",
        draftClear: "Apagar rascunho",
        draftCleared: "Rascunho apagado deste dispositivo.",
        end: "Fim",
        endHint: "MM/AAAA. Deixa vazio se ainda lá trabalhas.",
        did: "O que fazias?",
        didHint: "Uma tarefa por linha, com as tuas palavras.",
        results: "Resultados com números que saibas (opcional)",
        resultsHint: "Só números que sabes de certeza. A IA não inventa nenhum.",
        addExp: "Juntar outra experiência",
        removeExp: "Remover esta experiência",
        expN: "Experiência {n}",
        school: "Escola ou universidade",
        course: "Curso",
        year: "Ano de conclusão",
        addEdu: "Juntar outra formação",
        skills: "Competências",
        skillsHint: "Separadas por vírgulas. ex.: Zendesk, Excel, atendimento por telefone",
        languages: "Línguas e nível",
        languagesHint: "ex.: Português nativo, Inglês C1",
        reviewHint: "Confirma as tuas respostas. Podes voltar a qualquer passo.",
        next: "Seguinte",
        back: "Anterior",
        submit: "Criar o CV com IA",
        required: "Preenche este campo.",
        draftSaved: "Rascunho guardado neste dispositivo",
        draftBack: "Recuperámos o rascunho que deixaste.",
        queued: "A criar o teu CV… Avisamos no sino quando estiver pronto.",
        failed: "Não conseguimos criar o CV. Não contou para o teu limite.",
        retry: "Tentar outra vez",
        ready: "O teu CV está pronto. Revê e edita à vontade.",
        openEditor: "Abrir no editor",
        prefilled: "Preenchemos com o teu perfil. Muda o que quiseres.",
        empty: "(sem resposta)",
      },
      improve: { title: "Melhorar o meu CV", body: "A IA melhora a redação do título, resumo, competências e pontos, só com o que o teu CV já diz. Depois aceitas ou recusas cada mudança. O teu CV original não muda.", ok: "Melhorar (1 preparação)" },
      translate: { body: "Uma versão nova do CV na língua escolhida. A original fica como está.", ok: "Traduzir (1 preparação)" },
      questions: {
        title: "Perguntas para reforçar com números reais",
        hint: "Responde só ao que sabes de certeza. As respostas entram na próxima versão.",
        answer: "A tua resposta",
        regen: "Melhorar de novo com as respostas",
        regenBody: "Fazemos uma versão nova com as tuas respostas, nos pontos a que pertencem. A versão atual fica guardada.",
        none: "Responde a pelo menos uma pergunta.",
      },
      reviewTitle: "Rever as mudanças",
    },
  },
  en: {
    cost: {
      one: "Uses 1 preparation · {n} of {limit} left this week.",
      trial: "Uses the preparation included in your free week.",
      none: "No preparations left this week. They come back on Monday.",
      failed: "If it fails, it does not count towards your limit.",
      paused: "The AI is paused for today; it does not use your allowance.",
    },
    language: { label: "Language of the CV and the message", hint: "Language of the ad", hintCv: "Language of your CV" },
    trial: { included: "1 preparation included in your free week", used: "You have used the preparation included in your free week. With Pro you get 10 a week, for CVs, messages, letters and translations.", cta: "See Pro" },
    noCv: {
      title: "First, your CV",
      body: "The AI tailors your CV to this role, so it needs one. Upload the one you have or create it with us in a few minutes.",
      upload: "Upload CV",
      uploadDesc: "PDF or Word",
      create: "Create my CV",
      createDesc: "Guided questions, section by section",
    },
    changes: {
      title: "What the AI changed in the CV",
      hint: "Accept or decline each change. Declining puts that field back in this version; your original CV never changes.",
      accept: "Accept",
      decline: "Decline",
      accepted: "Accepted",
      declined: "Declined",
      before: "Before",
      after: "After",
      why: "Why",
      empty: "The AI did not change anything in this version.",
      fields: { headline: "Headline", summary: "Summary", skills: "Skills", bullets: "Bullets · {role}" },
      kind: { headline: "Headline rewritten for this role.", summary: "Summary rewritten for this role.", skills: "Skills reordered by how much the role needs them.", bullets: "Bullets rewritten and reordered for the role." },
      kindCv: { headline: "Headline reworded to be clearer.", summary: "Summary reworded to be clearer.", skills: "Skills reordered.", bullets: "Bullets reworded and reordered." },
      score: "Checker score: {from} → {to}",
      saved: "Saved in this version",
      error: "We could not save that. Try again.",
      editedWarn: "Your manual edits in this field will be lost.",
      editedGo: "Continue",
      cancel: "Cancel",
      wholeLine: "This CV is in another language than your original: accept or decline it as a whole, so it never mixes two languages.",
      acceptAll: "Accept all",
      declineAll: "Decline all",
      usingOriginal: "You will use your original CV for this application.",
      noScore: "No score in this language (PT/EN/ES only).",
      said: "{field}: {state}",
    },
    gaps: {
      title: "What the role asks for and your CV does not show",
      hint: "We only use what you confirm. Nothing in your CV changes until you generate again.",
      ask: "The role asks for {req} and your CV does not show it. Do you have it?",
      yes: "Yes, where I used it",
      no: "No",
      where: "Where did you use it? (one sentence)",
      wherePlaceholder: "e.g. At Acme, weekly reports",
      whereNeeded: "Write where you used it.",
      injection: "This answer reads like an instruction, not where you used it. Write only where you used it.",
      answerName: "Do you have this experience?",
      noCredits: { title: "You used this week's preparations", body: "They come back on Monday. To generate again now, choose:", buy: "{qty} preparations · {price}", pro: "See SOJI Pro", trial: "Start 7 days free", error: "We could not open the payment page. Try again." },
      kinds: {
        yesno: { yes: "Yes", no: "No", answerName: "Answer" },
        availability: { yes: "Yes, I am available", no: "No", answerName: "Availability" },
        link: { yes: "Yes, I have one", no: "I do not", where: "Link", wherePlaceholder: "https://your-portfolio.com", whereNeeded: "Paste a link that starts with https://.", answerName: "Do you have a link?" },
      },
      saved: "Answer saved",
      regen: "Generate again with this",
      regenNone: "Answer “Yes” to at least one to generate again.",
      regenBody: "We make a new CV and message for this role with what you confirmed. The current version stays saved.",
      regenOk: "Generate (1 preparation)",
      free: { button: "Generate again with this (free)", body: "This first time uses no preparation: these questions only appeared after the job was analysed. We make a new CV and message with what you confirmed. The current version is kept.", cost: "Free · does not count against your limit", ok: "Generate free" },
      used: "Generated with what you confirmed: {list}",
    },
    message: { title: "Short message", hint: "You can edit it. We save your changes when you leave the box.", save: "Save", saved: "Message saved", letterTitle: "Cover letter" },
    letter: {
      cta: "Write a full cover letter",
      body: "A 3–4 paragraph letter for this role, using only facts from your CV. Your CV does not change.",
      ok: "Write letter (1 preparation)",
      queued: "Letter in the queue…",
      running: "Writing the letter…",
      failed: "We could not write the letter. It did not count towards your limit.",
      retry: "Try again",
      copy: "Copy letter",
      copied: "Letter copied",
      pdf: "Letter PDF",
      word: "Letter Word",
      title: "Cover letter",
    },
    confirm: { cancel: "Cancel", consentNeeded: "Tick the box above to continue." },
    flags: { line: "Names to confirm:", mark: "name to confirm", card: "Check: «{x}» is not in your CV. Keep it only if it is true.", ok: "That is right", edit: "Edit", noticeOne: "You have 1 name to confirm.", noticeMany: "You have {n} names to confirm.", confirmed: "Confirmed: «{x}».", error: "We could not save that. Try again.", notVerified: "We could not check this text automatically; review it before you use it." },
    states: { queued: "In the queue", running: "Working", failed: "Did not count towards your limit", retry: "Try again" },
    cv: {
      emptyTitle: "You do not have a CV yet",
      emptyBody: "Upload the one you have or create one with us, section by section. The AI only uses what you write.",
      create: {
        title: "Create my CV",
        body: "Answer section by section. The AI turns your answers into clear bullets, using only what you write, and then you can edit everything.",
        steps: { role: "Role", experience: "Experience", education: "Education", skills: "Skills", languages: "Languages", review: "Review" },
        stepOf: "Step {n} of {total} · {name}",
        targetRole: "What job are you looking for?",
        targetRoleHint: "e.g. Remote customer support",
        years: "Years of experience in that area",
        company: "Company",
        jobTitle: "Job title",
        start: "Start",
        startHint: "MM/YYYY, for example 03/2021",
        dateInvalid: "Use MM/YYYY, for example 03/2021.",
        draftClear: "Delete draft",
        draftCleared: "Draft deleted from this device.",
        end: "End",
        endHint: "MM/YYYY. Leave empty if you still work there.",
        did: "What did you do?",
        didHint: "One task per line, in your own words.",
        results: "Results with numbers you know (optional)",
        resultsHint: "Only numbers you are sure of. The AI never makes one up.",
        addExp: "Add another job",
        removeExp: "Remove this job",
        expN: "Job {n}",
        school: "School or university",
        course: "Course",
        year: "Year finished",
        addEdu: "Add another course",
        skills: "Skills",
        skillsHint: "Separated by commas. e.g. Zendesk, Excel, phone support",
        languages: "Languages and level",
        languagesHint: "e.g. Portuguese native, English C1",
        reviewHint: "Check your answers. You can go back to any step.",
        next: "Next",
        back: "Back",
        submit: "Create the CV with AI",
        required: "Fill in this field.",
        draftSaved: "Draft saved on this device",
        draftBack: "We brought back the draft you left.",
        queued: "Creating your CV… We will let you know in the bell when it is ready.",
        failed: "We could not create the CV. It did not count towards your limit.",
        retry: "Try again",
        ready: "Your CV is ready. Review and edit it as you like.",
        openEditor: "Open in the editor",
        prefilled: "We filled this in from your profile. Change anything you like.",
        empty: "(no answer)",
      },
      improve: { title: "Improve my CV", body: "The AI improves the wording of your headline, summary, skills and bullets, using only what your CV already says. Then you accept or decline each change. Your original CV does not change.", ok: "Improve (1 preparation)" },
      translate: { body: "A new version of the CV in the language you pick. The original stays as it is.", ok: "Translate (1 preparation)" },
      questions: {
        title: "Questions to add real numbers",
        hint: "Answer only what you are sure of. Your answers go into the next version.",
        answer: "Your answer",
        regen: "Improve again with my answers",
        regenBody: "We make a new version with your answers, in the bullets they belong to. The current version stays saved.",
        none: "Answer at least one question.",
      },
      reviewTitle: "Review the changes",
    },
  },
  es: {
    cost: {
      one: "Gasta 1 preparación · te quedan {n} de {limit} esta semana.",
      trial: "Usa la preparación incluida en la prueba.",
      none: "No te quedan preparaciones esta semana. Vuelven el lunes.",
      failed: "Si falla, no cuenta para tu límite.",
      paused: "La IA está en pausa por hoy; no gasta tu límite.",
    },
    language: { label: "Idioma del CV y del mensaje", hint: "Idioma del anuncio", hintCv: "Idioma de tu CV" },
    trial: { included: "1 preparación incluida en la prueba", used: "Ya usaste la preparación incluida en la prueba. Con Pro tienes 10 por semana, para CV, mensajes, cartas y traducciones.", cta: "Ver Pro" },
    noCv: {
      title: "Primero, tu CV",
      body: "La IA ajusta tu CV a esta oferta, así que lo necesita. Sube el que tienes o créalo con nosotros en pocos minutos.",
      upload: "Subir CV",
      uploadDesc: "PDF o Word",
      create: "Crear mi CV",
      createDesc: "Preguntas guiadas, sección a sección",
    },
    changes: {
      title: "Qué cambió la IA en el CV",
      hint: "Acepta o rechaza cada cambio. Rechazar repone ese campo en esta versión; tu CV original nunca cambia.",
      accept: "Aceptar",
      decline: "Rechazar",
      accepted: "Aceptado",
      declined: "Rechazado",
      before: "Antes",
      after: "Después",
      why: "Por qué",
      empty: "La IA no cambió nada en esta versión.",
      fields: { headline: "Título", summary: "Resumen", skills: "Competencias", bullets: "Puntos · {role}" },
      kind: { headline: "Título reescrito para esta oferta.", summary: "Resumen reescrito para esta oferta.", skills: "Competencias reordenadas por su relevancia para la oferta.", bullets: "Puntos reescritos y reordenados para la oferta." },
      kindCv: { headline: "Título reescrito con más claridad.", summary: "Resumen reescrito con más claridad.", skills: "Competencias reordenadas.", bullets: "Puntos reescritos y reordenados." },
      score: "Puntuación del verificador: {from} → {to}",
      saved: "Guardado en esta versión",
      error: "No pudimos guardarlo. Inténtalo de nuevo.",
      editedWarn: "Se pierden tus ediciones manuales en este campo.",
      editedGo: "Continuar",
      cancel: "Cancelar",
      wholeLine: "El CV está en otro idioma que tu original: se acepta o se rechaza entero, para que nunca mezcle dos idiomas.",
      acceptAll: "Aceptar todo",
      declineAll: "Rechazar todo",
      usingOriginal: "Usarás tu CV original en esta candidatura.",
      noScore: "Sin nota en este idioma (solo PT/EN/ES).",
      said: "{field}: {state}",
    },
    gaps: {
      title: "Lo que pide la oferta y tu CV no muestra",
      hint: "Solo usamos lo que confirmes. Nada cambia en tu CV hasta que generes de nuevo.",
      ask: "La oferta pide {req} y tu CV no lo muestra. ¿Lo tienes?",
      yes: "Sí, dónde lo usé",
      no: "No",
      where: "¿Dónde lo usaste? (una frase)",
      wherePlaceholder: "p. ej.: En Acme, informes semanales",
      whereNeeded: "Escribe dónde lo usaste.",
      injection: "Esta respuesta parece una instrucción, no dónde lo usaste. Escribe solo dónde lo usaste.",
      answerName: "¿Tienes esta experiencia?",
      noCredits: { title: "Ya usaste las preparaciones de esta semana", body: "Vuelven el lunes. Para generar de nuevo ya, elige:", buy: "{qty} preparaciones · {price}", pro: "Ver SOJI Pro", trial: "Empezar 7 días gratis", error: "No pudimos abrir el pago. Inténtalo de nuevo." },
      kinds: {
        yesno: { yes: "Sí", no: "No", answerName: "Respuesta" },
        availability: { yes: "Sí, estoy disponible", no: "No", answerName: "Disponibilidad" },
        link: { yes: "Sí, tengo", no: "No tengo", where: "Enlace", wherePlaceholder: "https://tu-portfolio.com", whereNeeded: "Pega un enlace que empiece por https://.", answerName: "¿Tienes un enlace?" },
      },
      saved: "Respuesta guardada",
      regen: "Generar de nuevo con esto",
      regenNone: "Responde «Sí» al menos a una para generar de nuevo.",
      regenBody: "Hacemos un CV y un mensaje nuevos para esta oferta con lo que confirmaste. La versión actual queda guardada.",
      regenOk: "Generar (1 preparación)",
      free: { button: "Generar de nuevo con esto (gratis)", body: "Esta primera vez no gasta ninguna preparación: estas preguntas solo surgieron después de analizar la oferta. Hacemos un CV y un mensaje nuevos con lo que confirmaste. La versión actual se guarda.", cost: "Gratis · no cuenta para tu límite", ok: "Generar gratis" },
      used: "Generado con lo que confirmaste: {list}",
    },
    message: { title: "Mensaje corto", hint: "Puedes editarlo. Guardamos los cambios al salir del cuadro.", save: "Guardar", saved: "Mensaje guardado", letterTitle: "Carta de presentación" },
    letter: {
      cta: "Hacer carta de presentación completa",
      body: "Una carta de 3 a 4 párrafos para esta oferta, solo con datos de tu CV. Tu CV no cambia.",
      ok: "Hacer carta (1 preparación)",
      queued: "Carta en la cola…",
      running: "Escribiendo la carta…",
      failed: "No pudimos escribir la carta. No contó para tu límite.",
      retry: "Intentar de nuevo",
      copy: "Copiar carta",
      copied: "Carta copiada",
      title: "Carta de presentación",
      pdf: "PDF de la carta",
      word: "Word de la carta",
    },
    confirm: { cancel: "Cancelar", consentNeeded: "Marca la casilla de arriba para continuar." },
    flags: { line: "Nombres por confirmar:", mark: "nombre por confirmar", card: "Confirma: «{x}» no aparece en tu CV. Mantenlo solo si es verdad.", ok: "Es correcto", edit: "Editar", noticeOne: "Tienes 1 nombre por confirmar.", noticeMany: "Tienes {n} nombres por confirmar.", confirmed: "Confirmado: «{x}».", error: "No pudimos guardarlo. Inténtalo de nuevo.", notVerified: "No pudimos verificar este texto automáticamente; revísalo antes de usarlo." },
    states: { queued: "En la cola", running: "Trabajando", failed: "No contó para tu límite", retry: "Intentar de nuevo" },
    cv: {
      emptyTitle: "Aún no tienes CV",
      emptyBody: "Sube el que tienes o crea uno con nosotros, sección a sección. La IA solo usa lo que escribas.",
      create: {
        title: "Crear mi CV",
        body: "Responde por secciones. La IA convierte tus respuestas en puntos claros, solo con lo que escribas, y después puedes editarlo todo.",
        steps: { role: "Puesto", experience: "Experiencia", education: "Formación", skills: "Competencias", languages: "Idiomas", review: "Revisar" },
        stepOf: "Paso {n} de {total} · {name}",
        targetRole: "¿Qué trabajo buscas?",
        targetRoleHint: "p. ej.: Atención al cliente remota",
        years: "Años de experiencia en esa área",
        company: "Empresa",
        jobTitle: "Puesto",
        start: "Inicio",
        startHint: "MM/AAAA, por ejemplo 03/2021",
        dateInvalid: "Usa el formato MM/AAAA, por ejemplo 03/2021.",
        draftClear: "Borrar borrador",
        draftCleared: "Borrador borrado de este dispositivo.",
        end: "Fin",
        endHint: "MM/AAAA. Déjalo vacío si sigues trabajando allí.",
        did: "¿Qué hacías?",
        didHint: "Una tarea por línea, con tus palabras.",
        results: "Resultados con números que conozcas (opcional)",
        resultsHint: "Solo números que sabes seguro. La IA no inventa ninguno.",
        addExp: "Añadir otra experiencia",
        removeExp: "Quitar esta experiencia",
        expN: "Experiencia {n}",
        school: "Escuela o universidad",
        course: "Estudios",
        year: "Año de finalización",
        addEdu: "Añadir otra formación",
        skills: "Competencias",
        skillsHint: "Separadas por comas. p. ej.: Zendesk, Excel, atención telefónica",
        languages: "Idiomas y nivel",
        languagesHint: "p. ej.: Español nativo, Inglés C1",
        reviewHint: "Revisa tus respuestas. Puedes volver a cualquier paso.",
        next: "Siguiente",
        back: "Anterior",
        submit: "Crear el CV con IA",
        required: "Rellena este campo.",
        draftSaved: "Borrador guardado en este dispositivo",
        draftBack: "Recuperamos el borrador que dejaste.",
        queued: "Creando tu CV… Te avisamos en la campana cuando esté listo.",
        failed: "No pudimos crear el CV. No contó para tu límite.",
        retry: "Intentar de nuevo",
        ready: "Tu CV está listo. Revísalo y edítalo como quieras.",
        openEditor: "Abrir en el editor",
        prefilled: "Lo rellenamos con tu perfil. Cambia lo que quieras.",
        empty: "(sin respuesta)",
      },
      improve: { title: "Mejorar mi CV", body: "La IA mejora la redacción del título, el resumen, las competencias y los puntos, solo con lo que tu CV ya dice. Después aceptas o rechazas cada cambio. Tu CV original no cambia.", ok: "Mejorar (1 preparación)" },
      translate: { body: "Una versión nueva del CV en el idioma elegido. La original queda como está.", ok: "Traducir (1 preparación)" },
      questions: {
        title: "Preguntas para reforzar con números reales",
        hint: "Responde solo lo que sepas seguro. Tus respuestas entran en la próxima versión.",
        answer: "Tu respuesta",
        regen: "Mejorar de nuevo con mis respuestas",
        regenBody: "Hacemos una versión nueva con tus respuestas, en los puntos a los que pertenecen. La versión actual queda guardada.",
        none: "Responde al menos una pregunta.",
      },
      reviewTitle: "Revisar los cambios",
    },
  },
};

export const fillAi = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** The cost line shown before every AI action (A9): the pool left, the trial's one, none left, or paused by the cap. */
export function costLine(c: C["cost"], u: { left: number; limit: number; trial: boolean } | null | undefined, paused = false): string {
  if (paused) return c.paused;
  if (!u) return "";
  if (u.left <= 0) return c.none;
  return [u.trial ? c.trial : fillAi(c.one, { n: u.left, limit: u.limit }), c.failed].join(" ");
}
