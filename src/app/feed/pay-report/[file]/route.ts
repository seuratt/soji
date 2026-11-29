import { JOB_CATEGORIES } from "@/lib/job-taxonomy";
import { getPayReport, reportCsv } from "@/lib/pay-report";

export const dynamic = "force-dynamic";

/** CSV of one monthly pay report: /feed/pay-report/2026-11.csv (CC BY 4.0, cite SOJI). */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = /^(\d{4}-\d{2})\.csv$/.exec(file);
  const report = m ? await getPayReport(m[1]) : null;
  if (!report) return new Response("Not found", { status: 404 });
  const name = (slug: string) => JOB_CATEGORIES.find((c) => c.slug === slug)?.name.en ?? slug;
  return new Response(reportCsv(report, name), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="soji-ai-training-pay-${report.month}${report.preview ? "-preview" : ""}.csv"`,
      // A final edition never changes; a preview can be replaced.
      "cache-control": report.preview ? "no-store" : "public, s-maxage=86400",
      ...(report.preview ? { "x-robots-tag": "noindex" } : {}),
    },
  });
}
