import Link from "next/link";
import { redirect } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { academyVisible } from "@/lib/academy/gate";
import { academyPath } from "@/lib/academy/locale";
import { appLocale, appPath, APP_COPY } from "@/lib/app/copy";
import { EmptyState } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { EmptyState as EmptyStateV2 } from "@/components/app/v2/ui/empty-state";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.academy };
}

/**
 * Academy entry from the app (APP-230): same account and session, so it goes straight to the learner's path.
 * Subscribers open the paid modules there (hasPaid counts the subscription). While the Academy itself is closed, a note shows.
 */
export default async function AppAcademy({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (await academyVisible()) redirect(academyPath(l, ent.can("academy", "view") ? "/academy/me" : "/academy"));
  const c = APP_COPY[l];
  // APP-532 C: while the Academy is closed, v2 accounts see the library empty state (V2_PAGES.academy). The Academy itself
  // lives outside the App shell and is not redesigned here.
  if ((await currentUiVersion()) === "v2" && pageReady("academy", toSearchParams(await searchParams))) {
    return (
      <>
        <PageHeader title={c.nav.academy} />
        <EmptyStateV2 illustration="prep" title={c.soon.title} body={c.soon.body} secondary={{ label: PAGES_C_V2_COPY[l].academy.home, href: appPath(l), variant: "link" }} />
      </>
    );
  }
  return (
    <>
      <h1 className="sr-only">{c.nav.academy}</h1>
      <EmptyState
      icon={<GraduationCap />}
      title={c.nav.academy}
      body={c.soon.body}
      action={
        <Button asChild variant="outline">
          <Link href={appPath(l)}>{c.nav.home}</Link>
        </Button>
      }
      />
    </>
  );
}
