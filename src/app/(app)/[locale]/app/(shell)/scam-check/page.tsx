import { APP_COPY, appLocale } from "@/lib/app/copy";
import { appToolsCopy } from "@/lib/tools/copy";
import { ScamChecker } from "@/components/tools/scam-checker";
import { ScamCheckScreen } from "@/components/app/v2/screens/scam-check/scam-check-screen";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { currentAccess } from "@/lib/app/entitlements-server";
import { isCompareSlug } from "@/lib/app/jobs-compare";
import { loadJobDetail } from "@/lib/app/job-detail";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.scamCheck };
}

/** Suspicious-offer checker inside the app (spec 2026-11-18 §1): every plan, nothing saved. */
export default async function AppScamCheck({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = appToolsCopy(l).scam;
  const search = toSearchParams(await searchParams);
  // APP-532 C: v2 page for v2 accounts (V2_PAGES.scamCheck; development: `?v2ready=scamCheck`). `?job=<slug>` (APP-517 ⋯
  // "Esta vaga é segura?") pastes that ad; an invalid or closed job is ignored. The check itself stays in the browser.
  if ((await currentUiVersion()) === "v2" && pageReady("scamCheck", search)) {
    const raw = search.get("job");
    const slug = raw && isCompareSlug(raw) ? raw : null;
    let prefill: { title: string; text: string } | null = null;
    if (slug) {
      const { ent } = await currentAccess();
      const job = await loadJobDetail(slug, l, { early: ent.paid }).catch(() => null);
      if (job) prefill = { title: job.title, text: [job.title, job.company, "", job.description].join("\n").slice(0, 20000) };
    }
    return <ScamCheckScreen c={c} v={PAGES_C_V2_COPY[l].scam} prefill={prefill} jobMissing={raw != null && raw !== "" && !prefill} />;
  }
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>
      <ScamChecker c={c} variant="app" />
    </div>
  );
}
