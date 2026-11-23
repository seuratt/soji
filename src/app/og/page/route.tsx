import { ImageResponse } from "next/og";

// Generic social card (/og/page?title=…&tag=…) for the home page, listings and guides.
// Stable, unprefixed URL; the intl middleware skips /og. The card is always Latin-script (see /og/job).
export const dynamic = "force-dynamic";

const size = { width: 1200, height: 630 };

const DEFAULT_TITLE = "Remote AI training jobs with pay shown";
const DEFAULT_FOOT = "Free · 7 languages";
const DEFAULT_TAG = "Mercor · Micro1 · updated daily";

function clean(value: string | null, fallback: string, max: number) {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (!text || /[ऀ-ॿ]/.test(text)) return fallback; // Devanagari has no glyphs in the default font
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const title = clean(searchParams.get("title"), DEFAULT_TITLE, 110);
  const tag = clean(searchParams.get("tag"), DEFAULT_TAG, 60);
  const foot = clean(searchParams.get("foot"), DEFAULT_FOOT, 40);
  const fontSize = title.length > 70 ? 54 : title.length > 45 ? 64 : 78;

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
            {tag}
          </div>
        </div>
        <div style={{ display: "flex", fontSize, fontWeight: 800, lineHeight: 1.1, letterSpacing: -1.5 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800, color: "#8f94ff" }}>{foot}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#9a9cc4" }}>hiring.sojistudio.com</div>
        </div>
      </div>
    ),
    size,
  );
  image.headers.set("cache-control", "public, s-maxage=86400, stale-while-revalidate=604800");
  return image;
}
