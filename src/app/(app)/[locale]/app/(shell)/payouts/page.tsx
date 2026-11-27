import { APP_COPY, appLocale } from "@/lib/app/copy";
import { appToolsCopy } from "@/lib/tools/copy";
import { PayoutTool } from "@/components/tools/tools";
import { PAYOUT_CURRENCIES, wiseLive } from "@/lib/tools/payout";
import { appPath } from "@/lib/app/copy";
import { PayoutsScreen } from "@/components/app/v2/screens/money-tools/payouts-screen";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";


export const revalidate = 21600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.payouts };
}

/** Ways to get paid compared, inside the app (spec 2026-11-18 §9). Every plan. */
export default async function AppPayouts({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = appToolsCopy(l).payout;
  const wise = Object.fromEntries(await Promise.all(PAYOUT_CURRENCIES.map(async (cur) => [cur, await wiseLive(cur)] as const)));
  if ((await currentUiVersion()) === "v2" && pageReady("payouts", toSearchParams(await searchParams))) {
    return <PayoutsScreen title={MONEY_V2_COPY[l].toolItems.payouts} c={c} v={TOOLS_V2_COPY[l]} locale={l} wise={wise} back={{ href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back }} />;
  }
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {c.title} {c.titleSerif}
        </h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>
      <PayoutTool c={c} locale={l} wise={wise} app />
    </div>
  );
}
