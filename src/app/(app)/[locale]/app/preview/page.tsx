import { permanentRedirect } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";

/**
 * The old public preview of the sheet paste (v1 only, never linked). Since APP-539 the paste lives only on the monthly
 * reconciliation page; signed-out visitors go through the sign-in page and come back to it.
 */
export default async function Preview({ params }: { params: Promise<{ locale: string }> }) {
  permanentRedirect(appPath(appLocale((await params).locale), "/finance/statement"));
}
