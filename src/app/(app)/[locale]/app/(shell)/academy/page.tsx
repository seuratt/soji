import { redirect } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { academyVisible } from "@/lib/academy/gate";
import { academyPath } from "@/lib/academy/locale";
import { appLocale, appPath, APP_COPY } from "@/lib/app/copy";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { EmptyState as EmptyStateV2 } from "@/components/app/v2/ui/empty-state";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.academy };
}

/**
 * Academy entry from the app (APP-230): same account and session, so it goes straight to the learner's path.
 * Subscribers open the paid modules there (hasPaid counts the subscription). While the Academy itself is closed, a note shows.
 */
export default async function AppAcademy({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (await academyVisible()) redirect(academyPath(l, ent.can("academy", "view") ? "/academy/me" : "/academy"));
  const c = APP_COPY[l];
  // APP-532 C: while the Academy is closed, the App shows the library empty state. The Academy itself
  // lives outside the App shell and is not redesigned here.
  return (
    <>
      <PageHeader title={c.nav.academy} />
      <EmptyStateV2 illustration="prep" title={c.soon.title} body={c.soon.body} secondary={{ label: PAGES_C_V2_COPY[l].academy.home, href: appPath(l), variant: "link" }} />
    </>
  );
}
