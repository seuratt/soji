import { trialPreviewPrice } from "@/lib/pro/account-price";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { WORK_COPY } from "@/lib/app/copy-work";
import { loadWorks } from "@/lib/app/work-load";
import { WorkBoard } from "@/components/app/work-board";
import { LockedPreview } from "@/components/app/states";
import { BriefcaseBusiness } from "lucide-react";
import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: WORK_COPY[appLocale((await params).locale)].title };
}

/** "My work" (spec 2026-11-12 §5). Same access as applications: paid edit, downgraded read, never-paid locked preview. */
export default async function WorkPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // APP-512: v2 accounts move to the new home of this route once that v2 screen is live (V2_SCREENS).
  await v2Redirect("work", (await params).locale, searchParams);
  const l = appLocale((await params).locale);
  const c = WORK_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!ent.can("finance", "view")) {
    const previewPrice = await trialPreviewPrice(account, l);
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} {...previewPrice} href={appPath(l, "/billing")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {["Outlier · AI rater", "Mercor · Linguist", "Upwork · Translator"].map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <BriefcaseBusiness className="size-5 text-muted-foreground" />
                {t}
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }
  const { rows, base } = await loadWorks(account.id, new Date());
  return (
    <WorkBoard
      rows={rows}
      base={base}
      c={c}
      locale={l}
      readOnly={!ent.can("finance", "edit")}
      financeHref={appPath(l, "/finance")}
    />
  );
}
