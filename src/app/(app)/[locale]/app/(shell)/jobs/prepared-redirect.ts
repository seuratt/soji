/** `?view=prepared` → Candidaturas, or the job's panel in Vagas when the link names a job (other parameters kept). */
export function preparedViewRedirect(sp: Record<string, string | string[] | undefined>, jobsHref: string, appsHref: string): string | null {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  if (one(sp.view) !== "prepared") return null;
  const job = one(sp.job);
  if (!job) return appsHref;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (k !== "view" && one(v) != null) q.set(k, one(v)!);
  return `${jobsHref}?${q.toString()}`;
}
