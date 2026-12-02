import { appDb } from "@/lib/app/db";
import { fmtDate } from "@/lib/app/format";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale, appPath } from "@/lib/app/copy";
import { PLUS_COPY } from "@/lib/app/copy-plus";
import { creditBalance } from "@/lib/app/plus";
import { HumanReviewScreen } from "@/components/app/v2/screens/human-review/human-review-screen";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { cvDisplayLabel } from "@/lib/app/cv-rows";
import { CV_V2_COPY } from "@/lib/app/copy-cv-v2";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: PLUS_COPY[appLocale((await params).locale)].review.title };
}

/** Human review (spec 2026-11-18 §10–11): Pro+ monthly review or a one-off credit. */
export default async function HumanReviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = PLUS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const [s, credits, rows, cvs] = await Promise.all([
    getAppSettings(),
    creditBalance(account.id),
    appDb().humanReview.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, label: true } }),
  ]);
  const can = ent.paid && ((ent.plus && s.plusEnabled) || credits.HUMAN_REVIEW > 0);
  // APP-532 C: Revisão humana v2.
  const fmt = { format: (d: Date) => fmtDate(d, "list", l, { timeZone: account.timezone }) };
  return (
    <HumanReviewScreen
      c={c}
      v={PAGES_C_V2_COPY[l].review}
      can={can}
      cvs={cvs.map((x) => ({ id: x.id, label: cvDisplayLabel(x.label, CV_V2_COPY[l].source.MM_WEEKLY) }))}
      rows={rows.map((x) => ({ id: x.id, kind: x.kind as "CV", date: fmt.format(x.createdAt), via: x.via as "PLUS", status: x.status as "DONE", response: x.response }))}
      billingHref={appPath(l, "/billing")}
    />
  );
}
