import Link from "next/link";
import { connection } from "next/server";
import { ConfirmExternalSupport, SupportFallback } from "@/components/app/external-support-forms";
import { appLocale } from "@/lib/app/copy";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { getExternalSupportLink } from "@/lib/app/support-external";

export default async function ConfirmSupportPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  await connection();
  const { locale: raw, token } = await params;
  const locale = appLocale(raw);
  const c = EXTERNAL_SUPPORT_COPY[locale];
  const base = externalSupportPath(locale);
  // Visiting or scanning the URL never consumes the link or publishes anything.
  let link;
  try {
    link = await getExternalSupportLink(token);
  } catch {
    link = undefined;
  }
  const paused = link && !link.verifiedAt && !(await isSupportPilotIntakeOpen());
  if (link && !paused) return <ConfirmExternalSupport token={token} verified={!!link.verifiedAt} base={base} copy={c} />;
  return (
    <section className="grid gap-3 rounded-xl border bg-card p-5 text-card-foreground">
      <h1 className="text-xl font-semibold">{paused ? c.intakePaused : link === undefined ? c.unavailable : c.expired}</h1>
      <Link href={base} className="w-fit text-sm text-brand underline">{c.back}</Link>
      <SupportFallback copy={c} />
    </section>
  );
}
