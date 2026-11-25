import { redirect } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { entrySlug } from "@/lib/app/preparation";

/**
 * Audit 2026-11-25 C7: "Prepare an application" lives in the job panel now (eligibility, the role, AI preparation). Old links
 * (sign-up from a public job, e-mail confirmation, start of the free week) land on that role in Jobs.
 */
export default async function PreparePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ job?: string }> }) {
  const l = appLocale((await params).locale);
  const { account } = await currentAccess();
  const slug = entrySlug((await searchParams).job) ?? account?.entryJobSlug ?? null;
  redirect(appPath(l, slug ? `/jobs?job=${encodeURIComponent(slug)}` : "/jobs"));
}
