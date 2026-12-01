import { permanentRedirect, redirect } from "next/navigation";
import { getLearner } from "@/lib/academy/session";
import { appLocale, appPath } from "@/lib/app/copy";

export const dynamic = "force-dynamic";

/**
 * The old public preview of the sheet paste (v1 only, never linked). Since APP-539 the paste lives only on the monthly
 * reconciliation page. Signed in: 308 there. Signed out: the sign-in page, which comes back to it (APP-539 QA M9).
 */
export default async function Preview({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const target = appPath(l, "/finance/statement");
  if (!(await getLearner().catch(() => null))) redirect(appPath(l, `/login?next=${encodeURIComponent(target)}`));
  permanentRedirect(target);
}
