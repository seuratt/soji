import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthorAvatar } from "@/components/author-avatar";
import { AUTHOR, AUTHOR_PATH } from "@/lib/authors";
import { formatDate } from "@/lib/utils";

/** "By Pedro Serra · Reviewed {date}" with the avatar (SEO-17): articles, platform data pages and comparisons. */
export async function AuthorByline({ locale, reviewed, className = "mt-3" }: { locale: string; reviewed: Date; className?: string }) {
  const ta = await getTranslations({ locale, namespace: "author" });
  return (
    <p className={`${className} flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted`}>
      <AuthorAvatar size={24} />
      <span>
        {ta("by")}{" "}
        <Link href={`/${AUTHOR_PATH}`} className="font-medium text-text hover:text-accent-strong">
          {AUTHOR.name}
        </Link>{" "}
        · {ta("reviewed", { date: formatDate(reviewed, locale) })}
      </span>
    </p>
  );
}
