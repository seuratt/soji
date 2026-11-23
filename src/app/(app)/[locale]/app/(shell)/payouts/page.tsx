import { APP_COPY, appLocale } from "@/lib/app/copy";
import { appToolsCopy } from "@/lib/tools/copy";
import { PayoutTool } from "@/components/tools/tools";
import { PAYOUT_CURRENCIES, wiseLive } from "@/lib/tools/payout";

export const revalidate = 21600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.payouts };
}

/** Ways to get paid compared, inside the app (spec 2026-11-18 §9). Every plan. */
export default async function AppPayouts({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = appToolsCopy(l).payout;
  const wise = Object.fromEntries(await Promise.all(PAYOUT_CURRENCIES.map(async (cur) => [cur, await wiseLive(cur)] as const)));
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
