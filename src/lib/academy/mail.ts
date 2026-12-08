import { sendMailStrict } from "@/lib/mailer";
import { LINK, appleShell, body, esc, p } from "@/lib/mail/apple-layout";

/**
 * Account e-mails (verify, reset, receipt, certificate). When BREVO_API_KEY is set they go through Brevo's transactional API
 * (reliable, no shared-SMTP limit); otherwise through the site's SMTP. Sender: ACADEMY_MAIL_FROM or SMTP_USER.
 */
export async function sendAcademyMail(opts: { to: string; subject: string; text: string }) {
  // Apple layout (Pedro 2026-12-08): same look as every other SOJI e-mail. Links in the text stay clickable.
  const paras = opts.text.split("\n\n").filter((x) => x.trim());
  const linkify = (x: string) => esc(x).replace(/(https?:\/\/[^\s<]+)/g, `<a href="$1" style="color:${LINK}">$1</a>`).replace(/\n/g, "<br>");
  const html = appleShell({ lang: "en", preheader: paras[0] ?? opts.subject, rows: [body(paras.map((x, i) => p(linkify(x), { mb: i === paras.length - 1 ? 0 : 18 })).join(""), "32px 40px 32px")] });
  const key = process.env.BREVO_API_KEY;
  const from = process.env.ACADEMY_MAIL_FROM || process.env.SMTP_USER;
  if (key && from) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: process.env.SMTP_FROM_NAME || "SOJI Academy", email: from }, to: [{ email: opts.to }], subject: opts.subject, htmlContent: html, textContent: opts.text }),
    });
    if (!res.ok) throw new Error(`brevo ${res.status}`);
    return;
  }
  await sendMailStrict({ to: opts.to, subject: opts.subject, html, text: opts.text });
}
