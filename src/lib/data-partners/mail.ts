import "server-only";
import { prisma } from "@/lib/prisma";
import { sendMailStrict, smtpDailyCapacity } from "@/lib/mailer";
import { dpCopy } from "./copy";
import { REFERRAL_REWARDS, eligibilityFor, type LeadInput } from "./programs";

/**
 * /data-partners e-mails (brief §11–12), through the site's Hostinger mailboxes (src/lib/mailer.ts):
 *  - a notice to Pedro for every lead;
 *  - a confirmation to the lead in the page language ("received, I'll reply within 24h"), with no link.
 * Sender name "Pedro Serra, SOJI", Reply-To Pedro. MAIL_TRANSPORT=json (local) sends nothing, it only logs.
 * A failure never fails the form: the lead is already saved and shows in /admin/partners.
 */
export const DP_FROM_NAME = "Pedro Serra, SOJI";
export const DP_REPLY_TO = "Pedro Serra <pedro.serra@sojistudio.com>";
export const notifyTo = (env: NodeJS.ProcessEnv = process.env) => env.DATA_PARTNERS_NOTIFY_TO?.trim() || "pedro.serra@sojistudio.com";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);

export function confirmationMail(lead: Pick<LeadInput, "locale" | "name" | "company">) {
  const m = dpCopy(lead.locale).mail;
  const first = lead.name.split(" ")[0] || lead.name;
  const v = { name: first, company: lead.company };
  const lines = [fill(m.hi, v), fill(m.body, v), m.sign];
  const text = `${lines.join("\n\n")}\n\n--\n${m.foot}`;
  const html =
    `<div style="font:15px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1b1c22;max-width:560px">` +
    lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join("") +
    `<p style="margin:24px 0 0;font-size:12px;color:#6b7085">${esc(m.foot)}</p></div>`;
  return { subject: fill(m.subject, v), text, html };
}

export function noticeMail(lead: LeadInput, id: string, origin: string) {
  const elig = eligibilityFor(lead.program, lead.country);
  const rows: [string, string][] = [
    ["Program", lead.program],
    ["SOJI referral reward", REFERRAL_REWARDS[lead.program]],
    ["Name", lead.name],
    ["E-mail", lead.email],
    ["Company", lead.company],
    ["Role", lead.role],
    ["Country", lead.country ?? "—"],
    ["Eligibility (form)", elig],
    ["Status", lead.companyStatus ?? "—"],
    ["Peak headcount", lead.peakHeadcount ?? "—"],
    ["Tools", lead.tools.join(", ") || "—"],
    ["Updates opt-in", lead.updates ? "yes" : "no"],
    ["Page language", lead.locale],
    ["Link (?src=)", lead.ref ?? "—"],
    ["UTM", lead.src ?? "—"],
  ];
  const link = `${origin}/admin/partners?lead=${encodeURIComponent(id)}`;
  const text = `New Data Partners lead\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nAdmin: ${link}\n\nReply within 24 hours (promised on the page). Send the referral link by hand only if they want to go ahead.`;
  const html =
    `<div style="font:14px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1b1c22"><p><b>New Data Partners lead</b></p><table cellpadding="4" style="border-collapse:collapse">` +
    rows.map(([k, v]) => `<tr><td style="color:#6b7085">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("") +
    `</table><p><a href="${esc(link)}">Open in admin</a></p><p style="color:#6b7085">Reply within 24 hours (promised on the page). Send the referral link by hand only if they want to go ahead.</p></div>`;
  return { subject: `Data Partners lead: ${lead.company} (${lead.program}${lead.country ? `, ${lead.country}` : ""})`, text, html };
}

async function send(kind: string, to: string, locale: string, msg: { subject: string; text: string; html: string }, env: NodeJS.ProcessEnv) {
  let ok = false;
  let error: string | null = null;
  try {
    if (env.MAIL_TRANSPORT !== "json") {
      const sent24h = await prisma.emailLog.count({ where: { status: "SENT", createdAt: { gte: new Date(Date.now() - 86_400_000) } } }).catch(() => 0);
      if (sent24h >= smtpDailyCapacity(env)) throw new Error("daily mailbox limit reached");
    }
    await sendMailStrict({ to, subject: msg.subject, text: msg.text, html: msg.html, fromName: DP_FROM_NAME, headers: { "Reply-To": DP_REPLY_TO, "X-SOJI-Tag": kind } });
    ok = true;
  } catch (e) {
    error = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    console.error("[data-partners mail] failed", kind, error);
  }
  await prisma.emailLog
    .create({ data: { to, kind, locale, subject: msg.subject.slice(0, 190), applicationIds: "", status: ok ? "SENT" : "FAILED", error } })
    .catch(() => {});
  return ok;
}

export async function sendLeadMails(lead: LeadInput, id: string, origin: string, env: NodeJS.ProcessEnv = process.env) {
  const [notice, confirmation] = await Promise.all([
    send("data_partner_notice", notifyTo(env), "en", noticeMail(lead, id, origin), env),
    send("data_partner_confirm", lead.email, lead.locale, confirmationMail(lead), env),
  ]);
  return { notice, confirmation };
}
