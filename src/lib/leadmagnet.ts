import { prisma } from "@/lib/prisma";
import { absoluteUrl, SITE_URL } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { sendNewsletterMail, unsubscribeUrl, manageUrl } from "@/lib/newsletter";
import { TEXTS, esc } from "@/lib/newsletter-templates";
import { makePdfToken } from "@/lib/pdf-token";
import { body, footer, p, pill } from "@/lib/mail/apple-layout";
import { GREY, appleDoc, footLink } from "@/lib/mail/apple-extra";

type Copy = { subject: string; intro: string; cta: string; note: string };
const COPY: Record<string, Copy> = {
  en: { subject: "Your SOJI Pay Index PDF", intro: "Here is the PDF with what AI training pays by field and platform, from the roles open on SOJI. The link works for 30 days.", cta: "Download the PDF", note: "Figures are advertised rates, not guaranteed earnings." },
  pt: { subject: "O teu PDF do Índice de pagamentos da SOJI", intro: "Aqui está o PDF com o que o treino de IA paga por área e plataforma, a partir das vagas abertas na SOJI. O link funciona durante 30 dias.", cta: "Descarregar o PDF", note: "Os valores são os anunciados, não rendimentos garantidos." },
  es: { subject: "Tu PDF del Índice de pagos de SOJI", intro: "Aquí tienes el PDF con lo que paga el entrenamiento de IA por área y plataforma, a partir de las vacantes abiertas en SOJI. El enlace funciona 30 días.", cta: "Descargar el PDF", note: "Las cifras son tarifas anunciadas, no ingresos garantizados." },
  fr: { subject: "Votre PDF de l'Index de paie SOJI", intro: "Voici le PDF de ce que paie l'entraînement d'IA par domaine et par plateforme, à partir des offres ouvertes sur SOJI. Le lien fonctionne 30 jours.", cta: "Télécharger le PDF", note: "Les chiffres sont des tarifs annoncés, pas des revenus garantis." },
  de: { subject: "Dein PDF zum SOJI Pay-Index", intro: "Hier ist das PDF dazu, was KI-Training nach Bereich und Plattform zahlt, aus den bei SOJI offenen Stellen. Der Link funktioniert 30 Tage.", cta: "PDF herunterladen", note: "Die Zahlen sind angegebene Sätze, kein garantiertes Einkommen." },
  it: { subject: "Il tuo PDF dell'Indice dei pagamenti SOJI", intro: "Ecco il PDF con quanto paga l'addestramento IA per settore e piattaforma, dai ruoli aperti su SOJI. Il link funziona per 30 giorni.", cta: "Scarica il PDF", note: "Le cifre sono tariffe indicate, non guadagni garantiti." },
  hi: { subject: "आपका SOJI पे इंडेक्स PDF", intro: "SOJI पर खुले रोल के आधार पर, क्षेत्र और प्लेटफ़ॉर्म के हिसाब से AI ट्रेनिंग कितना पे देती है, उसका PDF यहाँ है। लिंक 30 दिन चलता है।", cta: "PDF डाउनलोड करें", note: "आँकड़े बताई गई दरें हैं, गारंटीशुदा कमाई नहीं।" },
};

/** The Pay Index PDF e-mail (subject, HTML, plain text), without sending it. */
export function renderPayIndexPdfEmail(o: { locale: string; link: string; unsubscribeUrl: string; manageUrl: string }) {
  const loc = COPY[o.locale] ? o.locale : "en";
  const c = COPY[loc];
  const t = TEXTS[loc];
  const { link, unsubscribeUrl: unsub, manageUrl: manage } = o;
  const privacy = absoluteUrl(localizedPath(loc, "privacy"));
  const html = appleDoc({
    lang: loc,
    rows: [
      body(p(esc(c.intro), { mb: 0 }), "28px 40px 20px"),
      `<tr><td style="padding:0 24px 8px">${pill(link, esc(c.cta))}</td></tr>`,
      body(p(esc(c.note), { size: 13, color: GREY, align: "center", mb: 0 }), "16px 40px 0"),
      footer([`${esc(t.why)}<br>${footLink(manage, esc(t.manage))} · ${footLink(unsub, esc(t.unsubscribe))} · ${footLink(privacy, esc(t.privacy))} · info@sojistudio.com`]),
    ],
  });
  const text = [c.intro, "", `${c.cta}: ${link}`, "", c.note, "", t.why, `${t.manage}: ${manage}`, `${t.unsubscribe}: ${unsub}`, `${t.privacy}: ${privacy}`].join("\n");
  return { subject: c.subject, html, text };
}

/** Emails the Pay Index PDF link. At most one per address per day, so the form cannot be used to flood an inbox. */
export async function sendPayIndexPdfEmail(opts: { email: string; locale: string; subscriberToken: string }) {
  const since = new Date(Date.now() - 24 * 3_600_000);
  const recent = await prisma.emailLog.count({ where: { to: opts.email, kind: "LEADMAGNET", createdAt: { gte: since } } });
  if (recent > 0) return false;
  const loc = COPY[opts.locale] ? opts.locale : "en";
  const link = `${SITE_URL}/api/pdf/${encodeURIComponent(makePdfToken())}`;
  const unsub = unsubscribeUrl(loc, opts.subscriberToken);
  const { subject, html, text } = renderPayIndexPdfEmail({ locale: loc, link, unsubscribeUrl: unsub, manageUrl: manageUrl(loc, opts.subscriberToken) });
  await sendNewsletterMail({ to: opts.email, subject, html, text, unsubscribe: unsub, tags: ["lead-magnet-payindex"] });
  await prisma.emailLog
    .create({ data: { to: opts.email, kind: "LEADMAGNET", locale: loc, subject, applicationIds: "{}", status: "SENT" } })
    .catch((e) => console.error("leadmagnet: could not write the email log:", e));
  return true;
}
