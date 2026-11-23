import { ImageResponse } from "next/og";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { YEAR_COPY } from "@/lib/app/copy-year";
import { loadYearReview } from "@/lib/app/year-review";
import { formatMoney } from "@/lib/app/money";

export const dynamic = "force-dynamic";

/** The shareable year card (1080×1350, Instagram portrait). Own data only; money only with ?money=1. */
export async function GET(req: Request, { params }: { params: Promise<{ locale: string }> }) {
  await requireApp();
  const { account } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  const l = appLocale((await params).locale);
  const c = YEAR_COPY[l];
  const url = new URL(req.url);
  const year = Number(url.searchParams.get("y")) || new Date().getUTCFullYear();
  const r = await loadYearReview(account, year);
  const stats: [string, string][] = [
    [String(r.applications), c.applications],
    [String(r.interviews), c.interviews],
    [String(r.platforms), c.platforms],
    [String(r.hours), c.hours],
    ...(r.modules ? ([[String(r.modules), c.modules]] as [string, string][]) : []),
    ...(url.searchParams.get("money") === "1" && r.earnedCents ? ([[formatMoney(r.earnedCents, r.base, l).replace(/ | /g, " "), c.earned]] as [string, string][]) : []),
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "90px 84px", background: "linear-gradient(160deg, #07070f 0%, #14142b 55%, #2b2766 100%)", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 34, color: "#a5b4fc", letterSpacing: 2 }}>SOJI</div>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, marginTop: 24 }}>{c.cardTitle.replace("{year}", String(year))}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          {stats.map(([n, label]) => (
            <div key={label} style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
              <div style={{ fontSize: 96, fontWeight: 700, color: "#fff" }}>{n}</div>
              <div style={{ fontSize: 40, color: "#c7c9e8" }}>{label}</div>
            </div>
          ))}
          {r.certificate && <div style={{ fontSize: 40, color: "#a5b4fc" }}>✓ {c.certificate}</div>}
        </div>
        <div style={{ fontSize: 30, color: "#8f92b8" }}>{c.cardFoot}</div>
      </div>
    ),
    { width: 1080, height: 1350, headers: { "cache-control": "private, no-store" } },
  );
}
