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
