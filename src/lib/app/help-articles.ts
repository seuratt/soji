import type { AppLocale } from "./copy";
import type { SUPPORT_CATEGORIES } from "./support-data";

/**
 * APP-144 · Help centre. Short articles for the questions support already sees (sign-in, payments, jobs and AI preparation, data).
 * Each article names who keeps it current and when it was last reviewed; the texts quote the real button names of the App.
 * Shared by the signed-in App (/app/help) and the sessionless channel (/ajuda-soji-app). Plain search, no AI.
 */
type Category = (typeof SUPPORT_CATEGORIES)[number];
type Body = { title: string; summary: string; steps: string[]; keywords: string };
export type HelpArticle = { slug: string; category: Category; owner: string; reviewedAt: string; public: boolean; body: Record<AppLocale, Body> };

const OWNER = "Equipa SOJI · Suporte";

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "sign-in", category: "ACCOUNT_ACCESS", owner: OWNER, reviewedAt: "2026-11-24", public: true,
    body: {
      pt: {
        title: "Não consigo entrar na conta",
        summary: "Repor a password, confirmar o e-mail e o que fazer se o e-mail não chegar.",
        steps: [
          "Confirma que estás a usar o mesmo e-mail com que criaste a conta. A conta da SOJI App é a mesma da Academy.",
          "Na página de entrada, carrega em «Esqueceste a password?». Se existir uma conta com esse e-mail, enviamos um link para criares uma nova password. O link funciona durante uma hora.",
          "Se o link expirou, pede outro: o novo substitui o anterior.",
          "Procura o e-mail também em spam ou promoções.",
          "Se mesmo assim não chegar nenhum e-mail, abre um pedido de ajuda. Sem sessão iniciada, usa o formulário «Ajuda com o acesso»: nunca te pedimos a password.",
        ],
        keywords: "login entrar password palavra-passe esqueci repor recuperar confirmar email verificar bloqueado acesso",
      },
      en: {
        title: "I cannot sign in",
        summary: "Resetting your password, confirming your e-mail and what to do if the e-mail does not arrive.",
        steps: [
          "Check that you are using the e-mail you signed up with. Your SOJI App account is the same as your Academy account.",
          "On the sign-in page, choose “Forgot your password?”. If an account exists for that e-mail, we send a link to set a new password. The link works for one hour.",
          "If the link expired, ask for another one: the new link replaces the old one.",
          "Look in spam or promotions too.",
          "If no e-mail arrives at all, open a help request. Signed out, use the “Help with access” form: we never ask for your password.",
        ],
        keywords: "login sign in password forgot reset recover confirm email verify locked access",
      },
      es: {
        title: "No puedo entrar en la cuenta",
        summary: "Restablecer la contraseña, confirmar el correo y qué hacer si el correo no llega.",
        steps: [
          "Comprueba que usas el mismo correo con el que creaste la cuenta. La cuenta de SOJI App es la misma de la Academy.",
          "En la página de entrada, pulsa «¿Olvidaste la contraseña?». Si existe una cuenta con ese correo, enviamos un enlace para crear una contraseña nueva. El enlace funciona durante una hora.",
          "Si el enlace caducó, pide otro: el nuevo sustituye al anterior.",
          "Busca el correo también en spam o promociones.",
          "Si no llega ningún correo, abre una solicitud de ayuda. Sin sesión, usa el formulario «Ayuda con el acceso»: nunca te pedimos la contraseña.",
        ],
        keywords: "login entrar contraseña olvidé restablecer recuperar confirmar correo verificar bloqueado acceso",
      },
    },
  },
  {
    slug: "payments", category: "PAYMENTS", owner: OWNER, reviewedAt: "2026-11-24", public: true,
    body: {
      pt: {
        title: "Pagamentos, faturas e cartão",
        summary: "Onde ver o plano, mudar o cartão, descarregar faturas e o que acontece quando um pagamento falha.",
        steps: [
          "Abre «Plano» no menu. Vês o plano atual e até quando está pago.",
          "Para mudar o cartão, ver ou descarregar faturas, ou cancelar, usa «Gerir pagamento e faturas». Abre a página segura do Stripe, que trata os pagamentos.",
          "Se um pagamento falhar, o Stripe volta a tentar nos dias seguintes e enviamos-te um e-mail. Atualiza o cartão em «Gerir pagamento e faturas» para manteres o acesso.",
          "Se cancelares, manténs o SOJI Pro até ao fim do período que já pagaste. Depois, os teus dados ficam guardados só para leitura.",
          "Se tiveres «SOJI Pro oferecido», não há cobrança nem renovação: no fim do prazo podes subscrever quando quiseres.",
        ],
        keywords: "pagamento fatura recibo cartão cobrança stripe cancelar subscrição plano renovar falhou reembolso",
      },
      en: {
        title: "Payments, invoices and your card",
        summary: "Where to see your plan, change your card, download invoices and what happens when a payment fails.",
        steps: [
          "Open “Plan” in the menu. You see your current plan and how long it is paid for.",
          "To change your card, see or download invoices, or cancel, use “Manage payment and invoices”. It opens Stripe's secure page, which handles payments.",
          "If a payment fails, Stripe tries again over the next days and we e-mail you. Update your card in “Manage payment and invoices” to keep access.",
          "If you cancel, you keep SOJI Pro until the end of the period you already paid for. After that your data stays, read-only.",
          "If you have “SOJI Pro · offered”, there is no charge and nothing renews: when it ends you can subscribe whenever you like.",
        ],
        keywords: "payment invoice receipt card charge stripe cancel subscription plan renew failed refund billing",
      },
      es: {
        title: "Pagos, facturas y tarjeta",
        summary: "Dónde ver el plan, cambiar la tarjeta, descargar facturas y qué pasa cuando falla un pago.",
        steps: [
          "Abre «Plan» en el menú. Ves tu plan actual y hasta cuándo está pagado.",
          "Para cambiar la tarjeta, ver o descargar facturas, o cancelar, usa «Gestionar pago y facturas». Abre la página segura de Stripe, que gestiona los pagos.",
          "Si falla un pago, Stripe vuelve a intentarlo en los días siguientes y te enviamos un correo. Actualiza la tarjeta en «Gestionar pago y facturas» para mantener el acceso.",
          "Si cancelas, mantienes SOJI Pro hasta el final del periodo que ya pagaste. Después, tus datos se conservan solo para consulta.",
          "Si tienes «SOJI Pro regalado», no hay cobro ni renovación: al terminar puedes suscribirte cuando quieras.",
        ],
        keywords: "pago factura recibo tarjeta cobro stripe cancelar suscripción plan renovar falló reembolso",
      },
    },
  },
  {
    slug: "jobs-for-you", category: "MARKET_MATCH", owner: OWNER, reviewedAt: "2026-11-25", public: false,
    body: {
      pt: {
        title: "Vagas para ti e preparação com IA",
        summary: "Quando chegam as 10 vagas da semana, como preparar o CV e a mensagem para uma vaga e onde os encontras.",
        steps: [
          "Todas as segundas-feiras às 08:00 (hora de Lisboa) recebes as 10 vagas que mais servem ao teu perfil nessa semana, no sino e por e-mail. Podes desligar o e-mail em «Definições».",
          "Em «Vagas», abre uma vaga para a ver toda e carrega em «Preparar CV e mensagem com IA». O Pro tem 10 preparações por semana (renovam à segunda); a semana grátis tem 2.",
          "Avisamos-te no sino e por e-mail quando estiver pronto. Encontras o CV e a mensagem na própria vaga (filtro «Preparadas») e no cartão da candidatura.",
          "A preparação só usa o que o teu CV diz: nunca junta empresas, datas, números ou competências que não tens. Se falhar, não conta para o teu limite.",
          "Se uma vaga diz que não podes candidatar-te a partir do teu país, não gastamos uma preparação nela.",
        ],
        keywords: "vagas para ti semana segunda preparar cv mensagem ia preparação limite pronto email market match",
      },
      en: {
        title: "Jobs for you and AI preparation",
        summary: "When the week's 10 jobs arrive, how to prepare your CV and message for a role and where to find them.",
        steps: [
          "Every Monday at 08:00 (Lisbon time) you get the 10 jobs that fit your profile best that week, in the bell and by e-mail. You can turn the e-mail off in “Settings”.",
          "In “Jobs”, open a role to see all of it and press “Prepare CV and message with AI”. Pro has 10 preparations a week (they come back on Monday); the free week has 2.",
          "We let you know in the bell and by e-mail when it is ready. You find the CV and the message on the role itself (the “Prepared” filter) and on the application card.",
          "The preparation only uses what your CV says: it never adds employers, dates, numbers or skills you do not have. If it fails, it does not count towards your limit.",
          "If a role says you cannot apply from your country, we do not spend a preparation on it.",
        ],
        keywords: "jobs for you weekly monday prepare cv message ai preparation limit ready email market match",
      },
      es: {
        title: "Ofertas para ti y preparación con IA",
        summary: "Cuándo llegan las 10 ofertas de la semana, cómo preparar el CV y el mensaje para una oferta y dónde encontrarlos.",
        steps: [
          "Cada lunes a las 08:00 (hora de Lisboa) recibes las 10 ofertas que mejor encajan con tu perfil esa semana, en la campana y por correo. Puedes desactivar el correo en «Ajustes».",
          "En «Ofertas», abre una oferta para verla entera y pulsa «Preparar CV y mensaje con IA». Pro tiene 10 preparaciones por semana (vuelven el lunes); la semana gratis tiene 2.",
          "Te avisamos en la campana y por correo cuando esté listo. Encuentras el CV y el mensaje en la propia oferta (filtro «Preparadas») y en la tarjeta de la candidatura.",
          "La preparación solo usa lo que dice tu CV: nunca añade empresas, fechas, números ni habilidades que no tienes. Si falla, no cuenta para tu límite.",
          "Si una oferta dice que no puedes presentarte desde tu país, no gastamos una preparación en ella.",
        ],
        keywords: "ofertas para ti semana lunes preparar cv mensaje ia preparación límite listo correo market match",
      },
    },
  },
  {
    slug: "your-data", category: "OTHER", owner: OWNER, reviewedAt: "2026-11-24", public: true,
    body: {
      pt: {
        title: "Exportar ou apagar os meus dados",
        summary: "Descarregar tudo o que a SOJI tem sobre ti e apagar a conta.",
        steps: [
          "Em «Definições», carrega em «Descarregar os meus dados». Recebes um ficheiro com o perfil, CV, candidaturas, simulações e histórico.",
          "Para apagar a conta, usa «Apagar conta» em «Definições» e escreve o teu e-mail para confirmar.",
          "Apagar cancela logo qualquer subscrição e apaga perfil, CVs, candidaturas, finanças e notificações. Não pode ser desfeito.",
          "Os certificados da Academy continuam válidos, sem o teu nome. As faturas ficam guardadas durante o prazo que a lei exige.",
          "Uma conta nova não volta a ter os 7 dias grátis.",
        ],
        keywords: "dados exportar descarregar apagar eliminar conta rgpd privacidade ficheiro",
      },
      en: {
        title: "Export or delete my data",
        summary: "Download everything SOJI holds about you and delete your account.",
        steps: [
          "In “Settings”, choose “Download my data”. You get one file with your profile, CV, applications, simulations and history.",
          "To delete your account, use “Delete account” in “Settings” and type your e-mail to confirm.",
          "Deleting cancels any subscription at once and removes your profile, CVs, applications, finances and notifications. It cannot be undone.",
          "Academy certificates stay valid, without your name. Invoices are kept for the period the law requires.",
          "A new account does not get the 7 free days again.",
        ],
        keywords: "data export download delete remove account gdpr privacy file",
      },
      es: {
        title: "Exportar o eliminar mis datos",
        summary: "Descargar todo lo que SOJI tiene sobre ti y eliminar la cuenta.",
        steps: [
          "En «Ajustes», pulsa «Descargar mis datos». Recibes un archivo con el perfil, CV, candidaturas, simulaciones e historial.",
          "Para eliminar la cuenta, usa «Eliminar cuenta» en «Ajustes» y escribe tu correo para confirmar.",
          "Eliminar cancela al momento cualquier suscripción y borra perfil, CVs, candidaturas, finanzas y notificaciones. No se puede deshacer.",
          "Los certificados de la Academy siguen siendo válidos, sin tu nombre. Las facturas se guardan el plazo que exige la ley.",
          "Una cuenta nueva no vuelve a tener los 7 días gratis.",
        ],
        keywords: "datos exportar descargar eliminar borrar cuenta rgpd privacidad archivo",
      },
    },
  },
];

export const HELP_UI: Record<AppLocale, {
  heading: string; intro: string; search: string; searchButton: string; noResults: string; categories: string;
  still: string; open: string; publicOpen: string; reviewed: string; back: string; results: string;
}> = {
  pt: {
    heading: "Encontra a resposta", intro: "Respostas curtas para as dúvidas mais comuns.", search: "Pesquisar na ajuda",
    searchButton: "Pesquisar", noResults: "Nenhum artigo encontrado. Experimenta outras palavras ou abre um pedido.",
    categories: "Temas", still: "Ainda precisas de ajuda?", open: "Abrir um pedido", publicOpen: "Escrever à equipa",
    reviewed: "Revisto por {owner} em {date}", back: "Voltar à ajuda", results: "Resultados",
  },
  en: {
    heading: "Find an answer", intro: "Short answers to the most common questions.", search: "Search help",
    searchButton: "Search", noResults: "No article found. Try other words or open a request.",
    categories: "Topics", still: "Still need help?", open: "Open a request", publicOpen: "Write to the team",
    reviewed: "Reviewed by {owner} on {date}", back: "Back to help", results: "Results",
  },
  es: {
    heading: "Encuentra la respuesta", intro: "Respuestas cortas a las dudas más comunes.", search: "Buscar en la ayuda",
    searchButton: "Buscar", noResults: "No hemos encontrado ningún artículo. Prueba otras palabras o abre una solicitud.",
    categories: "Temas", still: "¿Aún necesitas ayuda?", open: "Abrir una solicitud", publicOpen: "Escribir al equipo",
    reviewed: "Revisado por {owner} el {date}", back: "Volver a la ayuda", results: "Resultados",
  },
};

const normal = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Every word of the query must appear in the article; title matches rank first. */
export function searchHelp(locale: AppLocale, query: string, opts: { publicOnly?: boolean } = {}) {
  const words = normal(query).split(/[^\p{L}\p{N}-]+/u).filter((w) => w.length >= 2).slice(0, 8);
  const pool = HELP_ARTICLES.filter((a) => !opts.publicOnly || a.public);
  if (!words.length) return pool;
  return pool
    .map((a) => {
      const b = a.body[locale];
      const title = normal(b.title);
      const text = normal([b.title, b.summary, b.keywords, ...b.steps].join(" "));
      if (!words.every((w) => text.includes(w))) return null;
      return { a, score: words.filter((w) => title.includes(w)).length };
    })
    .filter((x): x is { a: HelpArticle; score: number } => !!x)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}

export const helpArticle = (slug: string, opts: { publicOnly?: boolean } = {}) =>
  HELP_ARTICLES.find((a) => a.slug === slug && (!opts.publicOnly || a.public));
