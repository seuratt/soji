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
