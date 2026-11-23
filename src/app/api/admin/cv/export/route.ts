import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { PERIODS, applyFilters, flowState, loadRows, originType, planOfInterest, windowOf } from "@/lib/cv/admin-stats";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // quotes doubled; a leading = + - @ is neutralised so a spreadsheet never runs it as a formula
  return `"${s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
};

/** Submissions as CSV, with the same period and filters as the admin table. No email, no CV text: only the funnel fields. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session) return new NextResponse(null, { status: 404 });
  const u = new URL(req.url);
  const days = (PERIODS as readonly number[]).includes(Number(u.searchParams.get("days"))) ? Number(u.searchParams.get("days")) : 28;
  const { from, to } = windowOf(days);
  const g = (k: string) => u.searchParams.get(k) ?? undefined;
  const rows = applyFilters(await loadRows(from, to), { plan: g("plan"), band: g("band"), country: g("country"), origin: g("origin"), field: g("field"), q: g("q") });
  const head = ["id", "created_at", "state", "score", "plan_of_interest", "field", "country", "price_tier", "wizard_goal", "origin_type", "source", "matches", "paid_at", "plan_paid", "amount_cents", "refunded_at"];
  const lines = rows.map((r) =>
    [r.id, r.createdAt.toISOString(), flowState(r), r.score, planOfInterest(r), r.targetField, r.country, r.priceTier, r.goal ?? "skipped", originType(r.src), r.src ?? "", r.matchCount ?? "", r.paidAt?.toISOString() ?? "", r.paidAt ? (r.tier ?? 1) : "", r.amountCents ?? "", r.refundedAt?.toISOString() ?? ""]
      .map(cell)
      .join(","),
  );
  return new NextResponse([head.join(","), ...lines].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cv-review-${days}d.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
