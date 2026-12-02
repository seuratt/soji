import { APP_COPY, appLocale } from "@/lib/app/copy";
import { appToolsCopy } from "@/lib/tools/copy";
import { PAYOUT_CURRENCIES, wiseLive } from "@/lib/tools/payout";
import { appPath } from "@/lib/app/copy";
import { PayoutsScreen } from "@/components/app/v2/screens/money-tools/payouts-screen";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";

export const revalidate = 21600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.payouts };
}

/** Ways to get paid compared, inside the app (spec 2026-11-18 §9). Every plan. */
export default async function AppPayouts({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = appToolsCopy(l).payout;
  const wise = Object.fromEntries(await Promise.all(PAYOUT_CURRENCIES.map(async (cur) => [cur, await wiseLive(cur)] as const)));
  return <PayoutsScreen title={MONEY_V2_COPY[l].toolItems.payouts} c={c} v={TOOLS_V2_COPY[l]} locale={l} wise={wise} back={{ href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back }} />;
}
