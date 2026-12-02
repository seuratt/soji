import { getTranslations } from "next-intl/server";
import type { ProcessRow } from "@/lib/platform-process";
import { cn } from "@/lib/utils";

/** How a platform pays and screens people, each fact with a link to the platform's own page and the date it was read. */
export async function ProcessFacts({ locale, rows, className }: { locale: string; rows: ProcessRow[]; className?: string }) {
  if (!rows.length) return null;
  const t = await getTranslations({ locale, namespace: "platformProcess" });
  return (
    <dl className={cn("grid gap-3 sm:grid-cols-3", className)}>
      {rows.map((r) => (
        <div key={r.key} className="rounded-xl border border-line p-3">
          <dt className="text-xs text-text-muted">{r.label}</dt>
          <dd className="mt-1 text-sm font-semibold text-text">{r.value}</dd>
          <dd className="mt-1 text-[11px] leading-snug text-text-muted">
            <a href={r.source} target="_blank" rel="noopener nofollow" className="underline underline-offset-2 hover:text-text">
              {t("source", { host: r.host, date: r.checked })}
            </a>
          </dd>
        </div>
      ))}
    </dl>
  );
}
