import { redirect } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";
import { withQuery, type SearchInput } from "@/lib/app/v2-redirects";

/**
 * Audit 2026-11-25 step 5: the weekly Market Match became "For you" in Jobs. Old links (bell, e-mails) land there,
 * keeping their other parameters (APP-515).
 */
export default async function MatchesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  // "Para ti" is already the default view where it exists (v2 and v1), so no `view` is written (APP-518 QA M8).
  redirect(withQuery(appPath(appLocale((await params).locale), "/jobs"), await searchParams, {}, ["view"]));
}
