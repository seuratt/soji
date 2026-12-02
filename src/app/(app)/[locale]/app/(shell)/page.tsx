import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { TodayScreen } from "@/components/app/v2/screens/today/today-screen";
import { loadTodayV2 } from "@/lib/app/today-v2";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.today };
}

/**
 * Hoje (APP-100, v2 APP-521/522/523) for every plan. The free plan gets the set-up banner, its own tasks and recent real
 * jobs with the value hidden (R4.4).
 */
export default async function AppHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  return <TodayScreen data={await loadTodayV2(account, ent, l)} jobsCopy={JOBS_COPY[l]} />;
}
