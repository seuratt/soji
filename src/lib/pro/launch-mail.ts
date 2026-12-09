import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { sendTransactional, type MailMessage, type MailResult } from "@/lib/mail/transactional";
import { hashToken, newSecret } from "@/lib/academy/crypto";
import { localizedUrl } from "@/lib/seo";
import { bfBonusMonth } from "./black-friday";
import { priceForWave } from "./waves";
import { bonusDeadlineText, type DeadlineAccount } from "@/lib/app/founder-bonus";
import { appleShell, body, darkCard, esc, footer, hero, p } from "@/lib/mail/apple-layout";

/**
 * First e-mail to a founder whose seat was added by the admin merge (APP-555, D2 mitigation, LANCAMENTO §2.3–§2.4).
 * Sent only from the admin page in batches (sendLaunchBatch), on Pedro's order (2026-12-08: everyone on the list).
 *
 * It says why the person gets it (signed up on that date, never confirmed), their group and price, the free week and the founder
 * window, the free month for group 1 when it applies, and a "not me / leave the list" link. The link opens the existing
 * confirmation page, where one press of "Leave the list" runs leaveWaitlist (a page button, so mail scanners cannot remove people).
 */

type Copy = {
  subject: string;
  heading: string;
  why: string;
  /** Rows the person confirmed by e-mail themselves (confirmedBy null): no "confirmation never happened" sentence. */
  whyConfirmed: string;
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
  /** Apple layout (Pedro 2026-12-08). */
  preheader: string;
  kicker: string;
  titleHtml: string;
  tag: string;
  cardTitleHtml: string;
  cardTitleList: string;
  per: string;
  priceNote: string;
  feats: string[];
};

export const LAUNCH_MAIL: Record<"pt" | "en" | "es", Copy> = {
  pt: {
    subject: "A SOJI App abriu: o teu lugar de fundador está guardado",
    heading: "O teu lugar de fundador está guardado",
    why: "Recebes este email porque, a {date}, este endereço foi inscrito na lista de fundadores do SOJI Pro em hiring.sojistudio.com. A confirmação por email não chegou a ser feita, mas guardámos o teu lugar na mesma.",
    whyConfirmed: "Recebes este email porque, a {date}, confirmaste o teu lugar na lista de fundadores do SOJI Pro em hiring.sojistudio.com. A SOJI App já está aberta e o teu lugar está guardado.",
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
    preheader: "O teu lugar de fundador está guardado. Começa com 7 dias grátis, sem cartão.",
    kicker: "SOJI App",
    titleHtml: "A SOJI App<br>abriu.",
    tag: "GRUPO {wave} · LUGAR {seat}",
    cardTitleHtml: "SOJI Pro.<br>Preço de fundador.",
    cardTitleList: "SOJI Pro.",
    per: "/mês",
    priceNote: "ou {year} por ano, enquanto mantiveres a subscrição",
    feats: ["CV e mensagem para cada vaga que escolhes, só com o que o teu CV já diz.", "As 10 vagas que mais encaixam no teu perfil, todas as semanas.", "Quanto cada plataforma te paga de facto por hora."],
  },
  en: {
    subject: "SOJI App is open: your founder seat is saved",
    heading: "Your founder seat is saved",
    why: "You are getting this e-mail because on {date} this address joined the SOJI Pro founder list on hiring.sojistudio.com. The e-mail confirmation was never completed, but we saved your seat anyway.",
    whyConfirmed: "You are getting this e-mail because on {date} you confirmed your seat on the SOJI Pro founder list on hiring.sojistudio.com. SOJI App is now open and your seat is saved.",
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
    preheader: "Your founder seat is saved. Start with 7 free days, no card needed.",
    kicker: "SOJI App",
    titleHtml: "SOJI App<br>is open.",
    tag: "GROUP {wave} · SEAT {seat}",
    cardTitleHtml: "SOJI Pro.<br>Founder price.",
    cardTitleList: "SOJI Pro.",
    per: "/month",
    priceNote: "or {year} a year, for as long as you stay subscribed",
    feats: ["A CV and cover message for each role you pick, using only what your CV already says.", "The 10 roles that fit your profile best, every week.", "What each platform really pays you per hour."],
  },
  es: {
    subject: "SOJI App ha abierto: tu plaza de fundador está reservada",
    heading: "Tu plaza de fundador está reservada",
    why: "Recibes este email porque el {date} esta dirección se inscribió en la lista de fundadores de SOJI Pro en hiring.sojistudio.com. La confirmación por email no llegó a hacerse, pero te reservamos la plaza igualmente.",
    whyConfirmed: "Recibes este email porque el {date} confirmaste tu plaza en la lista de fundadores de SOJI Pro en hiring.sojistudio.com. SOJI App ya está abierta y tu plaza está reservada.",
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
    preheader: "Tu plaza de fundador está reservada. Empieza con 7 días gratis, sin tarjeta.",
    kicker: "SOJI App",
    titleHtml: "SOJI App<br>ha abierto.",
    tag: "GRUPO {wave} · PLAZA {seat}",
    cardTitleHtml: "SOJI Pro.<br>Precio de fundador.",
    cardTitleList: "SOJI Pro.",
    per: "/mes",
    priceNote: "o {year} al año, mientras sigas suscrito",
    feats: ["CV y mensaje para cada puesto que eliges, solo con lo que ya dice tu CV.", "Los 10 puestos que mejor encajan con tu perfil, cada semana.", "Cuánto te paga de verdad cada plataforma por hora."],
  },
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const mailLocale = (l: string): "pt" | "en" | "es" => (l === "pt" || l === "es" ? l : "en");
const INTL = { pt: "pt-PT", en: "en-GB", es: "es-ES" } as const;

export type LaunchRow = {
  locale: string; wave: number | null; seat: number | null; consentAt: Date; forfeitedAt?: Date | null;
  /** "admin-bf" for rows added by the admin merge; null when the person confirmed by e-mail (then confirmedAt is the date shown). */
  confirmedBy?: string | null; confirmedAt?: Date | null;
};

/**
 * Subject, HTML and text of the launch e-mail for one list row. Pure.
 * `account`: the person's App account when there is one, so the free-month condition shows their own date (I2); without it the
 * text says "3 days after your 7-day trial ends".
 */
export function renderLaunchMail(row: LaunchRow, links: { app: string; leave: string; privacy: string }, account?: (DeadlineAccount & { timezone?: string | null }) | null) {
  const l = mailLocale(row.locale);
  const c = LAUNCH_MAIL[l];
  const money = (cents: number) => new Intl.NumberFormat(INTL[l], { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
  const selfConfirmed = row.confirmedBy == null && row.confirmedAt != null;
  const date = new Intl.DateTimeFormat(INTL[l], { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" })
    .format(selfConfirmed ? row.confirmedAt! : row.consentAt);
  const price = priceForWave(row.wave);
  const seatLine = row.wave && row.seat ? fill(row.wave === 1 ? c.seat1 : c.seat2, { seat: row.seat, month: money(price.month), year: money(price.year) }) : c.list;
  const paras = [
    fill(selfConfirmed ? c.whyConfirmed : c.why, { date }),
    seatLine,
    ...(row.wave ? [c.trial] : []),
    ...(bfBonusMonth(row) ? [fill(c.bonus, { deadline: bonusDeadlineText(account, l, account?.timezone, c.deadlineGeneric) })] : []),
    c.account,
  ];
  const privacy = fill(c.privacy, { privacy: links.privacy });
  const leave = fill(c.leave, { leave: links.leave });
  const linked = (t: string, url: string) => esc(t).replace(esc(url), `<a href="${esc(url)}" style="color:#86868b">${esc(url)}</a>`);
  const bonus = bfBonusMonth(row) ? fill(c.bonus, { deadline: bonusDeadlineText(account, l, account?.timezone, c.deadlineGeneric) }) : null;
  const html = appleShell({
    lang: l,
    preheader: c.preheader,
    rows: [
      hero(esc(c.kicker), c.titleHtml, esc(c.heading)),
      body(p(esc(paras[0])) + p(esc(c.account), { mb: 0 })),
      darkCard({
        tag: row.wave && row.seat ? esc(fill(c.tag, { wave: row.wave, seat: row.seat })) : undefined,
        titleHtml: row.wave ? c.cardTitleHtml : c.cardTitleList,
        sub: row.wave && row.seat ? undefined : esc(c.list),
        price: esc(money(price.month)),
        per: esc(c.per),
        priceNote: esc(fill(c.priceNote, { year: money(price.year) })),
        boxHtml: bonus ? esc(bonus) : undefined,
        feats: c.feats.map(esc),
        cta: { href: links.app, label: esc(c.button) },
        fineHtml: row.wave ? esc(c.trial) : undefined,
      }),
      footer([linked(leave, links.leave), esc(c.footer), linked(privacy, links.privacy)]),
    ],
  });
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
 * Who the launch e-mail is for when Pedro orders it (Pedro 2026-12-08: everyone on the list, confirmed by e-mail or by the admin
 * merge): rows with a seat confirmed, still holding it, with an e-mail (not removed), and not opted out of list e-mails (a
 * paying founder who pressed "leave" keeps the seat but gets no list mail).
 */
export function launchMailRecipients(take = 500) {
  return appDb().proWaitlist.findMany({
    where: { confirmedAt: { not: null }, forfeitedAt: null, listOptOutAt: null, NOT: { email: { startsWith: "removed:" } } },
    orderBy: [{ wave: "asc" }, { seat: "asc" }],
    take,
  });
}

/** Ids already e-mailed (or claimed for sending) and ids whose send failed. One settings row, so no schema change. */
export const LAUNCH_SENT_KEY = "founder_launch_mail_sent";
type SentState = { sent: string[]; failed: { id: string; error: string }[] };

async function readSent(): Promise<SentState> {
  const row = await prisma.appSetting.findUnique({ where: { key: LAUNCH_SENT_KEY } }).catch(() => null);
  try {
    const v = row?.value ? (JSON.parse(row.value) as Partial<SentState>) : {};
    return { sent: v.sent ?? [], failed: v.failed ?? [] };
  } catch {
    return { sent: [], failed: [] };
  }
}

async function writeSent(s: SentState) {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: LAUNCH_SENT_KEY }, create: { key: LAUNCH_SENT_KEY, value }, update: { value } });
}

/** Counts for the admin page: everyone who gets the launch e-mail, how many went out, failed, and are left. */
export async function launchMailProgress() {
  const [all, s] = await Promise.all([launchMailRecipients(2000), readSent()]);
  const done = new Set([...s.sent, ...s.failed.map((f) => f.id)]);
  return { total: all.length, sent: s.sent.length, failed: s.failed.length, left: all.filter((r) => !done.has(r.id)).length };
}

/**
 * Sends the launch e-mail to the next `size` people who have not had it (Pedro 2026-12-08: everyone on the list, in batches).
 * Each row is claimed (written as sent) before its e-mail goes out, so a second click or a crash never sends twice; a failed
 * send moves the row to `failed` (no automatic retry). Each send gets a fresh "leave the list" link.
 */
export async function sendLaunchBatch(size = 20, send: (m: MailMessage) => Promise<MailResult> = sendTransactional) {
  const state = await readSent();
  const done = new Set([...state.sent, ...state.failed.map((f) => f.id)]);
  const next = (await launchMailRecipients(2000)).filter((r) => !done.has(r.id)).slice(0, Math.max(1, Math.min(size, 50)));
  if (!next.length) return { sent: 0, failed: 0 };
  state.sent.push(...next.map((r) => r.id));
  await writeSent(state);
  let sent = 0;
  const failed: { id: string; error: string }[] = [];
  for (const row of next) {
    const leave = await prepareLeaveLink(row.id);
    const account = await appDb().academyLearner.findFirst({
      where: { deletedAt: null, OR: [...(row.accountId ? [{ id: row.accountId }] : []), { email: row.email }] },
      select: { trialEndsAt: true, trialUsedAt: true, founderWindowEndsAt: true, timezone: true },
    });
    const mail = leave
      ? renderLaunchMail(row, { app: localizedUrl(row.locale, "/app"), leave, privacy: localizedUrl(row.locale, "/privacy") }, account)
      : null;
    const result = mail
      ? await send({ to: row.email, subject: mail.subject, html: mail.html, text: mail.text, tag: "founder_launch", locale: row.locale })
      : { ok: false, error: "no leave link (row not confirmed)" };
    if (result.ok) sent++;
    else failed.push({ id: row.id, error: String(("error" in result && result.error) || "failed").slice(0, 200) });
  }
  if (failed.length) {
    const s = await readSent();
    const bad = new Set(failed.map((f) => f.id));
    await writeSent({ sent: s.sent.filter((id) => !bad.has(id)), failed: [...s.failed, ...failed] });
  }
  return { sent, failed: failed.length };
}

/**
 * "Send to everyone left" (Pedro 2026-12-09: send to the whole list at once). The admin press turns this on and sends the
 * first batch; the app-support cron (every 5 min) sends the next batches until nobody is left, then marks it done. Batches
 * keep each request short, and the claim-before-send rule above still means nobody gets it twice.
 */
export const LAUNCH_DRAIN_KEY = "founder_launch_drain";

export async function startLaunchDrain() {
  await prisma.appSetting.upsert({ where: { key: LAUNCH_DRAIN_KEY }, create: { key: LAUNCH_DRAIN_KEY, value: "on" }, update: { value: "on" } });
}

export async function launchDrainOn(): Promise<boolean> {
  const row = await prisma.appSetting.findUnique({ where: { key: LAUNCH_DRAIN_KEY } }).catch(() => null);
  return row?.value === "on";
}

export async function drainLaunchMail(size = 40, send: (m: MailMessage) => Promise<MailResult> = sendTransactional) {
  if (!(await launchDrainOn())) return { launchSent: 0, launchFailed: 0 };
  const r = await sendLaunchBatch(size, send);
  if (r.sent + r.failed === 0) {
    await prisma.appSetting.update({ where: { key: LAUNCH_DRAIN_KEY }, data: { value: "done" } });
  }
  return { launchSent: r.sent, launchFailed: r.failed };
}
