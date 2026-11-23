import Link from "next/link";
import { redirect } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { academyVisible } from "@/lib/academy/gate";
import { academyPath } from "@/lib/academy/locale";
import { appLocale, appPath, APP_COPY } from "@/lib/app/copy";
import { EmptyState } from "@/components/app/states";
import { Button } from "@/components/ui/button";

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
