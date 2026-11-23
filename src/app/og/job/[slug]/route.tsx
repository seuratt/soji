import { ImageResponse } from "next/og";
import { getJobBySlug, isJobOpen } from "@/lib/jobs";
import { formatSalary } from "@/lib/utils";

// Stable, unprefixed URL for social cards (/og/job/<slug>); the intl middleware skips /og.
export const dynamic = "force-dynamic";

const size = { width: 1200, height: 630 };

/**
 * The card is always in English: the default OG font has no Devanagari glyphs, and a Latin card
 * is readable on every network. Title/pay/company come from the English translation.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const job = await getJobBySlug(slug, "en");
  const open = job ? isJobOpen(job) : false;

  const title = job?.translation?.title ?? "Remote AI-training jobs";
  const company = job?.company ?? "SOJI";
  const pay = job ? formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency) : null;
  const where = job ? (job.remote ? `Remote · ${job.location}` : job.location) : "Updated daily";
  const fontSize = title.length > 70 ? 54 : title.length > 45 ? 64 : 76;

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #07070f 0%, #14142b 60%, #25225a 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>SOJI</div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              padding: "10px 24px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.1)",
              color: "#c7c9ff",
            }}
          >
            {company}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize, fontWeight: 800, lineHeight: 1.1, letterSpacing: -1.5 }}>
            {title.length > 110 ? `${title.slice(0, 107)}...` : title}
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 32, color: "#b9bbe6" }}>
            {open ? where : "Closed role"}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 800, color: "#8f94ff" }}>
            {open && pay ? `${pay}/h` : "Remote AI jobs"}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#9a9cc4" }}>hiring.sojistudio.com</div>
        </div>
      </div>
    ),
    size,
  );
  image.headers.set("cache-control", "public, s-maxage=3600, stale-while-revalidate=86400");
  return image;
}
