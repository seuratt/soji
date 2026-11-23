import { getPayIndex } from "@/lib/pay-index";
import { SITE_URL } from "@/lib/site";
import { xml } from "@/lib/rss";
import { countFeedRequest } from "@/lib/feed-hit";

export const dynamic = "force-dynamic";

/** Embeddable chart: median listed hourly pay by field, from the live Pay Index. Free to embed with the attribution it carries. */
export async function GET(request: Request) {
  void countFeedRequest(request, "pay-index-chart.svg");
  const { fields, overall, lastUpdated } = await getPayIndex("en");
  const rows = fields.slice(0, 8);
  const max = Math.max(1, ...rows.map((r) => r.stat.median));
  const W = 640;
  const rowH = 34;
  const top = 78;
  const H = top + rows.length * rowH + 44;
  const date = (lastUpdated ?? new Date()).toISOString().slice(0, 10);
  const bars = rows
    .map((r, i) => {
      const y = top + i * rowH;
      const w = Math.round((r.stat.median / max) * 330);
      return `<text x="24" y="${y + 18}" fill="#c7cad6" font-size="13">${xml(r.category.name.en)}</text>
<rect x="230" y="${y + 6}" width="${w}" height="16" rx="8" fill="#6366f1"/>
<text x="${236 + w}" y="${y + 19}" fill="#f3f4f7" font-size="13" font-weight="600">$${Math.round(r.stat.median)}/h</text>`;
    })
    .join("\n");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter, Arial, sans-serif" role="img" aria-label="Median listed hourly pay by field, SOJI Pay Index">
<rect width="${W}" height="${H}" rx="18" fill="#08090f"/>
<text x="24" y="38" fill="#f3f4f7" font-size="19" font-weight="700">Median listed pay by field</text>
<text x="24" y="58" fill="#8b8fa3" font-size="12">${overall ? `Overall median $${Math.round(overall.median)}/h across ${overall.n} roles` : ""} · USD per hour</text>
${bars}
<text x="24" y="${H - 16}" fill="#8b8fa3" font-size="11">Source: SOJI Pay Index, ${date} · ${xml(SITE_URL.replace("https://", ""))}/pay-index</text>
</svg>`;
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
