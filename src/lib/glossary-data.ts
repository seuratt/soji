import { cache } from "react";
import { getSlimActiveJobs } from "@/lib/jobs";
import { MIN_N, priceJobs, statOf } from "@/lib/pay-index";
import { getGlossaryTerm, rolesUsing } from "@/lib/glossary";

/** One term's open roles and, when at least MIN_N of them show hourly USD pay, their pay (Pay Index method). Memoised per request. */
export const getTermData = cache(async (slug: string, locale: string) => {
  const term = getGlossaryTerm(slug);
  if (!term) return null;
  const roles = rolesUsing(term, await getSlimActiveJobs(locale));
  const stat = statOf(priceJobs(roles).items);
  const times = roles.map((j) => j.updatedAt.getTime());
  return { term, roles, pay: stat && stat.n >= MIN_N ? stat : null, updated: times.length ? new Date(Math.max(...times)) : null };
});
