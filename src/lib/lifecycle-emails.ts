import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getActiveJobs } from "@/lib/jobs";
import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { formatSalary } from "@/lib/utils";
import { describeLocation } from "@/lib/location";
import { getPayIndex, usd } from "@/lib/pay-index";
import { pickShowcase } from "@/lib/showcase";
import { NO_PREFS, alertSummary, hasPrefs, matchesPrefs, prefsFromRow, type AlertPrefs } from "@/lib/alerts";
import { getNewsletterMode, manageUrl, sendViaBrevo, unsubscribeUrl, DAILY_LIMIT } from "@/lib/newsletter";
import { TEXTS, cvBlock, esc, utm, type DigestJob } from "@/lib/newsletter-templates";

/**
 * Two emails after sign-up: a welcome with three open roles right away, and a day-3 note with the best-paid roles and the
 * Pay Index median. The weekly digest is the third touch. Nothing here runs unless NEWSLETTER_MODE=on.
 */

type Copy = {
  welcomeSubject: string;
  welcomeIntro: string;
  welcomeCta: string;
  welcomeCustomize: string;
  day3Subject: string;
  day3Intro: string;
  day3Median: (median: string, n: number) => string;
  day3Cta: string;
};

const COPY: Record<string, Copy> = {
  en: {
    welcomeSubject: "You're in: 3 open remote AI roles to start with",
    welcomeIntro: "Thanks for subscribing. Every Tuesday we send the new roles. To start, here are three that are open right now.",
    welcomeCta: "See all open roles",
    welcomeCustomize: "Want only some fields, a minimum pay or your country? Set your alert",
    day3Subject: "The best-paid open roles this week",
    day3Intro: "Here are the highest-paid roles open on SOJI today.",
    day3Median: (m, n) => `In the Pay Index, the median listed rate is ${m}/h across ${n} roles.`,
    day3Cta: "See the Pay Index",
  },
  pt: {
    welcomeSubject: "Estás dentro: 3 vagas remotas de IA para começar",
    welcomeIntro: "Obrigado por subscreveres. Todas as terças enviamos as vagas novas. Para começar, aqui ficam três que estão abertas agora.",
    welcomeCta: "Ver todas as vagas abertas",
    welcomeCustomize: "Queres só algumas áreas, um pagamento mínimo ou o teu país? Define o teu alerta",
    day3Subject: "As vagas abertas mais bem pagas desta semana",
    day3Intro: "Estas são as vagas mais bem pagas abertas hoje na SOJI.",
    day3Median: (m, n) => `No Índice de pagamentos, a mediana dos valores anunciados é ${m}/h em ${n} vagas.`,
    day3Cta: "Ver o Índice de pagamentos",
  },
  es: {
    welcomeSubject: "Ya estás dentro: 3 vacantes remotas de IA para empezar",
    welcomeIntro: "Gracias por suscribirte. Cada martes enviamos las vacantes nuevas. Para empezar, aquí tienes tres que están abiertas ahora.",
    welcomeCta: "Ver todas las vacantes abiertas",
    welcomeCustomize: "¿Quieres solo algunas áreas, un pago mínimo o tu país? Configura tu alerta",
    day3Subject: "Las vacantes abiertas mejor pagadas de esta semana",
    day3Intro: "Estas son las vacantes mejor pagadas abiertas hoy en SOJI.",
    day3Median: (m, n) => `En el Índice de pagos, la mediana de las tarifas anunciadas es ${m}/h en ${n} vacantes.`,
    day3Cta: "Ver el Índice de pagos",
  },
  fr: {
    welcomeSubject: "C'est fait : 3 offres IA à distance pour commencer",
    welcomeIntro: "Merci de votre inscription. Chaque mardi, nous envoyons les nouvelles offres. Pour commencer, en voici trois ouvertes en ce moment.",
    welcomeCta: "Voir toutes les offres ouvertes",
    welcomeCustomize: "Vous ne voulez que certains domaines, une paie minimale ou votre pays ? Réglez votre alerte",
    day3Subject: "Les offres ouvertes les mieux payées cette semaine",
    day3Intro: "Voici les offres les mieux payées ouvertes aujourd'hui sur SOJI.",
    day3Median: (m, n) => `Dans l'Index de paie, la médiane des tarifs affichés est de ${m}/h sur ${n} offres.`,
    day3Cta: "Voir l'Index de paie",
  },
  de: {
    welcomeSubject: "Du bist dabei: 3 offene Remote-KI-Stellen zum Start",
    welcomeIntro: "Danke für die Anmeldung. Jeden Dienstag senden wir die neuen Stellen. Zum Start hier drei, die gerade offen sind.",
    welcomeCta: "Alle offenen Stellen ansehen",
    welcomeCustomize: "Nur bestimmte Bereiche, eine Mindestvergütung oder dein Land? Alert einstellen",
    day3Subject: "Die bestbezahlten offenen Stellen dieser Woche",
    day3Intro: "Das sind die am besten bezahlten Stellen, die heute bei SOJI offen sind.",
    day3Median: (m, n) => `Im Pay-Index liegt der Median der genannten Sätze bei ${m}/h über ${n} Stellen.`,
    day3Cta: "Pay-Index ansehen",
  },
  it: {
    welcomeSubject: "Sei dentro: 3 ruoli IA da remoto per iniziare",
    welcomeIntro: "Grazie per l'iscrizione. Ogni martedì inviamo i ruoli nuovi. Per iniziare, ecco tre ruoli aperti adesso.",
    welcomeCta: "Vedi tutti i ruoli aperti",
    welcomeCustomize: "Vuoi solo alcuni settori, una paga minima o il tuo paese? Imposta il tuo avviso",
    day3Subject: "I ruoli aperti meglio pagati di questa settimana",
    day3Intro: "Questi sono i ruoli meglio pagati aperti oggi su SOJI.",
    day3Median: (m, n) => `Nell'Indice dei pagamenti, la mediana delle tariffe indicate è ${m}/h su ${n} ruoli.`,
    day3Cta: "Vedi l'Indice dei pagamenti",
  },
  hi: {
    welcomeSubject: "आप जुड़ गए: शुरू करने के लिए 3 खुली रिमोट AI भूमिकाएँ",
    welcomeIntro: "सदस्यता लेने के लिए धन्यवाद। हर मंगलवार हम नई भूमिकाएँ भेजते हैं। शुरुआत के लिए, अभी खुली तीन भूमिकाएँ ये हैं।",
    welcomeCta: "सभी खुली भूमिकाएँ देखें",
    welcomeCustomize: "सिर्फ़ कुछ क्षेत्र, न्यूनतम वेतन या अपना देश चाहिए? अपना अलर्ट सेट करें",
    day3Subject: "इस हफ़्ते की सबसे अच्छे वेतन वाली खुली भूमिकाएँ",
    day3Intro: "आज SOJI पर खुली सबसे अधिक वेतन वाली भूमिकाएँ ये हैं।",
    day3Median: (m, n) => `पे इंडेक्स में ${n} भूमिकाओं के लिए बताई गई दरों की मीडियन ${m}/घंटा है।`,
    day3Cta: "पे इंडेक्स देखें",
  },
};

export type LifecycleKind = "welcome" | "day3";

type Pick = { slug: string; job: DigestJob; match: Parameters<typeof matchesPrefs>[0]; createdAt: Date; verifiedAt: Date | null; company: string; featured: boolean; categories: string[]; location: string; remote: boolean; payTop: number };

async function openRoles(locale: string): Promise<Pick[]> {
  return (await getActiveJobs(locale)).map((j) => {
    const place = describeLocation(j.location, j.remote, locale);
    return {
      job: {
        slug: j.slug,
        title: j.translation?.title ?? j.slug,
        company: j.company,
        pay: formatSalary(j.salaryMin, j.salaryMax, j.salaryCurrency),
        where: j.remote ? place.shortLabel : place.label,
      },
      match: { categories: j.categories, salaryMin: j.salaryMin, salaryMax: j.salaryMax, location: j.location, remote: j.remote },
      createdAt: j.createdAt,
      verifiedAt: j.verifiedAt,
      slug: j.slug,
      company: j.company,
      featured: j.featured,
      categories: j.categories,
      location: j.location,
      remote: j.remote,
      payTop: j.salaryMax ?? j.salaryMin ?? 0,
    };
  });
}

/** Three roles to start with (the showcase rules, filtered by the subscriber's alert when there is one). */
export function welcomeRoles(all: Pick[], prefs: AlertPrefs, locale: string): DigestJob[] {
  const fit = all.filter((p) => matchesPrefs(p.match, prefs));
  const pool = fit.length >= 3 ? fit : all;
  return pickShowcase(pool, locale, 3).map((p) => p.job);
}

/** Five best-paid roles (filtered by the alert when it leaves enough). */
export function topPaidRoles(all: Pick[], prefs: AlertPrefs): DigestJob[] {
  const rank = (list: Pick[]) => [...list].sort((a, b) => b.payTop - a.payTop);
  const fit = all.filter((p) => matchesPrefs(p.match, prefs));
  return rank(fit.length >= 3 ? fit : all).slice(0, 5).map((p) => p.job);
}

export function renderLifecycle(opts: {
  kind: LifecycleKind;
  locale: string;
  jobs: DigestJob[];
  unsubscribeUrl: string;
  manageUrl: string;
  alertSummary?: string;
  median?: { value: string; n: number } | null;
  /** Signed up for the platform entry kit (spec 2026-11-18 §12): the welcome e-mail carries its link first. */
  kit?: boolean;
  /** Day 3, reader without preferences: invite them to set field and country (T4). */
  askPrefs?: boolean;
}) {
  const loc = COPY[opts.locale] ? opts.locale : "en";
  const c = COPY[loc];
  const t = TEXTS[loc];
  const campaign = opts.kind === "welcome" ? "welcome" : "day3";
  const cv = cvBlock(loc, campaign);
  const jobUrl = (slug: string) => utm(absoluteUrl(localizedPath(loc, `jobs/${slug}`)), campaign);
  const mainUrl = opts.kind === "welcome" ? utm(absoluteUrl(localizedPath(loc, "jobs")), campaign) : utm(absoluteUrl(localizedPath(loc, "pay-index")), campaign);
  const privacyUrl = absoluteUrl(localizedPath(loc, "privacy"));
  const subject = opts.kind === "welcome" ? c.welcomeSubject : c.day3Subject;
  const intro = opts.kind === "welcome" ? c.welcomeIntro : c.day3Intro;
  const cta = opts.kind === "welcome" ? c.welcomeCta : c.day3Cta;
  const extra = opts.kind === "day3" && opts.median ? c.day3Median(opts.median.value, opts.median.n) : "";
  const customize = opts.kind === "welcome" ? c.welcomeCustomize : opts.askPrefs ? t.setPrefs : "";
  const customizeUrl = opts.kind === "day3" ? utm(opts.manageUrl, campaign, "set-prefs") : opts.manageUrl;
  const KIT_LINE: Record<string, string> = { en: "Your platform entry kit (PDF)", pt: "O teu kit de entrada nas plataformas (PDF)", es: "Tu kit de entrada en las plataformas (PDF)", fr: "Your platform entry kit (PDF, in English)", de: "Your platform entry kit (PDF, in English)", it: "Your platform entry kit (PDF, in English)", hi: "Your platform entry kit (PDF, in English)" };
  const kitLoc = ["en", "pt", "es"].includes(loc) ? loc : "en";
  const kitHtml = opts.kind === "welcome" && opts.kit ? `<tr><td style="padding:16px 0 4px"><a href="${utm(absoluteUrl(localizedPath(kitLoc, "tools/platform-kit/pdf")), "welcome")}" style="display:inline-block;background:#4f46e5;color:#fff;font-weight:600;font-size:15px;padding:12px 18px;border-radius:10px;text-decoration:none">${esc(KIT_LINE[loc] ?? KIT_LINE.en)} →</a></td></tr>` : "";

  const rows = opts.jobs
    .map(
      (j) => `
      <tr><td style="padding:14px 0;border-bottom:1px solid #e8e8ef">
        <a href="${jobUrl(j.slug)}" style="font-size:16px;font-weight:600;color:#111827;text-decoration:none">${esc(j.title)}</a>
        <div style="margin-top:4px;font-size:13px;color:#6b7280">${esc(j.company)}${j.where ? ` · ${esc(j.where)}` : ""}</div>
        ${j.pay ? `<div style="margin-top:4px;font-size:14px;font-weight:600;color:#4f46e5">${esc(j.pay)}</div>` : ""}
      </td></tr>`,
    )
    .join("");

  const html = `<!doctype html><html lang="${loc}"><body style="margin:0;background:#f4f4f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;padding:28px">
<tr><td style="font-size:22px;font-weight:800;color:#111827;letter-spacing:-0.5px">SOJI</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:#374151">${esc(intro)}</td></tr>
${kitHtml}${extra ? `<tr><td style="padding-top:8px;font-size:14px;line-height:1.6;color:#374151">${esc(extra)}</td></tr>\n` : ""}${opts.alertSummary ? `<tr><td style="padding-top:8px;font-size:13px;color:#6b7280">${esc(t.alertLabel)}: <strong style="color:#374151">${esc(opts.alertSummary)}</strong></td></tr>\n` : ""}<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${rows}</table></td></tr>
<tr><td style="padding-top:22px"><a href="${mainUrl}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:999px">${esc(cta)}</a></td></tr>
${cv.html}${customize ? `<tr><td style="padding-top:16px;font-size:14px;line-height:1.6;color:#374151"><a href="${customizeUrl}" style="color:#4f46e5">${esc(customize)} →</a></td></tr>\n` : ""}<tr><td style="padding-top:22px;font-size:12px;line-height:1.6;color:#6b7280">${esc(t.payNote)}<br>${esc(t.referral)}</td></tr>
<tr><td style="padding-top:18px;font-size:12px;line-height:1.6;color:#9ca3af;border-top:1px solid #e8e8ef">${esc(t.why)}<br>
<a href="${opts.manageUrl}" style="color:#6b7280">${esc(t.manage)}</a> · <a href="${opts.unsubscribeUrl}" style="color:#6b7280">${esc(t.unsubscribe)}</a> · <a href="${privacyUrl}" style="color:#6b7280">${esc(t.privacy)}</a> · info@sojistudio.com</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    intro,
    ...(kitHtml ? [`${KIT_LINE[loc] ?? KIT_LINE.en}: ${utm(absoluteUrl(localizedPath(kitLoc, "tools/platform-kit/pdf")), "welcome")}`] : []),
    ...(extra ? [extra] : []),
    ...(opts.alertSummary ? [`${t.alertLabel}: ${opts.alertSummary}`] : []),
    "",
    ...opts.jobs.map((j) => `- ${j.title} (${j.company})${j.pay ? ` — ${j.pay}` : ""}${j.where ? ` — ${j.where}` : ""}\n  ${jobUrl(j.slug)}`),
    "",
    `${cta}: ${mainUrl}`,
    "",
    cv.text,
    ...(customize ? [`${customize}: ${customizeUrl}`] : []),
    "",
    t.payNote,
    t.referral,
    "",
    t.why,
    `${t.manage}: ${opts.manageUrl}`,
    `${t.unsubscribe}: ${opts.unsubscribeUrl}`,
    `${t.privacy}: ${privacyUrl}`,
    "info@sojistudio.com",
  ].join("\n");

  return { subject, html, text };
}

/** HTML preview for the admin (uses the current open roles and placeholder links). */
export async function previewLifecycle(kind: LifecycleKind, locale: string) {
  const all = await openRoles(locale);
  const jobs = kind === "welcome" ? welcomeRoles(all, NO_PREFS, locale) : topPaidRoles(all, NO_PREFS);
  const idx = kind === "day3" ? await getPayIndex(locale) : null;
  return renderLifecycle({
    kind,
    locale,
    jobs,
    unsubscribeUrl: unsubscribeUrl(locale, "preview"),
    manageUrl: manageUrl(locale, "preview"),
    askPrefs: true,
    median: idx?.overall ? { value: usd(idx.overall.median), n: idx.overall.n } : null,
  });
}

const PER_RUN = 40;
const DAY = 86_400_000;

export type LifecycleSummary = { mode: string; welcome: number; day3: number; failed: number; note?: string };

/** Sends the welcome (right after sign-up) and the day-3 email. Idempotent: the timestamp is written as soon as a send succeeds. */
export async function runLifecycle(now = new Date()): Promise<LifecycleSummary> {
  const mode = getNewsletterMode();
  const summary: LifecycleSummary = { mode, welcome: 0, day3: 0, failed: 0 };
  if (mode === "off") return summary;

  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const sentToday = await prisma.emailLog.count({ where: { kind: { in: ["NEWSLETTER", "WELCOME", "DAY3", "CAMPAIGN"] }, status: "SENT", createdAt: { gte: startOfDay } } });
  let budget = Math.min(PER_RUN, Math.max(0, DAILY_LIMIT - sentToday));
  if (budget === 0) return { ...summary, note: "daily limit reached" };

  const due = {
    welcome: await prisma.newsletterSubscriber.findMany({
      where: { unsubscribedAt: null, welcomeSentAt: null, createdAt: { gte: new Date(now.getTime() - 3 * DAY) } },
      orderBy: { createdAt: "asc" },
      take: budget,
    }),
    day3: await prisma.newsletterSubscriber.findMany({
      where: {
        unsubscribedAt: null,
        welcomeSentAt: { not: null },
        day3SentAt: null,
        createdAt: { lte: new Date(now.getTime() - 3 * DAY), gte: new Date(now.getTime() - 10 * DAY) },
      },
      orderBy: { createdAt: "asc" },
      take: budget,
    }),
  };
  if (mode === "dry-run") return { ...summary, welcome: due.welcome.length, day3: due.day3.length, note: "dry-run: nothing sent" };

  const roles = new Map<string, Pick[]>();
  const rolesFor = async (locale: string) => {
    if (!roles.has(locale)) roles.set(locale, await openRoles(locale));
    return roles.get(locale)!;
  };

  for (const kind of ["welcome", "day3"] as const) {
    for (const sub of due[kind]) {
      if (budget <= 0) return { ...summary, note: "run budget reached" };
      const locale = sub.locale || "en";
      const all = await rolesFor(locale);
      if (all.length === 0) continue;
      const prefs = prefsFromRow(sub);
      const jobs = kind === "welcome" ? welcomeRoles(all, prefs, locale) : topPaidRoles(all, prefs);
      if (jobs.length === 0) continue;
      const token = sub.token ?? randomUUID().replace(/-/g, "");
      if (!sub.token) await prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: { token } });
      const unsub = unsubscribeUrl(locale, token);
      const idx = kind === "day3" ? await getPayIndex(locale) : null;
      const mail = renderLifecycle({
        kind,
        locale,
        jobs,
        unsubscribeUrl: unsub,
        manageUrl: manageUrl(locale, token),
        alertSummary: hasPrefs(prefs) ? alertSummary(prefs, locale) : undefined,
        median: idx?.overall ? { value: usd(idx.overall.median), n: idx.overall.n } : null,
        kit: sub.signupSource?.startsWith("kit") ?? false,
        askPrefs: !hasPrefs(prefs),
      });
      try {
        const { messageId } = await sendViaBrevo({ to: sub.email, subject: mail.subject, html: mail.html, text: mail.text, unsubscribe: unsub, tags: [`lifecycle-${kind}`] });
        await prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: kind === "welcome" ? { welcomeSentAt: now } : { day3SentAt: now } });
        await prisma.emailLog
          .create({ data: { to: sub.email, kind: kind === "welcome" ? "WELCOME" : "DAY3", locale, subject: mail.subject, applicationIds: JSON.stringify({ messageId }), status: "SENT" } })
          .catch((err) => console.error("lifecycle: could not write the email log:", err));
        summary[kind]++;
        budget--;
      } catch (err) {
        summary.failed++;
        const e = err as Error & { status?: number };
        console.error("lifecycle: send failed:", e.message);
        await prisma.emailLog
          .create({ data: { to: sub.email, kind: kind === "welcome" ? "WELCOME" : "DAY3", locale, subject: mail.subject, applicationIds: "{}", status: "FAILED", error: String(e.message).slice(0, 500) } })
          .catch(() => {});
        if (e.status === 401 || e.status === 403 || e.status === 429) return { ...summary, note: `stopped: ${e.message}` };
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  return summary;
}

/** Admin test: send a lifecycle email to one address with the current open roles (no subscriber state touched). */
export async function sendTestLifecycle(to: string, kind: LifecycleKind, locale = "en") {
  const mail = await previewLifecycle(kind, locale);
  const unsub = unsubscribeUrl(locale, "test");
  await sendViaBrevo({ to, subject: `[TEST] ${mail.subject}`, html: mail.html, text: mail.text, unsubscribe: unsub, tags: [`lifecycle-${kind}-test`] });
}
