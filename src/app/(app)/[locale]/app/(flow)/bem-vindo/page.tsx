import { appLocale, appPath } from "@/lib/app/copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { AVI_COPY } from "@/lib/app/copy-avi";
import { AviWelcome } from "@/components/app/v2/screens/avi/avi-welcome";

/**
 * Avi · fase 1: the welcome after the first flight (Duolingo IMG_7650 + the second Pro offer, IMG_7649). Opened by
 * AviDraftImport with `?saved=N&pro=1`; the numbers only shape the text, nothing is written here.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: AVI_COPY[appLocale((await params).locale)].welcome.docTitle };
}

export default async function AviWelcomePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ saved?: string; pro?: string }> }) {
  const l = appLocale((await params).locale);
  const sp = await searchParams;
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const saved = Math.max(0, Math.min(5, Number.parseInt(sp.saved ?? "0", 10) || 0));
  const name = (account.name ?? "").trim().split(/\s+/)[0] ?? "";
  return (
    <AviWelcome
      t={AVI_COPY[l]}
      name={name}
      saved={saved}
      wantsPro={sp.pro === "1"}
      paid={ent.paid}
      homeHref={appPath(l)}
      applicationsHref={appPath(l, "/applications")}
      billingHref={appPath(l, "/billing")}
    />
  );
}
