import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { sendViaBrevo, unsubscribeUrl, manageUrl } from "@/lib/newsletter";
import { TEXTS, cvBlock, esc, utm } from "@/lib/newsletter-templates";

type Copy = { subject: string; intro: string; cta: string };
const COPY: Record<string, Copy> = {
  en: { subject: "Your saved roles on SOJI", intro: "Here are the roles you saved. Open ones can still be applied to; we re-check them every day.", cta: "See all open roles" },
  pt: { subject: "As tuas vagas guardadas na SOJI", intro: "Aqui estão as vagas que guardaste. As abertas ainda aceitam candidaturas; verificamo-las todos os dias.", cta: "Ver todas as vagas abertas" },
  es: { subject: "Tus puestos guardados en SOJI", intro: "Aquí están los puestos que guardaste. Los abiertos aún aceptan solicitudes; los revisamos cada día.", cta: "Ver todas las vacantes abiertas" },
  fr: { subject: "Vos offres enregistrées sur SOJI", intro: "Voici les offres que vous avez enregistrées. Les offres ouvertes acceptent encore les candidatures ; nous les vérifions chaque jour.", cta: "Voir toutes les offres ouvertes" },
  de: { subject: "Deine gespeicherten Stellen bei SOJI", intro: "Hier sind die Stellen, die du gespeichert hast. Offene Stellen nehmen noch Bewerbungen an; wir prüfen sie täglich.", cta: "Alle offenen Stellen ansehen" },
  it: { subject: "I tuoi ruoli salvati su SOJI", intro: "Ecco i ruoli che hai salvato. Quelli aperti accettano ancora candidature; li ricontrolliamo ogni giorno.", cta: "Vedi tutti i ruoli aperti" },
  hi: { subject: "SOJI पर आपके सेव किए रोल", intro: "ये वे रोल हैं जो आपने सेव किए। खुले रोल पर अभी आवेदन हो सकता है; हम उन्हें रोज़ जाँचते हैं।", cta: "सभी खुले रोल देखें" },
};

/** Stores the roles for this subscriber and emails them the list (once per day per address). */
export async function saveRolesAndEmail(opts: { subscriberId: string; email: string; locale: string; token: string; slugs: string[] }) {
  const slugs = [...new Set(opts.slugs)].slice(0, 100);
  if (slugs.length === 0) return false;
  const jobs = await prisma.job.findMany({ where: { slug: { in: slugs } }, include: { translations: true } });
  for (const j of jobs) {
    await prisma.savedJob.upsert({
      where: { subscriberId_jobSlug: { subscriberId: opts.subscriberId, jobSlug: j.slug } },
      update: {},
      create: { subscriberId: opts.subscriberId, jobSlug: j.slug },
    });
  }
  const recent = await prisma.emailLog.count({ where: { to: opts.email, kind: "SAVEDROLES", createdAt: { gte: new Date(Date.now() - 24 * 3_600_000) } } });
  if (recent > 0 || jobs.length === 0) return false;

  const loc = COPY[opts.locale] ? opts.locale : "en";
  const c = COPY[loc];
  const t = TEXTS[loc];
  const url = (slug: string) => utm(absoluteUrl(localizedPath(loc, `jobs/${slug}`)), "saved-roles");
  const items = jobs.map((j) => ({
    slug: j.slug,
    company: j.company,
    open: j.active && (!j.expiresAt || j.expiresAt > new Date()),
    title: (j.translations.find((x) => x.locale === loc) ?? j.translations.find((x) => x.locale === "en") ?? j.translations[0])?.title ?? j.slug,
  }));
  const unsub = unsubscribeUrl(loc, opts.token);
  const manage = manageUrl(loc, opts.token);
  const privacy = absoluteUrl(localizedPath(loc, "privacy"));
  const allUrl = utm(absoluteUrl(localizedPath(loc, "jobs")), "saved-roles");
  const cv = cvBlock(loc, "saved-roles");
  const rows = items
    .map(
      (i) => `<tr><td style="padding:12px 0;border-bottom:1px solid #e8e8ef"><a href="${url(i.slug)}" style="font-size:16px;font-weight:600;color:#111827;text-decoration:none">${esc(i.title)}</a><div style="margin-top:4px;font-size:13px;color:#6b7280">${esc(i.company)}${i.open ? "" : " · closed"}</div></td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html lang="${loc}"><body style="margin:0;background:#f4f4f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;padding:28px">
<tr><td style="font-size:22px;font-weight:800;color:#111827;letter-spacing:-0.5px">SOJI</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:#374151">${esc(c.intro)}</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${rows}</table></td></tr>
<tr><td style="padding-top:22px"><a href="${allUrl}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:999px">${esc(c.cta)}</a></td></tr>
${cv.html}<tr><td style="padding-top:18px;font-size:12px;line-height:1.6;color:#9ca3af;border-top:1px solid #e8e8ef">${esc(t.why)}<br><a href="${manage}" style="color:#6b7280">${esc(t.manage)}</a> · <a href="${unsub}" style="color:#6b7280">${esc(t.unsubscribe)}</a> · <a href="${privacy}" style="color:#6b7280">${esc(t.privacy)}</a> · info@sojistudio.com</td></tr>
</table></td></tr></table></body></html>`;
  const text = [c.intro, "", ...items.map((i) => `- ${i.title} (${i.company})${i.open ? "" : " [closed]"}\n  ${url(i.slug)}`), "", `${c.cta}: ${allUrl}`, "", cv.text, "", t.why, `${t.manage}: ${manage}`, `${t.unsubscribe}: ${unsub}`, `${t.privacy}: ${privacy}`].join("\n");
  await sendViaBrevo({ to: opts.email, subject: c.subject, html, text, unsubscribe: unsub, tags: ["saved-roles"] });
  await prisma.emailLog
    .create({ data: { to: opts.email, kind: "SAVEDROLES", locale: loc, subject: c.subject, applicationIds: JSON.stringify({ roles: items.length }), status: "SENT" } })
    .catch((e) => console.error("saved roles: could not write the email log:", e));
  return true;
}
