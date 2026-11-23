import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { CvWizardFlow, type FlowLabels, type FlowPlan, type FlowScore } from "@/components/cv-wizard-flow";
import { prisma } from "@/lib/prisma";
import { cvMessages, ruleText, fill } from "@/lib/cv/i18n";
import { getCvSettings } from "@/lib/cv/settings";
import { flowV2For, getPaidOffer } from "@/lib/cv/paid";
import { formatEur, DEFAULT_PRICING } from "@/lib/cv/pricing";
import { promoCents } from "@/lib/cv/campaign";
import { parsePrefs } from "@/lib/cv/prefs";
import { getSnapshot } from "@/lib/cv/market/snapshot";
import type { CampaignView } from "@/components/cv-campaign";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { cvRoleSuggestions, parseWizard, type WizardLang } from "@/lib/cv/wizard";
import { CATEGORY_KEY, QUALITY_CATEGORIES, type CvScore } from "@/lib/cv/score";
import { buildReport } from "@/lib/cv/report";
import { localizedPath } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "CV steps", robots: { index: false, follow: false } };

const KEYS: Record<string, string> = { format: "format", structure: "structure", contact: "contact", impact: "impact", language: "language" };

export default async function CvWizardPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const settings = await getCvSettings();
  if (!(await flowV2For(settings))) redirect(localizedPath(locale, `cv-review/r/${token}`));
  const row = /^[a-f0-9]{48}$/.test(token) ? await prisma.cvReview.findUnique({ where: { token } }) : null;
  if (!row || row.status === "PURGED" || !row.extractedText || !row.ruleResult) notFound();
  if (row.paidAt) redirect(localizedPath(locale, `cv-review/r/${token}`));

  const m = cvMessages(row.reportLocale);
  const analysis = row.ruleResult as unknown as CvScore & { cvLanguage: string };
  if (analysis.version < 3) redirect(localizedPath(locale, `cv-review/r/${token}`));
  // The guided flow shows the result itself, so this is where the result is seen (the classic page, /r/, records the same moment).
  if (!row.freeViewedAt) await prisma.cvReview.update({ where: { id: row.id }, data: { freeViewedAt: new Date() } }).catch(() => {});
  const lang = (["en", "pt", "es"].includes(row.reportLocale) ? row.reportLocale : "en") as WizardLang;
  const wizard = parseWizard(row.wizard, lang);
  const meta = (row.extractMeta ?? {}) as { fileType?: "pdf" | "docx" | "text" };
  const report = buildReport({ analysis, text: row.extractedText, fileType: meta.fileType ?? "text", fileName: row.fileName });

  const reasons = analysis.top3
    .map((id) => {
      const f = analysis.findings.find((x) => x.id === id);
      const p = (f?.params ?? {}) as Record<string, string | number>;
      const tx = f ? ruleText(row.reportLocale, id, String(p.missing ?? "")) : null;
      if (!f || !tx) return null;
      return {
        id,
        title: fill(tx.title, p),
        why: tx.why,
        points: analysis.ledger?.find((l) => l.id === id)?.effective ?? 0,
        chip: typeof p.without === "number" && typeof p.total === "number" ? `${p.without}/${p.total}` : undefined,
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  const issues = report.groups.reduce((n, g) => n + g.problems, 0);
  const steps = Math.max(3, Math.min(8, issues + 2));
  const supported = ["en", "pt", "es"].includes(analysis.cvLanguage);
  const score: FlowScore = {
    quality: analysis.score,
    fit: analysis.fit?.score ?? null,
    band: analysis.score >= 85 ? "high" : analysis.score >= 70 ? "mid" : "low",
    reasons,
    more: Math.max(0, issues - reasons.length),
    steps,
    minutes: Math.max(3, Math.round(steps * 1.5)),
    categories: QUALITY_CATEGORIES.map((c) => ({ key: KEYS[CATEGORY_KEY[c]] ?? CATEGORY_KEY[c], score: analysis.categories[c].score, max: analysis.categories[c].max })),
    supported,
  };

  const names = new Intl.DisplayNames([row.reportLocale], { type: "region" });
  const countries = COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, row.reportLocale));
  const structure = wizard.structure;
  const bulletCount = structure?.experience.reduce((n, r) => n + r.bullets.length, 0) ?? 0;
  const contact = [row.email, row.country].filter(Boolean).slice(0, 1).join(" · ");

  // The plans at the end: the same offer as the result page (live state, campaign, recommended plan), each button going to the checkout.
  const paid = await getPaidOffer(row.priceTier);
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  const canBuy = paid.live && !paid.soldOut;
  const canBuy2 = paid.marketLive && canBuy && !!prefs;
  const low = row.priceTier === "LOW";
  const base1 = paid.live ? paid.price.amountCents : DEFAULT_PRICING.tier1[low ? "low" : "standard"];
  const base2 = paid.live ? paid.price2.amountCents : DEFAULT_PRICING.tier2[low ? "low" : "standard"];
  const view = (base: number): CampaignView | undefined => (paid.live && paid.campaign ? { base: formatEur(base, row.reportLocale), promo: formatEur(promoCents(base), row.reportLocale), labels: m.cv.campaign } : undefined);
  const withCode = (v: CampaignView | undefined, price: string) => (v ? m.cv.campaign.withCode.replace("{price}", v.promo) : price);
  const p2 = m.cv.plans2;
  const checkout = localizedPath(locale, `cv-review/r/${token}/checkout`);
  const plans: FlowPlan[] = [
    { level: 1, title: m.cv.tiers.t1.title, price: formatEur(base1, row.reportLocale), campaign: canBuy ? view(base1) : undefined, delivery: p2.delivery1, items: p2.t1Items, status: canBuy ? undefined : p2.soon, ...(canBuy ? { href: checkout, cta: p2.ctaLive.replace("{price}", withCode(view(base1), formatEur(base1, row.reportLocale))) } : { cta: p2.notify }), recommended: true },
    { level: 2, title: m.cv.tiers.t2.title, price: formatEur(base2, row.reportLocale), campaign: canBuy2 ? view(base2) : undefined, delivery: p2.delivery2, base: p2.t2Base, items: p2.t2Plus, status: canBuy2 ? undefined : p2.soon, ...(canBuy2 ? { href: `${checkout}?level=2`, cta: p2.ctaLive2.replace("{price}", withCode(view(base2), formatEur(base2, row.reportLocale))) } : { cta: p2.notify }) },
  ].filter((plan) => plan.level === 1 || canBuy2) as FlowPlan[];

  const f = m.cv.flow;
  const labels: FlowLabels = {
    score: { ...f.score, categories: f.score.categories },
    role: f.role,
    where: f.where,
    template: { ...f.template, names: f.template.names },
    confirm: f.confirm,
    done: f.done,
    paywall: f.paywall,
    fix: f.fix,
    counts: f.counts,
    evidence: m.cv.result.evidence,
    saving: f.saving,
    error: f.error,
  };

  return (
    <Container className="py-10 sm:py-16">
      <CvWizardFlow
        token={token}
        initial={wizard}
        suggestions={cvRoleSuggestions(structure)}
        countries={countries}
        score={score}
        labels={labels}
        resultHref={localizedPath(locale, `cv-review/r/${token}`)}
        contact={contact}
        plans={plans}
        snapshot={await getSnapshot()}
        locale={locale}
        suggestedTemplate={(structure?.experience.length ?? 0) > 4 || bulletCount > 18 ? "compact" : "classic"}
      />
    </Container>
  );
}
