import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CLUSTERS, clusterOf, type ClusterId } from "@/lib/blog-clusters";

/** Category pills with counts; links to the cluster hubs. `articles` is the list of every published slug. */
export async function BlogTabs({ active, articles }: { active?: ClusterId; articles: string[] }) {
  const t = await getTranslations("blog");
  const counts = new Map<ClusterId, number>();
  for (const slug of articles) counts.set(clusterOf(slug), (counts.get(clusterOf(slug)) ?? 0) + 1);
  const chip = "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors";
  const on = "border-accent bg-accent-soft text-accent-strong";
  const off = "border-line text-text-muted hover:border-accent/50 hover:text-text";
  return (
    <nav aria-label={t("categories")} className="mt-8 flex flex-wrap gap-2">
      <Link href="/blog" className={`${chip} ${active ? off : on}`}>
        {t("all")} <span className="text-xs opacity-70">{articles.length}</span>
      </Link>
      {CLUSTERS.filter((c) => (counts.get(c) ?? 0) > 0).map((c) => (
        <Link key={c} href={`/blog/category/${c}`} className={`${chip} ${active === c ? on : off}`}>
          {t(`clusters.${c}.name`)} <span className="text-xs opacity-70">{counts.get(c)}</span>
        </Link>
      ))}
    </nav>
  );
}
