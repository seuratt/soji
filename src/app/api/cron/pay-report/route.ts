import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { generatePayReport, MONTH_RE, previousMonth } from "@/lib/pay-report";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Monthly pay report (SEO-31). Run on day 1 (any time that day or later is fine): writes the final edition of the month that
 * just closed, or of `?month=YYYY-MM`. A month that already has a final edition is left as it is ("exists"); an open month is
 * refused ("not-closed"). Same secret header as the other cron routes.
 */
async function run(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  const asked = new URL(req.url).searchParams.get("month");
  if (asked && !MONTH_RE.test(asked)) return NextResponse.json({ ok: false, error: "bad month" }, { status: 400 });
  try {
    const r = await generatePayReport({ month: asked ?? previousMonth(new Date()) });
    if (r.status === "created") {
      const { revalidatePath } = await import("next/cache");
      revalidatePath("/[locale]/reports", "layout");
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
