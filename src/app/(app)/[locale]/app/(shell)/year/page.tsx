import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { YEAR_COPY } from "@/lib/app/copy-year";
import { loadYearReview } from "@/lib/app/year-review";
import { todayIn } from "@/lib/app/calendar";
import { YearCard } from "@/components/app/year-card";
import { YearScreen } from "@/components/app/v2/screens/money-tools/year-screen";
import { REPORT_COPY } from "@/lib/app/copy-report";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";


export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: YEAR_COPY[appLocale((await params).locale)].title };
}

/** Year in review (spec 2026-11-18 §7): every plan sees its own year. */
export default async function YearPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = YEAR_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const year = Number(todayIn(account.timezone, new Date()).slice(0, 4));
  const r = await loadYearReview(account, year);
  const empty = !r.applications && !r.hours && !r.modules && !r.platforms;
  if ((await currentUiVersion()) === "v2" && pageReady("year", toSearchParams(await searchParams))) {
    return (
      <YearScreen
        c={c}
        v={TOOLS_V2_COPY[l]}
        year={year}
        src={appPath(l, "/year/card")}
        empty={empty}
        back={{ href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back }}
        reportHref={ent.can("finance", "view") ? appPath(l, "/report") : null}
        reportLabel={REPORT_COPY[l].title}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {c.title} · {year}
        </h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>
      {empty ? <p className="rounded-xl border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">{c.empty}</p> : <YearCard c={c} src={appPath(l, "/year/card")} year={year} />}
    </div>
  );
}
