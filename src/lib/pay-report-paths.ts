import { LIVE_LOCALES } from "@/i18n/config";
import { localizedPath } from "@/lib/seo";

/**
 * Every cached form of the report pages to refresh after an edition is written (QA FINAL_1 FQ-2). With next-intl's
 * "as-needed" prefix the English page is served at /reports but rendered and cached as /en/reports (the middleware
 * rewrites it), so both forms are listed; the dynamic route patterns (with the route group) cover anything else.
 */
export function reportRevalidation(month: string): { paths: string[]; patterns: { path: string; type: "page" | "layout" }[] } {
  const paths = new Set<string>();
  for (const l of LIVE_LOCALES) {
    for (const p of ["reports", `reports/ai-training-pay/${month}`]) {
      paths.add(localizedPath(l, p));
      paths.add(`/${l}/${p}`);
    }
  }
  paths.add("/sitemap.xml");
  return {
    paths: [...paths],
    patterns: [
      { path: "/(site)/[locale]/reports", type: "page" },
      { path: "/(site)/[locale]/reports/ai-training-pay/[month]", type: "page" },
      // The form the site already relies on when jobs or articles are published (revalidatePublicSite): in a standalone
      // production run (QA FINAL_1 FQ-2) only this one refreshed the cached report pages. Once a month, so the cost is small.
      { path: "/", type: "layout" },
    ],
  };
}
