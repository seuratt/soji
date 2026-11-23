import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { FilterMenu, type FilterItem } from "@/components/filter-menu";
import { getCollections, getRoleEntries } from "@/lib/job-collections";
import { pickLoc } from "@/lib/job-roles";
import { getFacetCollections } from "@/lib/facet-collections";
import { countryName, languageName } from "@/lib/job-facets";
import { pick } from "@/lib/job-taxonomy";

/**
 * Browse bar: one compact button per facet (field, pay, country, platform, language) plus
 * "new this week". Each button opens a dropdown (desktop) or bottom sheet (mobile) whose links stay
 * in the HTML, so every field/pay/country/platform page keeps its internal links for crawlers.
 * Data-driven: new categories/companies/countries appear automatically.
 */
export async function BrowseChips({
  locale,
  activeCategory,
  activeCompany,
  only,
  heading,
  up = false,
}: {
  locale: string;
  activeCategory?: string;
  activeCompany?: string;
  only?: "categories" | "companies";
  heading?: string;
  /** Open the dropdowns upwards (bar sits at the bottom of the page). */
  up?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "browse" });
  const tf = await getTranslations({ locale, namespace: "facets" });
  const { categories, companies } = await getCollections(locale);
  const facets = await getFacetCollections(locale);
  const roles = await getRoleEntries(locale);

  const fieldItems: FilterItem[] = categories.map(({ category, count }) => ({
    href: `/jobs/category/${category.slug}`,
    label: pick(category.name, locale),
    count,
    active: category.slug === activeCategory,
  }));
  const roleItems: FilterItem[] = roles
    .filter((r) => r.indexable)
    .map((r) => ({ href: `/jobs/role/${r.role.slug}`, label: pickLoc(r.role.name, locale), count: r.count }));
  const platformItems: FilterItem[] = companies.map((c) => ({
    href: `/jobs/company/${c.slug}`,
    label: c.name,
    count: c.count,
    active: c.slug === activeCompany,
  }));
  const payItems: FilterItem[] = facets.pay
    .filter((x) => x.indexable)
    .map((x) => ({ href: `/jobs/pay/${x.band}`, label: tf("payChip", { amount: String(x.band) }), count: x.count }));
  const languageItems: FilterItem[] = facets.languages
    .filter((x) => x.indexable)
    .map((x) => ({
      href: `/jobs/language/${x.facet.slug}`,
      label: languageName(x.facet.code, locale),
      count: x.count,
    }));
  const countryItems: FilterItem[] = facets.countries
    .filter((x) => x.indexable)
    .map((x) => ({
      href: `/jobs/country/${x.facet.slug}`,
      label: countryName(x.facet.iso, locale),
      count: x.specific,
    }));

  const close = tf("filterClose");
  const all = only === undefined;

  return (
    <nav aria-label={heading ?? t("browseByField")}>
      <h2 className="sr-only">{heading ?? t("browseByField")}</h2>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        {only !== "companies" && fieldItems.length > 0 && (
          <FilterMenu label={tf("filterField")} closeLabel={close} up={up} items={fieldItems} />
        )}
        {all && roleItems.length > 0 && (
          <FilterMenu label={tf("filterRole")} closeLabel={close} up={up} items={roleItems} />
        )}
        {all && payItems.length > 0 && <FilterMenu label={tf("filterPay")} closeLabel={close} up={up} items={payItems} />}
        {all && countryItems.length > 0 && (
          <FilterMenu label={tf("filterCountry")} closeLabel={close} up={up} items={countryItems} />
        )}
        {only !== "categories" && platformItems.length > 0 && (
          <FilterMenu label={tf("filterPlatform")} closeLabel={close} up={up} items={platformItems} />
        )}
        {all && languageItems.length > 0 && (
          <FilterMenu label={tf("filterLanguage")} closeLabel={close} up={up} items={languageItems} />
        )}
        {all && facets.newest.count > 0 && (
          <Link
            href="/jobs/new"
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text"
          >
            {tf("newThisWeek")}
            <span className="text-xs opacity-70">{facets.newest.count}</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
