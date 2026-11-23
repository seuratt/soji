import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { pageWindow } from "@/lib/pagination";
import { cn } from "@/lib/utils";

/**
 * Crawlable numbered pagination. `hrefFor(page)` returns an internal path (without locale prefix).
 */
export async function Pagination({
  locale,
  page,
  totalPages,
  hrefFor,
}: {
  locale: string;
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const t = await getTranslations({ locale, namespace: "pagination" });

  const item = (active: boolean, disabled = false) =>
    cn(
      "inline-flex h-10 min-w-10 items-center justify-center rounded-full border px-3 text-sm transition-colors",
      active
        ? "border-accent bg-accent-soft font-semibold text-accent-strong"
        : "border-line text-text-muted hover:border-accent/50 hover:text-text",
      disabled && "pointer-events-none opacity-40",
    );

  return (
    <nav aria-label={t("label")} className="mt-12 flex flex-col items-center gap-3">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        <li>
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} rel="prev" className={item(false)}>
              ← {t("previous")}
            </Link>
          ) : (
            <span className={item(false, true)}>← {t("previous")}</span>
          )}
        </li>
        {pageWindow(page, totalPages).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} className="px-1 text-text-muted" aria-hidden>
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={hrefFor(n)}
                aria-current={n === page ? "page" : undefined}
                className={item(n === page)}
              >
                {n}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < totalPages ? (
            <Link href={hrefFor(page + 1)} rel="next" className={item(false)}>
              {t("next")} →
            </Link>
          ) : (
            <span className={item(false, true)}>{t("next")} →</span>
          )}
        </li>
      </ul>
      <p className="text-xs text-text-muted">{t("pageOf", { page, total: totalPages })}</p>
    </nav>
  );
}
