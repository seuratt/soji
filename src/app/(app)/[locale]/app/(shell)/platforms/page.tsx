import { Layers } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { LockedPreview } from "@/components/app/states";
import { v2Redirect } from "@/lib/app/v2-redirect-server";
import { PlatformsSection } from "@/components/app/platforms-section";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: PLATFORMS_COPY[appLocale((await params).locale)].title };
}

/** Platforms panel (spec PRO v2 §5–6). Same access as finance: paid edit, downgraded read, others a locked preview. */
export default async function PlatformsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // APP-512: v2 accounts move to the new home of this route once that v2 screen is live (V2_SCREENS).
  await v2Redirect("platforms", (await params).locale, searchParams);
  const l = appLocale((await params).locale);
  const c = PLATFORMS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!ent.can("finance", "view")) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} cta={c.locked.cta} href={appPath(l, "/billing")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {["Outlier · 25 $/h", "Mercor · 40 $/h", "Prolific · 9 £/h"].map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <Layers className="size-5 text-muted-foreground" />
                {t}
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }
  return <PlatformsSection account={account} l={l} canEdit={ent.can("finance", "edit")} />;
}
