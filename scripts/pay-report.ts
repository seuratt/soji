/**
 * Writes the monthly AI training pay report (SEO-31).
 *   tsx scripts/pay-report.ts            final edition of the month that just closed: only in the first 7 days after it ends
 *                                        (FINAL_WINDOW_DAYS), a no-op if it exists; any other time it refuses and says why
 *   tsx scripts/pay-report.ts --preview  LOCAL preview of the current month with data up to now (never in production)
 * There is no way to write a final edition for an older month: today's data would be passed off as that month's (QA D5a F5-2).
 */
import { currentMonth, FINAL_WINDOW_DAYS, generatePayReport, previousMonth } from "../src/lib/pay-report";

const preview = process.argv.includes("--preview");
const now = new Date();
const month = preview ? currentMonth(now) : previousMonth(now);

generatePayReport({ month, preview })
  .then((r) => {
    console.log(JSON.stringify(r));
    if (r.status === "too-late") {
      console.error(`No final edition written: ${month} can only be finalised in the first ${FINAL_WINDOW_DAYS} days after it ends.`);
      process.exitCode = 1;
    }
  })
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => (await import("../src/lib/prisma")).prisma.$disconnect());
