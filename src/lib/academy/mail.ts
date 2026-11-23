import { sendMailStrict } from "@/lib/mailer";

/**
 * Account e-mails (verify, reset, receipt, certificate). When BREVO_API_KEY is set they go through Brevo's transactional API
 * (reliable, no shared-SMTP limit); otherwise through the site's SMTP. Sender: ACADEMY_MAIL_FROM or SMTP_USER.
 */
export async function sendAcademyMail(opts: { to: string; subject: string; text: string }) {
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:560px">${opts.text
    .split("\n\n")
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>")}</p>`)
    .join("")}</div>`;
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
