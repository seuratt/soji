import { notFound, redirect } from "next/navigation";
import { getLearner } from "@/lib/academy/session";
import { appLocale, appPath } from "@/lib/app/copy";
import { getAppSettings } from "@/lib/app/settings";
import { AVI_COPY } from "@/lib/app/copy-avi";
import { roleLabels } from "@/lib/app/role-labels";
import { ROLE_TYPES } from "@/lib/cv/constants";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { intlLocale } from "@/lib/app/money";
import { FirstFlight } from "@/components/app/v2/screens/avi/first-flight";

/**
 * Avi · fase 1 "Primeiro voo" (docs/AVI_FASE1_PRIMEIRO_VOO.md): the public, mascot-led onboarding. No account needed.
 * Off (404) until `avi_onboarding`; in development `?avi=on` opens it (`&as=guest` also for a signed-in tester). Signed-in people go to the App.
 */
export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  return { title: AVI_COPY[appLocale((await params).locale)].docTitle };
}

export default async function AviFirstFlightPage({ params, searchParams }: { params: Params; searchParams: Promise<{ avi?: string; as?: string }> }) {
  const l = appLocale((await params).locale);
  const sp = await searchParams;
  const dev = process.env.NODE_ENV === "development" && sp.avi === "on";
  const on = dev || (await getAppSettings().catch(() => null))?.aviOnboarding === true;
  if (!on) notFound();
  // Development only: `&as=guest` shows the flow to a signed-in tester without signing them out.
  if (!(dev && sp.as === "guest") && (await getLearner())) redirect(appPath(l));
  const labels = roleLabels(l);
  const country = new Intl.DisplayNames([intlLocale(l)], { type: "region" });
  const coll = new Intl.Collator(intlLocale(l));
  return (
    <FirstFlight
      t={AVI_COPY[l]}
      locale={l}
      roles={ROLE_TYPES.map((slug) => ({ slug, label: labels.roles[slug] ?? slug }))}
      countries={COUNTRY_CODES.map((code) => ({ code, name: country.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name))}
      registerHref={appPath(l, "/register?src=avi")}
      loginHref={appPath(l, "/login")}
      exitHref={l === "en" ? "/" : `/${l}`}
    />
  );
}
