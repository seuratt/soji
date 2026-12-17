import type { AppLocale } from "./copy";

/**
 * Avi agent copy (SPEC_AVI_AGENTE 2026-12-17), en / pt (Portugal) / es like the rest of the App. The UI strings are added
 * with the Avi bar; this block starts with the follow e-mail.
 */
export const fillAvi = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => (k in v ? String(v[k]) : `{${k}}`));

type FollowMail = { subject: string; subjectMany: string; heading: string; intro: string; more: string; cta: string; sign: string };

export const AVI_MAIL: Record<AppLocale, { follow: FollowMail }> = {
  en: {
    follow: {
      subject: "New role at {company}: {title}",
      subjectMany: "{n} new roles at {company}",
      heading: "New at {company}",
      intro: "You follow {company}. Avi saw these roles go up on their careers page:",
      more: "and {n} more on the company's page.",
      cta: "See in SOJI",
      sign: "Avi · SOJI",
    },
  },
  pt: {
    follow: {
      subject: "Nova vaga na {company}: {title}",
      subjectMany: "{n} vagas novas na {company}",
      heading: "Novidades na {company}",
      intro: "Segues a {company}. O Avi viu estas vagas a aparecer na página de carreiras:",
      more: "e mais {n} na página da empresa.",
      cta: "Ver na SOJI",
      sign: "Avi · SOJI",
    },
  },
  es: {
    follow: {
      subject: "Nueva oferta en {company}: {title}",
      subjectMany: "{n} ofertas nuevas en {company}",
      heading: "Novedades en {company}",
      intro: "Sigues a {company}. Avi ha visto estas ofertas en su página de empleo:",
      more: "y {n} más en la página de la empresa.",
      cta: "Ver en SOJI",
      sign: "Avi · SOJI",
    },
  },
};

type ApplyKit = {
  title: string; intro: string; copy: string; copied: string;
  answers: { salary: string; availability: string; workAuth: string; whyUs: string };
  checklist: string; cv: string; portfolio: string; sent: string; open: string;
};

/** Assisted applying panel (replaces "Candidatar" while avi_agent is on). Avi never applies for the person. */
export const AVI_APPLY: Record<AppLocale, ApplyKit> = {
  en: {
    title: "Avi's answers for the form", intro: "Copy each one into the company's form. Check them first: you send it, not Avi.", copy: "Copy", copied: "Copied",
    answers: { salary: "Salary expectations", availability: "Availability", workAuth: "Right to work", whyUs: "Why us?" },
    checklist: "Before you send", cv: "CV as PDF attached", portfolio: "Portfolio or links added", sent: "Application sent", open: "Open the application at {company}",
  },
  pt: {
    title: "Respostas do Avi para o formulário", intro: "Copia cada uma para o formulário da empresa. Revê-as antes: és tu que envias, não o Avi.", copy: "Copiar", copied: "Copiado",
    answers: { salary: "Expectativa salarial", availability: "Disponibilidade", workAuth: "Autorização de trabalho", whyUs: "Porquê nós?" },
    checklist: "Antes de enviar", cv: "CV em PDF anexado", portfolio: "Portfólio ou links adicionados", sent: "Candidatura enviada", open: "Abrir candidatura na {company}",
  },
  es: {
    title: "Respuestas de Avi para el formulario", intro: "Copia cada una en el formulario de la empresa. Revísalas antes: la envías tú, no Avi.", copy: "Copiar", copied: "Copiado",
    answers: { salary: "Expectativa salarial", availability: "Disponibilidad", workAuth: "Permiso de trabajo", whyUs: "¿Por qué nosotros?" },
    checklist: "Antes de enviar", cv: "CV en PDF adjunto", portfolio: "Portafolio o enlaces añadidos", sent: "Candidatura enviada", open: "Abrir candidatura en {company}",
  },
};

type Bar = {
  hello: string; credits: string; upgrade: string;
  link: { action: string; count: string; title: string; desc: string; label: string; placeholder: string; go: string; reading: string };
  follow: { action: string; count: string; title: string; desc: string; none: string; remove: string };
  search: { action: string; cost: string; title: string; desc: string; weekly: string; weeklyNote: string; go: string; step: string; steps: [string, string, string, string]; words: { done: string; active: string; todo: string }; done: string; refunded: string; failed: string };
  card: { open: string; follow: string; following: string; level: Record<"strong" | "good" | "weak", string> };
  recent: string;
  errors: Record<string, string>;
};

/** The Avi bar on Hoje: bubble + 3 actions with counters + credits; each action opens a sheet; results come back as cards. */
export const AVI_BAR: Record<AppLocale, Bar> = {
  en: {
    hello: "I look for jobs beyond our 8M and help you apply. What shall we do?", credits: "{n} credits", upgrade: "See SOJI Pro",
    link: { action: "Paste a link", count: "{n} left today · Pro", title: "Paste a job link", desc: "Any job page: company site, Greenhouse, Lever, Ashby, Workable… I read it and tell you how well it fits. Included in Pro.", label: "Job address", placeholder: "https://", go: "Read the job", reading: "Reading the job…" },
    follow: { action: "Follow companies", count: "{n} of {max} · Pro", title: "Companies you follow", desc: "When a company you follow posts a new role, I tell you here and by e-mail. To follow one, paste a link to one of its jobs (Greenhouse, Lever, Ashby or Workable) and tap “Follow company”.", none: "You don't follow any company yet.", remove: "Stop following" },
    search: { action: "Search the web", cost: "{n} credits", title: "Search beyond our base", desc: "I search company pages and the job sites of your countries for roles that fit your profile. If I find fewer than 3 good matches, your credits come back.", weekly: "Repeat every week", weeklyNote: "{n} credits each week until you turn it off.", go: "Search · {n} credits", step: "Searching… {i} of {n}", steps: ["Searching the web", "Reading each job", "Checking the fit", "Done"], words: { done: "done", active: "in progress", todo: "to do" }, done: "I found {n} jobs for you", refunded: "Fewer than 3 good matches: your credits are back.", failed: "The search didn't work this time. Your credits are back." },
    card: { open: "See job", follow: "Follow company", following: "Following", level: { strong: "Strong match", good: "Good match", weak: "Weak match" } },
    recent: "Avi found",
    errors: { off: "Avi is not on for your account yet.", pro_only: "This is part of SOJI Pro.", daily_cap: "You've pasted 30 links today. More tomorrow.", unsafe_url: "That address can't be read. Use a public https job page.", blocked_site: "LinkedIn, Indeed and Glassdoor don't allow this. Use the company's own page.", robots: "That site asks robots not to read this page.", unreachable: "I couldn't open that page. Try again later.", too_big: "That page is too big to read.", not_a_job: "I couldn't find a job ad on that page.", closed: "This role looks closed.", stale: "This ad is over 90 days old: probably not open any more.", store_full: "I couldn't save this job right now. Try again later.", invalid: "That doesn't look like a job address.", limit: "You follow 25 companies already.", empty: "That board has no open roles to follow.", no_credits: "You need 2 credits for a search.", cap: "Searches are paused until the 1st of the month.", paused: "AI is paused for a moment. Try again later.", read_only: "Your plan ended: searches are off.", slow_down: "One moment, please. Try again in a minute.", signed_out: "Please sign in again." },
  },
  pt: {
    hello: "Procuro vagas além das nossas 8M e ajudo-te a candidatar. O que fazemos?", credits: "{n} créditos", upgrade: "Ver SOJI Pro",
    link: { action: "Colar link", count: "faltam {n} hoje · Pro", title: "Colar o link de uma vaga", desc: "Qualquer página de vaga: site da empresa, Greenhouse, Lever, Ashby, Workable… Leio-a e digo-te se te serve. Incluído no Pro.", label: "Endereço da vaga", placeholder: "https://", go: "Ler a vaga", reading: "A ler a vaga…" },
    follow: { action: "Seguir empresas", count: "{n} de {max} · Pro", title: "Empresas que segues", desc: "Quando uma empresa que segues publica uma vaga nova, aviso-te aqui e por e-mail. Para seguir, cola o link de uma vaga dela (Greenhouse, Lever, Ashby ou Workable) e toca em “Seguir empresa”.", none: "Ainda não segues nenhuma empresa.", remove: "Deixar de seguir" },
    search: { action: "Procurar na web", cost: "{n} créditos", title: "Procurar fora da nossa base", desc: "Procuro nas páginas das empresas e nos sites de emprego dos teus países vagas que servem ao teu perfil. Se encontrar menos de 3 boas, os créditos voltam.", weekly: "Repetir todas as semanas", weeklyNote: "{n} créditos por semana até desligares.", go: "Procurar · {n} créditos", step: "A procurar… {i} de {n}", steps: ["A procurar na web", "A ler cada vaga", "A ver se te serve", "Feito"], words: { done: "feito", active: "em curso", todo: "por fazer" }, done: "Encontrei {n} vagas para ti", refunded: "Menos de 3 vagas boas: os créditos voltaram.", failed: "Desta vez a pesquisa não correu bem. Os créditos voltaram." },
    card: { open: "Ver vaga", follow: "Seguir empresa", following: "A seguir", level: { strong: "Match forte", good: "Bom match", weak: "Match fraco" } },
    recent: "O Avi encontrou",
    errors: { off: "O Avi ainda não está ligado na tua conta.", pro_only: "Isto faz parte do SOJI Pro.", daily_cap: "Já colaste 30 links hoje. Amanhã há mais.", unsafe_url: "Não consigo ler esse endereço. Usa uma página de vaga pública em https.", blocked_site: "O LinkedIn, o Indeed e o Glassdoor não o permitem. Usa a página da própria empresa.", robots: "Esse site pede aos robôs que não leiam esta página.", unreachable: "Não consegui abrir essa página. Tenta mais tarde.", too_big: "Essa página é grande demais para ler.", not_a_job: "Não encontrei um anúncio de vaga nessa página.", closed: "Esta vaga parece fechada.", stale: "Este anúncio tem mais de 90 dias: provavelmente já não está aberto.", store_full: "Não consegui guardar a vaga agora. Tenta mais tarde.", invalid: "Isso não parece o endereço de uma vaga.", limit: "Já segues 25 empresas.", empty: "Essa página não tem vagas abertas para seguir.", no_credits: "Precisas de 2 créditos para procurar.", cap: "As pesquisas estão em pausa até dia 1.", paused: "A IA está em pausa por um momento. Tenta mais tarde.", read_only: "O teu plano terminou: as pesquisas estão desligadas.", slow_down: "Um momento. Tenta daqui a um minuto.", signed_out: "Entra outra vez, por favor." },
  },
  es: {
    hello: "Busco ofertas más allá de nuestros 8M y te ayudo a postular. ¿Qué hacemos?", credits: "{n} créditos", upgrade: "Ver SOJI Pro",
    link: { action: "Pegar enlace", count: "quedan {n} hoy · Pro", title: "Pegar el enlace de una oferta", desc: "Cualquier página de oferta: web de la empresa, Greenhouse, Lever, Ashby, Workable… La leo y te digo si encaja. Incluido en Pro.", label: "Dirección de la oferta", placeholder: "https://", go: "Leer la oferta", reading: "Leyendo la oferta…" },
    follow: { action: "Seguir empresas", count: "{n} de {max} · Pro", title: "Empresas que sigues", desc: "Cuando una empresa que sigues publica una oferta nueva, te aviso aquí y por e-mail. Para seguirla, pega el enlace de una de sus ofertas (Greenhouse, Lever, Ashby o Workable) y toca “Seguir empresa”.", none: "Aún no sigues ninguna empresa.", remove: "Dejar de seguir" },
    search: { action: "Buscar en la web", cost: "{n} créditos", title: "Buscar fuera de nuestra base", desc: "Busco en las páginas de empresas y en los portales de empleo de tus países ofertas que encajan con tu perfil. Si encuentro menos de 3 buenas, los créditos vuelven.", weekly: "Repetir cada semana", weeklyNote: "{n} créditos por semana hasta que lo desactives.", go: "Buscar · {n} créditos", step: "Buscando… {i} de {n}", steps: ["Buscando en la web", "Leyendo cada oferta", "Viendo si encaja", "Hecho"], words: { done: "hecho", active: "en curso", todo: "pendiente" }, done: "He encontrado {n} ofertas para ti", refunded: "Menos de 3 ofertas buenas: los créditos han vuelto.", failed: "Esta vez la búsqueda no ha funcionado. Los créditos han vuelto." },
    card: { open: "Ver oferta", follow: "Seguir empresa", following: "Siguiendo", level: { strong: "Encaje fuerte", good: "Buen encaje", weak: "Encaje débil" } },
    recent: "Avi ha encontrado",
    errors: { off: "Avi aún no está activado en tu cuenta.", pro_only: "Esto es parte de SOJI Pro.", daily_cap: "Ya has pegado 30 enlaces hoy. Mañana hay más.", unsafe_url: "No puedo leer esa dirección. Usa una página de oferta pública en https.", blocked_site: "LinkedIn, Indeed y Glassdoor no lo permiten. Usa la página de la propia empresa.", robots: "Ese sitio pide a los robots que no lean esta página.", unreachable: "No he podido abrir esa página. Inténtalo más tarde.", too_big: "Esa página es demasiado grande para leerla.", not_a_job: "No he encontrado una oferta en esa página.", closed: "Esta oferta parece cerrada.", stale: "Este anuncio tiene más de 90 días: probablemente ya no está abierto.", store_full: "No he podido guardar la oferta ahora. Inténtalo más tarde.", invalid: "Eso no parece la dirección de una oferta.", limit: "Ya sigues 25 empresas.", empty: "Esa página no tiene ofertas abiertas para seguir.", no_credits: "Necesitas 2 créditos para buscar.", cap: "Las búsquedas están en pausa hasta el día 1.", paused: "La IA está en pausa un momento. Inténtalo más tarde.", read_only: "Tu plan ha terminado: las búsquedas están desactivadas.", slow_down: "Un momento. Inténtalo en un minuto.", signed_out: "Vuelve a iniciar sesión, por favor." },
  },
};
