import { redirect } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";

/** Audit 2026-11-25 step 5: the weekly Market Match became "For you" in Jobs. Old links (bell, e-mails) land there. */
export default async function MatchesPage({ params }: { params: Promise<{ locale: string }> }) {
  redirect(appPath(appLocale((await params).locale), "/jobs?view=foryou"));
}
