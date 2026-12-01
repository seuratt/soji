import { getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/utils";

/** "Updated {date}" under a list's H1 (SEO-08): the newest update of the roles the list shows. Nothing without a date. */
export async function UpdatedLine({ locale, date, className = "mt-2 text-sm text-text-muted" }: { locale: string; date: Date | null; className?: string }) {
  if (!date) return null;
  const t = await getTranslations({ locale });
  return (
    <p className={className}>
      <time dateTime={date.toISOString()}>{t("updatedOn", { date: formatDate(date, locale) })}</time>
    </p>
  );
}
