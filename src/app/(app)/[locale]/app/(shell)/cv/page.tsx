import { trialPreviewPrice } from "@/lib/pro/account-price";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { CV_COPY } from "@/lib/app/copy-cv";
import { intlLocale } from "@/lib/app/money";
import { CvVersions } from "@/components/app/cv-versions";
import { loadCvVersions } from "@/lib/app/cv-rows-load";
import { LockedPreview } from "@/components/app/states";
import { FileText } from "lucide-react";
import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CV_COPY[appLocale((await params).locale)].title };
}

/** CV versions (APP-063 + spec CV IA). Free never-paid: locked preview; downgraded: download only. */
export default async function CvPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // APP-512: v2 accounts move to the new home of this route once that v2 screen is live (V2_SCREENS).
  await v2Redirect("cv", (await params).locale, searchParams);
  const l = appLocale((await params).locale);
  const c = CV_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!ent.can("cvVersions", "view")) {
    const previewPrice = await trialPreviewPrice(account, l);
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} {...previewPrice} href={appPath(l, "/billing")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {[c.baseLabel, c.ai.improve, c.ai.translate].map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <FileText className="size-5 text-muted-foreground" />
                {t}
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }
  const { rows, ai: aiState } = await loadCvVersions(account, ent, l);
  return (
    <CvVersions
      rows={rows}
      c={c}
      canEdit={ent.can("cvVersions", "edit")}
      exportBase={appPath(l, "/cv")}
      applicationsHref={appPath(l, "/applications")}
      matchesHref={appPath(l, "/matches")}
      billingHref={appPath(l, "/billing")}
      dateFmt={intlLocale(l)}
      ai={aiState}
    />
  );
}
