import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import type { StoryLocale } from "@/lib/newsletter-stories";

export type DigestJob = {
  slug: string;
  /** When the job went public (Telegram alerts send only what is newer than the last message). */
  addedAt?: Date;
  title: string;
  company: string;
  pay: string | null;
  where: string;
};

type T = {
  subject: (n: number) => string;
  preheader: string;
  intro: string;
  cta: string;
  payNote: string;
  referral: string;
  why: string;
  unsubscribe: string;
  manage: string;
  alertLabel: string;
  privacy: string;
  /** A quiet line inviting the reader to the free CV check, and its link text. */
  cvLine: string;
  cvCta: string;
  /** Digest labels: edition pill, CV card kicker and default lead, jobs kicker, next-read label, job link. */
  weekly: string;
  cvKicker: string;
  cvLeadDefault: string;
  newKicker: string;
  /** Same kicker when the list is ordered by reach (reader without a country, T2). */
  newKickerReach: string;
  /** Invitation to set field and country, for readers without preferences (T4). */
  setPrefs: string;
  nextReadLabel: string;
  viewRole: string;
  /** SOJI Pro card, shown instead of the CV card every other week (spec SOJI Pro promo §4). */
  proKicker: string;
  proLead: string;
  proCta: string;
};

export const TEXTS: Record<string, T> = {
  en: {
    subject: (n) => `${n} new remote AI ${n === 1 ? "role" : "roles"} this week`,
    preheader: "The best-paid new roles added to SOJI, with pay and where you can apply from.",
    intro: "Here are the new remote AI-training and expert roles added to SOJI, highest-paid first.",
    cta: "See all new roles",
    payNote: "Listed rates are what each listing shows, not guaranteed earnings.",
    referral: "Apply buttons are referral links to the platforms. They cost you nothing; SOJI may earn a referral reward if you are hired.",
    why: "You get this email because you subscribed on hiring.sojistudio.com.",
    unsubscribe: "Unsubscribe",
    manage: "Manage your alerts",
    alertLabel: "Your alert",
    privacy: "Privacy policy",
    cvLine: "Is your CV ready for applications? Check it for free:",
    cvCta: "Check my CV",
    weekly: "Weekly",
    cvKicker: "Free · 3 minutes",
    cvLeadDefault: "Is your CV ready for your next application?",
    newKicker: "New this week · highest pay first",
    newKickerReach: "New this week · open to most countries first",
    setPrefs: "Get only roles in your field and your country",
    nextReadLabel: "Next to read",
    viewRole: "View role",
    proKicker: "New · SOJI Pro",
    proLead: "Track every application and get a tailored CV for the best new jobs every Monday.",
    proCta: "See SOJI Pro",
  },
  pt: {
    subject: (n) => `${n} ${n === 1 ? "nova vaga remota" : "novas vagas remotas"} de IA esta semana`,
    preheader: "As novas vagas mais bem pagas da SOJI, com pagamento e países elegíveis.",
    intro: "Estas são as novas vagas remotas de treino de IA e revisão por especialistas na SOJI, das mais bem pagas para as menos.",
    cta: "Ver todas as novas vagas",
    payNote: "Os valores são os que cada anúncio mostra, não rendimentos garantidos.",
    referral: "Os botões de candidatura são links de referral para as plataformas. Não te custam nada; a SOJI pode receber uma recompensa se fores contratado.",
    why: "Recebes este email porque subscreveste em hiring.sojistudio.com.",
    unsubscribe: "Cancelar subscrição",
    manage: "Gerir os teus alertas",
    alertLabel: "O teu alerta",
    privacy: "Política de privacidade",
    cvLine: "O teu CV está pronto para candidaturas? Verifica-o grátis:",
    cvCta: "Verificar o meu CV",
    weekly: "Semanal",
    cvKicker: "Grátis · 3 minutos",
    cvLeadDefault: "O teu CV está pronto para a próxima candidatura?",
    newKicker: "Novas esta semana · mais bem pagas primeiro",
    newKickerReach: "Novas esta semana · abertas a mais países primeiro",
    setPrefs: "Recebe só vagas da tua área e do teu país",
    nextReadLabel: "A seguir, lê",
    viewRole: "Ver vaga",
    proKicker: "Novo · SOJI Pro",
    proLead: "Acompanha cada candidatura e recebe um CV ajustado para as melhores vagas novas todas as segundas.",
    proCta: "Ver o SOJI Pro",
  },
  es: {
    subject: (n) => `${n} ${n === 1 ? "nueva vacante remota" : "nuevas vacantes remotas"} de IA esta semana`,
    preheader: "Las vacantes nuevas mejor pagadas de SOJI, con pago y países elegibles.",
    intro: "Estas son las nuevas vacantes remotas de entrenamiento de IA y revisión experta en SOJI, de la mejor a la peor pagada.",
    cta: "Ver todas las vacantes nuevas",
    payNote: "Las tarifas son las que muestra cada anuncio, no ingresos garantizados.",
    referral: "Los botones de solicitud son enlaces de referido a las plataformas. No te cuestan nada; SOJI puede recibir una recompensa si te contratan.",
    why: "Recibes este email porque te suscribiste en hiring.sojistudio.com.",
    unsubscribe: "Cancelar suscripción",
    manage: "Gestionar tus alertas",
    alertLabel: "Tu alerta",
    privacy: "Política de privacidad",
    cvLine: "¿Tu CV está listo para tus candidaturas? Revísalo gratis:",
    cvCta: "Revisar mi CV",
    weekly: "Semanal",
    cvKicker: "Gratis · 3 minutos",
    cvLeadDefault: "¿Tu CV está listo para tu próxima candidatura?",
    newKicker: "Nuevas esta semana · mejor pagadas primero",
    newKickerReach: "Nuevas esta semana · abiertas a más países primero",
    setPrefs: "Recibe solo vacantes de tu área y tu país",
    nextReadLabel: "Para leer después",
    viewRole: "Ver vacante",
    proKicker: "Nuevo · SOJI Pro",
    proLead: "Sigue cada candidatura y recibe un CV ajustado para las mejores ofertas nuevas cada lunes.",
    proCta: "Ver SOJI Pro",
  },
  fr: {
    subject: (n) => `${n} ${n === 1 ? "nouvelle offre IA à distance" : "nouvelles offres IA à distance"} cette semaine`,
    preheader: "Les nouvelles offres les mieux payées de SOJI, avec rémunération et pays éligibles.",
    intro: "Voici les nouvelles offres à distance d'entraînement d'IA et d'expertise ajoutées à SOJI, des mieux payées aux moins bien payées.",
    cta: "Voir toutes les nouvelles offres",
    payNote: "Les tarifs sont ceux affichés par chaque annonce, pas des revenus garantis.",
    referral: "Les boutons de candidature sont des liens de parrainage vers les plateformes. Ils ne vous coûtent rien ; SOJI peut recevoir une récompense si vous êtes recruté.",
    why: "Vous recevez cet email car vous vous êtes inscrit sur hiring.sojistudio.com.",
    unsubscribe: "Se désinscrire",
    manage: "Gérer vos alertes",
    alertLabel: "Votre alerte",
    privacy: "Politique de confidentialité",
    cvLine: "Votre CV est-il prêt pour vos candidatures ? Vérifiez-le gratuitement :",
    cvCta: "Vérifier mon CV",
    weekly: "Hebdo",
    cvKicker: "Gratuit · 3 minutes",
    cvLeadDefault: "Votre CV est-il prêt pour votre prochaine candidature ?",
    newKicker: "Nouveautés de la semaine · les mieux payées d'abord",
    newKickerReach: "Nouveautés de la semaine · ouvertes au plus de pays d'abord",
    setPrefs: "Ne recevez que les offres de votre domaine et de votre pays",
    nextReadLabel: "À lire ensuite",
    viewRole: "Voir l'offre",
    proKicker: "Nouveau · SOJI Pro",
    proLead: "Suivez chaque candidature et recevez un CV adapté aux meilleures offres chaque lundi.",
    proCta: "Découvrir SOJI Pro",
  },
  de: {
    subject: (n) => `${n} ${n === 1 ? "neue Remote-KI-Stelle" : "neue Remote-KI-Stellen"} diese Woche`,
    preheader: "Die bestbezahlten neuen Stellen bei SOJI, mit Vergütung und möglichen Ländern.",
    intro: "Hier sind die neuen Remote-Stellen für KI-Training und Experten-Reviews bei SOJI, die bestbezahlten zuerst.",
    cta: "Alle neuen Stellen ansehen",
    payNote: "Die Sätze sind die in der jeweiligen Anzeige angegebenen, kein garantiertes Einkommen.",
    referral: "Die Bewerbungsbuttons sind Empfehlungslinks zu den Plattformen. Sie kosten Sie nichts; SOJI kann eine Prämie erhalten, wenn Sie eingestellt werden.",
    why: "Sie erhalten diese E-Mail, weil Sie sich auf hiring.sojistudio.com angemeldet haben.",
    unsubscribe: "Abbestellen",
    manage: "Ihre Alerts verwalten",
    alertLabel: "Ihr Alert",
    privacy: "Datenschutzerklärung",
    cvLine: "Ist Ihr Lebenslauf bereit für Bewerbungen? Prüfen Sie ihn kostenlos:",
    cvCta: "Meinen CV prüfen",
    weekly: "Wöchentlich",
    cvKicker: "Kostenlos · 3 Minuten",
    cvLeadDefault: "Ist Ihr Lebenslauf bereit für die nächste Bewerbung?",
    newKicker: "Neu diese Woche · bestbezahlte zuerst",
    newKickerReach: "Neu diese Woche · für die meisten Länder offene zuerst",
    setPrefs: "Nur Stellen aus deinem Bereich und deinem Land erhalten",
    nextReadLabel: "Als Nächstes lesen",
    viewRole: "Stelle ansehen",
    proKicker: "Neu · SOJI Pro",
    proLead: "Behalten Sie jede Bewerbung im Blick und erhalten Sie jeden Montag einen angepassten Lebenslauf für die besten neuen Stellen.",
    proCta: "SOJI Pro ansehen",
  },
  it: {
    subject: (n) => `${n} ${n === 1 ? "nuova offerta IA da remoto" : "nuove offerte IA da remoto"} questa settimana`,
    preheader: "Le nuove offerte meglio pagate su SOJI, con compenso e paesi ammessi.",
    intro: "Ecco le nuove offerte da remoto di addestramento IA e revisione esperta aggiunte a SOJI, dalle meglio pagate.",
    cta: "Vedi tutte le nuove offerte",
    payNote: "Le tariffe sono quelle mostrate da ogni annuncio, non guadagni garantiti.",
    referral: "I pulsanti di candidatura sono link di referral verso le piattaforme. Non ti costano nulla; SOJI può ricevere un premio se vieni assunto.",
    why: "Ricevi questa email perché ti sei iscritto su hiring.sojistudio.com.",
    unsubscribe: "Annulla l'iscrizione",
    manage: "Gestisci i tuoi avvisi",
    alertLabel: "Il tuo avviso",
    privacy: "Informativa sulla privacy",
    cvLine: "Il tuo CV è pronto per le candidature? Verificalo gratis:",
    cvCta: "Verifica il mio CV",
    weekly: "Settimanale",
    cvKicker: "Gratis · 3 minuti",
    cvLeadDefault: "Il tuo CV è pronto per la prossima candidatura?",
    newKicker: "Novità della settimana · prima le meglio pagate",
    newKickerReach: "Novità della settimana · prima quelle aperte a più paesi",
    setPrefs: "Ricevi solo ruoli del tuo settore e del tuo paese",
    nextReadLabel: "Da leggere dopo",
    viewRole: "Vedi offerta",
    proKicker: "Novità · SOJI Pro",
    proLead: "Segui ogni candidatura e ricevi ogni lunedì un CV adattato alle migliori offerte nuove.",
    proCta: "Scopri SOJI Pro",
  },
  hi: {
    subject: (n) => `इस हफ़्ते ${n} नई रिमोट AI भूमिकाएँ`,
    preheader: "SOJI पर जुड़ी सबसे अच्छे वेतन वाली नई भूमिकाएँ, वेतन और पात्र देशों के साथ।",
    intro: "SOJI में जुड़ी नई रिमोट AI-ट्रेनिंग और विशेषज्ञ-समीक्षा भूमिकाएँ यहाँ हैं, सबसे अधिक वेतन वाली पहले।",
    cta: "सभी नई भूमिकाएँ देखें",
    payNote: "दरें वही हैं जो हर लिस्टिंग दिखाती है, गारंटीशुदा कमाई नहीं।",
    referral: "आवेदन के बटन प्लेटफ़ॉर्म के रेफ़रल लिंक हैं। इनसे आपको कोई खर्च नहीं होता; आपके चयन पर SOJI को रेफ़रल इनाम मिल सकता है।",
    why: "आपको यह ईमेल इसलिए मिला क्योंकि आपने hiring.sojistudio.com पर सदस्यता ली थी।",
    unsubscribe: "सदस्यता रद्द करें",
    manage: "अपने अलर्ट प्रबंधित करें",
    alertLabel: "आपका अलर्ट",
    privacy: "गोपनीयता नीति",
    cvLine: "क्या आपका सीवी आवेदनों के लिए तैयार है? इसे मुफ़्त जाँचें:",
    cvCta: "मेरा सीवी जाँचें",
    weekly: "साप्ताहिक",
    cvKicker: "मुफ़्त · 3 मिनट",
    cvLeadDefault: "क्या आपका सीवी अगले आवेदन के लिए तैयार है?",
    newKicker: "इस हफ़्ते नई · सबसे अधिक वेतन पहले",
    newKickerReach: "इस हफ़्ते नई · ज़्यादा देशों के लिए खुली पहले",
    setPrefs: "सिर्फ़ अपने क्षेत्र और अपने देश की नौकरियाँ पाएँ",
    nextReadLabel: "आगे पढ़ें",
    viewRole: "भूमिका देखें",
    proKicker: "नया · SOJI Pro",
    proLead: "हर आवेदन पर नज़र रखें और हर सोमवार सबसे अच्छी नई नौकरियों के लिए अनुकूलित सीवी पाएँ।",
    proCta: "SOJI Pro देखें",
  },
};

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function utm(url: string, campaign = "weekly-digest", content?: string) {
  const u = new URL(url);
  u.searchParams.set("utm_source", "newsletter");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", campaign);
  if (content) u.searchParams.set("utm_content", content);
  return u.toString();
}

/** The quiet CV-check invitation under an email's main button: one line and a link, not a second button. */
export function cvBlock(loc: string, campaign: string) {
  const t = TEXTS[loc] ?? TEXTS.en;
  const url = utm(`${absoluteUrl(localizedPath(loc, "cv-review"))}?src=email-newsletter`, campaign);
  return {
    html: `<tr><td style="padding-top:16px;font-size:14px;line-height:1.6;color:#374151">${esc(t.cvLine)} <a href="${url}" style="color:#4f46e5;font-weight:600">${esc(t.cvCta)} →</a></td></tr>\n`,
    text: `${t.cvLine} ${url}`,
  };
}

/** Colours of the digest, taken from the site's dark theme (`.theme-dark` in globals.css). */
const C = {
  page: "#08090f",
  card: "#0d0f18",
  line: "#1b1e2e",
  glow: "#1d1f5a",
  cvCard: "#11133a",
  cvLine: "#2b2e78",
  text: "#f3f4f7",
  body: "#c4c8d8",
  muted: "#9ba0b4",
  fine: "#9097ab",
  label: "#8b8ff7",
  cvLabel: "#a5a8ff",
  button: "#5457e5",
  outline: "#2a2d45",
  payBg: "#1a1c47",
  pill: "#23263a",
};
const FONT = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Devanagari','Nirmala UI',Mangal,sans-serif";
/** ISO-8601 week number (UTC), used to alternate the product card week by week. */
export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86_400_000 + 1) / 7);
}

const gap = (px: number) => `<tr><td style="height:${px}px;line-height:${px}px;font-size:0">&nbsp;</td></tr>`;

export function renderDigest(opts: {
  locale: string;
  jobs: DigestJob[];
  unsubscribeUrl: string;
  manageUrl?: string;
  /** Human label of the subscriber's alert (field, pay, country); omitted when there is no filter. */
  alertSummary?: string;
  /** The week's story in this language, if there is one (see newsletter-stories.ts). */
  story?: StoryLocale | null;
  /** The Tuesday of the edition, shown in the header. */
  edition?: Date;
  /** The list is ordered by reach (no country chosen): use the matching kicker. */
  byReach?: boolean;
  /** The reader has no preferences: invite them to set field and country (links to manageUrl). */
  askPrefs?: boolean;
  /** Which product card the edition carries. Default: SOJI Pro on odd ISO weeks of the edition, CV Review otherwise. */
  promo?: "cv" | "pro";
}) {
  const loc = TEXTS[opts.locale] ? opts.locale : "en";
  const t = TEXTS[loc];
  const story = opts.story ?? null;
  const jobUrl = (slug: string, n: number) => utm(absoluteUrl(localizedPath(loc, `jobs/${slug}`)), "weekly-digest", `job-${n}`);
  const allUrl = utm(absoluteUrl(localizedPath(loc, "jobs/new")), "weekly-digest", "all-jobs");
  const cvUrl = utm(`${absoluteUrl(localizedPath(loc, "cv-review"))}?src=email-newsletter`, "weekly-digest", "cv-card");
  const privacyUrl = absoluteUrl(localizedPath(loc, "privacy"));
  const storyLinkUrl = story?.link ? utm(absoluteUrl(localizedPath(loc, story.link.path)), "weekly-digest", "story") : null;
  const nextUrl = story?.nextRead ? utm(absoluteUrl(localizedPath(loc, `blog/${story.nextRead.slug}`)), "weekly-digest", "next-read") : null;
  const subject = story?.subject || t.subject(opts.jobs.length);
  const preheader = story?.preheader || t.preheader;
  const cvLead = story?.cvLead || t.cvLeadDefault;
  const promo = opts.promo ?? (opts.edition && isoWeek(opts.edition) % 2 === 1 ? "pro" : "cv");
  const proUrl = utm(`${absoluteUrl(localizedPath(loc, "pro"))}?src=newsletter`, "weekly-digest", "pro-card");
  const date = opts.edition ? new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(opts.edition) : "";
  const pill = [t.weekly, date].filter(Boolean).join(" · ");
  const kicker = opts.byReach ? t.newKickerReach : t.newKicker;
  const prefsUrl = opts.askPrefs && opts.manageUrl ? utm(opts.manageUrl, "weekly-digest", "set-prefs") : null;

  const header = `<tr><td class="pad" style="padding:0 8px 18px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:20px;font-weight:800;letter-spacing:-0.5px;color:${C.text}">SOJI</td>
<td align="right" style="font-size:12px;color:${C.muted}"><span style="display:inline-block;border:1px solid ${C.pill};border-radius:999px;padding:5px 12px;background:${C.card}">${esc(pill)}</span></td>
</tr></table></td></tr>`;

  const storyCard = story
    ? `<tr><td bgcolor="${C.card}" class="pad" style="background:${C.card};background-image:radial-gradient(ellipse at 50% 0%,${C.glow} 0%,${C.card} 62%);border:1px solid ${C.line};border-radius:20px;padding:34px 32px 30px 32px">
<div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:${C.label};font-weight:600">${esc(story.kicker)}</div>
<h1 class="h1" style="margin:12px 0 0 0;font-size:30px;line-height:36px;font-weight:700;letter-spacing:-0.8px;color:${C.text}">${esc(story.title)}</h1>
<p style="margin:16px 0 0 0;font-size:16px;line-height:26px;color:${C.body}">${esc(story.body)}</p>
${story.note ? `<p style="margin:12px 0 0 0;font-size:13px;line-height:20px;color:${C.fine}">${esc(story.note)}</p>` : ""}
${storyLinkUrl && story.link ? `<p style="margin:16px 0 0 0;font-size:15px;line-height:22px"><a href="${storyLinkUrl}" style="color:${C.label};font-weight:600;text-decoration:none">${esc(story.link.label)} →</a></p>` : ""}
</td></tr>
${gap(14)}`
    : "";

  const card = promo === "pro" ? { kicker: t.proKicker, lead: t.proLead, url: proUrl, cta: t.proCta } : { kicker: t.cvKicker, lead: cvLead, url: cvUrl, cta: t.cvCta };
  const cvCard = `<tr><td bgcolor="${C.cvCard}" class="pad" style="background:${C.cvCard};border:1px solid ${C.cvLine};border-radius:20px;padding:26px 28px">
<div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:${C.cvLabel};font-weight:600">${esc(card.kicker)}</div>
<div style="margin:8px 0 0 0;font-size:20px;line-height:26px;font-weight:700;letter-spacing:-0.4px;color:${C.text}">${esc(card.lead)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:18px"><tr><td bgcolor="${C.button}" style="background:${C.button};border-radius:999px">
<a class="btn-full" href="${card.url}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px">${esc(card.cta)} →</a>
</td></tr></table>
</td></tr>`;

  const jobCards = opts.jobs
    .map((j, i) => {
      const url = jobUrl(j.slug, i + 1);
      return `${i ? gap(10) : ""}<tr><td bgcolor="${C.card}" class="pad" style="background:${C.card};border:1px solid ${C.line};border-radius:16px;padding:20px 24px">
<a href="${url}" style="font-size:17px;font-weight:600;color:${C.text};letter-spacing:-0.2px;text-decoration:none">${esc(j.title)}</a>
<div style="margin-top:4px;font-size:13px;color:${C.muted}">${esc(j.company)}${j.where ? ` · ${esc(j.where)}` : ""}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:10px"><tr>
${j.pay ? `<td style="font-size:12px;font-weight:600;color:${C.cvLabel};background:${C.payBg};border-radius:999px;padding:4px 11px">${esc(j.pay)}</td><td width="10"></td>` : ""}<td><a href="${url}" style="font-size:13px;font-weight:600;color:${C.label};text-decoration:none">${esc(t.viewRole)} →</a></td>
</tr></table>
</td></tr>`;
    })
    .join("\n");

  const html = `<!doctype html><html lang="${loc}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(subject)}</title>
<style>body{margin:0;padding:0;background:${C.page}}a{text-decoration:none}@media (max-width:620px){.wrap{width:100%!important}.pad{padding-left:20px!important;padding-right:20px!important}.h1{font-size:26px!important;line-height:32px!important}.btn-full{display:block!important;text-align:center!important}}</style></head>
<body bgcolor="${C.page}" style="margin:0;padding:0;background:${C.page};font-family:${FONT};color:${C.text}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page}">${esc(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px">
${header}
${storyCard}${cvCard}
${gap(26)}
<tr><td class="pad" style="padding:0 8px 10px 8px"><div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:${C.muted};font-weight:600">${esc(kicker)}</div>${opts.alertSummary ? `<div style="margin-top:6px;font-size:13px;color:${C.muted}">${esc(t.alertLabel)}: <strong style="color:${C.body}">${esc(opts.alertSummary)}</strong></div>` : ""}${prefsUrl ? `<div style="margin-top:6px;font-size:13px"><a href="${prefsUrl}" style="color:${C.label};font-weight:600;text-decoration:none">${esc(t.setPrefs)} →</a></div>` : ""}</td></tr>
${jobCards}
<tr><td class="pad" style="padding:18px 8px 0 8px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border:1px solid ${C.outline};border-radius:999px"><a href="${allUrl}" style="display:inline-block;padding:11px 22px;font-size:14px;font-weight:600;color:${C.text};text-decoration:none;border-radius:999px">${esc(t.cta)}</a></td></tr></table></td></tr>
${nextUrl && story?.nextRead ? `${gap(28)}<tr><td bgcolor="${C.card}" class="pad" style="background:${C.card};border:1px solid ${C.line};border-radius:16px;padding:18px 24px"><div style="font-size:13px;line-height:20px;color:${C.muted}">${esc(t.nextReadLabel)}: <a href="${nextUrl}" style="color:${C.label};font-weight:600;text-decoration:none">${esc(story.nextRead.label)} →</a></div></td></tr>` : ""}
<tr><td class="pad" style="padding:24px 8px 0 8px;font-size:12px;line-height:19px;color:${C.fine}">${esc(t.payNote)} ${esc(t.referral)}</td></tr>
<tr><td class="pad" style="padding:16px 8px 0 8px;font-size:12px;line-height:19px;color:${C.fine}">${esc(t.why)}<br>
${opts.manageUrl ? `<a href="${opts.manageUrl}" style="color:${C.muted};text-decoration:underline">${esc(t.manage)}</a> · ` : ""}<a href="${opts.unsubscribeUrl}" style="color:${C.muted};text-decoration:underline">${esc(t.unsubscribe)}</a> · <a href="${privacyUrl}" style="color:${C.muted};text-decoration:underline">${esc(t.privacy)}</a> · info@sojistudio.com</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    ...(story ? [story.kicker.toUpperCase(), story.title, "", story.body, ...(story.note ? ["", story.note] : []), ...(storyLinkUrl && story.link ? ["", `${story.link.label}: ${storyLinkUrl}`] : []), ""] : []),
    `${t.cvKicker}: ${cvLead}`,
    `${t.cvCta}: ${cvUrl}`,
    "",
    kicker,
    ...(opts.alertSummary ? [`${t.alertLabel}: ${opts.alertSummary}`] : []),
    ...(prefsUrl ? [`${t.setPrefs}: ${prefsUrl}`] : []),
    "",
    ...opts.jobs.map((j, i) => `- ${j.title} (${j.company})${j.pay ? ` — ${j.pay}` : ""}${j.where ? ` — ${j.where}` : ""}\n  ${jobUrl(j.slug, i + 1)}`),
    "",
    `${t.cta}: ${allUrl}`,
    ...(nextUrl && story?.nextRead ? ["", `${t.nextReadLabel}: ${story.nextRead.label}`, nextUrl] : []),
    "",
    t.payNote,
    t.referral,
    "",
    t.why,
    ...(opts.manageUrl ? [`${t.manage}: ${opts.manageUrl}`] : []),
    `${t.unsubscribe}: ${opts.unsubscribeUrl}`,
    `${t.privacy}: ${privacyUrl}`,
    "info@sojistudio.com",
  ].join("\n");

  return { subject, html, text };
}
