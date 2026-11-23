import { prisma } from "@/lib/prisma";
import { absoluteUrl, SITE_URL } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { sendViaBrevo, unsubscribeUrl, manageUrl } from "@/lib/newsletter";
import { TEXTS, esc } from "@/lib/newsletter-templates";
import { makePdfToken } from "@/lib/pdf-token";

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

/** Emails the Pay Index PDF link. At most one per address per day, so the form cannot be used to flood an inbox. */
export async function sendPayIndexPdfEmail(opts: { email: string; locale: string; subscriberToken: string }) {
  const since = new Date(Date.now() - 24 * 3_600_000);
  const recent = await prisma.emailLog.count({ where: { to: opts.email, kind: "LEADMAGNET", createdAt: { gte: since } } });
  if (recent > 0) return false;
  const loc = COPY[opts.locale] ? opts.locale : "en";
  const c = COPY[loc];
  const t = TEXTS[loc];
  const link = `${SITE_URL}/api/pdf/${encodeURIComponent(makePdfToken())}`;
  const unsub = unsubscribeUrl(loc, opts.subscriberToken);
  const manage = manageUrl(loc, opts.subscriberToken);
  const privacy = absoluteUrl(localizedPath(loc, "privacy"));
  const html = `<!doctype html><html lang="${loc}"><body style="margin:0;background:#f4f4f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;padding:28px">
<tr><td style="font-size:22px;font-weight:800;color:#111827;letter-spacing:-0.5px">SOJI</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:#374151">${esc(c.intro)}</td></tr>
<tr><td style="padding-top:22px"><a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:999px">${esc(c.cta)}</a></td></tr>
<tr><td style="padding-top:18px;font-size:12px;line-height:1.6;color:#6b7280">${esc(c.note)}</td></tr>
<tr><td style="padding-top:18px;font-size:12px;line-height:1.6;color:#9ca3af;border-top:1px solid #e8e8ef">${esc(t.why)}<br><a href="${manage}" style="color:#6b7280">${esc(t.manage)}</a> · <a href="${unsub}" style="color:#6b7280">${esc(t.unsubscribe)}</a> · <a href="${privacy}" style="color:#6b7280">${esc(t.privacy)}</a> · info@sojistudio.com</td></tr>
</table></td></tr></table></body></html>`;
  const text = [c.intro, "", `${c.cta}: ${link}`, "", c.note, "", t.why, `${t.manage}: ${manage}`, `${t.unsubscribe}: ${unsub}`, `${t.privacy}: ${privacy}`].join("\n");
  await sendViaBrevo({ to: opts.email, subject: c.subject, html, text, unsubscribe: unsub, tags: ["lead-magnet-payindex"] });
  await prisma.emailLog
    .create({ data: { to: opts.email, kind: "LEADMAGNET", locale: loc, subject: c.subject, applicationIds: "{}", status: "SENT" } })
    .catch((e) => console.error("leadmagnet: could not write the email log:", e));
  return true;
}
