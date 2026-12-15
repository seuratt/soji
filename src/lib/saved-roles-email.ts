import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { sendNewsletterMail, unsubscribeUrl, manageUrl } from "@/lib/newsletter";
import { TEXTS, cvBlock, esc, utm } from "@/lib/newsletter-templates";
import { body, footer, p, pill } from "@/lib/mail/apple-layout";
import { appleDoc, footLink, jobCard } from "@/lib/mail/apple-extra";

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

export type SavedRole = { slug: string; title: string; company: string; open: boolean };

/** The saved-roles e-mail (subject, HTML, plain text), without sending it. */
export function renderSavedRolesEmail(o: { locale: string; items: SavedRole[]; unsubscribeUrl: string; manageUrl: string }) {
  const loc = COPY[o.locale] ? o.locale : "en";
  const c = COPY[loc];
  const t = TEXTS[loc];
  const { items, unsubscribeUrl: unsub, manageUrl: manage } = o;
  const url = (slug: string) => utm(absoluteUrl(localizedPath(loc, `jobs/${slug}`)), "saved-roles");
  const privacy = absoluteUrl(localizedPath(loc, "privacy"));
  const allUrl = utm(absoluteUrl(localizedPath(loc, "jobs")), "saved-roles");
  const cv = cvBlock(loc, "saved-roles");
  const rows = items
    .map((i) => jobCard({ href: url(i.slug), titleHtml: esc(i.title), metaHtml: `${esc(i.company)}${i.open ? "" : " · closed"}` }))
    .join("");
  const html = appleDoc({
    lang: loc,
    rows: [
      body(p(esc(c.intro), { mb: 0 }), "28px 40px 16px"),
      rows,
      `<tr><td style="padding:20px 24px 8px">${pill(allUrl, esc(c.cta))}</td></tr>`,
      cv.html,
      footer([`${esc(t.why)}<br>${footLink(manage, esc(t.manage))} · ${footLink(unsub, esc(t.unsubscribe))} · ${footLink(privacy, esc(t.privacy))} · info@sojistudio.com`]),
    ],
  });
  const text = [c.intro, "", ...items.map((i) => `- ${i.title} (${i.company})${i.open ? "" : " [closed]"}\n  ${url(i.slug)}`), "", `${c.cta}: ${allUrl}`, "", cv.text, "", t.why, `${t.manage}: ${manage}`, `${t.unsubscribe}: ${unsub}`, `${t.privacy}: ${privacy}`].join("\n");
  return { subject: c.subject, html, text };
}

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
  const items: SavedRole[] = jobs.map((j) => ({
    slug: j.slug,
    company: j.company,
    open: j.active && (!j.expiresAt || j.expiresAt > new Date()),
    title: (j.translations.find((x) => x.locale === loc) ?? j.translations.find((x) => x.locale === "en") ?? j.translations[0])?.title ?? j.slug,
  }));
  const unsub = unsubscribeUrl(loc, opts.token);
  const { subject, html, text } = renderSavedRolesEmail({ locale: loc, items, unsubscribeUrl: unsub, manageUrl: manageUrl(loc, opts.token) });
  await sendNewsletterMail({ to: opts.email, subject, html, text, unsubscribe: unsub, tags: ["saved-roles"] });
  await prisma.emailLog
    .create({ data: { to: opts.email, kind: "SAVEDROLES", locale: loc, subject, applicationIds: JSON.stringify({ roles: items.length }), status: "SENT" } })
    .catch((e) => console.error("saved roles: could not write the email log:", e));
  return true;
}
