import { ExternalSupportLink } from "@/components/app/external-support-link";
import { InvitationAcceptance } from "@/components/app/invitation-acceptance";
import { appLocale } from "@/lib/app/copy";
import { invitationCopy } from "@/lib/app/copy-invitations";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: { absolute: invitationCopy[appLocale((await params).locale)].title }, referrer: "no-referrer" as const };
}

export default async function InvitePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = appLocale((await params).locale);
  return (
    <>
      <h1 className="mb-3 text-xl font-semibold tracking-tight">{invitationCopy[locale].title}</h1>
      <InvitationAcceptance locale={locale} help={<ExternalSupportLink locale={locale} />} />
    </>
  );
}
