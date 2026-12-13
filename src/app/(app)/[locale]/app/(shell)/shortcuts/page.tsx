import { appLocale } from "@/lib/app/copy";
import { SHELL_V3_COPY } from "@/lib/app/copy-shell-v3";
import { ShortcutsScreen } from "@/components/app/v2/screens/shortcuts/shortcuts-screen";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: SHELL_V3_COPY[appLocale((await params).locale)].keys.title };
}

/** App v3 · Atalhos: the keyboard shortcuts (any plan). */
export default async function ShortcutsPage({ params }: { params: Promise<{ locale: string }> }) {
  return <ShortcutsScreen locale={appLocale((await params).locale)} />;
}
