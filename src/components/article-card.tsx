import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/utils";

export function ArticleCard({
  slug,
  title,
  excerpt,
  publishedAt,
  locale,
}: {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: Date;
  locale: string;
}) {
  const t = useTranslations("blog");

  return (
    <Link
      href={`/blog/${slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface transition-all duration-300 hover:-translate-y-1 hover:bg-surface-hover"
    >
      <div className="flex flex-1 flex-col p-6">
        <span className="text-xs font-medium uppercase tracking-wide text-text-muted">
          {formatDate(publishedAt, locale)}
        </span>
        <h3 className="mt-2 text-lg font-semibold leading-snug text-text">
          {title}
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-text-muted">{excerpt}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong">
          {t("readMore")}
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            className="transition-transform group-hover:translate-x-0.5"
          >
            <path
              d="M2.5 6h7M6 2.5L9.5 6L6 9.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    </Link>
  );
}
