import { APP_COPY, appLocale } from "@/lib/app/copy";
import { appToolsCopy } from "@/lib/tools/copy";
import { ScamChecker } from "@/components/tools/scam-checker";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.scamCheck };
}

/** Suspicious-offer checker inside the app (spec 2026-11-18 §1): every plan, nothing saved. */
export default async function AppScamCheck({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = appToolsCopy(l).scam;
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>
      <ScamChecker c={c} variant="app" />
    </div>
  );
}
