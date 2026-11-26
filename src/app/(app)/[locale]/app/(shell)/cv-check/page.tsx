import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { CVCHECK_COPY } from "@/lib/app/copy-cvcheck";
import { CvCheck } from "@/components/app/cv-check";
import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CVCHECK_COPY[appLocale((await params).locale)].title };
}

/** CV check (APP-062): every signed-in account; free plan 3 per month. */
export default async function CvCheckPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // APP-512: v2 accounts move to the new home of this route once that v2 screen is live (V2_SCREENS).
  await v2Redirect("cv-check", (await params).locale, searchParams);
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const kept = await appDb().proCvFile.findUnique({ where: { accountId: account.id }, select: { id: true } });
  return <CvCheck c={CVCHECK_COPY[l]} left={ent.cvChecksLeft} hasProfileCv={!!kept} billingHref={appPath(l, "/billing")} file={APP_COPY[l].file} versionsHref={ent.can("cvVersions", "edit") ? appPath(l, "/cv") : undefined} />;
}
