import { getFeedJobs, payText, toFeedItem } from "@/lib/feed";
import { SITE_URL } from "@/lib/site";
import { countFeedRequest } from "@/lib/feed-hit";
import { SOJI_DEFINITION } from "@/lib/site-entity";
import { sojiProDefinitionNow } from "@/lib/pro/onda-b-server";

export const dynamic = "force-dynamic";

/** Every open role in one text file (llms-full.txt): title, platform, pay, eligibility and summary. */
export async function GET(request: Request) {
  // Onda B (2026-12-13): the description carries the current prices.
  const PRO_DEF = await sojiProDefinitionNow();
  void countFeedRequest(request, "llms-full.txt");
  const jobs = (await getFeedJobs("en")).map((j) => toFeedItem(j, "en"));
  const lines = [
    "# SOJI: all open remote jobs",
    "",
    `> ${SOJI_DEFINITION}`,
    "",
    `${PRO_DEF} More: ${SITE_URL}/pro (Markdown: ${SITE_URL}/pro.md).`,
    "",
    `> ${jobs.length} open remote and freelance expert roles from Mercor, Micro1 and other platforms, collected by SOJI (${SITE_URL}). Pay is hourly. Each line links to the role's page, where applicants apply. Updated daily.`,
    "",
  ];
  for (const j of jobs) {
    lines.push(`- [${j.title}](${j.url}) | ${j.platform} | ${payText(j)} | ${j.remote ? "remote" : "on-site"}, ${j.location} | ${j.summary.replace(/\s+/g, " ").trim()}`);
  }
  lines.push("", `Machine-readable: ${SITE_URL}/feed/jobs.json`, "");
  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
