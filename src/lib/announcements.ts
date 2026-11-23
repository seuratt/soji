import { getCvSettings } from "./cv/settings";
import { academyPrice, getAcademySettings } from "./academy/settings";
import { getActiveJobs } from "./jobs";
import { priceJobs, statOf, usd } from "./pay-index";
import { formatSalary } from "./utils";

export type AnnouncementKind = "fresh" | "latest" | "top" | "index" | "verified" | "newsletter";

export type AnnouncementData =
  | { kind: "fresh"; count: number }
  | { kind: "latest"; slug: string; title: string; pay: string }
  | { kind: "top"; slug: string; title: string; pay: string }
  | { kind: "index"; median: string; n: number }
  | { kind: "verified"; count: number }
  | { kind: "newsletter" }
  | { kind: "cv" }
  | { kind: "academy"; launchPrice: number | null; until: Date | null };

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** The verified count only becomes a headline once it is a meaningful number. */
const MIN_VERIFIED = 10;

/** Facts for the rotating announcement bar, all derived from live job data. Items without data are left out. */
export async function getAnnouncements(locale: string): Promise<AnnouncementData[]> {
  const jobs = await getActiveJobs(locale);
  const now = Date.now();
  const items: AnnouncementData[] = [];
  // The Academy takes the top of the bar for the first two weeks of its launch price (a real, dated price; never a made-up deadline).
  const academy = await getAcademySettings();
  if (academy.enabled) {
    const p = academyPrice(academy);
    const launchStart = p.until ? p.until.getTime() - 30 * DAY : 0;
    if (p.launch && p.until && now - launchStart <= 14 * DAY) items.push({ kind: "academy", launchPrice: p.amountCents, until: p.until });
  }
  // The CV check goes first while it is the thing we want people to find.
  if ((await getCvSettings()).enabled) items.push({ kind: "cv" });

  const byNewest = [...jobs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const fresh = byNewest.filter((j) => now - j.createdAt.getTime() <= WEEK);
  if (fresh.length > 0) items.push({ kind: "fresh", count: fresh.length });

  const latest = byNewest.find((j) => j.translation?.title);
  if (latest) {
    items.push({
      kind: "latest",
      slug: latest.slug,
      title: latest.translation!.title,
      pay: formatSalary(latest.salaryMin, latest.salaryMax, latest.salaryCurrency) ?? "",
    });
  }

  // Highest hourly pay among this week's roles (USD only, so the numbers compare).
  const top = fresh
    .filter((j) => j.salaryCurrency === "USD" && (j.salaryMax ?? j.salaryMin) && j.translation?.title)
    .sort((a, b) => (b.salaryMax ?? b.salaryMin ?? 0) - (a.salaryMax ?? a.salaryMin ?? 0))[0];
  if (top) {
    items.push({
      kind: "top",
      slug: top.slug,
      title: top.translation!.title,
      pay: formatSalary(top.salaryMin, top.salaryMax, top.salaryCurrency) ?? "",
    });
  }

  const overall = statOf(priceJobs(jobs).items);
  if (overall && overall.n >= 20) items.push({ kind: "index", median: usd(overall.median), n: overall.n });

  const verified = jobs.filter((j) => j.verifiedAt && now - j.verifiedAt.getTime() <= 2 * DAY).length;
  if (verified >= MIN_VERIFIED) items.push({ kind: "verified", count: verified });

  items.push({ kind: "newsletter" });
  return items;
}
