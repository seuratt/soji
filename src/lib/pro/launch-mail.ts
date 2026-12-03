import { appDb } from "@/lib/app/db";
import { hashToken, newSecret } from "@/lib/academy/crypto";
import { localizedUrl } from "@/lib/seo";
import { bfBonusMonth } from "./black-friday";
import { priceForWave } from "./waves";
import { bonusDeadlineText, type DeadlineAccount } from "@/lib/app/founder-bonus";

/**
 * First e-mail to a founder whose seat was added by the admin merge (APP-555, D2 mitigation, LANCAMENTO §2.3–§2.4).
 * PREPARED ONLY: nothing here sends anything. Sending needs Pedro's order, in small batches through the transactional provider.
 *
 * It says why the person gets it (signed up on that date, never confirmed), their group and price, the free week and the founder
 * window, the free month for group 1 when it applies, and a "not me / leave the list" link. The link opens the existing
 * confirmation page, where one press of "Leave the list" runs leaveWaitlist (a page button, so mail scanners cannot remove people).
 */

type Copy = {
  subject: string;
  heading: string;
  why: string;
  seat1: string;
  seat2: string;
  list: string;
  trial: string;
  bonus: string;
  account: string;
  button: string;
  leave: string;
  footer: string;
  /** "{deadline}" when the person has no App account yet (no free week started). */
  deadlineGeneric: string;
  privacy: string;
};

export const LAUNCH_MAIL: Record<"pt" | "en" | "es", Copy> = {
  pt: {
    subject: "A SOJI App abriu: o teu lugar de fundador está guardado",
    heading: "O teu lugar de fundador está guardado",
    why: "Recebes este email porque, a {date}, este endereço foi inscrito na lista de fundadores do SOJI Pro em sojistudio.com. A confirmação por email não chegou a ser feita, mas guardámos o teu lugar na mesma.",
    seat1: "Tens o lugar {seat} do grupo 1: {month} por mês ou {year} por ano, enquanto mantiveres a subscrição.",
    seat2: "Tens o lugar {seat} do grupo 2: {month} por mês ou {year} por ano, enquanto mantiveres a subscrição.",
    list: "Os grupos de fundadores ficaram cheios, por isso estás na lista de lançamento, com o preço normal.",
    trial: "Começas com 7 dias grátis, sem cartão. Para manteres o preço do teu grupo, ativa a subscrição até 3 dias depois de acabarem os 7 dias.",
    bonus: "Como guardaste o lugar até 30 de novembro, se subscreveres até {deadline}, pagas o 1.º mês e o 2.º é por nossa conta. No plano anual, o teu ano dura 13 meses. É aplicado automaticamente, sem códigos. Cancelar ou pedir reembolso no 1.º mês retira-o.",
    account: "Cria a conta com este mesmo email. Se preferires outro, liga este email à tua conta na página Plano da App.",
    button: "Abrir a SOJI App",
    leave: "Não foste tu, ou já não queres o lugar? Sai da lista aqui (um clique no botão da página): {leave}",
    footer: "Não voltamos a escrever-te sobre a lista se saíres.",
    deadlineGeneric: "3 dias depois do fim dos teus 7 dias de teste",
    privacy: "Usamos este email só para a lista de fundadores e para o lançamento da SOJI App. Como tratamos os teus dados: {privacy}. Para qualquer pedido sobre os teus dados, responde a este email.",
  },
  en: {
    subject: "SOJI App is open: your founder seat is saved",
    heading: "Your founder seat is saved",
    why: "You are getting this e-mail because on {date} this address joined the SOJI Pro founder list on sojistudio.com. The e-mail confirmation was never completed, but we saved your seat anyway.",
    seat1: "You have seat {seat} in group 1: {month} a month or {year} a year, for as long as you stay subscribed.",
    seat2: "You have seat {seat} in group 2: {month} a month or {year} a year, for as long as you stay subscribed.",
    list: "The founder groups filled up, so you are on the launch list at the normal price.",
    trial: "You start with 7 free days, no card needed. To keep your group's price, subscribe within 3 days after the 7 days end.",
    bonus: "Because you saved your seat by 30 November, if you subscribe by {deadline}, you pay the 1st month and the 2nd is on us. On the yearly plan, your year lasts 13 months. It is applied automatically, no codes. Cancelling or a refund in the 1st month removes it.",
    account: "Create your account with this same e-mail. If you prefer another one, link this e-mail to your account on the App's Plan page.",
    button: "Open SOJI App",
    leave: "Not you, or no longer want the seat? Leave the list here (one press of the button on the page): {leave}",
    footer: "If you leave, we will not write to you about the list again.",
    deadlineGeneric: "3 days after your 7-day trial ends",
    privacy: "We use this e-mail only for the founder list and the SOJI App launch. How we handle your data: {privacy}. For any request about your data, reply to this e-mail.",
  },
  es: {
    subject: "SOJI App ha abierto: tu plaza de fundador está reservada",
    heading: "Tu plaza de fundador está reservada",
    why: "Recibes este email porque el {date} esta dirección se inscribió en la lista de fundadores de SOJI Pro en sojistudio.com. La confirmación por email no llegó a hacerse, pero te reservamos la plaza igualmente.",
    seat1: "Tienes la plaza {seat} del grupo 1: {month} al mes o {year} al año, mientras mantengas la suscripción.",
    seat2: "Tienes la plaza {seat} del grupo 2: {month} al mes o {year} al año, mientras mantengas la suscripción.",
    list: "Los grupos de fundadores se llenaron, así que estás en la lista de lanzamiento, con el precio normal.",
    trial: "Empiezas con 7 días gratis, sin tarjeta. Para mantener el precio de tu grupo, activa la suscripción hasta 3 días después de que terminen los 7 días.",
    bonus: "Como reservaste la plaza hasta el 30 de noviembre, si te suscribes hasta {deadline}, pagas el 1.er mes y el 2.º corre de nuestra cuenta. En el plan anual, tu año dura 13 meses. Se aplica automáticamente, sin códigos. Cancelar o un reembolso en el 1.er mes lo retira.",
    account: "Crea la cuenta con este mismo email. Si prefieres otro, vincula este email a tu cuenta en la página Plan de la App.",
    button: "Abrir SOJI App",
    leave: "¿No fuiste tú, o ya no quieres la plaza? Sal de la lista aquí (un clic en el botón de la página): {leave}",
    footer: "Si sales, no volveremos a escribirte sobre la lista.",
    deadlineGeneric: "3 días después del fin de tus 7 días de prueba",
    privacy: "Usamos este email solo para la lista de fundadores y el lanzamiento de SOJI App. Cómo tratamos tus datos: {privacy}. Para cualquier solicitud sobre tus datos, responde a este email.",
  },
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const mailLocale = (l: string): "pt" | "en" | "es" => (l === "pt" || l === "es" ? l : "en");
const INTL = { pt: "pt-PT", en: "en-GB", es: "es-ES" } as const;

export type LaunchRow = { locale: string; wave: number | null; seat: number | null; consentAt: Date; forfeitedAt?: Date | null };

/**
 * Subject, HTML and text of the launch e-mail for one list row. Pure.
 * `account`: the person's App account when there is one, so the free-month condition shows their own date (I2); without it the
 * text says "3 days after your 7-day trial ends".
 */
export function renderLaunchMail(row: LaunchRow, links: { app: string; leave: string; privacy: string }, account?: (DeadlineAccount & { timezone?: string | null }) | null) {
  const l = mailLocale(row.locale);
  const c = LAUNCH_MAIL[l];
  const money = (cents: number) => new Intl.NumberFormat(INTL[l], { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
  const date = new Intl.DateTimeFormat(INTL[l], { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" }).format(row.consentAt);
  const price = priceForWave(row.wave);
  const seatLine = row.wave && row.seat ? fill(row.wave === 1 ? c.seat1 : c.seat2, { seat: row.seat, month: money(price.month), year: money(price.year) }) : c.list;
  const paras = [
    fill(c.why, { date }),
    seatLine,
    ...(row.wave ? [c.trial] : []),
    ...(bfBonusMonth(row) ? [fill(c.bonus, { deadline: bonusDeadlineText(account, l, account?.timezone, c.deadlineGeneric) })] : []),
    c.account,
  ];
  const privacy = fill(c.privacy, { privacy: links.privacy });
  const leave = fill(c.leave, { leave: links.leave });
  const html = `<!doctype html><html lang="${l}"><body style="margin:0;background:#f5f5f5;padding:24px 12px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:12px;padding:28px;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.6;color:#0a0a0a">
<h1 style="font-size:20px;line-height:1.3;margin:0 0 12px">${esc(c.heading)}</h1>
${paras.map((p) => `<p style="margin:0 0 12px">${esc(p)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${esc(links.app)}" style="display:inline-block;background:#2f5fe0;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${esc(c.button)}</a></p>
<p style="margin:0 0 12px;font-size:13px;color:#444">${esc(leave).replace(esc(links.leave), `<a href="${esc(links.leave)}" style="color:#444">${esc(links.leave)}</a>`)}</p>
<p style="margin:20px 0 0;font-size:12px;color:#6b6b6b">${esc(c.footer)}</p>
<p style="margin:8px 0 0;font-size:12px;color:#6b6b6b">${esc(privacy).replace(esc(links.privacy), `<a href="${esc(links.privacy)}" style="color:#6b6b6b">${esc(links.privacy)}</a>`)}</p>
</div></body></html>`;
  const text = [c.heading, ...paras, `${c.button}: ${links.app}`, leave, c.footer, privacy].join("\n\n");
  return { subject: c.subject, html, text };
}

/**
 * The "not me / leave the list" link of one row: a fresh secret whose hash replaces the row's token (older confirmation links stop
 * working). Writes to the list; call it only when Pedro orders the send, right before sending that row's e-mail.
 */
export async function prepareLeaveLink(rowId: string): Promise<string | null> {
  const row = await appDb().proWaitlist.findUnique({ where: { id: rowId }, select: { id: true, locale: true, confirmedAt: true } });
  if (!row?.confirmedAt) return null;
  const secret = newSecret();
  await appDb().proWaitlist.update({ where: { id: row.id }, data: { tokenHash: hashToken(secret), tokenAt: new Date() } });
  return localizedUrl(row.locale, `/pro/confirm/${secret}`);
}

/**
 * Who the launch e-mail is for when Pedro orders it: rows added by the admin merge, still holding the seat, with an e-mail
 * (not removed), and not opted out of list e-mails (a paying founder who pressed "leave" keeps the seat but gets no list mail).
 */
export function launchMailRecipients(take = 500) {
  return appDb().proWaitlist.findMany({
    where: { confirmedBy: "admin-bf", forfeitedAt: null, listOptOutAt: null, NOT: { email: { startsWith: "removed:" } } },
    orderBy: [{ wave: "asc" }, { seat: "asc" }],
    take,
  });
}
