/**
 * Carries the utm_* parameters of a requested URL onto a redirect target, so a tagged link that the server redirects
 * (e.g. the newsletter's /app → /pro) is still counted with its medium, campaign and content on the page people land on.
 */
export function carryUtm(target: string, requested: string | null | undefined): string {
  const q = (requested ?? "").split("#")[0].split("?")[1];
  if (!q) return target;
  const from = new URLSearchParams(q);
  const [path, existing = ""] = target.split("?");
  const out = new URLSearchParams(existing);
  for (const [k, v] of from) if (/^utm_[a-z]+$/.test(k) && v && !out.has(k)) out.set(k, v.slice(0, 100));
  const s = out.toString();
  return s ? `${path}?${s}` : path;
}
