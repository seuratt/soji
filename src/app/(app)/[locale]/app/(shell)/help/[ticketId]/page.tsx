import { SupportScreen } from "@/components/app/support-screen";
import { APP_COPY, appLocale } from "@/lib/app/copy";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { SupportConversationPage as ConversationV2Page } from "@/components/app/v2/screens/help/help-pages";
import { toSearchParams } from "@/lib/app/v2-redirects";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.help };
}

export default async function SupportConversationPage({ params, searchParams }: {
  params: Promise<{ locale: string; ticketId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, ticketId } = await params;
  const raw = await searchParams;
  if ((await currentUiVersion()) === "v2" && pageReady("help", toSearchParams(raw))) {
    return <ConversationV2Page locale={appLocale(locale)} ticketId={ticketId} sent={raw.sent === "1"} />;
  }
  return <SupportScreen locale={appLocale(locale)} ticketId={ticketId} sent={raw.sent === "1"} />;
}
