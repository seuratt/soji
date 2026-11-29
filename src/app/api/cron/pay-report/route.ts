import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { cronSecretOk } from "@/lib/cron-auth";
import { FINAL_WINDOW_DAYS, generatePayReport, MONTH_RE, previousMonth } from "@/lib/pay-report";
import { reportRevalidation } from "@/lib/pay-report-paths";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Monthly pay report (SEO-31). Run on day 1 (at the latest within FINAL_WINDOW_DAYS days): writes the final edition of the
 * month that just closed (`?month=` may only name that same month). A month that already has a final edition is left as it is ("exists"); an open month is
 * refused ("not-closed"). Same secret header as the other cron routes.
 */
async function run(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  const asked = new URL(req.url).searchParams.get("month");
  if (asked && !MONTH_RE.test(asked)) return NextResponse.json({ ok: false, error: "bad month" }, { status: 400 });
  try {
    const r = await generatePayReport({ month: asked ?? previousMonth(new Date()) });
    // Only the month that just closed, in the first FINAL_WINDOW_DAYS days after it (F5-2); anything else is refused.
    if (r.status === "not-closed" || r.status === "too-late") return NextResponse.json({ ok: false, ...r, window: `${FINAL_WINDOW_DAYS} days after the month ends` }, { status: 409 });
    if (r.status === "created") {
      // Every cached form of /reports and the edition page, in every language, incl. the internal /en/… form (FQ-2).
      const r2 = reportRevalidation(r.month);
      for (const p of r2.paths) revalidatePath(p);
      for (const p of r2.patterns) revalidatePath(p.path, p.type);
      const { notifyIndexNow } = await import("@/lib/indexnow");
      void notifyIndexNow([`reports/ai-training-pay/${r.month}`, "reports"]);
    }
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[pay-report] failed", e instanceof Error ? e.message.slice(0, 200) : e);
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
