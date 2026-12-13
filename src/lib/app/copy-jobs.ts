import type { AppLocale } from "./copy";

/** Jobs feed + eligibility + alerts copy (APP-080/081). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  /** APP-549 · v2 lead: the list also carries hybrid / on-site roles around the world (v1 keeps `intro`). */
  search: string;
  filter: { all: string; ok: string; check: string; no: string; new: string; match: string; tech: string; prepared: string };
  /** APP-549: "world" = Worldwide hybrid / on-site roles. */
  source: { tech: string; world: string };
  prep: { ready: string; readyMessage: string; running: string };
  fitWord: { high: string; good: string; fair: string };
  hideNo: string;
  more: string;
  count: string;
  freeNote: string;
  freeCta: string;
  noProfile: string;
  empty: { title: string; body: string; cta: string };
  none: string;
  isNew: string;
  /** SOJI Pro early access badge; {date} = day the job goes public on the site. */
  early: string;
  fit: string;
  pay: string;
  applied: string;
  save: string;
  saved: string;
  open: string;
  onBoard: string;
  panel: { close: string; about: string; readMore: string; readLess: string; applyExternal: string; loading: string; gone: string; verified: string; notVerified: string; remote: string };
  elig: {
    title: string;
    ok: string;
    check: string;
    no: string;
    worldwide: string;
    countryOk: string;
    countryNo: string;
    countryUnknown: string;
    languageOk: string;
    languageMissing: string;
    rulesExcluded: string;
    signupNo: string;
    payoutNo: string;
    notes: string;
    note: { authorization: string; signup: string; payment: string };
    excerpt: string;
    disclaimer: string;
    disclaimerEmployer: string;
  };
  alerts: { label: string; DAILY: string; WEEKLY: string; OFF: string; saved: string; hint: string };
  mail: { subject: string; heading: string; body: string; button: string; notify: string };
  locked: { title: string; body: string; cta: string; note: string };
  /** App v2 job row and list (APP-515). */
  v2: {
    count: string;
    countOne: string;
    byFit: string;
    byNew: string;
    compareHint: string;
    payNone: string;
    world: string;
    onsite: string;
    early: string;
    eligLocked: string;
    compare: string;
    compareFull: string;
    /** APP-516 QA I3: ticked roles (global across views) and the link to untick them all. */
    selected: string;
    selectedOne: string;
    clearSelection: string;
    loading: string;
    more: string;
    empty: {
      saved: { title: string; body: string; cta: string };
      prepared: { title: string; body: string; cta: string };
      /** Search only, no filters ("{q}" = the search). */
      search: { title: string; body: string; cta: string };
      none: { title: string; body: string; cta: string };
      /** APP-549 QA I2: Para ti with one origin and no fit of it. */
      "foryou-soji": { title: string; body: string; cta: string };
      "foryou-tech": { title: string; body: string; cta: string };
      "foryou-world": { title: string; body: string; cta: string };
      /** 04/12: Vagas IA and Remotas with no role at all (before search and filters). */
      ai: { title: string; body: string; cta: string };
      remote: { title: string; body: string; cta: string };
    };
    /** APP-516 · Vagas bar: view, search, Filtros, Alertas. */
    bar: {
      viewLabel: string;
      views: { foryou: string; all: string; ai: string; remote: string; saved: string; prepared: string };
      search: string;
      searchLabel: string;
      clearSearch: string;
      filters: string;
      filtersCount: string;
      /** Distill 2026-12-13: the quick filters in the bar (País, Novas esta semana, Vagas IA, Remotas). */
      quickLabel: string;
      countryAll: string;
      countryMore: string;
      can: string;
      canLocked: string;
      fresh: string;
      origin: string;
      originAny: string;
      originSoji: string;
      /** APP-549: how many roles of an origin (the menu item's count). */
      originCount: string;
      /** APP-549: Todas's "Ver mais vagas" (next page read from the database; 04/12: Worldwide hybrid / on-site and remote roles merged). */
      worldMore: string;
      worldMoreLoading: string;
      worldEnd: string;
      /** 04/12 · Remotas: "Ver mais vagas remotas" (the world store's remote roles, page by page) and the end of the pages. */
      remoteMore: string;
      remoteEnd: string;
      /** QA M5: free plan without a known country. */
      worldMixed: string;
      /** APP-549: the row's work mode for Worldwide roles. */
      mode: { hybrid: string; onsite: string };
      clear: string;
      alertsHeading: string;
      alertsButton: string;
      alertShort: { DAILY: string; WEEKLY: string; OFF: string };
      alertOptions: { DAILY: string; WEEKLY: string; OFF: string };
      allCta: string;
      alertErrors: { signed_out: string; forbidden: string; default: string };
    };
    /** APP-517 · job panel v2. */
    panel: {
      hours: string;
      prepTitle: string;
      why: string;
      score: string;
      /** APP-551 · the compatibility % (row and panel): screen-reader name, tooltip with the band, parts of "Porque te serve". */
      fit: string;
      fitTip: string;
      fitBands: { top: string; high: string; mid: string };
      whyProfession: string;
      whyTitle: string;
      whyArea: string;
      whySkills: string;
      whyLevel: string;
      whyType: string;
      /** QA I1: a scored role that is not a fit says why instead of the %. */
      notFitTitle: string;
      notFitBelow: string;
      notFitAbove: string;
      notFitType: string;
      notFitLanguage: string;
      lockedTitle: string;
      /** QA M1: paid plan without the wizard's "Onde e como" answers. */
      wizardElig: string;
      wizardOpen: string;
      lockedBody: string;
      trialCta: string;
      seePro: string;
      save: string;
      saved: string;
      savedToast: string;
      unsavedToast: string;
      listing: string;
      applyListing: string;
      readyCaption: string;
      running: string;
      runningReason: string;
      failed: string;
      more: string;
      safe: string;
      copyLink: string;
      linkCopied: string;
      appliedToast: string;
      /** Free plan: applications left this week (10 a week, Pedro 2026-12-13). */
      appliedLeft: string;
      appliedNone: string;
      readMore: string;
      readLess: string;
      checked: string;
      trial: { title: string; body: string; cta: string; later: string; started: string; error: string; waitlisted: string };
      /** APP-517 QA: load error, already saved, closed or unknown role, links in the description. */
      loadError: string;
      retry: string;
      alreadySaved: string;
      closedOn: string;
      closed: string;
      otherJobs: string;
      missing: string;
      newTab: string;
      /** Funnel wave 0 (F1.1): the "prepare this application" step for accounts that came from a job page with an empty profile. */
      entry: { title: string; body: string; countryLabel: string; titleLabel: string; titleHint: string; titlePlaceholder: string; cvTitle: string; cvBody: string; cvPrivacy: string; cvButton: string; saving: string; reading: string; retry: string; later: string; continue: string; needCountry: string; needTitle: string; saveError: string };
    };
    /** APP-518 · compare jobs: floating bar and dialog. "Verificar uma proposta" in the page ⋯. */
    compareUi: {
      bar: string;
      count: string;
      untick: string;
      clear: string;
      open: string;
      needTwo: string;
      title: string;
      tableCaption: string;
      rows: { pay: string; where: string; hours: string; elig: string; fit: string; why: string };
      openJob: string;
      openJobLabel: string;
      unknown: string;
      showAll: string;
      showLess: string;
      scrollLabel: string;
    };
  };
};

export const JOBS_COPY: Record<AppLocale, C> = {
  en: {
    title: "Jobs",
    intro: "Remote roles on SOJI and at tech companies and startups. Open one to see it and prepare your CV and message with AI.",
    search: "Search title or company…",
    filter: { all: "All", ok: "You can apply", check: "Check first", no: "Not eligible", new: "New this week", match: "For you", tech: "Tech & Startups", prepared: "Prepared" },
    prep: { ready: "CV + message ready", readyMessage: "Message ready", running: "Preparing…" },
    fitWord: { high: "Strong fit", good: "Good fit", fair: "Partial fit" },
    source: { tech: "Tech & Startups", world: "Worldwide" },
    hideNo: "Hide the ones I cannot apply to",
    more: "Show more ({n} left)",
    count: "{n} open roles",
    freeNote: "With Pro, the roles that fit your profile come first, with a score and whether you can apply.",
    freeCta: "See plan",
    noProfile: "Add your target roles in your profile to see which ones fit you.",
    empty: { title: "Your profile has no target roles yet.", body: "Pick the kinds of work you want and we show the roles that fit.", cta: "Complete my profile" },
    none: "No open role fits these filters right now.",
    isNew: "New",
    early: "Early · public on {date}",
    fit: "fit",
    pay: "{min}–{max} {cur}/h",
    applied: "I applied",
    save: "Save",
    saved: "On your board",
    open: "View job",
    onBoard: "On your board: {status}",
    panel: { close: "Close", about: "About the role", readMore: "Read all", readLess: "Show less", applyExternal: "Open the listing", loading: "Loading the role…", gone: "This role is no longer open.", verified: "Checked on {date}", notVerified: "Not checked yet", remote: "Remote" },
    elig: {
      title: "Can I apply?",
      ok: "You can apply",
      check: "Check first",
      no: "Not eligible",
      worldwide: "Open to every country.",
      countryOk: "Your country ({country}) is accepted.",
      countryNo: "Only for: {countries}.",
      countryUnknown: "Add your country to your profile to know for sure.",
      languageOk: "You have the language this role asks for ({language}).",
      languageMissing: "The role asks for {language}, which is not in your profile.",
      rulesExcluded: "The platform's rules exclude {country}.",
      signupNo: "The platform only accepts sign-ups from {countries}.",
      payoutNo: "The platform only pays to {countries}.",
      notes: "Confirm on the platform",
      note: { authorization: "work permit", signup: "sign-up from your country", payment: "how you get paid" },
      excerpt: "From the ad",
      disclaimer: "Based on what the ad says. The platform makes the final decision.",
      disclaimerEmployer: "Based on what the ad says. The company makes the final decision.",
    },
    alerts: { label: "Job alerts", DAILY: "Daily", WEEKLY: "Weekly", OFF: "Off", saved: "Alerts updated", hint: "New matching roles by e-mail." },
    mail: { subject: "{n} new roles that fit your profile", heading: "New roles for you", body: "These roles were published since your last alert and fit your profile:\n\n{list}\n\nCheck “Can I apply?” on each one before applying.", button: "See all in SOJI", notify: "{n} new roles fit your profile" },
    locked: { title: "See the jobs that fit you", body: "Roles matched to your profile, with what each ad says about who can apply, and alerts by e-mail. The jobs stay open on the site; Pro picks the ones for you and tells you if you can apply.", cta: "Start 7 days free", note: "No card needed. You see the price before you pay anything." },
    v2: {
      count: "{n} roles",
      countOne: "1 role",
      byFit: "sorted by fit",
      byNew: "newest first",
      compareHint: "tick up to 3 to compare",
      payNone: "Pay not stated",
      world: "Worldwide",
      onsite: "On-site",
      early: "Early access",
      eligLocked: "Eligibility with Pro",
      compare: "Compare {title}",
      compareFull: "3 of 3 ticked · untick one to swap",
      selected: "{n} ticked",
      selectedOne: "1 ticked",
      clearSelection: "Clear selection",
      loading: "Loading roles…",
      more: "Show {n} more",
      empty: {
        saved: { title: "You have not saved any roles yet", body: "Tap Save on a role and it shows up here and in Applications, with a reminder to apply.", cta: "See roles for you" },
        prepared: { title: "No prepared roles yet", body: "Open a role, tap Apply and pick the CV tailored to the role. It shows up here when it is ready.", cta: "See roles for you" },
        search: { title: "No role matches “{q}”", body: "Check the spelling or try a shorter word.", cta: "Clear search" },
        none: { title: "No role matches this search", body: "Try another word, or clear the filters to see every open role.", cta: "Clear filters" },
        "foryou-soji": { title: "No AI role fits your profile yet", body: "New ones come in every week. Meanwhile, see every AI role.", cta: "See all AI roles" },
        "foryou-tech": { title: "No tech or startup role fits your profile yet", body: "New ones come in every week. Meanwhile, see every tech and startup role.", cta: "See all tech and startup roles" },
        "foryou-world": { title: "No worldwide job fits your profile yet", body: "We look for hybrid and on-site jobs in the countries you chose. Meanwhile, see every worldwide job.", cta: "See all worldwide jobs" },
        ai: { title: "No AI jobs open right now", body: "New AI training and AI roles come in every week. Meanwhile, see every open role.", cta: "See all roles" },
        remote: { title: "No remote roles open right now", body: "New remote roles come in every week. Meanwhile, see every open role, including hybrid and on-site.", cta: "See all roles" },
      },
      bar: {
        viewLabel: "View",
        views: { foryou: "For you", all: "All", ai: "AI jobs", remote: "Remote", saved: "Saved", prepared: "Prepared" },
        search: "Title or company",
        searchLabel: "Search roles",
        clearSearch: "Clear search",
        filters: "Filters",
        filtersCount: "Filters · {n}",
        quickLabel: "Quick filters",
        countryAll: "All countries",
        countryMore: "More countries…",
        can: "Only the ones I can apply to",
        canLocked: "with Pro",
        fresh: "New this week",
        origin: "Source",
        originAny: "All sources",
        originSoji: "AI jobs",
        originCount: "{n}",
        worldMore: "Show more jobs",
        worldMoreLoading: "Loading…",
        worldEnd: "That's every job with these filters.",
        remoteMore: "More remote roles",
        remoteEnd: "That is every remote role for these filters.",
        worldMixed: "from several countries",
        mode: { hybrid: "Hybrid", onsite: "On-site" },
        clear: "Clear filters",
        alertsHeading: "Job alerts by e-mail",
        alertsButton: "Alerts: {f}",
        alertShort: { DAILY: "daily", WEEKLY: "weekly", OFF: "off" },
        alertOptions: { DAILY: "Daily · 08:00", WEEKLY: "Weekly · Monday", OFF: "Off" },
        allCta: "See all roles",
        alertErrors: { signed_out: "Your session ended. Sign in again.", forbidden: "Your plan does not include alerts.", default: "Could not save. Try again." },
      },
      panel: {
        hours: "{h} h/week",
        prepTitle: "Your preparation",
        why: "Why it fits you",
        score: "{n}%",
        fit: "Compatibility {n}%",
        fitTip: "Compatibility {band} · {n}%",
        fitBands: { top: "very high", high: "high", mid: "medium" },
        whyProfession: "It is your profession: {x}",
        whyTitle: "A title you look for: {x}",
        whyArea: "Uses your area {x} ({level})",
        whySkills: "Asks for skills you have: {x}",
        whyLevel: "The title's level is close to yours ({x})",
        whyType: "The kind of work you chose: {x}",
        notFitTitle: "Not counted as a fit",
        notFitBelow: "Level far below yours: internship or junior",
        notFitAbove: "Level far above yours: senior or above",
        notFitType: "A kind of work you are not looking for",
        notFitLanguage: "Asks for {x}, which is not among your languages",
        lockedTitle: "Can you apply? · Why it fits you",
        wizardElig: "Answer the set-up questions so we can tell whether you can apply",
        wizardOpen: "Open",
        lockedBody: "With Pro you see your eligibility and how well each role fits you.",
        trialCta: "Prepare with AI · 7 days free",
        seePro: "See Pro",
        save: "Save",
        saved: "Saved",
        savedToast: "Saved to Applications",
        unsavedToast: "Removed from Applications",
        listing: "Listing",
        applyListing: "Open the listing to apply",
        readyCaption: "Copy the message above and paste it in the listing's form.",
        running: "Preparing…",
        runningReason: "Preparing your CV and message. We let you know in the bell and by e-mail.",
        failed: "The last attempt failed and did not count. You can try again.",
        more: "More actions",
        safe: "Is this role safe?",
        copyLink: "Copy link",
        linkCopied: "Link copied",
        appliedToast: "Marked as applied",
        appliedLeft: "{left} of {limit} applications left this week",
        appliedNone: "No applications left this week · they come back on Monday",
        readMore: "Read all",
        readLess: "Show less",
        checked: "Checked open on {date}",
        trial: { title: "7 days of Pro, free", body: "See why each role fits you, whether you can apply, and prepare your CV and message with AI. No card. It ends by itself after 7 days, no charge.", cta: "Start 7 days free", later: "Not now", started: "Your 7 free days have started", error: "Could not start it now. Try again.", waitlisted: "The trial places are taken. You are on the list; places open in sign-up order." },
        loadError: "Could not load this role.",
        retry: "Try again",
        alreadySaved: "It was already in your applications",
        closedOn: "This role closed on {date}.",
        closed: "This role is no longer open.",
        otherJobs: "See other roles",
        missing: "This role no longer exists.",
        newTab: "(opens in a new tab)",
        entry: {
          title: "Prepare this application",
          body: "Two questions and your CV, so we can check if you can apply and tailor the application to this role.",
          countryLabel: "Where do you live?",
          titleLabel: "What role do you want, or what is your current job title?",
          titleHint: "One title is enough, for example Customer support agent.",
          titlePlaceholder: "Your role or title",
          cvTitle: "Add your CV",
          cvBody: "PDF or Word, up to 5 MB.",
          cvPrivacy: "We use your CV only to tailor the application to this role. Nothing is invented, and we do not promise any result with employers or their screening tools.",
          cvButton: "Read my CV and continue",
          saving: "Saving…",
          reading: "Reading your CV…",
          retry: "Try again",
          later: "Later",
          continue: "Continue to apply",
          needCountry: "Choose your country from the list.",
          needTitle: "Write a role or title (2 letters or more).",
          saveError: "We could not save your answers. Try again.",
        },
      },
      compareUi: {
        bar: "Roles to compare",
        count: "{n} of 3 selected",
        untick: "Untick {title}",
        clear: "Clear",
        open: "Compare",
        needTwo: "Tick at least 2 to compare",
        title: "Compare {n} roles",
        tableCaption: "Roles side by side",
        rows: { pay: "Pay", where: "Where", hours: "Hours", elig: "Eligibility", fit: "Fit", why: "Why it fits you" },
        openJob: "Open",
        openJobLabel: "Open {title}",
        unknown: "Not stated",
        showAll: "Show all ({n})",
        showLess: "Show less",
        scrollLabel: "Comparison table, scroll to see more",
      },
    },
  },
  pt: {
    title: "Vagas",
    intro: "Vagas remotas da SOJI e de empresas tech e startups. Abre uma para a ver e preparar o CV e a mensagem com IA.",
    search: "Procurar título ou empresa…",
    filter: { all: "Todas", ok: "Podes candidatar-te", check: "Confirma primeiro", no: "Não elegível", new: "Novas esta semana", match: "Para ti", tech: "Tech & Startups", prepared: "Preparadas" },
    prep: { ready: "CV + mensagem prontos", readyMessage: "Mensagem pronta", running: "A preparar…" },
    fitWord: { high: "Muito compatível", good: "Compatível", fair: "Em parte" },
    source: { tech: "Tech & Startups", world: "Pelo mundo" },
    hideNo: "Esconder as que não posso",
    more: "Ver mais (faltam {n})",
    count: "{n} vagas abertas",
    freeNote: "Com o Pro, as vagas que servem ao teu perfil aparecem primeiro, com pontuação e se te podes candidatar.",
    freeCta: "Ver plano",
    noProfile: "Acrescenta as funções que procuras no perfil para veres quais te servem.",
    empty: { title: "O teu perfil ainda não tem funções alvo.", body: "Escolhe os tipos de trabalho que queres e mostramos as vagas que servem.", cta: "Completar o perfil" },
    none: "Nenhuma vaga aberta serve a estes filtros neste momento.",
    isNew: "Nova",
    early: "Antecipada · pública a {date}",
    fit: "compatibilidade",
    pay: "{min}–{max} {cur}/h",
    applied: "Candidatei-me",
    save: "Guardar",
    saved: "No teu painel",
    open: "Ver vaga",
    onBoard: "No teu painel: {status}",
    panel: { close: "Fechar", about: "Sobre a vaga", readMore: "Ler tudo", readLess: "Mostrar menos", applyExternal: "Abrir anúncio", loading: "A carregar a vaga…", gone: "Esta vaga já não está aberta.", verified: "Verificada a {date}", notVerified: "Ainda não verificada", remote: "Remoto" },
    elig: {
      title: "Posso candidatar-me?",
      ok: "Podes candidatar-te",
      check: "Confirma primeiro",
      no: "Não elegível",
      worldwide: "Aberta a todos os países.",
      countryOk: "O teu país ({country}) é aceite.",
      countryNo: "Só para: {countries}.",
      countryUnknown: "Junta o teu país ao perfil para saberes ao certo.",
      languageOk: "Tens a língua que a vaga pede ({language}).",
      languageMissing: "A vaga pede {language}, que não está no teu perfil.",
      rulesExcluded: "As regras da plataforma excluem {country}.",
      signupNo: "A plataforma só aceita inscrições de {countries}.",
      payoutNo: "A plataforma só paga para {countries}.",
      notes: "Confirma na plataforma",
      note: { authorization: "autorização de trabalho", signup: "inscrição a partir do teu país", payment: "como recebes" },
      excerpt: "Do anúncio",
      disclaimer: "Com base no que o anúncio diz. A decisão final é da plataforma.",
      disclaimerEmployer: "Com base no que o anúncio diz. A decisão final é da empresa.",
    },
    alerts: { label: "Alertas de vagas", DAILY: "Diários", WEEKLY: "Semanais", OFF: "Desligados", saved: "Alertas atualizados", hint: "Vagas novas que servem ao teu perfil, por e-mail." },
    mail: { subject: "{n} vagas novas que servem ao teu perfil", heading: "Vagas novas para ti", body: "Estas vagas foram publicadas desde o último alerta e servem ao teu perfil:\n\n{list}\n\nConfirma o “Posso candidatar-me?” de cada uma antes de te candidatares.", button: "Ver todas na SOJI", notify: "{n} vagas novas servem ao teu perfil" },
    locked: { title: "Vê as vagas que te servem", body: "Vagas escolhidas para o teu perfil, com o que cada anúncio diz sobre quem se pode candidatar, e alertas por e-mail. As vagas continuam abertas no site; o Pro escolhe as que servem a ti e diz-te se podes candidatar-te.", cta: "Experimentar 7 dias grátis", note: "Sem cartão. Vês o preço antes de pagares seja o que for." },
    v2: {
      count: "{n} vagas",
      countOne: "1 vaga",
      byFit: "ordenadas por compatibilidade",
      byNew: "mais recentes primeiro",
      compareHint: "marca até 3 para comparar",
      payNone: "Tarifa não indicada",
      world: "Mundo",
      onsite: "Presencial",
      early: "Acesso antecipado",
      eligLocked: "Elegibilidade no Pro",
      compare: "Comparar {title}",
      compareFull: "3 de 3 marcadas · desmarca uma para trocar",
      selected: "{n} marcadas",
      selectedOne: "1 marcada",
      clearSelection: "Limpar seleção",
      loading: "A carregar vagas…",
      more: "Mostrar mais {n}",
      empty: {
        saved: { title: "Ainda não guardaste vagas", body: "Toca em Guardar numa vaga e ela aparece aqui e em Candidaturas, com lembrete para te candidatares.", cta: "Ver vagas para ti" },
        prepared: { title: "Ainda não preparaste vagas", body: "Abre uma vaga, carrega em Candidatar e escolhe o CV personalizado. Aparece aqui quando estiver pronta.", cta: "Ver vagas para ti" },
        search: { title: "Nenhuma vaga com «{q}»", body: "Confirma a ortografia ou experimenta uma palavra mais curta.", cta: "Limpar pesquisa" },
        none: { title: "Nenhuma vaga com esta pesquisa", body: "Experimenta outra palavra ou limpa os filtros para veres todas as vagas abertas.", cta: "Limpar filtros" },
        "foryou-soji": { title: "Ainda não há vagas IA para o teu perfil", body: "Entram vagas novas todas as semanas. Entretanto, vê todas as vagas IA.", cta: "Ver todas as vagas IA" },
        "foryou-tech": { title: "Ainda não há vagas tech e startups para o teu perfil", body: "Entram vagas novas todas as semanas. Entretanto, vê todas as vagas tech e startups.", cta: "Ver todas as tech e startups" },
        "foryou-world": { title: "Ainda não há vagas pelo mundo para o teu perfil", body: "Procuramos vagas híbridas e presenciais nos países que escolheste. Entretanto, vê todas as vagas pelo mundo.", cta: "Ver todas pelo mundo" },
        ai: { title: "Não há vagas IA abertas neste momento", body: "Entram vagas novas de treino de IA e de IA todas as semanas. Entretanto, vê todas as vagas abertas.", cta: "Ver todas as vagas" },
        remote: { title: "Não há vagas remotas abertas neste momento", body: "Entram vagas remotas novas todas as semanas. Entretanto, vê todas as vagas abertas, também híbridas e presenciais.", cta: "Ver todas as vagas" },
      },
      bar: {
        viewLabel: "Vista",
        views: { foryou: "Para ti", all: "Todas", ai: "Vagas IA", remote: "Remotas", saved: "Guardadas", prepared: "Preparadas" },
        search: "Título ou empresa",
        searchLabel: "Procurar vagas",
        clearSearch: "Limpar pesquisa",
        filters: "Filtros",
        filtersCount: "Filtros · {n}",
        quickLabel: "Filtros rápidos",
        countryAll: "Todos os países",
        countryMore: "Mais países…",
        can: "Só as que posso",
        canLocked: "no Pro",
        fresh: "Novas esta semana",
        origin: "Origem",
        originAny: "Todas as origens",
        originSoji: "Vagas IA",
        originCount: "{n}",
        worldMore: "Ver mais vagas",
        worldMoreLoading: "A carregar…",
        worldEnd: "São todas as vagas com estes filtros.",
        remoteMore: "Ver mais vagas remotas",
        remoteEnd: "São todas as vagas remotas com estes filtros.",
        worldMixed: "de vários países",
        mode: { hybrid: "Híbrido", onsite: "Presencial" },
        clear: "Limpar filtros",
        alertsHeading: "Alertas de vagas por e-mail",
        alertsButton: "Alertas: {f}",
        alertShort: { DAILY: "diários", WEEKLY: "semanais", OFF: "desligados" },
        alertOptions: { DAILY: "Diários · 08:00", WEEKLY: "Semanais · segunda", OFF: "Desligados" },
        allCta: "Ver todas as vagas",
        alertErrors: { signed_out: "A sessão terminou. Entra outra vez.", forbidden: "O teu plano não permite alertas.", default: "Não foi possível guardar. Tenta outra vez." },
      },
      panel: {
        hours: "{h} h/semana",
        prepTitle: "A tua preparação",
        why: "Porque te serve",
        score: "{n} %",
        fit: "Compatibilidade {n} %",
        fitTip: "Compatibilidade {band} · {n} %",
        fitBands: { top: "muito alta", high: "alta", mid: "média" },
        whyProfession: "É a tua profissão: {x}",
        whyTitle: "É um título que procuras: {x}",
        whyArea: "Usa a tua área {x} ({level})",
        whySkills: "Pede competências que tens: {x}",
        whyLevel: "O nível do título está perto do teu ({x})",
        whyType: "É o tipo de trabalho que escolheste: {x}",
        notFitTitle: "Não conta como compatível",
        notFitBelow: "Nível muito abaixo do teu: estágio ou júnior",
        notFitAbove: "Nível muito acima do teu: sénior ou acima",
        notFitType: "É um tipo de trabalho que não procuras",
        notFitLanguage: "Pede {x}, que não está nas tuas línguas",
        lockedTitle: "Podes candidatar-te? · Porque te serve",
        wizardElig: "Responde ao wizard para vermos se és elegível",
        wizardOpen: "Abrir",
        lockedBody: "Vês a elegibilidade e a compatibilidade com o Pro.",
        trialCta: "Preparar com IA · 7 dias grátis",
        seePro: "Ver o Pro",
        save: "Guardar",
        saved: "Guardada",
        savedToast: "Guardada em Candidaturas",
        unsavedToast: "Removida das Candidaturas",
        listing: "Anúncio",
        applyListing: "Abrir o anúncio para te candidatares",
        readyCaption: "Copia a mensagem acima e cola-a no formulário do anúncio.",
        running: "A preparar…",
        runningReason: "A preparar o teu CV e a mensagem. Avisamos-te no sino e por email.",
        failed: "A última tentativa falhou e não contou. Podes tentar outra vez.",
        more: "Mais ações",
        safe: "Esta vaga é segura?",
        copyLink: "Copiar ligação",
        linkCopied: "Ligação copiada",
        appliedToast: "Marcada como candidatada",
        appliedLeft: "Faltam {left} de {limit} candidaturas esta semana",
        appliedNone: "Já não tens candidaturas esta semana · voltam na segunda-feira",
        readMore: "Ler tudo",
        readLess: "Mostrar menos",
        checked: "Confirmada aberta a {date}",
        trial: { title: "7 dias de Pro, grátis", body: "Vês porque cada vaga te serve, se podes candidatar-te e preparas CV e mensagem com IA. Sem cartão. Acaba sozinho ao fim de 7 dias, sem pagamento.", cta: "Começar 7 dias grátis", later: "Agora não", started: "Os teus 7 dias grátis começaram", error: "Não foi possível começar agora. Tenta outra vez.", waitlisted: "Os lugares do teste estão esgotados. Ficaste na lista; os lugares abrem por ordem de inscrição." },
        loadError: "Não foi possível carregar esta vaga.",
        retry: "Tentar outra vez",
        alreadySaved: "Já estava nas tuas candidaturas",
        closedOn: "Esta vaga fechou a {date}.",
        closed: "Esta vaga já não está aberta.",
        otherJobs: "Ver outras vagas",
        missing: "Esta vaga já não existe.",
        newTab: "(abre noutro separador)",
        entry: {
          title: "Prepara esta candidatura",
          body: "Duas perguntas e o teu CV, para vermos se podes candidatar-te e adaptarmos a candidatura a esta vaga.",
          countryLabel: "Onde vives?",
          titleLabel: "Que função queres, ou qual é o teu cargo atual?",
          titleHint: "Basta um título, por exemplo Agente de apoio ao cliente.",
          titlePlaceholder: "A tua função ou cargo",
          cvTitle: "Junta o teu CV",
          cvBody: "PDF ou Word, até 5 MB.",
          cvPrivacy: "Usamos o teu CV só para adaptar a candidatura a esta vaga. Não inventamos nada e não prometemos nenhum resultado junto dos empregadores nem das ferramentas de triagem.",
          cvButton: "Ler o meu CV e continuar",
          saving: "A guardar…",
          reading: "A ler o teu CV…",
          retry: "Tentar outra vez",
          later: "Mais tarde",
          continue: "Continuar para candidatar",
          needCountry: "Escolhe o teu país da lista.",
          needTitle: "Escreve uma função ou cargo (2 letras ou mais).",
          saveError: "Não conseguimos guardar as tuas respostas. Tenta outra vez.",
        },
      },
      compareUi: {
        bar: "Vagas para comparar",
        count: "{n} de 3 selecionadas",
        untick: "Desmarcar {title}",
        clear: "Limpar",
        open: "Comparar",
        needTwo: "Marca pelo menos 2 para comparar",
        title: "Comparar {n} vagas",
        tableCaption: "Vagas lado a lado",
        rows: { pay: "Tarifa", where: "Onde", hours: "Horas", elig: "Elegibilidade", fit: "Compatibilidade", why: "Porque te serve" },
        openJob: "Abrir",
        openJobLabel: "Abrir {title}",
        unknown: "Não indicado",
        showAll: "Ver todos ({n})",
        showLess: "Mostrar menos",
        scrollLabel: "Tabela de comparação, desliza para ver mais",
      },
    },
  },
  es: {
    title: "Ofertas",
    intro: "Ofertas remotas de SOJI y de empresas tech y startups. Abre una para verla y preparar el CV y el mensaje con IA.",
    search: "Buscar título o empresa…",
    filter: { all: "Todas", ok: "Puedes presentarte", check: "Revisa primero", no: "No elegible", new: "Nuevas esta semana", match: "Para ti", tech: "Tech & Startups", prepared: "Preparadas" },
    prep: { ready: "CV + mensaje listos", readyMessage: "Mensaje listo", running: "Preparando…" },
    fitWord: { high: "Muy compatible", good: "Compatible", fair: "En parte" },
    source: { tech: "Tech & Startups", world: "Por el mundo" },
    hideNo: "Ocultar las que no puedo",
    more: "Ver más (quedan {n})",
    count: "{n} ofertas abiertas",
    freeNote: "Con Pro, las ofertas que encajan con tu perfil salen primero, con puntuación y si puedes presentarte.",
    freeCta: "Ver plan",
    noProfile: "Añade en tu perfil los puestos que buscas para ver cuáles encajan.",
    empty: { title: "Tu perfil aún no tiene puestos objetivo.", body: "Elige los tipos de trabajo que quieres y te mostramos las ofertas que encajan.", cta: "Completar mi perfil" },
    none: "Ninguna oferta abierta encaja con estos filtros ahora.",
    isNew: "Nueva",
    early: "Anticipada · pública el {date}",
    fit: "encaje",
    pay: "{min}–{max} {cur}/h",
    applied: "Me presenté",
    save: "Guardar",
    saved: "En tu panel",
    open: "Ver oferta",
    onBoard: "En tu panel: {status}",
    panel: { close: "Cerrar", about: "Sobre la oferta", readMore: "Leer todo", readLess: "Mostrar menos", applyExternal: "Abrir el anuncio", loading: "Cargando la oferta…", gone: "Esta oferta ya no está abierta.", verified: "Verificada el {date}", notVerified: "Aún sin verificar", remote: "Remoto" },
    elig: {
      title: "¿Puedo presentarme?",
      ok: "Puedes presentarte",
      check: "Revisa primero",
      no: "No elegible",
      worldwide: "Abierta a todos los países.",
      countryOk: "Tu país ({country}) está aceptado.",
      countryNo: "Solo para: {countries}.",
      countryUnknown: "Añade tu país al perfil para saberlo con certeza.",
      languageOk: "Tienes el idioma que pide la oferta ({language}).",
      languageMissing: "La oferta pide {language}, que no está en tu perfil.",
      rulesExcluded: "Las reglas de la plataforma excluyen {country}.",
      signupNo: "La plataforma solo acepta registros de {countries}.",
      payoutNo: "La plataforma solo paga a {countries}.",
      notes: "Confírmalo en la plataforma",
      note: { authorization: "permiso de trabajo", signup: "registro desde tu país", payment: "cómo cobras" },
      excerpt: "Del anuncio",
      disclaimer: "Según lo que dice el anuncio. La decisión final es de la plataforma.",
      disclaimerEmployer: "Según lo que dice el anuncio. La decisión final es de la empresa.",
    },
    alerts: { label: "Alertas de ofertas", DAILY: "Diarias", WEEKLY: "Semanales", OFF: "Desactivadas", saved: "Alertas actualizadas", hint: "Ofertas nuevas que encajan con tu perfil, por correo." },
    mail: { subject: "{n} ofertas nuevas que encajan con tu perfil", heading: "Ofertas nuevas para ti", body: "Estas ofertas se publicaron desde tu última alerta y encajan con tu perfil:\n\n{list}\n\nRevisa el “¿Puedo presentarme?” de cada una antes de presentarte.", button: "Ver todas en SOJI", notify: "{n} ofertas nuevas encajan con tu perfil" },
    locked: { title: "Mira las ofertas que encajan contigo", body: "Ofertas elegidas para tu perfil, con lo que dice cada anuncio sobre quién puede presentarse, y alertas por correo. Las ofertas siguen abiertas en el sitio; Pro elige las que encajan contigo y te dice si puedes presentarte.", cta: "Probar 7 días gratis", note: "Sin tarjeta. Ves el precio antes de pagar nada." },
    v2: {
      count: "{n} ofertas",
      countOne: "1 oferta",
      byFit: "ordenadas por compatibilidad",
      byNew: "más recientes primero",
      compareHint: "marca hasta 3 para comparar",
      payNone: "Tarifa no indicada",
      world: "Mundo",
      onsite: "Presencial",
      early: "Acceso anticipado",
      eligLocked: "Elegibilidad con Pro",
      compare: "Comparar {title}",
      compareFull: "3 de 3 marcadas · desmarca una para cambiar",
      selected: "{n} marcadas",
      selectedOne: "1 marcada",
      clearSelection: "Borrar selección",
      loading: "Cargando ofertas…",
      more: "Mostrar {n} más",
      empty: {
        saved: { title: "Aún no has guardado ofertas", body: "Toca Guardar en una oferta y aparece aquí y en Candidaturas, con un recordatorio para presentarte.", cta: "Ver ofertas para ti" },
        prepared: { title: "Aún no has preparado ofertas", body: "Abre una oferta, pulsa Postularme y elige el CV personalizado. Aparece aquí cuando esté lista.", cta: "Ver ofertas para ti" },
        search: { title: "Ninguna oferta con «{q}»", body: "Revisa la ortografía o prueba una palabra más corta.", cta: "Borrar búsqueda" },
        none: { title: "Ninguna oferta con esta búsqueda", body: "Prueba otra palabra o borra los filtros para ver todas las ofertas abiertas.", cta: "Borrar filtros" },
        "foryou-soji": { title: "Aún no hay empleos IA para tu perfil", body: "Entran empleos nuevos cada semana. Mientras tanto, mira todos los empleos IA.", cta: "Ver todos los empleos IA" },
        "foryou-tech": { title: "Aún no hay empleos tech y startups para tu perfil", body: "Entran empleos nuevos cada semana. Mientras tanto, mira todos los empleos tech y startups.", cta: "Ver todos los tech y startups" },
        "foryou-world": { title: "Aún no hay empleos por el mundo para tu perfil", body: "Buscamos empleos híbridos y presenciales en los países que elegiste. Mientras tanto, mira todos los empleos por el mundo.", cta: "Ver todos por el mundo" },
        ai: { title: "Ahora no hay empleos IA abiertos", body: "Entran empleos nuevos de entrenamiento de IA y de IA cada semana. Mientras tanto, mira todas las ofertas abiertas.", cta: "Ver todas las ofertas" },
        remote: { title: "Ahora no hay ofertas remotas abiertas", body: "Entran ofertas remotas nuevas cada semana. Mientras tanto, mira todas las ofertas abiertas, también híbridas y presenciales.", cta: "Ver todas las ofertas" },
      },
      bar: {
        viewLabel: "Vista",
        views: { foryou: "Para ti", all: "Todas", ai: "Empleos IA", remote: "Remotas", saved: "Guardadas", prepared: "Preparadas" },
        search: "Título o empresa",
        searchLabel: "Buscar ofertas",
        clearSearch: "Borrar búsqueda",
        filters: "Filtros",
        filtersCount: "Filtros · {n}",
        quickLabel: "Filtros rápidos",
        countryAll: "Todos los países",
        countryMore: "Más países…",
        can: "Solo las que puedo",
        canLocked: "con Pro",
        fresh: "Nuevas esta semana",
        origin: "Origen",
        originAny: "Todos los orígenes",
        originSoji: "Empleos IA",
        originCount: "{n}",
        worldMore: "Ver más ofertas",
        worldMoreLoading: "Cargando…",
        worldEnd: "Son todas las ofertas con estos filtros.",
        remoteMore: "Ver más ofertas remotas",
        remoteEnd: "Son todas las ofertas remotas con estos filtros.",
        worldMixed: "de varios países",
        mode: { hybrid: "Híbrido", onsite: "Presencial" },
        clear: "Borrar filtros",
        alertsHeading: "Alertas de ofertas por correo",
        alertsButton: "Alertas: {f}",
        alertShort: { DAILY: "diarias", WEEKLY: "semanales", OFF: "desactivadas" },
        alertOptions: { DAILY: "Diarias · 08:00", WEEKLY: "Semanales · lunes", OFF: "Desactivadas" },
        allCta: "Ver todas las ofertas",
        alertErrors: { signed_out: "La sesión terminó. Vuelve a entrar.", forbidden: "Tu plan no incluye alertas.", default: "No se pudo guardar. Inténtalo de nuevo." },
      },
      panel: {
        hours: "{h} h/semana",
        prepTitle: "Tu preparación",
        why: "Por qué te encaja",
        score: "{n} %",
        fit: "Compatibilidad {n} %",
        fitTip: "Compatibilidad {band} · {n} %",
        fitBands: { top: "muy alta", high: "alta", mid: "media" },
        whyProfession: "Es tu profesión: {x}",
        whyTitle: "Es un puesto que buscas: {x}",
        whyArea: "Usa tu área {x} ({level})",
        whySkills: "Pide competencias que tienes: {x}",
        whyLevel: "El nivel del puesto está cerca del tuyo ({x})",
        whyType: "Es el tipo de trabajo que elegiste: {x}",
        notFitTitle: "No cuenta como compatible",
        notFitBelow: "Nivel muy por debajo del tuyo: prácticas o júnior",
        notFitAbove: "Nivel muy por encima del tuyo: sénior o superior",
        notFitType: "Es un tipo de trabajo que no buscas",
        notFitLanguage: "Pide {x}, que no está entre tus idiomas",
        lockedTitle: "¿Puedes presentarte? · Por qué te encaja",
        wizardElig: "Responde al asistente para ver si puedes presentarte",
        wizardOpen: "Abrir",
        lockedBody: "Con Pro ves si puedes presentarte y cuánto te encaja cada oferta.",
        trialCta: "Preparar con IA · 7 días gratis",
        seePro: "Ver Pro",
        save: "Guardar",
        saved: "Guardada",
        savedToast: "Guardada en Candidaturas",
        unsavedToast: "Quitada de Candidaturas",
        listing: "Anuncio",
        applyListing: "Abrir el anuncio para presentarte",
        readyCaption: "Copia el mensaje de arriba y pégalo en el formulario del anuncio.",
        running: "Preparando…",
        runningReason: "Preparando tu CV y tu mensaje. Te avisamos en la campana y por e-mail.",
        failed: "El último intento falló y no contó. Puedes intentarlo de nuevo.",
        more: "Más acciones",
        safe: "¿Es segura esta oferta?",
        copyLink: "Copiar enlace",
        linkCopied: "Enlace copiado",
        appliedToast: "Marcada como presentada",
        appliedLeft: "Te quedan {left} de {limit} candidaturas esta semana",
        appliedNone: "Ya no te quedan candidaturas esta semana · vuelven el lunes",
        readMore: "Leer todo",
        readLess: "Mostrar menos",
        checked: "Comprobada abierta el {date}",
        trial: { title: "7 días de Pro, gratis", body: "Ves por qué te encaja cada oferta, si puedes presentarte y preparas CV y mensaje con IA. Sin tarjeta. Termina solo a los 7 días, sin pago.", cta: "Empezar 7 días gratis", later: "Ahora no", started: "Tus 7 días gratis han empezado", error: "No se pudo empezar ahora. Inténtalo de nuevo.", waitlisted: "Las plazas de la prueba están agotadas. Estás en la lista; las plazas se abren por orden de inscripción." },
        loadError: "No se pudo cargar esta oferta.",
        retry: "Intentar de nuevo",
        alreadySaved: "Ya estaba en tus candidaturas",
        closedOn: "Esta oferta cerró el {date}.",
        closed: "Esta oferta ya no está abierta.",
        otherJobs: "Ver otras ofertas",
        missing: "Esta oferta ya no existe.",
        newTab: "(se abre en otra pestaña)",
        entry: {
          title: "Prepara esta candidatura",
          body: "Dos preguntas y tu CV, para ver si puedes postularte y adaptar la candidatura a esta oferta.",
          countryLabel: "¿Dónde vives?",
          titleLabel: "¿Qué puesto quieres, o cuál es tu cargo actual?",
          titleHint: "Basta un título, por ejemplo Agente de atención al cliente.",
          titlePlaceholder: "Tu puesto o cargo",
          cvTitle: "Añade tu CV",
          cvBody: "PDF o Word, hasta 5 MB.",
          cvPrivacy: "Usamos tu CV solo para adaptar la candidatura a esta oferta. No inventamos nada y no prometemos ningún resultado con los empleadores ni con sus herramientas de selección.",
          cvButton: "Leer mi CV y continuar",
          saving: "Guardando…",
          reading: "Leyendo tu CV…",
          retry: "Intentar de nuevo",
          later: "Más tarde",
          continue: "Continuar para postularme",
          needCountry: "Elige tu país de la lista.",
          needTitle: "Escribe un puesto o cargo (2 letras o más).",
          saveError: "No pudimos guardar tus respuestas. Inténtalo de nuevo.",
        },
      },
      compareUi: {
        bar: "Ofertas para comparar",
        count: "{n} de 3 seleccionadas",
        untick: "Desmarcar {title}",
        clear: "Limpiar",
        open: "Comparar",
        needTwo: "Marca al menos 2 para comparar",
        title: "Comparar {n} ofertas",
        tableCaption: "Ofertas lado a lado",
        rows: { pay: "Tarifa", where: "Dónde", hours: "Horas", elig: "Elegibilidad", fit: "Compatibilidad", why: "Por qué te encaja" },
        openJob: "Abrir",
        openJobLabel: "Abrir {title}",
        unknown: "No indicado",
        showAll: "Ver todos ({n})",
        showLess: "Mostrar menos",
        scrollLabel: "Tabla de comparación, desliza para ver más",
      },
    },
  },
};
