/**
 * Job page <title> test (traffic plan P4 #13, experiment e8-job-titles). A: "Registered Nurse (Micro1)".
 * B: "Remote Registered Nurse — $40–60/h, Worldwide (Micro1)": the words people search (remote, pay, where).
 * Pages are split by a hash of the slug, never by visitor, so Google always sees the same title for a page.
 */
type TitleJob = { slug: string; title: string; company: string; remote: boolean; salaryMin: number | null; salaryMax: number | null; salaryCurrency: string; where: string };

const REMOTE: Record<string, string> = { pt: "remoto", es: "remoto", fr: "à distance", de: "remote", it: "da remoto", hi: "रिमोट" };

/** "$40–60/h", "$110/h", or null when the role lists no pay. */
export function compactPay(min: number | null, max: number | null, currency: string) {
  const lo = min ?? max;
  const hi = max ?? min;
  if (!lo || !hi) return null;
  const cur = currency === "USD" ? "$" : `${currency} `;
  return lo === hi ? `${cur}${lo}/h` : `${cur}${lo}–${hi}/h`;
}

/** Stable 0–99 bucket of a slug (FNV-1a). */
export function slugBucket(slug: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % 100;
}

export const titleA = (j: Pick<TitleJob, "title" | "company">) => `${j.title} (${j.company})`;

export function titleB(j: TitleJob, locale: string) {
  const pay = compactPay(j.salaryMin, j.salaryMax, j.salaryCurrency);
  const facts = [pay, j.where].filter(Boolean).join(", ");
  const sep = j.title.includes("—") ? " · " : " — ";
  const tail = `${facts ? `${sep}${facts}` : ""} (${j.company})`;
  if (!j.remote || /\bremot/i.test(j.title)) return `${j.title}${tail}`;
  if (locale === "en") return `Remote ${j.title}${tail}`;
  const r = REMOTE[locale];
  return r ? `${j.title}, ${r}${tail}` : `${j.title}${tail}`;
}

/** The title a job page uses: B for the share of slugs set in the experiment while it runs, A otherwise. */
export function jobPageTitle(j: TitleJob, locale: string, exp: { on: boolean; split: number }) {
  return exp.on && slugBucket(j.slug) < exp.split ? titleB(j, locale) : titleA(j);
}
