import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { notify } from "@/lib/app/notifications";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { absoluteUrl } from "@/lib/site";

/**
 * F0.2 · when an AI request ends FAILED (all attempts used, or a failure that will not get better), the person hears about it
 * once: a bell notice and a plain e-mail, with a link back to the job (or to the CVs). A FAILED request never counts against
 * the allowance (JOB_PREP_COUNTED / COUNTED), so the text says so.
 *
 * Idempotent per request: a notice of this kind for the same link created after the request existed means it was sent.
 * Never throws (a failure here must not break the queue). Deleted accounts get nothing. The App has no opt-out key for
 * transactional mail (EmailPrefs holds only reminders and weeklyMatch), exactly like the "ready" e-mail.
 */
type Copy = { bell: string; subject: string; heading: string; body: string; button: string };
const JOB: Record<"en" | "pt" | "es", Copy> = {
  en: {
    bell: "We could not prepare this application",
    subject: "We could not prepare your application for {title}",
    heading: "We could not prepare this application",
    body: "We could not prepare this application and it did not use any of your preparations. Try again or reply to this email.\n\n{title} at {company}",
    button: "Open the job",
  },
  pt: {
    bell: "Não conseguimos preparar esta candidatura",
    subject: "Não conseguimos preparar a tua candidatura a {title}",
    heading: "Não conseguimos preparar esta candidatura",
    body: "Não conseguimos preparar esta candidatura e ela não gastou nenhuma das tuas preparações. Tenta outra vez ou responde a este email.\n\n{title} em {company}",
    button: "Abrir a vaga",
  },
  es: {
    bell: "No pudimos preparar esta candidatura",
    subject: "No pudimos preparar tu candidatura a {title}",
    heading: "No pudimos preparar esta candidatura",
    body: "No pudimos preparar esta candidatura y no gastó ninguna de tus preparaciones. Inténtalo de nuevo o responde a este correo.\n\n{title} en {company}",
    button: "Abrir la oferta",
  },
};
const CV: Record<"en" | "pt" | "es", Copy> = {
  en: { bell: "We could not prepare this CV", subject: "We could not prepare your CV", heading: "We could not prepare this CV", body: "We could not prepare this CV and it did not use any of your preparations. Try again or reply to this email.", button: "Open my CVs" },
  pt: { bell: "Não conseguimos preparar este CV", subject: "Não conseguimos preparar o teu CV", heading: "Não conseguimos preparar este CV", body: "Não conseguimos preparar este CV e ele não gastou nenhuma das tuas preparações. Tenta outra vez ou responde a este email.", button: "Abrir os meus CVs" },
  es: { bell: "No pudimos preparar este CV", subject: "No pudimos preparar tu CV", heading: "No pudimos preparar este CV", body: "No pudimos preparar este CV y no gastó ninguna de tus preparaciones. Inténtalo de nuevo o responde a este correo.", button: "Abrir mis CV" },
};
export const FAILURE_COPY = { JOB, CV };
const pick = (l: string): "en" | "pt" | "es" => (l === "pt" || l === "es" ? l : "en");

/** Never the answer's text: only the code before the first ":" of the stored error (e.g. "invalid", "no_json", "refusal"). */
const codeOf = (error: string | null) => (error ?? "unknown").split(":")[0]!.slice(0, 40);

export async function noticeAiFailed(queue: "JOB_PREP" | "CV_AI", id: string): Promise<"sent" | "skipped"> {
  try {
    const db = appDb();
    const row =
      queue === "JOB_PREP"
        ? await db.jobPrep.findUnique({ where: { id }, select: { accountId: true, status: true, kind: true, error: true, createdAt: true, attempts: true, jobRef: true, jobTitle: true, company: true } })
        : await db.aiCvRequest.findUnique({ where: { id }, select: { accountId: true, status: true, kind: true, error: true, createdAt: true, attempts: true } });
    if (!row || row.status !== "FAILED") return "skipped";
    // Structured, no CV or message text: queue, kind, attempts and the error code only (the schema rule is in `error`).
    console.warn(JSON.stringify({ evt: "ai_request_failed", queue, id, kind: row.kind ?? "FULL", attempts: row.attempts, code: codeOf(row.error) }));
    const acc = await db.academyLearner.findUnique({ where: { id: row.accountId }, select: { id: true, email: true, locale: true, deletedAt: true } });
    if (!acc || acc.deletedAt) return "skipped";
    const l = appLocale(acc.locale);
    const job = queue === "JOB_PREP" ? (row as { jobRef: string; jobTitle: string; company: string }) : null;
    // Same href as the READY notice of each queue.
    const href = job ? appPath(l, `/jobs?job=${encodeURIComponent(job.jobRef)}`) : appPath(l, "/profile#cvs");
    const said = (job ? JOB : CV)[pick(l)];
    const fill = (x: string) => (job ? x.replace("{title}", job.jobTitle).replace("{company}", job.company) : x);
    const seen = await db.appNotification.findFirst({ where: { accountId: row.accountId, kind: "SYSTEM", href, title: said.bell, createdAt: { gte: row.createdAt } }, select: { id: true } });
    if (seen) return "skipped";
    await notify(row.accountId, "SYSTEM", said.bell, { body: job ? `${job.jobTitle} · ${job.company}` : undefined, href });
    if (acc.email) {
      const { html, text } = renderAppEmail({ locale: l, heading: said.heading, body: fill(said.body), button: { label: said.button, href: absoluteUrl(href) } });
      await sendTransactional({ to: acc.email, subject: fill(said.subject), html, text, tag: queue === "JOB_PREP" ? "job_prep_failed" : "cv_ai_failed", locale: l }).catch(() => undefined);
    }
    return "sent";
  } catch (e) {
    console.error("[app] ai failure notice failed", e instanceof Error ? e.message : e);
    return "skipped";
  }
}
