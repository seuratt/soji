import { sendMailStrict } from "@/lib/mailer";
import { absoluteUrl } from "@/lib/site";
import { cvMessages, esc, fill, ruleText } from "./i18n";
import type { CvScore } from "./score";
import { body, footer, p as ap, pill } from "@/lib/mail/apple-layout";
import { GREY, INK, appleDoc, footLink, heading, innerCard as card, link } from "@/lib/mail/apple-extra";

/** Apple e-mail design (apple-layout.ts): white page, SOJI wordmark, soft cards, dark pill buttons. */
function shell(opts: { lang: string; title: string; bodyHtml: string; footer: string }) {
  return appleDoc({
    lang: opts.lang,
    rows: [body(heading(esc(opts.title), { size: 28, mb: 16 }) + opts.bodyHtml, "28px 40px 8px"), footer([opts.footer])],
  });
}

const button = (href: string, label: string) => `<div style="padding:10px 0 22px">${pill(href, esc(label))}</div>`;
const p = (s: string) => ap(s, { size: 16, mb: 14 });
const soft = (s: string) => ap(s, { size: 13, color: GREY, mb: 10 });
const rule = `<hr style="border:0;border-top:1px solid #d2d2d7;margin:24px 0">`;

type Basics = { email: string; reportLocale: string; token: string; targetField: string };

/** Link paths use the report locale; /en has no prefix. */
const localePath = (locale: string, path: string) => absoluteUrl(locale === "en" ? path : `/${locale}${path}`);

export async function sendVerifyEmail(r: Basics & { verifyToken: string }) {
  const m = cvMessages(r.reportLocale);
  const field = (m.cv.fields as Record<string, string>)[r.targetField] ?? r.targetField;
  const url = localePath(r.reportLocale, `/cv-review/verify/${r.verifyToken}`);
  const html = shell({
    lang: r.reportLocale,
    title: m.cv.email.verifySubject,
    bodyHtml: p(esc(fill(m.cv.email.verifyIntro, { field }))) + button(url, m.cv.email.verifyButton) + soft(esc(m.cv.email.verifyValid)) + soft(esc(m.cv.email.retention)),
    footer: esc(m.cv.email.disclaimer),
  });
  const text = `${fill(m.cv.email.verifyIntro, { field })}\n\n${m.cv.email.verifyButton}: ${url}\n\n${m.cv.email.verifyValid} ${m.cv.email.retention}\n\n${m.cv.email.disclaimer}`;
  await sendMailStrict({ to: r.email, subject: m.cv.email.verifySubject, html, text });
}

export type EmailJob = { title: string; company: string; url: string };

export async function sendResultEmail(r: Basics, analysis: Pick<CvScore, "score" | "top3" | "findings">, jobs: EmailJob[], confirmUrl?: string) {
  const m = cvMessages(r.reportLocale);
  const resultUrl = localePath(r.reportLocale, `/cv-review/r/${r.token}`);
  const deleteUrl = localePath(r.reportLocale, `/cv-review/delete/${r.token}`);
  const issues = analysis.top3
    .map((id) => ({ id, t: ruleText(r.reportLocale, id) }))
    .filter((x): x is { id: string; t: NonNullable<ReturnType<typeof ruleText>> } => !!x.t);
  const issueHtml = issues
    .map(
      ({ t }) =>
        card(
          ap(esc(t.title), { size: 16, mb: 6, weight: 600 }) +
            ap(esc(t.why), { size: 14, color: GREY, mb: 8 }) +
            ap(`<strong>${esc(m.cv.result.fix)}:</strong> ${esc(t.fix)}`, { size: 14, color: INK, mb: 0 }),
        ),
    )
    .join("");
  const jobsHtml = jobs.length
    ? `<div style="height:12px"></div>` + heading(esc(m.cv.email.resultJobs), { size: 18 }) +
      jobs.map((j) => ap(`${link(j.url, esc(j.title))} <span style="color:${GREY}">· ${esc(j.company)}</span>`, { size: 15, mb: 8 })).join("")
    : "";
  const subject = fill(m.cv.email.resultSubject, { score: analysis.score });
  const html = shell({
    lang: r.reportLocale,
    title: `${analysis.score}/100`,
    bodyHtml: p(esc(m.cv.email.resultIntro)) + issueHtml + button(resultUrl, m.cv.email.resultCta) + jobsHtml + (confirmUrl ? rule + p(esc(m.cv.email.confirmNews)) + button(confirmUrl, m.cv.email.confirmButton) : ""),
    footer: `${esc(m.cv.email.disclaimer)}<br><br>${footLink(deleteUrl, esc(m.cv.email.resultDelete))}<br>${esc(m.cv.email.unsubscribeNote)}`,
  });
  const text = [
    `${subject}`,
    "",
    m.cv.email.resultIntro,
    "",
    ...issues.flatMap(({ t }, i) => [`${i + 1}. ${t.title}`, `   ${t.why}`, `   ${m.cv.result.fix}: ${t.fix}`, ""]),
    `${m.cv.email.resultCta}: ${resultUrl}`,
    "",
    ...(confirmUrl ? [m.cv.email.confirmNews, `${m.cv.email.confirmButton}: ${confirmUrl}`, ""] : []),
    ...(jobs.length ? [m.cv.email.resultJobs, ...jobs.map((j) => `- ${j.title} (${j.company}) ${j.url}`), ""] : []),
    m.cv.email.disclaimer,
    `${m.cv.email.resultDelete}: ${deleteUrl}`,
  ].join("\n");
  await sendMailStrict({ to: r.email, subject, html, text });
}

const resultLink = (r: { reportLocale: string; token: string }) => localePath(r.reportLocale, `/cv-review/r/${r.token}`);
const deleteLink = (r: { reportLocale: string; token: string }) => localePath(r.reportLocale, `/cv-review/delete/${r.token}`);

type PaidBasics = { email: string; reportLocale: string; token: string };

function simpleEmail(r: PaidBasics, subject: string, title: string, paragraphs: string[], cta?: { url: string; label: string }) {
  const m = cvMessages(r.reportLocale);
  const html = shell({
    lang: r.reportLocale,
    title,
    bodyHtml: paragraphs.map((x) => p(esc(x))).join("") + (cta ? button(cta.url, cta.label) : ""),
    footer: `${esc(m.cv.email.disclaimer)}<br><br>${footLink(deleteLink(r), esc(m.cv.email.resultDelete))}`,
  });
  const text = [...paragraphs, ...(cta ? ["", `${cta.label}: ${cta.url}`] : []), "", m.cv.email.disclaimer, `${m.cv.email.resultDelete}: ${deleteLink(r)}`].join("\n");
  return sendMailStrict({ to: r.email, subject, html, text });
}

/** E-CV3: payment received, delivery within 24 h. The Stripe receipt is sent by Stripe itself. */
export async function sendReceiptEmail(r: PaidBasics) {
  const e = cvMessages(r.reportLocale).cv.paid.email;
  await simpleEmail(r, e.receiptSubject, e.receiptTitle, [e.receiptBody], { url: resultLink(r), label: e.statusCta });
}

/** E-CV4: ready. Only a link: the CV text itself never travels by email. */
export async function sendDeliveryEmail(r: PaidBasics & { gaps: number }) {
  const e = cvMessages(r.reportLocale).cv.paid.email;
  const body = [e.deliverBody, ...(r.gaps > 0 ? [fill(e.deliverGaps, { n: r.gaps })] : [])];
  await simpleEmail(r, e.deliverSubject, e.deliverTitle, body, { url: resultLink(r), label: e.deliverCta });
}

/** E-CV5: refund issued (failure or rejection). */
export async function sendRefundEmail(r: PaidBasics) {
  const e = cvMessages(r.reportLocale).cv.paid.email;
  await simpleEmail(r, e.refundSubject, e.refundTitle, [e.refundBody]);
}

/** Bell for the owner: no CV, no name, no address. Only the id, field and language. */
export async function sendNewRequestNotice(r: { id: string; targetField: string; reportLocale: string }) {
  const to = process.env.CV_NOTIFY_EMAIL;
  if (!to) return;
  const text = `New CV Rebuild to analyse.\nid: ${r.id}\nfield: ${r.targetField}\nreport language: ${r.reportLocale}\n`;
  await sendMailStrict({ to, subject: "CV Rebuild: new paid request", html: `<pre>${esc(text)}</pre>`, text });
}

/** Bell for the owner when a customer asks for a refund. No CV content. */
export async function sendRefundRequestNotice(r: { id: string; paidAt: Date | null }) {
  const to = process.env.CV_NOTIFY_EMAIL;
  if (!to) return;
  const text = `Refund requested for a CV Rebuild.\nid: ${r.id}\npaid: ${r.paidAt?.toISOString() ?? "-"}\nOpen /admin/cv/${r.id} to refund.\n`;
  await sendMailStrict({ to, subject: "CV Rebuild: refund requested", html: `<pre>${esc(text)}</pre>`, text });
}

/** Plain alert to the owner (no CV content): something needs a person, for example an automatic refund that did not go through. */
export async function sendOwnerAlert(subject: string, text: string) {
  const to = process.env.CV_NOTIFY_EMAIL;
  if (!to) return;
  await sendMailStrict({ to, subject, html: `<pre>${esc(text)}</pre>`, text });
}

/** One email to someone who asked to be told when CV Rebuild opens (clicked "tell me when it's ready"). Sent once, never again. */
export async function sendWaitlistEmail(r: { email: string; reportLocale: string; price: string; /** Campaign SOJICV, when it is on: the price with the code. The base price stays in `price`. */ campaignPrice?: string }) {
  const m = cvMessages(r.reportLocale);
  const w = m.cv.waitlist;
  const url = localePath(r.reportLocale, "/cv-review?src=waitlist");
  const campaignLine = r.campaignPrice ? fill(m.cv.campaign.email.line, { promo: r.campaignPrice, base: r.price }) : "";
  const html = shell({
    lang: r.reportLocale,
    title: w.subject,
    bodyHtml: p(esc(fill(w.body, { price: r.price }))) + (r.campaignPrice ? p(esc(campaignLine)) : "") + p(esc(w.body2)) + button(url, w.cta),
    footer: `${esc(w.footer)}<br>${esc(m.cv.email.disclaimer)}`,
  });
  const text = `${fill(w.body, { price: r.price })}\n\n${campaignLine ? `${campaignLine}\n\n` : ""}${w.body2}\n\n${w.cta}: ${url}\n\n${w.footer}`;
  await sendMailStrict({ to: r.email, subject: w.subject, html, text });
}
