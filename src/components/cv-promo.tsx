import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCvSettings } from "@/lib/cv/settings";

/** A card that points to the free CV check. `home` sits in the page flow, `done` follows an application. Hidden while the check is switched off. */
export async function CvPromo({ variant, locale }: { variant: "home" | "done"; locale: string }) {
  if (!(await getCvSettings()).enabled) return null;
  const t = await getTranslations({ locale, namespace: "cvPromo" });
  return (
    <div className="flex flex-col gap-5 rounded-3xl border border-accent/30 bg-accent-soft p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div className="flex items-start gap-4">
        <span aria-hidden className="text-3xl leading-none">🧭</span>
        <div>
          <h2 className="font-display text-xl font-semibold text-text sm:text-2xl">{t(`${variant}Title`)}</h2>
          <p className="mt-2 max-w-xl text-text-muted">{t(`${variant}Body`)}</p>
        </div>
      </div>
      <Link href={`/cv-review?src=promo-${variant}`} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90">
        {t(`${variant}Cta`)}
      </Link>
    </div>
  );
}
