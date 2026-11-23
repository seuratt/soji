import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { FounderLinkConfirm } from "@/components/pro/founder-link-confirm";
import { appLocale, appPath } from "@/lib/app/copy";
import { FOUNDER_COPY } from "@/lib/app/copy-founder";
import { viewLink } from "@/lib/pro/waitlist";

/**
 * Landing page of the "link your founder seat" e-mail (spec 2026-11-19 A14). Private: never indexed, the token is never logged.
 * Text in EN/PT/ES like the rest of the app (other site languages show EN).
 */
export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; token: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  return { title: FOUNDER_COPY[appLocale(locale)].linkPage.title, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function FounderLinkPage({ params }: { params: Params }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const l = appLocale(locale);
  return (
    <Container>
      <FounderLinkConfirm c={FOUNDER_COPY[l].linkPage} token={token} initial={await viewLink(token)} appHref={appPath(l, "/billing")} />
    </Container>
  );
}
