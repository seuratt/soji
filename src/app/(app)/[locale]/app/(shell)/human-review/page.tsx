import { appDb } from "@/lib/app/db";
import { fmtDate } from "@/lib/app/format";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale, appPath } from "@/lib/app/copy";
import { PLUS_COPY } from "@/lib/app/copy-plus";
import { creditBalance } from "@/lib/app/plus";
import { CardShell } from "@/components/app/card-shell";
import { Pill } from "@/components/app/states";
import { HumanReviewForm } from "@/components/app/human-review-form";
import Link from "next/link";
import { HumanReviewScreen } from "@/components/app/v2/screens/human-review/human-review-screen";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { cvDisplayLabel } from "@/lib/app/cv-rows";
import { CV_V2_COPY } from "@/lib/app/copy-cv-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: PLUS_COPY[appLocale((await params).locale)].review.title };
}

/** Human review (spec 2026-11-18 §10–11): Pro+ monthly review or a one-off credit. */
export default async function HumanReviewPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = PLUS_COPY[l];
  const r = c.review;
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const [s, credits, rows, cvs] = await Promise.all([
    getAppSettings(),
    creditBalance(account.id),
    appDb().humanReview.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, label: true } }),
  ]);
  const can = ent.paid && ((ent.plus && s.plusEnabled) || credits.HUMAN_REVIEW > 0);
  const dateFmt = new Intl.DateTimeFormat(l === "pt" ? "pt-PT" : l, { day: "numeric", month: "short" });
  // APP-532 C: Revisão humana v2 for v2 accounts (V2_PAGES.humanReview; development: `?v2ready=humanReview`). Same data and action.
  if ((await currentUiVersion()) === "v2" && pageReady("humanReview", toSearchParams(await searchParams))) {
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
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{r.title}</h1>
        <p className="text-muted-foreground">{r.intro}</p>
      </div>
      {can ? (
        <CardShell title={r.send}>
          <HumanReviewForm c={c} cvs={cvs} />
        </CardShell>
      ) : (
        <p className="rounded-xl border border-dashed bg-card px-5 py-6 text-sm text-muted-foreground">
          {r.unavailable}{" "}
          <Link href={appPath(l, "/billing")} className="text-brand underline underline-offset-4">
            {c.extras}
          </Link>
        </p>
      )}
      <CardShell title={r.mine} bodyClassName="p-0">
        {rows.length ? (
          <ul className="divide-y">
            {rows.map((x) => (
              <li key={x.id} className="grid gap-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {x.kind === "CV" ? r.cv : r.application} · {dateFmt.format(x.createdAt)} · <span className="text-muted-foreground">{r.via[x.via as keyof typeof r.via]}</span>
                  </span>
                  <Pill tone={x.status === "DONE" ? "success" : x.status === "CANCELLED" ? "danger" : "info"}>{r.status[x.status as keyof typeof r.status] ?? x.status}</Pill>
                </div>
                {x.response && <p className="text-sm leading-relaxed whitespace-pre-wrap">{x.response}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">{r.none}</p>
        )}
      </CardShell>
    </div>
  );
}
