import { appLocale } from "@/lib/app/copy";
import { invitationCopy } from "@/lib/app/copy-invitations";
import Link from "next/link";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { InvitationV2 } from "@/components/app/v2/screens/auth/invitation-v2";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: { absolute: invitationCopy[appLocale((await params).locale)].title }, referrer: "no-referrer" as const };
}

export default async function InvitePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = appLocale((await params).locale);
  return (
    <>
      <AuthHeading title={invitationCopy[locale].title} />
      <InvitationV2
        locale={locale}
        help={
          <Link className="v2-btn v2-btn--link" href={externalSupportPath(locale)}>
            {EXTERNAL_SUPPORT_COPY[locale].title}
          </Link>
        }
      />
    </>
  );
}
