import { SupportScreen } from "@/components/app/support-screen";
import { APP_COPY, appLocale } from "@/lib/app/copy";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.help };
}

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  return <SupportScreen locale={appLocale((await params).locale)} />;
}
