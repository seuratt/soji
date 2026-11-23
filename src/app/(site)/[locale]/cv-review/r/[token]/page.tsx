import type { Metadata } from "next";
import { ProCta } from "@/components/pro/pro-promo";
import { AcademyPromo } from "@/components/academy/academy-promo";
import { setRequestLocale } from "next-intl/server";
import { AlertTriangle, Check, ChevronDown, Minus } from "lucide-react";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { HelpfulBar, ResendButton, ScoreReveal, ScoreTracker, TeaserTracker } from "@/components/cv-result-bits";
import { OfferBar, PlanCard, SideCta, UnlockCta, type OfferLabels, type PlanLabels } from "@/components/cv-offer";
import { CvPrefsForm, PrefsLine } from "@/components/cv-wizard";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { cvMessages, fill, ruleText } from "@/lib/cv/i18n";
import { CATEGORY_KEY, CATEGORY_MAX, recoveredPoints, isFormatCheckEvaluated, type CvScore } from "@/lib/cv/score";
import { toCardData } from "@/lib/job-collections";
import { WEAK, parse, type Category } from "@/lib/cv/rules";
import { buildReport } from "@/lib/cv/report";
import { ReportGroups } from "@/components/cv-report-groups";
import { CvEvidenceCards } from "@/components/cv-evidence-cards";
import { CvRoleSuggestions } from "@/components/cv-role-suggestions";
import { suggestRoles } from "@/lib/cv/role-suggest";
import { rolesForGoal } from "@/lib/cv/constants";
import { evidenceCandidates } from "@/lib/cv/evidence-fix";
import { rewriteBullet, weakestBullet } from "@/lib/cv/teaser";
import { gradeBullets } from "@/lib/cv/bullets";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { WORLDWIDE } from "@/lib/cv/constants";
import { parsePrefs } from "@/lib/cv/prefs";
import { goalShort, matchReasonText, regionName as regionNameOf } from "@/lib/cv/target";
import { sojiMatches, type MatchReason } from "@/lib/cv/match";
import { jobFit } from "@/lib/cv/job-fit";
import { getJobBySlug } from "@/lib/jobs";
import { languageName } from "@/lib/job-facets";
import { redirect } from "next/navigation";
import { getPaidOffer, SCARCITY_SHOW_AT } from "@/lib/cv/paid";
import { confirmCheckoutSession } from "@/lib/cv/mark-paid";
import { DEFAULT_PRICING } from "@/lib/cv/pricing";
import { formatEur } from "@/lib/cv/pricing";
import { promoCents } from "@/lib/cv/campaign";
import type { CampaignView } from "@/components/cv-campaign";
import { localizedPath } from "@/lib/seo";
import { PaidStatus } from "@/components/cv-delivery";
import { JumpLink } from "@/components/cv-report-bits";
import { ProblemsBlock, type ProblemItem, type ProblemLabels, type ProblemLevel } from "@/components/cv-problems";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; token: string }>;

export const metadata: Metadata = { title: "CV result", robots: { index: false, follow: false } };

const BAR_HIDE = ["cv-tiers"];
const EMPTY_OFFER: OfferLabels = { title: "", lead: "", bullets: [], delivery: "", price: "", priceNote: "", priceFor: "", soon: "", soonBadge: "", cta: "", thanks: "", noPromise: "", bar: "", peekLead: "", peekMore: "", recip: "", barCta: "", barDismiss: "" };

type ToFix = { key: string; status: "review" | "missing"; statusLabel: string; short: string; title: string; detail?: string; pts?: number; href?: string; seeFix: string; ptsLabel: string; ptsOne: string };

/** One line still to fix: state in words and icon, points when the score engine gives them, and a link up to its card. */
function ToFixRow({ x }: { x: ToFix }) {
  return (
    <li className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-start gap-2">
        {x.status === "review" ? <AlertTriangle className="mt-1 size-4 shrink-0 text-[color:var(--color-signal)]" aria-hidden /> : <Minus className="mt-1 size-4 shrink-0 text-[color:var(--color-signal)]" aria-hidden />}
        <div className="min-w-0">
          <p className="text-base font-medium text-text">
            {x.title} <span className="text-[13px] font-normal text-text-muted">· {x.statusLabel}</span>
          </p>
          {x.detail && <p className="mt-0.5 text-base text-text">{x.detail}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3 pl-6 sm:pl-0">
        {x.pts !== undefined && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px] font-semibold text-accent-strong">{x.pts === 1 ? x.ptsOne : x.ptsLabel.replace("{n}", String(x.pts))}</span>}
        {x.href && (
          <JumpLink href={x.href} event="cv_report_see_fix" className="inline-flex min-h-11 items-center text-[15px] font-medium text-accent-strong underline-offset-4 hover:underline">
            {x.seeFix}
          </JumpLink>
        )}
      </div>
    </li>
  );
}

function BulletCard({ g, lang, labels }: { g: { text: string; verb: boolean; task: boolean; result: boolean }; lang: string; labels: { colVerb: string; colTask: string; colResult: string; atsOk: string; atsFix: string } }) {
  const chips: [string, boolean][] = [[labels.colVerb, g.verb], [labels.colTask, g.task], [labels.colResult, g.result]];
  return (
    <article className="rounded-2xl bg-white/[0.03] p-4">
      <p lang={lang || undefined} className="text-base text-text">{g.text}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {chips.map(([label, ok]) => (
          <li key={label} className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium ${ok ? "border-accent/40 text-text" : "border-line text-text-muted"}`}>
            {ok ? <Check className="size-3.5 text-accent-strong" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
            {label}
            <span className="sr-only">: {ok ? labels.atsOk : labels.atsFix}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default async function CvResultPage({ params, searchParams }: { params: Params; searchParams: Promise<{ paid?: string; session_id?: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);

  let row = /^[a-f0-9]{48}$/.test(token) ? await prisma.cvReview.findUnique({ where: { token } }) : null;
  // Back from Stripe Checkout: confirm the payment with Stripe now, in case the webhook is late or not set up.
  if (row && !row.paidAt) {
    const back = await searchParams;
    if (back.paid === "1" && back.session_id) {
      await confirmCheckoutSession(back.session_id, token);
      row = await prisma.cvReview.findUnique({ where: { token } });
      // the Stripe session id does not stay in the address bar or the history
      redirect(`${locale === "en" ? "" : `/${locale}`}/cv-review/r/${token}?paid=1`);
    }
  }
  const m = cvMessages(row?.reportLocale ?? locale);
  const r = m.cv.result;

  // The report text follows the language chosen in the form; mark it so screen readers use the right voice.
  const contentLang = row?.reportLocale ?? locale;
  const shell = (children: React.ReactNode) => (
    <Container className="py-14 sm:py-20">
      <div lang={contentLang} className="mx-auto max-w-5xl">
        {children}
      </div>
    </Container>
  );
  const note = (title: string, body?: string, extra?: React.ReactNode) =>
    shell(
      <div className="mx-auto max-w-2xl rounded-2xl border border-surface-border bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-text">{title}</h1>
        {body && <p className="mt-3 text-text-muted">{body}</p>}
        {extra}
      </div>,
    );

  if (!row) return note(r.notFound);
  if (row.status === "PURGED") return note(r.purged);

  if (row.status === "PENDING_VERIFICATION") {
    return note(
      m.cv.sent.title,
      fill(m.cv.sent.body, { email: row.email }),
      <>
        <ResendButton token={row.token} label={m.cv.sent.resend} wait={m.cv.sent.resendWait} sentLabel={m.cv.sent.resent} />
        <p className="mt-4 text-xs text-text-muted">{m.cv.sent.spam}</p>
      </>,
    );
  }

  if (row.paidAt) {
    const sp = await searchParams;
    return shell(<PaidStatus row={row} locale={locale} justPaid={sp.paid === "1"} />);
  }

  const analysis = row.ruleResult as unknown as (CvScore & { cvLanguage: string }) | null;
  if (!analysis) return note(r.notFound);

  if (!row.freeViewedAt) await prisma.cvReview.update({ where: { id: row.id }, data: { freeViewedAt: new Date() } }).catch(() => {});

  const top = analysis.top3.map((id) => ({ id, finding: analysis.findings.find((f) => f.id === id), text: ruleText(row.reportLocale, id, String(analysis.findings.find((f) => f.id === id)?.params?.missing ?? "")) })).filter((x) => x.finding && x.text);
  const regional = analysis.regional
    .filter((id) => !analysis.top3.includes(id))
    .map((id) => ({ id, text: ruleText(row.reportLocale, id) }))
    .filter((x) => x.text);
  const cats = (Object.keys(CATEGORY_MAX) as Category[]).map((c) => ({ key: CATEGORY_KEY[c], ...analysis.categories[c] }));
  // the category that loses the most points; ties go to the lower ratio
  const weakest = [...cats].filter((c) => analysis.version < 3 || c.key !== "remote_fit").sort((a, b) => b.max - b.score - (a.max - a.score) || a.score / a.max - b.score / b.max)[0];
  const flagKeys = analysis.flags.filter((f) => f in r.flags) as (keyof typeof r.flags)[];
  const signalKeys = Object.keys(r.signals) as (keyof typeof r.signals)[];
  const teaser = weakestBullet(row.extractedText);
  // "What we read": the structure the checker found, so a reading problem is seen before the writing is judged.
  const readText = row.extractedText ?? "";
  const readParsed = readText ? parse(readText) : null;
  const readHas = { email: /[\w.+-]+@[\w-]+\.[\w.-]+/.test(readText), phone: /(?:\+|00)?\d[\d\s().-]{7,}\d/.test(readText.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, " ")), links: ((row.originalUrls as string[] | null) ?? []).length > 0 || /linkedin\.com|github\.com|behance\.net/i.test(readText) };
  const detailedLanguage = ["en", "pt", "es"].includes(analysis.cvLanguage);
  const bulletGrades = gradeBullets(detailedLanguage ? row.extractedText : null);
  const limited = analysis.assessment?.extraction === "limited" || analysis.flags.includes("scanned_pdf");
  const partial = limited || !detailedLanguage || analysis.assessment?.impact === "insufficient";
  const worstBullets = [...bulletGrades.rows].sort((a, b) => Number(a.verb) + Number(a.task) + Number(a.result) - (Number(b.verb) + Number(b.task) + Number(b.result)));
  // Points the top 3 problems cost, from the same weights the score uses.
  const gain = recoveredPoints(analysis, analysis.top3);
  const failedIds = new Set(analysis.findings.map((f) => f.id));
  const report = analysis.version >= 3
    ? buildReport({
        analysis: analysis as Parameters<typeof buildReport>[0]["analysis"],
        text: row.extractedText,
        fileType: ((row.extractMeta as { fileType?: "pdf" | "docx" | "text" } | null)?.fileType ?? (row.fileType as "pdf" | "docx" | "text" | null) ?? "text"),
        fileName: row.fileName,
      })
    : null;
  // ATS-friendly formatting checklist: each line passes when none of its rules fired.
  const ATS_CHECKS: [keyof typeof r.full.ats, string[]][] = [
    ["text", ["R-A01"]], ["columns", ["R-A02"]], ["graphics", ["R-A03"]], ["length", ["R-A04"]], ["header", ["R-A05"]], ["chars", ["R-A06"]],
    ["sections", ["R-B01"]], ["order", ["R-B02"]], ["dates", ["R-B03"]], ["contact", ["R-C01"]], ["summary", ["R-B04"]], ["declaration", ["R-C07"]],
  ];
  // Everything that failed and is not already shown above (top 3) or in the regional box, grouped by category.
  const shownIds = new Set([...analysis.top3, ...analysis.regional]);
  const restByCat = (Object.keys(CATEGORY_MAX) as Category[])
    .map((c) => ({
      cat: c,
      items: analysis.findings
        .filter((f) => f.category === c && !shownIds.has(f.id))
        .map((f) => ({ f, text: ruleText(row.reportLocale, f.id, String(f.params?.missing ?? "")) }))
        .filter((x): x is { f: (typeof analysis.findings)[number]; text: NonNullable<ReturnType<typeof ruleText>> } => !!x.text),
    }))
    .filter((g) => g.items.length > 0);

  // Wizard answers (null = skipped) and the SOJI roles that match them, computed live so a closed role never shows.
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  const matches = prefs ? await sojiMatches(prefs, row.targetField, locale, row.extractedText) : [];
  // The role the person came from (and the open check against it): only an open role is shown; a closed or missing one is left out.
  const fitJob = row.targetJobSlug ? await getJobBySlug(row.targetJobSlug, row.reportLocale).catch(() => null) : null;
  const fit = fitJob && fitJob.active ? jobFit({ job: { title: fitJob.enTitle, description: fitJob.translations.find((x) => x.locale === "en")?.description ?? fitJob.translation?.description ?? "", location: fitJob.location, remote: fitJob.remote, categories: fitJob.categories, languages: fitJob.languages }, cvText: row.extractedText ?? "", cvLanguage: analysis.cvLanguage, country: row.country, targetField: row.targetField, prefs }) : null;
  const w = m.cv.wizard;
  const regionName = (code: string) => regionNameOf(code, row.reportLocale);
  const goal = goalShort(m, prefs);
  // Header only repeats what the person chose.
  const headParts = prefs
    ? [goal, prefs.countries.includes(WORLDWIDE) ? w.anywhere : prefs.countries.map(regionName).join(", "), prefs.englishLevel ? `${w.langs.en}: ${w.englishLevels[prefs.englishLevel].toLowerCase()}` : null].filter(Boolean)
    : [];
  const mt = m.cv.matches;
  const reasonText = (rs: MatchReason) => matchReasonText(m, rs, row.reportLocale);
  const countryList = (() => {
    const names = new Intl.DisplayNames([row.reportLocale], { type: "region" });
    return COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, row.reportLocale));
  })();

  // Plans: fixed prices from the server. Until payments are on, no price sits next to a button (designer doc R-01):
  // the paid plans say "Planned price" and offer "Tell me when it's ready" instead. Market Match is not on sale until phase B.
  const paid = await getPaidOffer(row.priceTier);
  const canBuy = paid.live && !!row.extractedText && !paid.soldOut;
  const low = row.priceTier === "LOW";
  const price1 = formatEur(paid.live ? paid.price.amountCents : DEFAULT_PRICING.tier1[low ? "low" : "standard"], row.reportLocale);
  const price2 = formatEur(paid.live ? paid.price2.amountCents : DEFAULT_PRICING.tier2[low ? "low" : "standard"], row.reportLocale);
  // Campaign SOJICV: with it on, each price is shown as the struck base, the price with the code and the condition; a button says "{price} with SOJICV".
  const base1 = paid.live ? paid.price.amountCents : DEFAULT_PRICING.tier1[low ? "low" : "standard"];
  const base2 = paid.live ? paid.price2.amountCents : DEFAULT_PRICING.tier2[low ? "low" : "standard"];
  const campaignOn = paid.live && paid.campaign;
  const cl = m.cv.campaign;
  const view1: CampaignView | undefined = campaignOn ? { base: price1, promo: formatEur(promoCents(base1), row.reportLocale), labels: cl } : undefined;
  const view2: CampaignView | undefined = campaignOn ? { base: price2, promo: formatEur(promoCents(base2), row.reportLocale), labels: cl } : undefined;
  const cta1 = view1 ? fill(cl.withCode, { price: view1.promo }) : price1;
  const cta2 = view2 ? fill(cl.withCode, { price: view2.promo }) : price2;
  const countryName = regionName(row.country);
  const o = m.cv.offer;
  const tt = m.cv.tiers;
  const r2 = m.cv.result2;
  const priceFor = fill(o.priceFor, { country: countryName });
  const notifyDone = fill(r2.notifyDone, { email: row.email });
  const checkoutHref = localizedPath(locale, `cv-review/r/${row.token}/checkout`);
  // Plans (designer note on the plans block): big aligned prices, one recommended plan with its reason taken from the person's
  // own data, a filled button only on that one. Recommendation: few open SOJI roles for the answers (< 5) → Market Match,
  // which also searches outside SOJI; otherwise CV Rebuild. No answers → CV Rebuild.
  const p2 = m.cv.plans2;
  const canBuy2 = paid.marketLive && canBuy && !!prefs;
  const recommended: 1 | 2 = canBuy2 && matches.length < 5 ? 2 : 1;
  const why = recommended === 2 ? p2.why2 : prefs && matches.length > 0 ? fill(p2.why1, { n: matches.length }) : undefined;
  const unavailable = paid.live && !canBuy ? (row.extractedText ? m.cv.paid.offer.soldOut : m.cv.paid.offer.expired) : undefined;
  const plan0: PlanLabels = { title: m.cv.plans.free.title, price: m.cv.plans.free.price, delivery: p2.deliveryFree, items: m.cv.plans.free.items.slice(0, 3), ownLabel: p2.yourPlan };
  const plan1: PlanLabels = {
    title: tt.t1.title,
    price: price1,
    campaign: canBuy ? view1 : undefined,
    priceFor,
    status: canBuy ? undefined : (unavailable ?? p2.soon),
    delivery: p2.delivery1,
    items: p2.t1Items,
    note: canBuy ? [paid.left !== null && paid.left <= SCARCITY_SHOW_AT ? fill(m.cv.paid.offer.left, { n: paid.left }) : null, m.cv.paid.offer.oneTime, paid.delivered ? fill(m.cv.paid.offer.proof, { n: paid.delivered }) : null].filter(Boolean).join(" · ") : undefined,
    why: recommended === 1 ? why : undefined,
    recommendedLabel: p2.recommended,
    ...(canBuy ? { checkoutHref, cta: fill(p2.ctaLive, { price: cta1 }) } : unavailable ? {} : { notify: recommended === 1 ? p2.notifyRec : p2.notify, notifyDone }),
  };
  const plan2: PlanLabels = {
    title: tt.t2.title,
    price: price2,
    campaign: canBuy2 ? view2 : undefined,
    priceFor,
    status: canBuy2 ? undefined : p2.soon,
    delivery: p2.delivery2,
    base: p2.t2Base,
    items: [],
    plus: p2.t2Plus,
    note: p2.t2Note,
    why: recommended === 2 ? why : undefined,
    recommendedLabel: p2.recommended,
    ...(canBuy2 ? { checkoutHref: `${checkoutHref}?level=2`, cta: fill(p2.ctaLive2, { price: cta2 }) } : { notify: recommended === 2 ? p2.notifyRec : p2.notify, notifyDone }),
  };
  const plansSub = !prefs ? p2.subNoPrefs : matches.length === 0 ? p2.subNone : matches.length === 1 ? p2.subOne : fill(p2.subN, { n: matches.length });

  const topic = r.categories[weakest.key as keyof typeof r.categories].toLowerCase();
  const after = teaser ? rewriteBullet(teaser.before, analysis.cvLanguage) : null;

  // Problems ordered by the points they cost (designer note): level from points, the person's own weakest bullet merged into the
  // problem it illustrates (weak opening or missing numbers) instead of a separate card.
  const r3 = m.cv.result3;
  const teaserRule = teaser ? (teaser.weakOpening && top.some((x) => x.id === "R-D02") ? "R-D02" : top.some((x) => x.id === "R-D01") ? "R-D01" : top.some((x) => x.id === "R-D02") ? "R-D02" : null) : null;
  const problemItems: ProblemItem[] = top
    .map(({ id, finding, text }) => {
      const f = finding!;
      const pts = recoveredPoints(analysis, [f.id]);
      const params = (f.params ?? {}) as Record<string, string | number>;
      // a concrete title when the numbers are known ("Your CV has 4 pages. Aim for 1–2.")
      const variant = id === "R-A04" ? (Number(params.pages) >= 3 ? "long" : Number(params.words) < 250 ? "short" : undefined) : undefined;
      const tx = (variant && ruleText(row.reportLocale, id, variant)) || text!;
      const chip = typeof params.without === "number" && typeof params.total === "number" ? fill(r3.chip, { n: params.without, total: params.total }) : undefined;
      const mine = teaser && id === teaserRule;
      return {
        id,
        level: (f.severity === "critical" ? "critical" : f.severity === "warning" ? "important" : "suggestion") as ProblemLevel,
        pts,
        // the person's own opening, quoted, when this card shows their bullet ("A bullet starts with “Responsible for”")
        title: mine && id === "R-D02" && WEAK.exec(teaser.before) ? fill(r3.weakTitle, { phrase: WEAK.exec(teaser.before)![0].replace(/^./, (c) => c.toUpperCase()) }) : fill(tx.title, params),
        why: tx.why,
        fix: tx.fix,
        chip,
        example: text!.example,
        ...(mine
          ? {
              before: teaser.before,
              beforeLang: analysis.cvLanguage,
              beforeNotes: [teaser.noNumber ? r.noNumber : null, teaser.weakOpening ? r.weakOpening : null].filter(Boolean).join(" · "),
              after: after ?? undefined,
            }
          : {}),
      };
    })
    .sort((x, y) => y.pts - x.pts);
  // only the first card keeps the generic example, and only if no card shows the person's own bullet
  const hasMine = problemItems.some((x) => x.before);
  problemItems.forEach((x, i) => {
    if (hasMine || i > 0) x.example = undefined;
  });
  const recovery: Record<string, number> = {};
  for (let mask = 0; mask < 2 ** problemItems.length; mask++) {
    const ids = problemItems.filter((_, i) => mask & (1 << i)).map((x) => x.id);
    recovery[ids.sort().join("|")] = recoveredPoints(analysis, ids);
  }
  const problemLabels: ProblemLabels = {
    title: r3.title,
    sub: problemItems.length === 1 ? r3.subOne : r3.sub,
    pts: r3.pts,
    ptsOne: r3.ptsOne,
    levels: r3.levels,
    done: r3.done,
    undo: r3.undo,
    doneTag: r3.doneTag,
    preview: r3.preview,
    copy: r3.copy,
    copied: r3.copied,
    instruction: r3.instruction,
    exitTitle: r3.exitTitle,
    exitBody: r3.exitBody,
    missing: r3.missing,
    fixLabel: r.fix,
    before: r.before,
    after: r.after,
    exampleLabel: r.exampleLabel,
    locked: `${r.locked}. ${r.afterHint}`,
  };

  // Full report data: everything still to fix (failed format checks, missing signals, other findings), each with its points
  // when the score engine gives it some, and a link up to its problem card when it has one.
  const rp = m.cv.report2;
  const ptsOf = (id: string) => {
    const f = analysis.findings.find((x) => x.id === id);
    const points = f && !f.advisory ? recoveredPoints(analysis, [id]) : 0;
    return points || undefined;
  };
  const anchorOf = (id: string) => {
    const i = problemItems.findIndex((x) => x.id === id);
    return i < 0 ? undefined : i === 0 ? "#cv-problem-1" : `#cv-fix-${id}`;
  };
  const SIGNAL_RULE: Record<string, string> = { remote: "R-E01", expert: "R-E02", ai: "R-E03", english: "R-E04", availability: "R-E05", samples: "R-E06" };
  const concreteTitle = (id: string) => {
    const f = analysis.findings.find((x) => x.id === id);
    const params = (f?.params ?? {}) as Record<string, string | number>;
    const variant = id === "R-A04" ? (Number(params.pages) >= 3 ? "long" : Number(params.words) < 250 ? "short" : undefined) : undefined;
    const tx = (variant && ruleText(row.reportLocale, id, variant)) || ruleText(row.reportLocale, id, String(params.missing ?? ""));
    return tx ? { title: fill(tx.title, params), detail: tx.fix } : null;
  };
  const toFixRaw: ToFix[] = [];
  const seen = new Set<string>();
  for (const [key, ids] of ATS_CHECKS) {
    const id = ids.find((i) => failedIds.has(i));
    if (!id) continue;
    seen.add(id);
    const ct = concreteTitle(id);
    toFixRaw.push({ key: `ats-${key}`, status: "review", statusLabel: rp.status.review, short: r.full.ats[key], title: ct?.title ?? r.full.ats[key], detail: anchorOf(id) ? undefined : ct?.detail, pts: ptsOf(id), href: anchorOf(id), seeFix: rp.seeFix, ptsLabel: r3.pts, ptsOne: r3.ptsOne });
  }
  for (const k of signalKeys) {
    if (analysis.signals[k]) continue;
    const id = SIGNAL_RULE[k];
    if (id) seen.add(id);
    const ct = id && failedIds.has(id) ? concreteTitle(id) : null;
    const samples = k === "samples";
    toFixRaw.push({
      key: `sig-${k}`,
      status: "missing",
      statusLabel: rp.status.missing,
      short: r.signals[k],
      title: samples ? rp.samplesTitle : (ct?.title ?? fill(rp.signalMissing, { signal: r.signals[k] })),
      detail: id && anchorOf(id) ? undefined : samples ? rp.samplesDetail : ct?.detail,
      pts: id ? ptsOf(id) : undefined,
      href: id ? anchorOf(id) : undefined,
      seeFix: rp.seeFix,
      ptsLabel: r3.pts,
      ptsOne: r3.ptsOne,
    });
  }
  for (const g of restByCat)
    for (const { f, text } of g.items) {
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      toFixRaw.push({ key: `rule-${f.id}`, status: "review", statusLabel: rp.status.review, short: text.title, title: fill(text.title, (f.params ?? {}) as Record<string, string | number>), detail: anchorOf(f.id) ? undefined : text.fix, pts: ptsOf(f.id), href: anchorOf(f.id), seeFix: rp.seeFix, ptsLabel: r3.pts, ptsOne: r3.ptsOne });
    }
  // biggest impact first
  const toFix = toFixRaw.sort((x, y) => (y.pts ?? 0) - (x.pts ?? 0));
  const evaluatedFormatChecks = ATS_CHECKS.filter(([key]) => isFormatCheckEvaluated(key, analysis));
  const atsOk = evaluatedFormatChecks.filter(([, ids]) => !ids.some((i) => failedIds.has(i))).length;
  const signalsOk = signalKeys.filter((k) => analysis.signals[k]).length;
  const completeBullets = bulletGrades.complete;
  const totalChecks = evaluatedFormatChecks.length + signalKeys.length;
  const okCount = atsOk + signalsOk;
  const needWork = worstBullets.filter((g) => !(g.verb && g.task && g.result));

  const initialAnswers = prefs
    ? { goal: prefs.goal, roleTypes: prefs.roleTypes, countries: prefs.countries, languages: prefs.languages, englishLevel: prefs.englishLevel ?? "", hoursBand: prefs.hoursBand ?? "", jobTypes: prefs.jobTypes, platformExperience: prefs.platformExperience ?? "", payFloorBand: prefs.payFloorBand ?? "" }
    : {};

  return shell(
    <>
      <ScoreTracker score={analysis.score} />
      {paid.live && paid.testMode && (
        <p role="status" className="mb-6 rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-[15px] text-text">
          Stripe test mode: only you (signed in as admin) see the buy buttons. Pay with card 4242 4242 4242 4242, any future date, any CVC. Nothing is charged.
        </p>
      )}
      {/* Part 1: diagnosis → the 3 fixes in a row → the gain → the person's own bullet → the best role. One side action on desktop. */}
      <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-10">
        <div className="min-w-0">
          <div id="cv-score-head">
            <div className="flex items-center gap-5">
              <ScoreReveal celebrate={!partial} score={analysis.score} size={120} label={`${analysis.score}${r.outOf}`} />
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">{fill(r2.h1Score, { n: analysis.score })}</h1>
                <p className="mt-1 text-[15px] text-text-muted">{m.cv.subtitle}</p>
                {report && (
                  <p className="mt-2 text-[15px] text-text">
                    {r.report.fitTitle}: {analysis.fit?.score != null ? <span className="font-semibold">{fill(r.report.groupScore, { score: analysis.fit.score, max: 100 })}</span> : <span className="text-text-muted">{r.assessment.notEvaluated}</span>}
                  </p>
                )}
              </div>
            </div>
            {headParts.length > 0 && <PrefsLine text={fill(w.target, { target: headParts.join(" · ").replace(/^./, (c) => c.toLocaleUpperCase(row.reportLocale)) })} token={row.token} countries={countryList} initial={initialAnswers} />}
            {prefs && prefs.roleTypes.length < 3 && (() => {
              const suggested = suggestRoles(row.extractedText, prefs.roleTypes, rolesForGoal(prefs.goal));
              return suggested.length > 0 ? <CvRoleSuggestions token={row.token} roles={suggested.map((id) => ({ id, label: w.roles[id] }))} labels={r.roleSuggest} /> : null;
            })()}
            <p className="mt-4 text-lg font-medium text-text">{fill(r.verdict, { topic })}</p>
            <p className="mt-1 text-base text-text-muted">{partial ? r.assessment.partial : analysis.score >= 85 ? r.band.high : analysis.score >= 70 ? r.band.mid : r.band.low}</p>
          </div>

          <section aria-labelledby="assessment-title" className="mt-5 rounded-2xl border border-line p-4 text-[15px] text-text-muted">
            <h2 id="assessment-title" className="font-semibold text-text">{r.assessment.title}</h2>
            <p className="mt-2">{fill(r.assessment.version, { version: analysis.version })}</p>
            {analysis.version < 2 && <p className="mt-2">{r.assessment.legacy}</p>}
            <p className="mt-2">{r.assessment.basic}</p>
            {limited && <p className="mt-2">{r.assessment.limited}</p>}
            {analysis.assessment?.fileType === "text" && <p className="mt-2">{r.assessment.textOnly}</p>}
            {analysis.assessment?.fileType === "docx" && <p className="mt-2">{r.assessment.estimated}</p>}
            {analysis.assessment?.impact === "insufficient" && <p className="mt-2">{r.assessment.insufficient}</p>}
            {!detailedLanguage && <p className="mt-2">{r.assessment.unsupported}</p>}
            {bulletGrades.total > 0 && <p className="mt-2">{fill(r.assessment.evidence, {
              outcome: bulletGrades.rows.filter((g) => g.evidence === "outcome").length,
              scope: bulletGrades.rows.filter((g) => g.evidence === "scope").length,
              qualitative: bulletGrades.rows.filter((g) => g.evidence === "qualitative").length,
            })}</p>}
          </section>

          {flagKeys.map((f) => (
            <p key={f} role="status" className="mt-4 flex items-start gap-2 rounded-2xl bg-white/[0.04] p-3 text-base text-text">
              <AlertTriangle className="mt-1 size-4 shrink-0 text-text-muted" aria-hidden />
              {r.flags[f]}
            </p>
          ))}

          <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {cats.map((c) => (
              <li key={c.key}>
                <div className="flex items-start justify-between gap-3 text-[15px]">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text">
                    {r.categories[c.key as keyof typeof r.categories]}
                    {c.key === weakest.key && <span className="whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 text-[13px] font-semibold text-accent-strong">{r.weakest}</span>}
                  </span>
                  <span className="text-text-muted">
                    {(c.key === "impact" && (analysis.assessment?.impact === "insufficient" || !detailedLanguage)) || (c.key === "language" && !detailedLanguage) || (c.key === "remote_fit" && analysis.version >= 3 && analysis.fit?.score == null) ? r.assessment.notEvaluated : `${c.score}/${c.max}`}
                  </span>
                </div>
                <div aria-hidden className="mt-1.5 h-2 rounded-full bg-line">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(c.key === "impact" && (analysis.assessment?.impact === "insufficient" || !detailedLanguage)) || (c.key === "language" && !detailedLanguage) || (c.key === "remote_fit" && analysis.version >= 3 && analysis.fit?.score == null) ? 0 : (c.score / c.max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>

          <UnlockCta token={row.token} label={r2.unlock} sub={canBuy ? tt.t1.title : undefined} href="#cv-tiers" secondary={r2.onlyProblems} secondaryHref="#cv-problems" />

          {fit && fitJob && (() => {
            const jf = m.cv.jobFit;
            const langs = fit.language.codes.map((c) => languageName(c, row.reportLocale)).join(", ");
            const lines = [
              fit.country.state === "open" ? fill(jf.countryOpen, { country: regionName(row.country) }) : fit.country.state === "closed" ? fill(jf.countryClosed, { country: regionName(row.country) }) : jf.countryUnknown,
              fit.language.state === "none" ? jf.langNone : fill(fit.language.state === "ok" ? jf.langOk : fit.language.state === "missing" ? jf.langMissing : jf.langCheck, { langs }),
              fit.field.state === "ok" ? jf.fieldOk : fit.field.state === "other" ? jf.fieldOther : null,
              fit.role.state === "close" ? jf.roleClose : fit.role.state === "different" ? jf.roleDifferent : null,
            ].filter((x): x is string => !!x);
            return (
              <section id="cv-job-fit" aria-labelledby="job-fit-title" className="mt-10 rounded-3xl bg-surface p-5 sm:p-6">
                <h2 id="job-fit-title" className="text-lg font-semibold text-text">{fill(jf.title, { title: fitJob.translation?.title ?? fitJob.enTitle })}</h2>
                <p className="mt-1 text-sm text-text-muted">{jf.note}</p>
                <ul className="mt-4 space-y-2 text-base text-text">
                  {lines.map((x) => <li key={x}>{x}</li>)}
                  {fit.terms && fit.terms.present.length > 0 && <li>{fill(jf.termsPresent, { list: fit.terms.present.join(", ") })}</li>}
                  {fit.terms && fit.terms.missing.length > 0 && <li>{fill(jf.termsMissing, { list: fit.terms.missing.join(", ") })}</li>}
                </ul>
                {fit.terms && fit.terms.missing.length > 0 && <p className="mt-3 text-sm text-text-muted">{jf.termsNote}</p>}
              </section>
            );
          })()}

          {problemItems.length > 0 && (
            <ProblemsBlock
              token={row.token}
              score={analysis.score}
              gain={gain}
              recovered={recovery}
              items={problemItems}
              labels={problemLabels}
              exit={canBuy ? { href: "#cv-tiers", cta: r2.seePacks } : { cta: "", notify: r2.notify, notifyDone }}
            />
          )}

          {/* The weakest bullet is shown inside its problem; only when no listed problem is about it does it get its own card. */}
          {teaser && !hasMine && (
            <section id="cv-teaser" aria-labelledby="teaser-title" className="mt-10 rounded-3xl bg-surface p-5 sm:p-6">
              <TeaserTracker hasBullet />
              <h2 id="teaser-title" className="text-lg font-semibold text-text">
                {r.teaserTitle} <span className="text-[13px] font-normal text-text-muted">· {r.teaserFrom}</span>
              </h2>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">{r.before}</p>
                  <p lang={analysis.cvLanguage || undefined} className="mt-1 rounded-xl bg-white/[0.04] p-3 text-base text-text">{teaser.before}</p>
                </div>
                <div>
                  <p className="text-[13px] font-semibold uppercase tracking-wide text-accent-strong">{r.after}</p>
                  <p lang="en" className="mt-1 rounded-xl border border-accent/40 bg-accent-soft p-3 text-base text-text">{after ?? `${r.locked}. ${r.afterHint}`}</p>
                </div>
              </div>
            </section>
          )}
          {hasMine && <TeaserTracker hasBullet />}

          {/* The best matching SOJI role, with a clear way to open it (R-06). Skipped the questions: an invitation instead. */}
          {prefs ? (
            <section id="cv-matches" aria-labelledby="matches-title" className="mt-10">
              <h2 id="matches-title" className="font-display text-2xl font-semibold text-text">{mt.title}</h2>
              <p className="mt-1 text-base text-text">{matches.length === 0 ? mt.none : matches.length === 1 ? mt.countOne : fill(mt.count, { n: matches.length })}</p>
              {matches[0] && (
                <div className="mt-4 max-w-md">
                  <JobCard job={toCardData(matches[0].job)} />
                  <p className="mt-2 text-[15px] text-text-muted">
                    <span className="font-medium text-text">{mt.fits}:</span> {reasonText(matches[0].reason)}
                  </p>
                  <Link href={`/jobs/${matches[0].job.slug}`} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-accent-button px-5 text-base font-semibold text-white hover:opacity-90">
                    {r2.viewJob} →
                  </Link>
                  {matches.length > 1 && <p className="mt-3 text-[15px] text-text-muted">{mt.shownOne}</p>}
                </div>
              )}
              <p className="mt-3 text-[13px] text-text-muted">
                {mt.public}{" "}
                <Link href="/jobs" className="inline-flex min-h-11 items-center underline hover:text-text">
                  {mt.browse}
                </Link>
              </p>
            </section>
          ) : (
            <CvPrefsForm token={row.token} countries={countryList} />
          )}
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-24">
            {canBuy ? (
              <SideCta token={row.token} title={tt.t1.title} body={plan1.items[0]} href="#cv-tiers" cta={r2.seePacks} />
            ) : (
              <SideCta token={row.token} title={r2.soonSide} body={r2.soonSideBody} notify={r2.notify} notifyDone={notifyDone} />
            )}
          </div>
        </div>
      </div>

      {/* Continue the free diagnosis before presenting the final delivery choices. */}
      {report && detailedLanguage && analysis.findings.some((f) => f.id === "R-D01" && !f.advisory) && (() => {
        const bullets = evidenceCandidates(row.extractedText, 3);
        const without = Number((analysis.findings.find((f) => f.id === "R-D01")?.params as { without?: number } | undefined)?.without ?? bullets.length);
        return bullets.length > 0 ? <CvEvidenceCards token={row.token} bullets={bullets} remaining={Math.max(0, without - bullets.length)} labels={r.evidence} ctaHref="#cv-tiers" /> : null;
      })()}
      {report && <ReportGroups report={report} labels={r.report} locale={row.reportLocale} />}

      {/* Part 3: the full report (designer note): what is left to fix first, what is fine folded into one line per block. */}
      {(!report || bulletGrades.total > 0) && (
      <details className="group mt-16 rounded-3xl bg-surface">
        <summary className="flex min-h-14 cursor-pointer list-none items-start justify-between gap-4 p-5 marker:hidden sm:p-6">
          <span className="min-w-0">
            <span className="font-display block text-2xl font-semibold text-text">{report ? rp.bulletsSection : r2.fullReport}</span>
            {!report && <span className="mt-1 block text-[15px] text-text">{toFix.length ? fill(rp.summary, { ok: okCount, total: totalChecks, n: toFix.length }) : fill(rp.summaryAll, { total: totalChecks })}</span>}
            {!report && toFix.length > 0 && (
              <span className="mt-3 flex flex-wrap gap-2">
                {toFix.slice(0, 3).map((x) => (
                  <span key={x.key} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-[13px] text-text">
                    <span aria-hidden>{x.status === "review" ? "⚠" : "—"}</span>
                    <span className="truncate">{x.title}</span>
                  </span>
                ))}
                {toFix.length > 3 && <span className="inline-flex items-center px-1 text-[13px] text-text-muted">+{toFix.length - 3}</span>}
              </span>
            )}
          </span>
          <ChevronDown className="mt-2 size-5 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-10 px-5 pb-8 sm:px-6">
          {!report && toFix.length > 0 && (
            <section aria-labelledby="tofix-title">
              <h2 id="tofix-title" className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">{fill(rp.toFix, { n: toFix.length })}</h2>
              <ul className="mt-3 divide-y divide-line">
                {toFix.slice(0, 3).map((x) => <ToFixRow key={x.key} x={x} />)}
              </ul>
              {toFix.length > 3 && (
                <details className="mt-1">
                  <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-medium text-accent-strong">{fill(rp.more, { n: toFix.length - 3 })}</summary>
                  <ul className="divide-y divide-line">
                    {toFix.slice(3).map((x) => <ToFixRow key={x.key} x={x} />)}
                  </ul>
                </details>
              )}
            </section>
          )}

          {bulletGrades.total > 0 && (
            <section aria-labelledby="bullets-title">
              <h2 id="bullets-title" className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">
                {needWork.length === 0 ? fill(rp.bulletsAllGood, { n: bulletGrades.total }) : needWork.length === 1 ? rp.bulletsToFixOne : fill(rp.bulletsToFix, { n: needWork.length })}
              </h2>
              {needWork.length > 0 && (
                <div className="mt-3 space-y-3">
                  {needWork.slice(0, 5).map((g, i) => (
                    <BulletCard key={i} g={g} lang={analysis.cvLanguage} labels={r.full} />
                  ))}
                  {needWork.length > 5 && (
                    <details>
                      <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-medium text-accent-strong">{fill(rp.more, { n: needWork.length - 5 })}</summary>
                      <div className="space-y-3 pt-2">
                        {needWork.slice(5).map((g, i) => (
                          <BulletCard key={i} g={g} lang={analysis.cvLanguage} labels={r.full} />
                        ))}
                      </div>
                    </details>
                  )}
                  {completeBullets > 0 && <p className="text-base text-text">{completeBullets === 1 ? rp.bulletsOthersOne : fill(rp.bulletsOthers, { n: completeBullets })}</p>}
                  <div className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-base text-text">
                      <span className="font-semibold">{rp.sellTitle}</span> {rp.sellBody}
                    </p>
                    {canBuy ? (
                      <JumpLink href="#cv-tiers" event="cv_report_to_plans" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-accent-button px-5 text-[15px] font-semibold text-white hover:opacity-90">
                        {rp.sellCta}
                      </JumpLink>
                    ) : (
                      <JumpLink href="#cv-tiers" event="cv_report_to_plans" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-accent-strong px-5 text-[15px] font-semibold text-accent-strong hover:bg-white/[0.06]">
                        {rp.sellCta}
                      </JumpLink>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {!report && regional.length > 0 && (
            <section aria-labelledby="regional-title">
              <h2 id="regional-title" className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{r.regionTitle}</h2>
              <p className="mt-2 text-base text-text">{r.regionBody}</p>
              <ul className="mt-2 space-y-1.5 text-base text-text">
                {regional.map((x) => (
                  <li key={x.id}><span className="font-medium">{x.text!.title}</span><p className="text-text-muted">{x.text!.fix}</p></li>
                ))}
              </ul>
            </section>
          )}

          {!report && (
          <section aria-labelledby="good-title">
            <h2 id="good-title" className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">{fill(rp.good, { n: okCount })}</h2>
            <ul className="mt-3 space-y-1.5 text-base text-text">
              <li className="flex items-center gap-2"><Check className="size-4 text-accent-strong" aria-hidden />{fill(rp.groupAts, { ok: atsOk, total: evaluatedFormatChecks.length })}</li>
              <li className="flex items-center gap-2"><Check className="size-4 text-accent-strong" aria-hidden />{fill(rp.groupSignals, { ok: signalsOk, total: signalKeys.length })}</li>
              {bulletGrades.total > 0 && <li className="flex items-center gap-2"><Check className="size-4 text-accent-strong" aria-hidden />{fill(rp.groupBullets, { ok: completeBullets, total: bulletGrades.total })}</li>}
            </ul>
            <details className="mt-2">
              <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-medium text-accent-strong">{rp.seeAll}</summary>
              <div className="grid gap-x-8 gap-y-6 pt-2 sm:grid-cols-2">
                <div>
                  <h3 className="text-base font-semibold text-text">{r.full.atsTitle}</h3>
                  <p className="mt-1 text-[13px] text-text-muted">{r.full.atsIntro}</p>
                  <ul className="mt-2 space-y-1.5">
                    {ATS_CHECKS.map(([key, ids]) => {
                      const evaluated = isFormatCheckEvaluated(key, analysis);
                      const bad = ids.some((i) => failedIds.has(i));
                      return (
                        <li key={key} className="flex items-start gap-2 text-base text-text">
                          {bad ? <AlertTriangle className="mt-1 size-4 shrink-0 text-[color:var(--color-signal)]" aria-hidden /> : !evaluated ? <Minus className="mt-1 size-4 shrink-0 text-text-muted" aria-hidden /> : <Check className="mt-1 size-4 shrink-0 text-accent-strong" aria-hidden />}
                          <span>
                            {r.full.ats[key]} <span className="text-[13px] text-text-muted">· {bad ? rp.status.review : !evaluated ? r.assessment.notEvaluated : rp.status.ok}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-text">{r.signalsTitle}</h3>
                  <ul className="mt-2 space-y-1.5">
                    {signalKeys.map((k) => {
                      const on = analysis.signals[k];
                      return (
                        <li key={k} className="flex items-start gap-2 text-base text-text">
                          {on ? <Check className="mt-1 size-4 shrink-0 text-accent-strong" aria-hidden /> : <Minus className="mt-1 size-4 shrink-0 text-[color:var(--color-signal)]" aria-hidden />}
                          <span>
                            {r.signals[k]} <span className="text-[13px] text-text-muted">· {on ? rp.status.ok : rp.status.missing}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </details>
          </section>
          )}
        </div>
      </details>
      )}


      {readParsed && (
        <section aria-labelledby="read-title" className="mt-10 rounded-3xl bg-surface p-5 sm:p-6">
          <h2 id="read-title" className="font-display text-2xl font-semibold text-text">{r.read.title}</h2>
          <p className="mt-1 text-[15px] text-text-muted">{r.read.intro}</p>
          {limited && <p role="note" className="mt-3 text-[15px] text-text">{r.read.limited}</p>}
          <dl className="mt-4 grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-3">
            <div><dt className="text-text-muted">{r.read.pages}</dt><dd className="font-semibold text-text">{(row.extractMeta as { pages?: number } | null)?.pages ?? "-"}</dd></div>
            <div><dt className="text-text-muted">{r.read.words}</dt><dd className="font-semibold text-text">{readParsed.words}</dd></div>
            <div><dt className="text-text-muted">{r.read.bullets}</dt><dd className="font-semibold text-text">{readParsed.bullets.length}</dd></div>
          </dl>
          <p className="mt-4 text-[15px] font-medium text-text">{r.read.sectionsFound}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {(Object.keys(readParsed.sections) as (keyof typeof r.read.sections)[]).length === 0 ? (
              <li className="text-[15px] text-text-muted">{r.read.sectionsNone}</li>
            ) : (
              (Object.keys(readParsed.sections) as (keyof typeof r.read.sections)[]).map((k) => (
                <li key={k} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-sm text-text"><Check className="size-3.5 text-accent-strong" aria-hidden />{r.read.sections[k]}</li>
              ))
            )}
          </ul>
          <p className="mt-4 text-[15px] font-medium text-text">{r.read.contactFound}</p>
          <ul className="mt-1 flex flex-wrap gap-2 text-sm">
            {(["email", "phone", "links"] as const).map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-text">
                {readHas[k] ? <Check className="size-3.5 text-accent-strong" aria-hidden /> : <Minus className="size-3.5 text-text-muted" aria-hidden />}
                {r.read[k]} · <span className="text-text-muted">{readHas[k] ? r.read.yes : r.read.no}</span>
              </li>
            ))}
          </ul>
          <details className="mt-4">
            <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-medium text-accent-strong">{r.read.seeText}</summary>
            <p className="text-[13px] text-text-muted">{r.read.textNote}</p>
            <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-white/[0.04] p-3 text-xs text-text">{readText.slice(0, 8000)}</pre>
          </details>
        </section>
      )}

      <section aria-labelledby="included-title" className="mt-6 rounded-3xl border border-surface-border p-5 sm:p-6">
        <h2 id="included-title" className="font-display text-2xl font-semibold text-text">{r.included.title}</h2>
        <p className="mt-1 text-[15px] text-text-muted">{r.included.intro}</p>
        <ul className="mt-3 space-y-2">
          {r.included.items.map((t) => (
            <li key={t} className="flex gap-2 text-[15px] text-text"><Check className="mt-1 size-4 shrink-0 text-accent-strong" aria-hidden />{t}</li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-text-muted">{r.included.note}</p>
      </section>

      {/* Prices and checkout actions appear only after the free diagnosis and report. */}
      <section id="cv-tiers" aria-labelledby="tiers-title" className="mt-16 scroll-mt-24">
        <h2 id="tiers-title" className="font-display text-3xl font-semibold text-text">{p2.title}</h2>
        <p className="mt-1 text-base text-text">{plansSub}</p>
        {/* Only available paid products participate in the comparison. */}
        <div className={`mt-8 grid gap-4 lg:gap-x-4 lg:gap-y-0 ${canBuy2 ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
          <PlanCard token={row.token} tier={0} labels={plan0} recommended={false} position={1} className="order-last lg:order-none" />
          <PlanCard token={row.token} tier={1} labels={plan1} recommended={recommended === 1} position={2} className={recommended === 1 ? "order-first lg:order-none" : ""} />
          {canBuy2 && <PlanCard token={row.token} tier={2} labels={plan2} recommended={recommended === 2} position={3} className={recommended === 2 ? "order-first lg:order-none" : ""} />}
        </div>
        <p className="mt-6 text-[15px] text-text-muted">
          <Link href="/cv-review/refund" className="font-medium text-text underline-offset-4 hover:underline">
            {p2.refundLine}
          </Link>{" "}
          · {p2.noPromise}
        </p>
      </section>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <HelpfulBar token={row.token} q={r.helpfulQ} yes={r.helpfulYes} no={r.helpfulNo} thanks={r.helpfulThanks} />
        <Link href={`/cv-review/delete/${row.token}`} className="inline-flex min-h-11 items-center text-[15px] text-text-muted underline hover:text-text">
          {r.deleteNow}
        </Link>
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-text-muted">{m.cv.disclosure}</p>
      <div className="mt-8"><AcademyPromo variant="cv" locale={row.reportLocale} src="cv-result" /></div>
      <div className="mt-6"><ProCta locale={row.reportLocale} kind="cv" /></div>

      {/* Mobile bar: the same one action as the side card, shown after the person's bullet, hidden while the plans are on screen (R-04). */}
      <OfferBar
        labels={{ ...EMPTY_OFFER, title: canBuy ? tt.t1.title : r2.soonSide, bar: fill(p2.bar, { plan: recommended === 2 ? tt.t2.title : tt.t1.title }), barCta: r2.seePacks, barDismiss: o.barDismiss, checkoutHref: canBuy ? checkoutHref : undefined }}
        seenId={teaser ? "cv-teaser" : "cv-problem-1"}
        hideIds={BAR_HIDE}
        href="#cv-tiers"
      />
    </>,
  );
}
