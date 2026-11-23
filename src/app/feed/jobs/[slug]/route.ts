import { getJobBySlug, isJobOpen } from "@/lib/jobs";
import { feedLocale, payText, toFeedItem } from "@/lib/feed";
import { countFeedRequest } from "@/lib/feed-hit";

export const dynamic = "force-dynamic";

/** A role as clean Markdown, for AI assistants and readers that prefer text over HTML. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  void countFeedRequest(request, "jobs-md");
  const { slug: raw } = await params;
  const slug = raw.replace(/\.md$/, "");
  const locale = feedLocale(new URL(request.url).searchParams.get("lang"));
  const job = await getJobBySlug(slug, locale);
  if (!job || !isJobOpen(job) || job.earlyUntil) return new Response("Not found", { status: 404 });

  const item = toFeedItem(job, locale);
  const lines = [
    `# ${item.title}`,
    "",
    `- Platform: ${item.platform}`,
    `- Pay: ${payText(item)}`,
    `- Location: ${item.remote ? "Remote" : "On-site"}, ${item.location}`,
    `- Contract: ${item.contractType.replace("_", " ")}`,
    item.fields.length ? `- Fields: ${item.fields.join(", ")}` : null,
    item.lastVerifiedAt ? `- Last verified open: ${item.lastVerifiedAt.slice(0, 10)}` : null,
    `- Listing on SOJI (apply here): ${item.url}`,
    "",
    item.summary,
    "",
    job.translation?.description ?? "",
    "",
    "Source: SOJI (hiring.sojistudio.com), an independent job board. Pay is the range shown by the platform when the role was collected; confirm on the application page.",
  ].filter((l): l is string => l !== null);

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
